import type {
  PricingQuotePreview,
  QuoteLineItemPreview,
  RenderEngine,
  ServiceLane,
} from "@/types/rendersure";

export interface PricingPreviewInput {
  totalFrames: number;
  resolutionWidth: number;
  resolutionHeight: number;
  samplesPerFrame: number;
  engine: RenderEngine;
  lane: ServiceLane;
  utilizationPct: number;
  requestedHours?: number;
}

const ENGINE_FACTORS: Record<RenderEngine, number> = {
  CYCLES: 1.0,
  ARNOLD: 1.15,
  REDSHIFT: 0.9,
  UNREAL: 0.65,
};

const LANE_MULTIPLIERS: Record<ServiceLane, number> = {
  STANDARD: 1.0,
  PRIORITY: 1.35,
  RUSH: 1.85,
};

const RESERVATION_RATES: Record<ServiceLane, number> = {
  STANDARD: 0.03,
  PRIORITY: 0.05,
  RUSH: 0.07,
};

const BASE_RATE_MINOR = 18; // $0.18 per GPU-minute (illustrative)
const INFRA_COST_FLOOR_MINOR = 11; // $0.11 per GPU-minute
const MIN_MARGIN = 0.18;

/**
 * Deterministic preview implementation matching docs/PRICING_ENGINE.md.
 * Clearly labeled in UI as illustrative/preview data until Phase 4 backend wiring.
 */
export function calculatePricingPreview(input: PricingPreviewInput): PricingQuotePreview {
  const frames = Math.max(1, Math.min(100000, Math.round(input.totalFrames)));
  const width = Math.max(640, input.resolutionWidth);
  const height = Math.max(360, input.resolutionHeight);
  const samples = Math.max(16, input.samplesPerFrame);
  const utilization = Math.max(0, Math.min(1, input.utilizationPct / 100));

  const pixelRatio = (width * height) / (1920 * 1080);
  const sampleRatio = Math.pow(samples / 128, 0.85);
  const engineFactor = ENGINE_FACTORS[input.engine] ?? 1.0;

  const rawGpuMinutes = frames * 0.45 * pixelRatio * sampleRatio * engineFactor;
  const estimatedGpuMinutes = Math.max(10, Math.ceil(rawGpuMinutes));

  const baseComputeMinor = estimatedGpuMinutes * BASE_RATE_MINOR;

  const complexityExcess = Math.max(0, pixelRatio * sampleRatio - 1.0);
  const complexityMinor = Math.round(
    baseComputeMinor * Math.min(0.35, complexityExcess * 0.12)
  );

  let surgeRate = 0;
  if (utilization > 0.85) {
    surgeRate = 0.2 + (utilization - 0.85) * 2.0;
  } else if (utilization > 0.6) {
    surgeRate = (utilization - 0.6) * 0.8;
  }
  const utilizationSurgeMinor = Math.round(baseComputeMinor * surgeRate);

  const laneDelta = LANE_MULTIPLIERS[input.lane] - 1.0;
  const estHours = estimatedGpuMinutes / 60;
  const tightSlackBonus =
    input.requestedHours && estHours > 0 && input.requestedHours / estHours < 1.5
      ? 0.1
      : 0;
  const laneUrgencyMinor = Math.round(baseComputeMinor * (laneDelta + tightSlackBonus));

  let reservationMinor = Math.round(
    (baseComputeMinor + complexityMinor) * RESERVATION_RATES[input.lane]
  );

  const infraCostFloorMinor = estimatedGpuMinutes * INFRA_COST_FLOOR_MINOR;
  const minRequiredTotal = Math.ceil(infraCostFloorMinor / (1 - MIN_MARGIN));

  const preliminaryTotal =
    baseComputeMinor +
    complexityMinor +
    utilizationSurgeMinor +
    laneUrgencyMinor +
    reservationMinor;

  if (preliminaryTotal < minRequiredTotal) {
    reservationMinor += minRequiredTotal - preliminaryTotal;
  }

  const lineItems: QuoteLineItemPreview[] = [
    {
      code: "BASE_COMPUTE",
      label: "Base GPU Compute",
      description: `${estimatedGpuMinutes.toLocaleString("en-US")} est. GPU-min × $0.18/min`,
      amountMinor: baseComputeMinor,
    },
    {
      code: "COMPLEXITY_SURCHARGE",
      label: "Resolution & Sample Complexity",
      description: `${width}×${height} @ ${samples} samples (${input.engine})`,
      amountMinor: complexityMinor,
    },
    {
      code: "UTILIZATION_SURGE",
      label: "Cluster Load Factor",
      description: `${Math.round(utilization * 100)}% simulated utilization (${surgeRate === 0 ? "no surge" : `+${Math.round(surgeRate * 100)}%`})`,
      amountMinor: utilizationSurgeMinor,
    },
    {
      code: "LANE_URGENCY",
      label: `${input.lane} Lane Priority`,
      description: `${LANE_MULTIPLIERS[input.lane].toFixed(2)}x lane guarantee multiplier`,
      amountMinor: laneUrgencyMinor,
    },
    {
      code: "CAPACITY_RESERVATION",
      label: "Capacity Reservation Lock",
      description: "Non-preemptible GPU slot allocation & SLA buffer",
      amountMinor: reservationMinor,
    },
  ];

  const totalMinor = lineItems.reduce((sum, item) => sum + item.amountMinor, 0);
  const marginPct =
    totalMinor > 0
      ? Math.round(((totalMinor - infraCostFloorMinor) / totalMinor) * 1000) / 10
      : 0;

  return {
    estimatedGpuMinutes,
    lane: input.lane,
    utilizationPct: Math.round(utilization * 100),
    lineItems,
    infraCostFloorMinor,
    marginPct,
    totalMinor,
    currency: "USD",
  };
}
