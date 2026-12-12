import { systemClock, type IClock } from "@/lib/clock";
import { GPUResourceService } from "@/services/gpu/gpu-resource.service";
import { CapacityReservationService } from "@/services/gpu/capacity-reservation.service";
import { GPUCapacityService } from "@/services/gpu/gpu-capacity.service";
import type { ServiceLane } from "@/types/rendersure";

export type FeasibilityStatus = "FEASIBLE" | "AT_RISK" | "INFEASIBLE";

export interface DeadlineEvaluationInput {
  estimatedGpuMinutes: number;
  totalFrames: number;
  lane: ServiceLane;
  requiredVramGb: number;
  requestedDeadlineAt: Date;
  clusterCode?: string;
  clock?: IClock;
}

export interface DeadlineEvaluationResult {
  status: FeasibilityStatus;
  isFeasible: boolean;
  lane: ServiceLane;
  requestedDeadlineAt: Date;
  estimatedQueueWaitMinutes: number;
  estimatedRenderMinutes: number;
  safetyBufferMinutes: number;
  estimatedCompletionAt: Date;
  slackMinutes: number;
  utilizationPct: number;
  selectedClusterCode: string | null;
  selectedGpuResourceIds: string[];
  recommendedLane: ServiceLane | null;
  earliestFeasibleAt: Date | null;
  explanation: string;
}

const LANE_CONFIG: Record<
  ServiceLane,
  { maxNodes: number; bufferMinutes: number }
> = {
  STANDARD: { maxNodes: 4, bufferMinutes: 15 },
  PRIORITY: { maxNodes: 8, bufferMinutes: 10 },
  RUSH: { maxNodes: 16, bufferMinutes: 5 },
};

const SETUP_OVERHEAD_MINUTES = 2;

export const DeadlineGuaranteeService = {
  async evaluate(input: DeadlineEvaluationInput): Promise<DeadlineEvaluationResult> {
    const clock = input.clock ?? systemClock;
    const now = clock.now();
    const laneCfg = LANE_CONFIG[input.lane];
    const requestedMs = input.requestedDeadlineAt.getTime();

    if (requestedMs <= now.getTime()) {
      return {
        status: "INFEASIBLE",
        isFeasible: false,
        lane: input.lane,
        requestedDeadlineAt: input.requestedDeadlineAt,
        estimatedQueueWaitMinutes: 0,
        estimatedRenderMinutes: 0,
        safetyBufferMinutes: laneCfg.bufferMinutes,
        estimatedCompletionAt: now,
        slackMinutes: Math.round((requestedMs - now.getTime()) / 60000),
        utilizationPct: 0,
        selectedClusterCode: null,
        selectedGpuResourceIds: [],
        recommendedLane: null,
        earliestFeasibleAt: null,
        explanation: "Requested deadline is in the past. Please choose a future delivery timestamp.",
      };
    }

    const capacitySummary = await GPUCapacityService.getCapacitySummary();
    const nodes = await GPUResourceService.listEligibleNodes({
      lane: input.lane,
      minVramGb: input.requiredVramGb,
      clusterCode: input.clusterCode,
    });

    if (nodes.length === 0) {
      return {
        status: "INFEASIBLE",
        isFeasible: false,
        lane: input.lane,
        requestedDeadlineAt: input.requestedDeadlineAt,
        estimatedQueueWaitMinutes: 0,
        estimatedRenderMinutes: 0,
        safetyBufferMinutes: laneCfg.bufferMinutes,
        estimatedCompletionAt: now,
        slackMinutes: -1,
        utilizationPct: capacitySummary.utilizationPct,
        selectedClusterCode: null,
        selectedGpuResourceIds: [],
        recommendedLane: input.lane === "STANDARD" ? "PRIORITY" : input.lane === "PRIORITY" ? "RUSH" : null,
        earliestFeasibleAt: null,
        explanation: `No healthy simulated GPU cluster currently satisfies ${input.requiredVramGb}GB VRAM and ${input.lane} lane requirements.`,
      };
    }

    const activeWindows = await CapacityReservationService.listActiveWindows(
      nodes.map((n) => n.id),
      now
    );

    const nodeNextFreeMap = new Map<string, number>();
    for (const node of nodes) {
      let nextFreeMs = now.getTime();

      // Account for active reservation windows on this simulated GPU node
      for (const w of activeWindows) {
        if (w.gpuResourceId === node.id && w.windowEndAt.getTime() > nextFreeMs) {
          nextFreeMs = w.windowEndAt.getTime();
        }
      }

      // If node is marked ACTIVE_RENDER/RESERVED/DEGRADED without explicit reservation rows, apply conservative wait
      if (nextFreeMs === now.getTime()) {
        if (node.status === "ACTIVE_RENDER") nextFreeMs = now.getTime() + 25 * 60000;
        else if (node.status === "RESERVED") nextFreeMs = now.getTime() + 15 * 60000;
        else if (node.status === "DEGRADED") nextFreeMs = now.getTime() + 35 * 60000;
      }

      nodeNextFreeMap.set(node.id, nextFreeMs);
    }

    // Group candidate nodes by cluster so all selected GPUs for one job reside in the same cluster
    const byCluster = new Map<string, typeof nodes>();
    for (const n of nodes) {
      const list = byCluster.get(n.clusterCode) ?? [];
      list.push(n);
      byCluster.set(n.clusterCode, list);
    }

    interface CandidatePlan {
      clusterCode: string;
      nodeIds: string[];
      windowStartAt: Date;
      queueWaitMin: number;
      renderMin: number;
      completionAt: Date;
    }

    let bestFeasiblePlan: CandidatePlan | null = null;
    let earliestOverallPlan: CandidatePlan | null = null;

    for (const [clusterCode, clusterNodes] of byCluster.entries()) {
      const sorted = [...clusterNodes].sort(
        (a, b) => (nodeNextFreeMap.get(a.id) ?? now.getTime()) - (nodeNextFreeMap.get(b.id) ?? now.getTime())
      );

      const speedMult = sorted[0].clusterSpeedMultiplier || 1.0;
      const kMax = Math.min(laneCfg.maxNodes, input.totalFrames, sorted.length);

      for (let k = 1; k <= kMax; k++) {
        const chosen = sorted.slice(0, k);
        const startMs = Math.max(
          now.getTime(),
          ...chosen.map((n) => nodeNextFreeMap.get(n.id) ?? now.getTime())
        );
        const queueWaitMin = Math.max(0, Math.ceil((startMs - now.getTime()) / 60000));
        const renderMin = Math.max(
          1,
          Math.ceil(input.estimatedGpuMinutes / (k * speedMult))
        );
        const completionMs =
          startMs +
          (SETUP_OVERHEAD_MINUTES + renderMin + laneCfg.bufferMinutes) * 60000;

        const plan: CandidatePlan = {
          clusterCode,
          nodeIds: chosen.map((n) => n.id),
          windowStartAt: new Date(startMs),
          queueWaitMin,
          renderMin,
          completionAt: new Date(completionMs),
        };

        if (
          !earliestOverallPlan ||
          plan.completionAt.getTime() < earliestOverallPlan.completionAt.getTime()
        ) {
          earliestOverallPlan = plan;
        }

        if (completionMs <= requestedMs) {
          // Prefer smallest k (cluster efficiency) that hits the deadline, or earlier completion
          if (
            !bestFeasiblePlan ||
            plan.nodeIds.length < bestFeasiblePlan.nodeIds.length ||
            (plan.nodeIds.length === bestFeasiblePlan.nodeIds.length &&
              plan.completionAt.getTime() < bestFeasiblePlan.completionAt.getTime())
          ) {
            bestFeasiblePlan = plan;
          }
          break; // Smallest feasible k found for this cluster
        }
      }
    }

    const chosenPlan = bestFeasiblePlan ?? earliestOverallPlan;
    if (!chosenPlan) {
      throw new Error("Unexpected empty plan in DeadlineGuaranteeService.");
    }

    const slackMinutes = Math.round(
      (requestedMs - chosenPlan.completionAt.getTime()) / 60000
    );

    if (bestFeasiblePlan) {
      const isAtRisk = slackMinutes < 10;
      const status: FeasibilityStatus = isAtRisk ? "AT_RISK" : "FEASIBLE";
      return {
        status,
        isFeasible: true,
        lane: input.lane,
        requestedDeadlineAt: input.requestedDeadlineAt,
        estimatedQueueWaitMinutes: chosenPlan.queueWaitMin,
        estimatedRenderMinutes: chosenPlan.renderMin,
        safetyBufferMinutes: laneCfg.bufferMinutes,
        estimatedCompletionAt: chosenPlan.completionAt,
        slackMinutes,
        utilizationPct: capacitySummary.utilizationPct,
        selectedClusterCode: chosenPlan.clusterCode,
        selectedGpuResourceIds: chosenPlan.nodeIds,
        recommendedLane: input.lane,
        earliestFeasibleAt: chosenPlan.completionAt,
        explanation: isAtRisk
          ? `Deadline is achievable in ${input.lane} lane on ${chosenPlan.clusterCode} (${chosenPlan.nodeIds.length} simulated GPUs), but slack is tight (${slackMinutes}m remaining after ${laneCfg.bufferMinutes}m safety buffer).`
          : `Deadline guaranteed in ${input.lane} lane on ${chosenPlan.clusterCode} using ${chosenPlan.nodeIds.length} simulated GPU node(s) (${chosenPlan.queueWaitMin}m queue wait, ${chosenPlan.renderMin}m render, ${laneCfg.bufferMinutes}m SLA buffer, ${slackMinutes}m spare margin).`,
      };
    }

    // Infeasible in current lane — check if higher lane could satisfy requestedDeadlineAt
    let recommendedLane: ServiceLane | null = null;
    if (input.lane !== "RUSH" && !input.clusterCode) {
      const upgradeOrder: ServiceLane[] =
        input.lane === "STANDARD" ? ["PRIORITY", "RUSH"] : ["RUSH"];
      for (const candidateLane of upgradeOrder) {
        const upgradeEval = await this.evaluate({
          ...input,
          lane: candidateLane,
        });
        if (upgradeEval.isFeasible) {
          recommendedLane = candidateLane;
          break;
        }
      }
    }

    return {
      status: "INFEASIBLE",
      isFeasible: false,
      lane: input.lane,
      requestedDeadlineAt: input.requestedDeadlineAt,
      estimatedQueueWaitMinutes: chosenPlan.queueWaitMin,
      estimatedRenderMinutes: chosenPlan.renderMin,
      safetyBufferMinutes: laneCfg.bufferMinutes,
      estimatedCompletionAt: chosenPlan.completionAt,
      slackMinutes,
      utilizationPct: capacitySummary.utilizationPct,
      selectedClusterCode: chosenPlan.clusterCode,
      selectedGpuResourceIds: [],
      recommendedLane,
      earliestFeasibleAt: chosenPlan.completionAt,
      explanation: `Deadline rejected: ${input.estimatedGpuMinutes} GPU-min in ${input.lane} lane requires until ${chosenPlan.completionAt.toISOString()} (${Math.abs(slackMinutes)}m past requested deadline)${recommendedLane ? `. Upgrading to ${recommendedLane} lane can meet your deadline.` : "."}`,
    };
  },
};
