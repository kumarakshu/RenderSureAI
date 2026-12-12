import type { Prisma } from "@prisma/client";
import { ensureSqliteHardened, prisma } from "@/lib/db";
import { withSqliteRetry } from "@/lib/db-retry";
import { ConflictError, NotFoundError } from "@/lib/errors";
import { systemClock, type IClock } from "@/lib/clock";
import { CapacityReservationService } from "@/services/gpu/capacity-reservation.service";
import { DeadlineGuaranteeService } from "@/services/scheduling/deadline-guarantee.service";
import { deriveRequiredVramGb } from "@/services/pricing/pricing.engine";
import { AuditLogService } from "@/services/audit/audit-log.service";
import type { ServiceLane } from "@/types/rendersure";

const LANE_PRIORITY_WEIGHT: Record<ServiceLane, number> = {
  RUSH: 300,
  PRIORITY: 200,
  STANDARD: 100,
};

export function computeQueuePriorityScore(params: {
  lane: ServiceLane;
  createdAt: Date;
  promisedDeliveryAt: Date | null;
  now: Date;
}): number {
  const base = LANE_PRIORITY_WEIGHT[params.lane] ?? 100;
  const waitMinutes = Math.max(
    0,
    (params.now.getTime() - params.createdAt.getTime()) / 60000
  );
  // Anti-starvation aging (+2 priority points per minute waited, up to +250 so STANDARD cannot starve forever)
  const antiStarvationBonus = Math.min(250, Math.floor(waitMinutes * 2));

  let urgencyBonus = 0;
  if (params.promisedDeliveryAt) {
    const hoursUntilDeadline =
      (params.promisedDeliveryAt.getTime() - params.now.getTime()) / (60 * 60000);
    urgencyBonus = Math.max(0, Math.min(150, Math.round(120 - hoursUntilDeadline * 10)));
  }

  return base + antiStarvationBonus + urgencyBonus;
}

export const RenderingSchedulerService = {
  async recalculateQueuePositions(
    txClient?: Prisma.TransactionClient,
    clock: IClock = systemClock
  ) {
    const now = clock.now();
    const run = async (tx: Prisma.TransactionClient) => {
      const queuedJobs = await tx.renderingJob.findMany({
        where: { status: { in: ["SCHEDULED", "QUEUED"] } },
        select: {
          id: true,
          lane: true,
          createdAt: true,
          promisedDeliveryAt: true,
          queuePosition: true,
        },
      });

      const ranked = [...queuedJobs].sort((a, b) => {
        const scoreA = computeQueuePriorityScore({
          lane: a.lane as ServiceLane,
          createdAt: a.createdAt,
          promisedDeliveryAt: a.promisedDeliveryAt,
          now,
        });
        const scoreB = computeQueuePriorityScore({
          lane: b.lane as ServiceLane,
          createdAt: b.createdAt,
          promisedDeliveryAt: b.promisedDeliveryAt,
          now,
        });
        if (scoreB !== scoreA) return scoreB - scoreA;
        return a.createdAt.getTime() - b.createdAt.getTime();
      });

      for (let idx = 0; idx < ranked.length; idx++) {
        const targetPos = idx + 1;
        if (ranked[idx].queuePosition !== targetPos) {
          await tx.renderingJob.update({
            where: { id: ranked[idx].id },
            data: { queuePosition: targetPos },
          });
        }
      }

      return ranked.map((j, i) => ({ jobId: j.id, queuePosition: i + 1 }));
    };

    if (txClient) {
      return run(txClient);
    }
    await ensureSqliteHardened();
    return withSqliteRetry(() => prisma.$transaction(run));
  },

  /**
   * Atomically evaluates slot availability, reserves GPU capacity, schedules the job,
   * and recalculates queue positions inside one transaction.
   */
  async scheduleJobAtomically(params: {
    jobId: string;
    quoteId: string;
    companyId: string;
    actorUserId?: string;
    clock?: IClock;
  }) {
    await ensureSqliteHardened();
    const clock = params.clock ?? systemClock;
    const now = clock.now();

    return withSqliteRetry(() =>
      prisma.$transaction(async (tx) => {
        const job = await tx.renderingJob.findFirst({
          where: { id: params.jobId, companyId: params.companyId },
        });
        if (!job) {
          throw new NotFoundError("Rendering job not found.");
        }

        const requiredVramGb = deriveRequiredVramGb(
          job.resolutionWidth,
          job.resolutionHeight
        );

        const feasibility = await DeadlineGuaranteeService.evaluate({
          estimatedGpuMinutes: job.estimatedGpuMinutes,
          totalFrames: job.totalFrames,
          lane: job.lane as ServiceLane,
          requiredVramGb,
          requestedDeadlineAt: job.requestedDeadlineAt,
          clock,
        });

        if (!feasibility.isFeasible || feasibility.selectedGpuResourceIds.length === 0) {
          throw new ConflictError(feasibility.explanation);
        }

        const windowStartAt = new Date(
          now.getTime() + feasibility.estimatedQueueWaitMinutes * 60000
        );
        const windowEndAt = feasibility.estimatedCompletionAt;

        const reservations = await CapacityReservationService.reserveAtomically(
          {
            jobId: job.id,
            quoteId: params.quoteId,
            companyId: job.companyId,
            gpuResourceIds: feasibility.selectedGpuResourceIds,
            windowStartAt,
            windowEndAt,
            status: "CONFIRMED",
          },
          tx,
          clock
        );

        const nextStatus =
          feasibility.estimatedQueueWaitMinutes > 0 ? "QUEUED" : "SCHEDULED";

        const updatedCount = await tx.renderingJob.updateMany({
          where: {
            id: job.id,
            companyId: job.companyId,
            version: job.version,
          },
          data: {
            status: nextStatus,
            promisedDeliveryAt: feasibility.estimatedCompletionAt,
            assignedClusterCode: feasibility.selectedClusterCode,
            version: { increment: 1 },
          },
        });

        if (updatedCount.count !== 1) {
          throw new ConflictError("Job state changed concurrently during scheduling.");
        }

        const positions = await this.recalculateQueuePositions(tx, clock);
        const myPosition =
          positions.find((p) => p.jobId === job.id)?.queuePosition ?? 1;

        await tx.jobEvent.create({
          data: {
            jobId: job.id,
            companyId: job.companyId,
            eventType: "RESERVED",
            message: `Reserved ${reservations.length} simulated GPU node(s) on ${feasibility.selectedClusterCode}. Queue position #${myPosition}.`,
            metadataJson: JSON.stringify({
              clusterCode: feasibility.selectedClusterCode,
              nodeCount: reservations.length,
              queuePosition: myPosition,
              eta: feasibility.estimatedCompletionAt.toISOString(),
            }),
          },
        });

        await AuditLogService.record(
          {
            actorUserId: params.actorUserId ?? null,
            companyId: job.companyId,
            action: "JOB_SCHEDULED",
            entityType: "RenderingJob",
            entityId: job.id,
            metadata: {
              clusterCode: feasibility.selectedClusterCode,
              reservationCount: reservations.length,
              queuePosition: myPosition,
              simulated: true,
            },
          },
          tx
        );

        const scheduledJob = await tx.renderingJob.findUnique({
          where: { id: job.id },
        });

        return {
          job: scheduledJob,
          reservations,
          feasibility,
          queuePosition: myPosition,
        };
      })
    );
  },

  async listGlobalQueue(clock: IClock = systemClock) {
    await ensureSqliteHardened();
    const now = clock.now();
    const jobs = await prisma.renderingJob.findMany({
      where: { status: { in: ["RENDERING", "SCHEDULED", "QUEUED", "PAUSED"] } },
      include: {
        company: { select: { id: true, name: true, defaultCurrency: true } },
        reservations: {
          where: { status: { in: ["CONFIRMED", "ACTIVE"] } },
          select: { id: true, gpuResourceId: true, windowStartAt: true, windowEndAt: true },
        },
      },
      orderBy: [{ queuePosition: "asc" }, { createdAt: "asc" }],
    });

    return jobs.map((j) => ({
      ...j,
      priorityScore: computeQueuePriorityScore({
        lane: j.lane as ServiceLane,
        createdAt: j.createdAt,
        promisedDeliveryAt: j.promisedDeliveryAt,
        now,
      }),
      isSimulated: true as const,
    }));
  },
};
