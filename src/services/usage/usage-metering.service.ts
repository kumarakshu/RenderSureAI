import type { Prisma } from "@prisma/client";
import { ensureSqliteHardened, prisma } from "@/lib/db";
import { requireTenantCompanyId, type AuthenticatedActor } from "@/lib/auth/rbac";

export interface RecordUsageInput {
  jobId: string;
  companyId: string;
  gpuResourceId: string;
  idempotencyKey: string;
  usageType?: "RENDER_EXECUTION" | "RETRY_COMPUTE";
  framesRendered: number;
  gpuMinutesConsumed: number;
  unitRateMinor: number;
  currency?: string;
}

export const UsageMeteringService = {
  /**
   * Idempotently records simulated GPU usage and a local UsageMeterEvent.
   * Duplicate idempotencyKey calls are ignored safely without double-billing.
   */
  async recordUsageIdempotently(
    input: RecordUsageInput,
    txClient?: Prisma.TransactionClient
  ) {
    const run = async (tx: Prisma.TransactionClient) => {
      const existing = await tx.renderingUsage.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (existing) {
        return { usage: existing, deduplicated: true };
      }

      const billableMinutes = Math.max(0, Math.round(input.gpuMinutesConsumed));
      const computedCostMinor = billableMinutes * Math.max(1, input.unitRateMinor);
      const currency = input.currency ?? "USD";

      const usage = await tx.renderingUsage.create({
        data: {
          jobId: input.jobId,
          companyId: input.companyId,
          gpuResourceId: input.gpuResourceId,
          idempotencyKey: input.idempotencyKey,
          usageType: input.usageType ?? "RENDER_EXECUTION",
          framesRendered: Math.max(0, input.framesRendered),
          gpuMinutesConsumed: Math.max(0, input.gpuMinutesConsumed),
          billableMinutes,
          unitRateMinor: input.unitRateMinor,
          computedCostMinor,
          currency,
        },
      });

      await tx.usageMeterEvent.create({
        data: {
          renderingUsageId: usage.id,
          companyId: input.companyId,
          idempotencyKey: `meter_${input.idempotencyKey}`,
          meterName: "gpu_compute_minutes",
          quantity: billableMinutes,
          mode: "OFFLINE_DEMO",
          syncStatus: "SIMULATED",
        },
      });

      await tx.renderingJob.update({
        where: { id: input.jobId },
        data: {
          actualGpuMinutes: { increment: billableMinutes },
        },
      });

      return { usage, deduplicated: false };
    };

    if (txClient) {
      return run(txClient);
    }
    await ensureSqliteHardened();
    return prisma.$transaction(run);
  },

  async getCompanyUsageSummary(actor: AuthenticatedActor) {
    await ensureSqliteHardened();
    const companyId = requireTenantCompanyId(actor);

    const [jobs, usages, meterEvents] = await Promise.all([
      prisma.renderingJob.findMany({
        where: { companyId },
        select: {
          id: true,
          jobCode: true,
          title: true,
          lane: true,
          status: true,
          estimatedGpuMinutes: true,
          actualGpuMinutes: true,
          retryCount: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.renderingUsage.findMany({
        where: { companyId },
        include: {
          job: { select: { jobCode: true, title: true, lane: true } },
          gpuResource: { select: { nodeCode: true } },
        },
        orderBy: { recordedAt: "desc" },
        take: 100,
      }),
      prisma.usageMeterEvent.findMany({
        where: { companyId },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
    ]);

    const totalEstimatedGpuMinutes = jobs.reduce(
      (sum, j) => sum + j.estimatedGpuMinutes,
      0
    );
    const totalActualSimulatedMinutes = usages.reduce(
      (sum, u) => sum + u.billableMinutes,
      0
    );
    const retryComputeMinutes = usages
      .filter((u) => u.usageType === "RETRY_COMPUTE")
      .reduce((sum, u) => sum + u.billableMinutes, 0);
    const totalSimulatedCostMinor = usages.reduce(
      (sum, u) => sum + u.computedCostMinor,
      0
    );

    return {
      isSimulated: true as const,
      totalEstimatedGpuMinutes,
      totalActualSimulatedMinutes,
      retryComputeMinutes,
      totalSimulatedCostMinor,
      currency: actor.companyCurrency,
      jobs,
      usages,
      meterEvents,
    };
  },
};
