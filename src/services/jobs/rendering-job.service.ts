import { ensureSqliteHardened, prisma } from "@/lib/db";
import { withSqliteRetry } from "@/lib/db-retry";
import { ConflictError, NotFoundError } from "@/lib/errors";
import { systemClock, type IClock } from "@/lib/clock";
import {
  assertAdminAccess,
  requireTenantCompanyId,
  type AuthenticatedActor,
} from "@/lib/auth/rbac";
import { estimateComputeRequirement } from "@/services/pricing/pricing.engine";
import { CapacityReservationService } from "@/services/gpu/capacity-reservation.service";
import { RenderingSchedulerService } from "@/services/scheduling/rendering-scheduler.service";
import { RenderingQuoteService } from "@/services/quotes/rendering-quote.service";
import { AuditLogService } from "@/services/audit/audit-log.service";
import type { JobStatus, RenderEngine, ServiceLane } from "@/types/rendersure";

const ALLOWED_TRANSITIONS: Record<JobStatus, readonly JobStatus[]> = {
  DRAFT: ["QUOTED", "CANCELLED"],
  QUOTED: ["QUOTED", "SCHEDULED", "QUEUED", "CANCELLED"],
  AWAITING_PAYMENT: ["SCHEDULED", "QUEUED", "CANCELLED"],
  SCHEDULED: ["RENDERING", "PAUSED", "CANCELLED"],
  QUEUED: ["SCHEDULED", "RENDERING", "PAUSED", "CANCELLED"],
  RENDERING: ["PAUSED", "COMPLETED", "FAILED", "CANCELLED"],
  PAUSED: ["QUEUED", "SCHEDULED", "CANCELLED"],
  FAILED: ["QUEUED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

export function isValidJobTransition(from: JobStatus, to: JobStatus): boolean {
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

function generateJobCode(): string {
  const rand = Math.floor(100 + Math.random() * 900);
  return `RS-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}${rand}`;
}

export interface CreateJobInput {
  title: string;
  engine: RenderEngine;
  resolutionWidth: number;
  resolutionHeight: number;
  totalFrames: number;
  samplesPerFrame: number;
  complexityScore?: number;
  lane: ServiceLane;
  requestedDeadlineAt: Date;
  gpuTierVramGb?: number;
  generateQuote?: boolean;
  clock?: IClock;
}

export const RenderingJobService = {
  async createJob(actor: AuthenticatedActor, input: CreateJobInput) {
    await ensureSqliteHardened();
    const companyId = requireTenantCompanyId(actor);

    const compute = estimateComputeRequirement({
      engine: input.engine,
      resolutionWidth: input.resolutionWidth,
      resolutionHeight: input.resolutionHeight,
      totalFrames: input.totalFrames,
      samplesPerFrame: input.samplesPerFrame,
      complexityScore: input.complexityScore,
    });

    const job = await prisma.$transaction(async (tx) => {
      const created = await tx.renderingJob.create({
        data: {
          companyId,
          createdById: actor.userId,
          jobCode: generateJobCode(),
          title: input.title.trim(),
          engine: input.engine,
          resolutionWidth: input.resolutionWidth,
          resolutionHeight: input.resolutionHeight,
          totalFrames: input.totalFrames,
          samplesPerFrame: input.samplesPerFrame,
          complexityScore: compute.complexityScore,
          lane: input.lane,
          status: "DRAFT",
          requestedDeadlineAt: input.requestedDeadlineAt,
          estimatedGpuMinutes: compute.estimatedGpuMinutes,
        },
      });

      await tx.jobEvent.create({
        data: {
          jobId: created.id,
          companyId,
          eventType: "CREATED",
          message: `Job ${created.jobCode} created (${created.totalFrames} frames, ${created.estimatedGpuMinutes} est. GPU-min).`,
        },
      });

      await AuditLogService.record(
        {
          actorUserId: actor.userId,
          companyId,
          action: "JOB_CREATED",
          entityType: "RenderingJob",
          entityId: created.id,
          metadata: {
            jobCode: created.jobCode,
            lane: created.lane,
            estimatedGpuMinutes: created.estimatedGpuMinutes,
          },
        },
        tx
      );

      return created;
    });

    if (input.generateQuote !== false) {
      const quoteOutcome = await RenderingQuoteService.generateQuoteForJob(
        actor,
        job.id,
        {
          gpuTierVramGb: input.gpuTierVramGb,
          clock: input.clock,
        }
      );
      const updatedJob = await this.getJobById(actor, job.id);
      return {
        job: updatedJob,
        quote: quoteOutcome.quote,
        feasibility: quoteOutcome.feasibility,
        pricing: quoteOutcome.pricing,
      };
    }

    return { job, quote: null, feasibility: null, pricing: null };
  },

  async listJobs(actor: AuthenticatedActor, status?: string) {
    await ensureSqliteHardened();
    const companyId = requireTenantCompanyId(actor);
    return prisma.renderingJob.findMany({
      where: {
        companyId,
        ...(status && status !== "ALL" ? { status } : {}),
      },
      include: {
        quotes: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: {
            id: true,
            quoteCode: true,
            status: true,
            totalMinor: true,
            currency: true,
            isFeasible: true,
            expiresAt: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  },

  async getJobById(actor: AuthenticatedActor, jobId: string) {
    await ensureSqliteHardened();
    const companyId = requireTenantCompanyId(actor);
    const job = await prisma.renderingJob.findFirst({
      where: { id: jobId, companyId },
      include: {
        quotes: {
          orderBy: { createdAt: "desc" },
          include: { lineItems: { orderBy: { sortOrder: "asc" } } },
        },
        reservations: {
          include: {
            gpuResource: {
              select: { nodeCode: true, vramGb: true, status: true },
            },
          },
        },
        events: { orderBy: { createdAt: "desc" } },
        usages: { orderBy: { recordedAt: "desc" } },
      },
    });
    if (!job) {
      throw new NotFoundError("Rendering job not found.");
    }
    return job;
  },

  async pauseJob(
    actor: AuthenticatedActor,
    jobId: string,
    clock: IClock = systemClock
  ) {
    await ensureSqliteHardened();
    const companyId = requireTenantCompanyId(actor);

    return withSqliteRetry(() =>
      prisma.$transaction(async (tx) => {
        const job = await tx.renderingJob.findFirst({
          where: { id: jobId, companyId },
        });
        if (!job) throw new NotFoundError("Rendering job not found.");

        const currentStatus = job.status as JobStatus;
        if (!isValidJobTransition(currentStatus, "PAUSED")) {
          throw new ConflictError(`Cannot pause job from ${currentStatus} state.`);
        }

        const updated = await tx.renderingJob.updateMany({
          where: { id: job.id, companyId, version: job.version },
          data: {
            status: "PAUSED",
            queuePosition: null,
            version: { increment: 1 },
          },
        });
        if (updated.count !== 1) {
          throw new ConflictError("Concurrent state update prevented pausing job.");
        }

        await CapacityReservationService.releaseForJob(
          job.id,
          "RELEASED",
          tx,
          clock
        );
        await RenderingSchedulerService.recalculateQueuePositions(tx, clock);

        await tx.jobEvent.create({
          data: {
            jobId: job.id,
            companyId,
            eventType: "PAUSED",
            message: `Job paused at frame ${job.completedFrames}/${job.totalFrames}. Reserved simulated GPUs released.`,
          },
        });

        await AuditLogService.record(
          {
            actorUserId: actor.userId,
            companyId,
            action: "JOB_PAUSED",
            entityType: "RenderingJob",
            entityId: job.id,
            metadata: { completedFrames: job.completedFrames },
          },
          tx
        );

        return tx.renderingJob.findUnique({ where: { id: job.id } });
      })
    );
  },

  async resumeJob(
    actor: AuthenticatedActor,
    jobId: string,
    clock: IClock = systemClock
  ) {
    await ensureSqliteHardened();
    const companyId = requireTenantCompanyId(actor);

    return withSqliteRetry(() =>
      prisma.$transaction(async (tx) => {
        const job = await tx.renderingJob.findFirst({
          where: { id: jobId, companyId },
        });
        if (!job) throw new NotFoundError("Rendering job not found.");

        const currentStatus = job.status as JobStatus;
        if (!isValidJobTransition(currentStatus, "QUEUED")) {
          throw new ConflictError(`Cannot resume job from ${currentStatus} state.`);
        }

        const updated = await tx.renderingJob.updateMany({
          where: { id: job.id, companyId, version: job.version },
          data: {
            status: "QUEUED",
            version: { increment: 1 },
          },
        });
        if (updated.count !== 1) {
          throw new ConflictError("Concurrent update prevented resuming job.");
        }

        await RenderingSchedulerService.recalculateQueuePositions(tx, clock);

        await tx.jobEvent.create({
          data: {
            jobId: job.id,
            companyId,
            eventType: "RESUMED",
            message: `Job re-queued from frame checkpoint ${job.completedFrames}/${job.totalFrames}.`,
          },
        });

        await AuditLogService.record(
          {
            actorUserId: actor.userId,
            companyId,
            action: "JOB_RESUMED",
            entityType: "RenderingJob",
            entityId: job.id,
          },
          tx
        );

        return tx.renderingJob.findUnique({ where: { id: job.id } });
      })
    );
  },

  async cancelJob(
    actor: AuthenticatedActor,
    jobId: string,
    clock: IClock = systemClock
  ) {
    await ensureSqliteHardened();
    const companyId = requireTenantCompanyId(actor);

    return withSqliteRetry(() =>
      prisma.$transaction(async (tx) => {
        const job = await tx.renderingJob.findFirst({
          where: { id: jobId, companyId },
        });
        if (!job) throw new NotFoundError("Rendering job not found.");

        const currentStatus = job.status as JobStatus;
        if (!isValidJobTransition(currentStatus, "CANCELLED")) {
          throw new ConflictError(`Cannot cancel job in ${currentStatus} state.`);
        }

        const updated = await tx.renderingJob.updateMany({
          where: { id: job.id, companyId, version: job.version },
          data: {
            status: "CANCELLED",
            queuePosition: null,
            version: { increment: 1 },
          },
        });
        if (updated.count !== 1) {
          throw new ConflictError("Concurrent update prevented cancelling job.");
        }

        await CapacityReservationService.releaseForJob(
          job.id,
          "CANCELLED",
          tx,
          clock
        );
        await RenderingSchedulerService.recalculateQueuePositions(tx, clock);

        await tx.jobEvent.create({
          data: {
            jobId: job.id,
            companyId,
            eventType: "CANCELLED",
            message: "Job cancelled by studio; all reserved capacity released.",
          },
        });

        await AuditLogService.record(
          {
            actorUserId: actor.userId,
            companyId,
            action: "JOB_CANCELLED",
            entityType: "RenderingJob",
            entityId: job.id,
          },
          tx
        );

        return tx.renderingJob.findUnique({ where: { id: job.id } });
      })
    );
  },

  async retryFailedJob(
    actor: AuthenticatedActor,
    jobId: string,
    options?: { asAdmin?: boolean; clock?: IClock }
  ) {
    await ensureSqliteHardened();
    const clock = options?.clock ?? systemClock;
    if (options?.asAdmin) {
      assertAdminAccess(actor);
    }

    return withSqliteRetry(() =>
      prisma.$transaction(async (tx) => {
        const job = options?.asAdmin
          ? await tx.renderingJob.findUnique({ where: { id: jobId } })
          : await tx.renderingJob.findFirst({
              where: { id: jobId, companyId: requireTenantCompanyId(actor) },
            });

        if (!job) throw new NotFoundError("Rendering job not found.");

        const currentStatus = job.status as JobStatus;
        if (!isValidJobTransition(currentStatus, "QUEUED")) {
          throw new ConflictError(`Job in ${currentStatus} state cannot be retried.`);
        }
        if (job.retryCount >= job.maxRetries) {
          throw new ConflictError(
            `Maximum retry limit (${job.maxRetries}) reached for ${job.jobCode}.`
          );
        }

        const updated = await tx.renderingJob.updateMany({
          where: { id: job.id, version: job.version, status: "FAILED" },
          data: {
            status: "QUEUED",
            retryCount: { increment: 1 },
            failureReason: null,
            version: { increment: 1 },
          },
        });
        if (updated.count !== 1) {
          throw new ConflictError("Concurrent state transition prevented retry.");
        }

        await RenderingSchedulerService.recalculateQueuePositions(tx, clock);

        await tx.jobEvent.create({
          data: {
            jobId: job.id,
            companyId: job.companyId,
            eventType: "RETRY",
            message: `Retry #${job.retryCount + 1} queued from frame ${job.completedFrames}/${job.totalFrames}.`,
          },
        });

        await AuditLogService.record(
          {
            actorUserId: actor.userId,
            companyId: job.companyId,
            action: "JOB_RETRY_QUEUED",
            entityType: "RenderingJob",
            entityId: job.id,
            metadata: { retryNumber: job.retryCount + 1 },
          },
          tx
        );

        return tx.renderingJob.findUnique({ where: { id: job.id } });
      })
    );
  },

  async listAllJobsForAdmin() {
    await ensureSqliteHardened();
    return prisma.renderingJob.findMany({
      include: {
        company: { select: { id: true, name: true, defaultCurrency: true } },
        quotes: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { quoteCode: true, totalMinor: true, currency: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  },
};
