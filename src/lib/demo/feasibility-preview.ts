import type { FeasibilityPreviewResult, ServiceLane } from "@/types/rendersure";

export interface FeasibilityPreviewInput {
  estimatedGpuMinutes: number;
  requestedHours: number;
  lane: ServiceLane;
  availableNodes: number;
  utilizationPct: number;
}

const LANE_CAPS: Record<ServiceLane, { maxNodes: number; speedMult: number; bufferMin: number }> = {
  STANDARD: { maxNodes: 4, speedMult: 1.0, bufferMin: 15 },
  PRIORITY: { maxNodes: 8, speedMult: 1.15, bufferMin: 10 },
  RUSH: { maxNodes: 16, speedMult: 1.3, bufferMin: 5 },
};

/**
 * Local demonstration logic for the Deadline Guarantee Engine.
 * Clearly labeled in UI as a preview — never issues real commitments.
 */
export function evaluateFeasibilityPreview(
  input: FeasibilityPreviewInput
): FeasibilityPreviewResult {
  const gpuMinutes = Math.max(10, input.estimatedGpuMinutes);
  const requestedMinutes = Math.max(30, input.requestedHours * 60);
  const laneCfg = LANE_CAPS[input.lane];

  const effectiveAvail = Math.max(
    1,
    Math.min(laneCfg.maxNodes, Math.max(1, input.availableNodes))
  );

  // Simulated queue wait scales with cluster utilization & inverse lane priority
  const baseWait =
    input.utilizationPct > 85 ? 42 : input.utilizationPct > 70 ? 22 : 6;
  const queueWaitMinutes =
    input.lane === "RUSH"
      ? Math.round(baseWait * 0.25)
      : input.lane === "PRIORITY"
        ? Math.round(baseWait * 0.6)
        : baseWait;

  const renderWallMinutes = Math.ceil(
    gpuMinutes / (effectiveAvail * laneCfg.speedMult)
  );
  const setupMinutes = 2;
  const totalMinutes =
    queueWaitMinutes + setupMinutes + renderWallMinutes + laneCfg.bufferMin;
  const earliestHours = Math.round((totalMinutes / 60) * 10) / 10;

  if (totalMinutes <= requestedMinutes) {
    return {
      verdict: "FEASIBLE",
      requestedHours: input.requestedHours,
      earliestHours,
      recommendedLane: input.lane,
      estimatedGpuMinutes: gpuMinutes,
      parallelNodes: effectiveAvail,
      queueWaitMinutes,
      renderWallMinutes,
      safetyBufferMinutes: laneCfg.bufferMin,
      explanation: `Feasible in ${input.lane} lane. Projected wall-clock completion is ${earliestHours}h across ${effectiveAvail} simulated GPU nodes (including ${queueWaitMinutes}m queue wait and ${laneCfg.bufferMin}m SLA safety buffer), leaving ${Math.max(0, Math.round(requestedMinutes - totalMinutes))}m headroom before your ${input.requestedHours}h target.`,
      alternativeSummary: "Selected lane satisfies your deadline preview.",
    };
  }

  // Check if RUSH lane makes the requested deadline feasible
  const rushCfg = LANE_CAPS.RUSH;
  const rushNodes = Math.max(1, Math.min(rushCfg.maxNodes, Math.max(effectiveAvail, 10)));
  const rushWait = Math.round(baseWait * 0.25);
  const rushRender = Math.ceil(gpuMinutes / (rushNodes * rushCfg.speedMult));
  const rushTotal = rushWait + setupMinutes + rushRender + rushCfg.bufferMin;
  const rushHours = Math.round((rushTotal / 60) * 10) / 10;

  if (input.lane !== "RUSH" && rushTotal <= requestedMinutes) {
    return {
      verdict: "FEASIBLE_WITH_PRIORITY",
      requestedHours: input.requestedHours,
      earliestHours,
      recommendedLane: "RUSH",
      estimatedGpuMinutes: gpuMinutes,
      parallelNodes: effectiveAvail,
      queueWaitMinutes,
      renderWallMinutes,
      safetyBufferMinutes: laneCfg.bufferMin,
      explanation: `${input.lane} lane projects ${earliestHours}h completion, exceeding your ${input.requestedHours}h target by ${Math.round(totalMinutes - requestedMinutes)}m due to ${effectiveAvail}-node concurrency limits.`,
      alternativeSummary: `Switching to RUSH lane allocates up to ${rushNodes} nodes and projects ${rushHours}h completion (feasible within ${input.requestedHours}h).`,
    };
  }

  return {
    verdict: "NOT_FEASIBLE",
    requestedHours: input.requestedHours,
    earliestHours: Math.min(earliestHours, rushHours),
    recommendedLane: "RUSH",
    estimatedGpuMinutes: gpuMinutes,
    parallelNodes: rushNodes,
    queueWaitMinutes: rushWait,
    renderWallMinutes: rushRender,
    safetyBufferMinutes: rushCfg.bufferMin,
    explanation: `Impossible deadline rejected: ${gpuMinutes.toLocaleString("en-US")} GPU-minutes requires at least ${Math.min(earliestHours, rushHours)}h even on maximum ${rushNodes}-node RUSH allocation.`,
    alternativeSummary: `Earliest physically achievable delivery preview is ${Math.min(earliestHours, rushHours)}h on RUSH, or ${earliestHours}h on ${input.lane}.`,
  };
}
