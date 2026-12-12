import type { Prisma } from "@prisma/client";
import { ensureSqliteHardened, prisma } from "@/lib/db";
import { withSqliteRetry } from "@/lib/db-retry";
import { ConflictError } from "@/lib/errors";
import { systemClock, type IClock } from "@/lib/clock";

export interface ReserveCapacityInput {
  jobId: string;
  quoteId: string;
  companyId: string;
  gpuResourceIds: string[];
  windowStartAt: Date;
  windowEndAt: Date;
  status?: "HELD" | "CONFIRMED";
}

export const CapacityReservationService = {
  /**
   * Atomically reserves GPU nodes for [windowStartAt, windowEndAt) inside an interactive transaction.
   * Prevents double-booking and negative capacity under concurrent requests.
   */
  async reserveAtomically(
    input: ReserveCapacityInput,
    txClient?: Prisma.TransactionClient,
    clock: IClock = systemClock
  ) {
    if (input.gpuResourceIds.length === 0) {
      throw new ConflictError("At least one simulated GPU node must be selected for reservation.");
    }
    if (input.windowEndAt <= input.windowStartAt) {
      throw new ConflictError("Reservation windowEndAt must be after windowStartAt.");
    }

    const reservedMinutes = Math.max(
      1,
      Math.ceil((input.windowEndAt.getTime() - input.windowStartAt.getTime()) / 60000)
    );
    const status = input.status ?? "CONFIRMED";

    const executeInTx = async (tx: Prisma.TransactionClient) => {
      const now = clock.now();

      for (const gpuResourceId of input.gpuResourceIds) {
        const node = await tx.gPUResource.findUnique({
          where: { id: gpuResourceId },
          include: { cluster: { select: { healthStatus: true } } },
        });
        if (
          !node ||
          ["MAINTENANCE", "OFFLINE"].includes(node.status) ||
          ["MAINTENANCE", "OFFLINE"].includes(node.cluster.healthStatus)
        ) {
          throw new ConflictError(
            `Simulated GPU node ${gpuResourceId} is no longer available for reservation.`
          );
        }

        const overlappingCount = await tx.capacityReservation.count({
          where: {
            gpuResourceId,
            status: { in: ["HELD", "CONFIRMED", "ACTIVE"] },
            windowStartAt: { lt: input.windowEndAt },
            windowEndAt: { gt: input.windowStartAt },
          },
        });

        if (overlappingCount > 0) {
          throw new ConflictError(
            `Capacity conflict detected on node ${node.nodeCode}: overlapping reservation already exists.`
          );
        }
      }

      const created = [];
      for (const gpuResourceId of input.gpuResourceIds) {
        const reservation = await tx.capacityReservation.create({
          data: {
            jobId: input.jobId,
            quoteId: input.quoteId,
            gpuResourceId,
            companyId: input.companyId,
            status,
            windowStartAt: input.windowStartAt,
            windowEndAt: input.windowEndAt,
            reservedMinutes,
          },
        });
        created.push(reservation);

        // If the window begins immediately (or within 2 minutes) and node is AVAILABLE, mark RESERVED
        if (input.windowStartAt.getTime() <= now.getTime() + 2 * 60 * 1000) {
          await tx.gPUResource.updateMany({
            where: {
              id: gpuResourceId,
              status: "AVAILABLE",
            },
            data: {
              status: "RESERVED",
              currentJobId: input.jobId,
              simulatedLoadPct: 15,
              simulatedTempC: 44,
            },
          });
        }
      }

      return created;
    };

    if (txClient) {
      return executeInTx(txClient);
    }

    await ensureSqliteHardened();
    return withSqliteRetry(() => prisma.$transaction(executeInTx));
  },

  /**
   * Releases all active/held/confirmed reservations for a job and restores GPU nodes to AVAILABLE.
   */
  async releaseForJob(
    jobId: string,
    releaseStatus: "RELEASED" | "CANCELLED" | "EXPIRED" = "RELEASED",
    txClient?: Prisma.TransactionClient,
    clock: IClock = systemClock
  ) {
    const execute = async (tx: Prisma.TransactionClient) => {
      const now = clock.now();
      const activeReservations = await tx.capacityReservation.findMany({
        where: {
          jobId,
          status: { in: ["HELD", "CONFIRMED", "ACTIVE"] },
        },
        select: { id: true, gpuResourceId: true },
      });

      if (activeReservations.length === 0) {
        return { releasedCount: 0 };
      }

      const resIds = activeReservations.map((r) => r.id);
      const nodeIds = activeReservations.map((r) => r.gpuResourceId);

      await tx.capacityReservation.updateMany({
        where: { id: { in: resIds } },
        data: {
          status: releaseStatus,
          releasedAt: now,
        },
      });

      // Only release nodes whose currentJobId matches this job (never clobber another job!)
      await tx.gPUResource.updateMany({
        where: {
          id: { in: nodeIds },
          currentJobId: jobId,
          status: { in: ["RESERVED", "ACTIVE_RENDER"] },
        },
        data: {
          status: "AVAILABLE",
          currentJobId: null,
          simulatedLoadPct: 0,
          simulatedTempC: 38,
        },
      });

      return { releasedCount: resIds.length };
    };

    if (txClient) {
      return execute(txClient);
    }

    await ensureSqliteHardened();
    return withSqliteRetry(() => prisma.$transaction(execute));
  },

  async listActiveWindows(gpuResourceIds: string[], after: Date) {
    await ensureSqliteHardened();
    return prisma.capacityReservation.findMany({
      where: {
        gpuResourceId: { in: gpuResourceIds },
        status: { in: ["HELD", "CONFIRMED", "ACTIVE"] },
        windowEndAt: { gt: after },
      },
      orderBy: { windowStartAt: "asc" },
    });
  },
};
