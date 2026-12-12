import { ensureSqliteHardened, prisma } from "@/lib/db";
import { systemClock, type IClock } from "@/lib/clock";
import { LocalRenderSimulator } from "@/services/worker/local-render-simulator";
import type { TickExecutionResult } from "@/services/worker/render-executor.interface";

export const RenderWorkerService = {
  async tickJob(
    jobId: string,
    options?: { framesStep?: number; simulateFailure?: boolean; clock?: IClock }
  ): Promise<TickExecutionResult> {
    const simulator = new LocalRenderSimulator(options?.clock ?? systemClock);
    return simulator.executeTick({
      jobId,
      framesStep: options?.framesStep,
      simulateFailure: options?.simulateFailure,
    });
  },

  async processQueueTick(options?: { maxJobs?: number; clock?: IClock }) {
    await ensureSqliteHardened();
    const limit = Math.min(10, Math.max(1, options?.maxJobs ?? 5));
    const simulator = new LocalRenderSimulator(options?.clock ?? systemClock);

    const activeOrScheduled = await prisma.renderingJob.findMany({
      where: { status: { in: ["RENDERING", "SCHEDULED", "QUEUED"] } },
      orderBy: [{ queuePosition: "asc" }, { createdAt: "asc" }],
      take: limit,
      select: { id: true },
    });

    const results: TickExecutionResult[] = [];
    for (const job of activeOrScheduled) {
      try {
        const res = await simulator.executeTick({ jobId: job.id });
        results.push(res);
      } catch (err) {
        // Non-blocking per job if another worker or capacity check skipped one queued item
        console.warn("[SIMULATOR_TICK_SKIPPED]", job.id, err instanceof Error ? err.message : err);
      }
    }

    return {
      processedCount: results.length,
      simulated: true as const,
      results,
    };
  },
};
