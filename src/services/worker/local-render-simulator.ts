import { ensureSqliteHardened, prisma } from "@/lib/db";
import { withSqliteRetry } from "@/lib/db-retry";
import { ConflictError, NotFoundError } from "@/lib/errors";
import { systemClock, type IClock } from "@/lib/clock";
import { CapacityReservationService } from "@/services/gpu/capacity-reservation.service";
import { RenderingSchedulerService } from "@/services/scheduling/rendering-scheduler.service";
import { UsageMeteringService } from "@/services/usage/usage-metering.service";
import { AuditLogService } from "@/services/audit/audit-log.service";
import { RenderProgressService } from "@/services/worker/render-progress.service";
import type {
  IRenderExecutor,
  TickExecutionOptions,
  TickExecutionResult,
} from "@/services/worker/render-executor.interface";

export class LocalRenderSimulator implements IRenderExecutor {
  readonly executorName = "LOCAL_SIMULATION_ENGINE";
  readonly isSimulated = true;
  private readonly clock: IClock;

  constructor(clock: IClock = systemClock) {
    this.clock = clock;
  }

  async executeTick(options: TickExecutionOptions): Promise<TickExecutionResult> {
    await ensureSqliteHardened();
    const now = this.clock.now();

    return withSqliteRetry(() =>
      prisma.$transaction(async (tx) => {
        const job = await tx.renderingJob.findUnique({
          where: { id: options.jobId },
          include: {
            company: { select: { defaultCurrency: true } },
            quotes: {
              where: { status: "ACCEPTED" },
              orderBy: { acceptedAt: "desc" },
              take: 1,
            },
            reservations: {
              where: { status: { in: ["CONFIRMED", "ACTIVE"] } },
              include: { gpuResource: true },
            },
          },
        });

        if (!job) {
          throw new NotFoundError("Rendering job not found.");
        }

        const previousStatus = job.status;

        // Idempotent guard: never re-complete or mutate terminal jobs
        if (["COMPLETED", "CANCELLED"].includes(job.status)) {
          return {
            jobId: job.id,
            jobCode: job.jobCode,
            previousStatus,
            newStatus: job.status,
            completedFrames: job.completedFrames,
            totalFrames: job.totalFrames,
            gpuMinutesRecorded: 0,
            deduplicated: true,
            simulated: true,
            message: `Job ${job.jobCode} is already in terminal ${job.status} state.`,
          };
        }

        if (!["SCHEDULED", "QUEUED", "RENDERING"].includes(job.status)) {
          throw new ConflictError(
            `Local simulator cannot process job in ${job.status} state.`
          );
        }

        // Resolve or assign simulated GPU node for this execution tick
        let assignedNodeId = job.reservations[0]?.gpuResourceId;
        if (!assignedNodeId) {
          const fallbackNode = await tx.gPUResource.findFirst({
            where: {
              status: { in: ["AVAILABLE", "RESERVED"] },
              cluster: { healthStatus: { in: ["HEALTHY", "DEGRADED"] } },
            },
            orderBy: { nodeCode: "asc" },
          });
          if (!fallbackNode) {
            throw new ConflictError("No simulated GPU resource available to start execution.");
          }
          assignedNodeId = fallbackNode.id;
        }

        // Transition SCHEDULED / QUEUED -> RENDERING
        if (job.status === "SCHEDULED" || job.status === "QUEUED") {
          await tx.capacityReservation.updateMany({
            where: { jobId: job.id, status: "CONFIRMED" },
            data: { status: "ACTIVE" },
          });

          const resIds = job.reservations.map((r) => r.gpuResourceId);
          const targetNodes = resIds.length > 0 ? resIds : [assignedNodeId];
          await tx.gPUResource.updateMany({
            where: { id: { in: targetNodes } },
            data: {
              status: "ACTIVE_RENDER",
              currentJobId: job.id,
              simulatedLoadPct: 91,
              simulatedTempC: 72,
            },
          });

          await tx.jobEvent.create({
            data: {
              jobId: job.id,
              companyId: job.companyId,
              eventType: "STARTED",
              message: `Local simulator started rendering ${job.jobCode} on ${targetNodes.length} simulated GPU node(s).`,
            },
          });
        }

        // Handle controlled failure simulation
        if (options.simulateFailure) {
          const failedUpdate = await tx.renderingJob.updateMany({
            where: { id: job.id, version: job.version },
            data: {
              status: "FAILED",
              failureReason: "Simulated GPU node thermal/VRAM fault during frame batch.",
              queuePosition: null,
              version: { increment: 1 },
            },
          });
          if (failedUpdate.count !== 1) {
            throw new ConflictError("Concurrent job update during simulated failure.");
          }

          await CapacityReservationService.releaseForJob(
            job.id,
            "RELEASED",
            tx,
            this.clock
          );
          await RenderingSchedulerService.recalculateQueuePositions(tx, this.clock);

          await tx.jobEvent.create({
            data: {
              jobId: job.id,
              companyId: job.companyId,
              eventType: "FAILED",
              message: "Simulated worker fault encountered; reserved GPUs safely released.",
            },
          });

          await AuditLogService.record(
            {
              companyId: job.companyId,
              action: "SIMULATED_RENDER_FAILED",
              entityType: "RenderingJob",
              entityId: job.id,
              metadata: { completedFrames: job.completedFrames, simulated: true },
            },
            tx
          );

          return {
            jobId: job.id,
            jobCode: job.jobCode,
            previousStatus,
            newStatus: "FAILED",
            completedFrames: job.completedFrames,
            totalFrames: job.totalFrames,
            gpuMinutesRecorded: 0,
            deduplicated: false,
            simulated: true,
            message: `Simulated worker failure recorded on ${job.jobCode}; capacity released.`,
          };
        }

        // Advance frame batch deterministically
        const batch = RenderProgressService.computeNextBatch({
          completedFrames: job.completedFrames,
          totalFrames: job.totalFrames,
          requestedStep: options.framesStep,
        });

        const minutesPerFrame = Math.max(
          0.25,
          job.estimatedGpuMinutes / Math.max(1, job.totalFrames)
        );
        const gpuMinutesDelta = Math.max(
          1,
          Math.round(batch.framesDelta * minutesPerFrame)
        );

        const unitRateMinor = 18;
        const usageIdempotencyKey = `usage_${job.id}_r${job.retryCount}_f${job.completedFrames}_to_${batch.nextCompletedFrames}`;

        const usageResult = await UsageMeteringService.recordUsageIdempotently(
          {
            jobId: job.id,
            companyId: job.companyId,
            gpuResourceId: assignedNodeId,
            idempotencyKey: usageIdempotencyKey,
            usageType: job.retryCount > 0 ? "RETRY_COMPUTE" : "RENDER_EXECUTION",
            framesRendered: batch.framesDelta,
            gpuMinutesConsumed: gpuMinutesDelta,
            unitRateMinor,
            currency: job.company.defaultCurrency ?? "USD",
          },
          tx
        );

        const nextStatus = batch.isComplete ? "COMPLETED" : "RENDERING";

        const jobUpdate = await tx.renderingJob.updateMany({
          where: {
            id: job.id,
            version: job.version,
            status: { in: ["SCHEDULED", "QUEUED", "RENDERING"] },
          },
          data: {
            status: nextStatus,
            completedFrames: batch.nextCompletedFrames,
            queuePosition: batch.isComplete ? null : job.queuePosition,
            startedAt: job.startedAt ?? now,
            completedAt: batch.isComplete ? now : null,
            version: { increment: 1 },
          },
        });

        if (jobUpdate.count !== 1) {
          throw new ConflictError("Concurrent state update prevented duplicate tick.");
        }

        if (batch.crossedMilestonePct !== null && !batch.isComplete) {
          await tx.jobEvent.create({
            data: {
              jobId: job.id,
              companyId: job.companyId,
              eventType: "PROGRESS",
              message: `Simulated render reached ${batch.crossedMilestonePct}% (${batch.nextCompletedFrames}/${job.totalFrames} frames).`,
            },
          });
        }

        if (batch.isComplete) {
          await CapacityReservationService.releaseForJob(
            job.id,
            "RELEASED",
            tx,
            this.clock
          );
          await RenderingSchedulerService.recalculateQueuePositions(tx, this.clock);

          await tx.jobEvent.create({
            data: {
              jobId: job.id,
              companyId: job.companyId,
              eventType: "COMPLETED",
              message: `Simulated render completed (${job.totalFrames}/${job.totalFrames} frames). GPU capacity released.`,
            },
          });

          await tx.notification.create({
            data: {
              userId: job.createdById,
              companyId: job.companyId,
              category: "JOB",
              severity: "SUCCESS",
              title: `${job.jobCode} completed (Local Simulation)`,
              message: `${job.title} finished all ${job.totalFrames} simulated frames.`,
              actionUrl: `/dashboard/jobs/${job.id}`,
            },
          });

          await AuditLogService.record(
            {
              companyId: job.companyId,
              action: "SIMULATED_RENDER_COMPLETED",
              entityType: "RenderingJob",
              entityId: job.id,
              metadata: {
                totalFrames: job.totalFrames,
                gpuMinutesDelta,
                simulated: true,
              },
            },
            tx
          );
        }

        return {
          jobId: job.id,
          jobCode: job.jobCode,
          previousStatus,
          newStatus: nextStatus,
          completedFrames: batch.nextCompletedFrames,
          totalFrames: job.totalFrames,
          gpuMinutesRecorded: usageResult.usage.billableMinutes,
          deduplicated: usageResult.deduplicated,
          simulated: true,
          message: batch.isComplete
            ? `Completed ${job.jobCode} (${job.totalFrames} frames) and released simulated GPU capacity.`
            : `Advanced ${job.jobCode} to ${batch.nextCompletedFrames}/${job.totalFrames} frames.`,
        };
      })
    );
  }
}

export const localRenderSimulator = new LocalRenderSimulator();
