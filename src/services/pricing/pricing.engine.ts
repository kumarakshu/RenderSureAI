import { AppError } from "@/lib/errors";
import { systemClock, type IClock } from "@/lib/clock";
import type { RenderEngine, ServiceLane } from "@/types/rendersure";

export type SupportedCurrency = "USD" | "EUR" | "GBP";

export interface PricingEngineInput {
  engine: RenderEngine;
  resolutionWidth: number;
  resolutionHeight: number;
  totalFrames: number;
  samplesPerFrame: number;
  complexityScore?: number;
  lane: ServiceLane;
  utilizationPct: number;
  estimatedQueueWaitMinutes: number;
  estimatedRenderMinutes: number;
  requestedDeadlineAt: Date;
  gpuTierVramGb?: number;
  currency?: SupportedCurrency;
  baseRateMinorUsd?: number;
  minMarginPct?: number;
  clock?: IClock;
}

export interface PricingLineItemOutput {
  code:
    | "BASE_COMPUTE"
    | "COMPLEXITY_SURCHARGE"
    | "UTILIZATION_SURGE"
    | "LANE_URGENCY"
    | "CAPACITY_RESERVATION";
  label: string;
  description: string;
  quantity: number;
  unit: string;
  unitPriceMinor: number;
  amountMinor: number;
  sortOrder: number;
}

export interface PricingEngineOutput {
  pricingFormulaVersion: string;
  lane: ServiceLane;
  currency: SupportedCurrency;
  estimatedGpuMinutes: number;
  estimatedDurationMinutes: number;
  estimatedQueueWaitMinutes: number;
  estimatedRenderMinutes: number;
  requiredVramGb: number;
  utilizationPct: number;
  lineItems: PricingLineItemOutput[];
  baseComputeMinor: number;
  queueAndPriorityAdjustmentMinor: number;
  resourceAdjustmentMinor: number;
  infraCostMinor: number;
  marginMinor: number;
  marginPct: number;
  subtotalMinor: number;
  taxMinor: number;
  totalMinor: number;
  expiresAt: Date;
  laneExplanation: string;
}

const ENGINE_MULTIPLIERS: Record<RenderEngine, number> = {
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

// Conservative static FX table for zero-budget deterministic offline operation
const CURRENCY_FX_FROM_USD: Record<SupportedCurrency, number> = {
  USD: 1.0,
  EUR: 0.92,
  GBP: 0.79,
};

const VALID_GPU_VRAM_TIERS = new Set([24, 48, 80]);

// Documented defaults from docs/PRICING_ENGINE.md
const DEFAULT_BASE_RATE_MINOR_USD = 18;
const INFRA_COST_MINOR_PER_MIN_USD = 11;
const DEFAULT_MIN_MARGIN_PCT = 18;
const QUOTE_TTL_MINUTES = 15;

export function deriveRequiredVramGb(
  resolutionWidth: number,
  resolutionHeight: number,
  requestedVramGb?: number
): number {
  if (requestedVramGb !== undefined) {
    if (!VALID_GPU_VRAM_TIERS.has(requestedVramGb)) {
      throw new AppError(
        `Invalid GPU VRAM tier (${requestedVramGb}GB). Supported tiers: 24GB, 48GB, 80GB.`,
        400,
        "INVALID_GPU_RESOURCE"
      );
    }
    return requestedVramGb;
  }
  const pixels = resolutionWidth * resolutionHeight;
  if (pixels >= 7680 * 4320) return 80;
  if (pixels >= 3840 * 2160) return 48;
  return 24;
}

export function estimateComputeRequirement(params: {
  engine: RenderEngine;
  resolutionWidth: number;
  resolutionHeight: number;
  totalFrames: number;
  samplesPerFrame: number;
  complexityScore?: number;
}): {
  estimatedGpuMinutes: number;
  pixelRatio: number;
  sampleRatio: number;
  complexityScore: number;
} {
  const {
    engine,
    resolutionWidth,
    resolutionHeight,
    totalFrames,
    samplesPerFrame,
  } = params;
  const complexityScore = params.complexityScore ?? 1.0;

  if (!Number.isInteger(totalFrames) || totalFrames < 1 || totalFrames > 100000) {
    throw new AppError("totalFrames must be an integer between 1 and 100,000.", 400, "INVALID_WORKLOAD");
  }
  if (!Number.isInteger(resolutionWidth) || resolutionWidth < 320 || resolutionWidth > 15360) {
    throw new AppError("resolutionWidth must be between 320 and 15,360.", 400, "INVALID_WORKLOAD");
  }
  if (!Number.isInteger(resolutionHeight) || resolutionHeight < 240 || resolutionHeight > 8640) {
    throw new AppError("resolutionHeight must be between 240 and 8,640.", 400, "INVALID_WORKLOAD");
  }
  if (!Number.isInteger(samplesPerFrame) || samplesPerFrame < 16 || samplesPerFrame > 8192) {
    throw new AppError("samplesPerFrame must be between 16 and 8,192.", 400, "INVALID_WORKLOAD");
  }
  if (complexityScore < 0.5 || complexityScore > 3.0) {
    throw new AppError("complexityScore must be between 0.5 and 3.0.", 400, "INVALID_WORKLOAD");
  }

  const engineFactor = ENGINE_MULTIPLIERS[engine];
  if (!engineFactor) {
    throw new AppError(`Unsupported render engine: ${engine}.`, 400, "INVALID_WORKLOAD");
  }

  const pixelRatio = (resolutionWidth * resolutionHeight) / (1920 * 1080);
  const sampleRatio = Math.pow(samplesPerFrame / 128, 0.85);
  const rawMinutes =
    totalFrames * 0.45 * pixelRatio * sampleRatio * engineFactor * complexityScore;
  const estimatedGpuMinutes = Math.max(10, Math.ceil(rawMinutes));

  return {
    estimatedGpuMinutes,
    pixelRatio,
    sampleRatio,
    complexityScore,
  };
}

export const PricingEngine = {
  calculate(input: PricingEngineInput): PricingEngineOutput {
    const clock = input.clock ?? systemClock;
    const now = clock.now();
    const currency: SupportedCurrency = input.currency ?? "USD";
    const fxRate = CURRENCY_FX_FROM_USD[currency];
    if (!fxRate) {
      throw new AppError(`Unsupported currency: ${currency}.`, 400, "INVALID_CURRENCY");
    }

    const requiredVramGb = deriveRequiredVramGb(
      input.resolutionWidth,
      input.resolutionHeight,
      input.gpuTierVramGb
    );

    const compute = estimateComputeRequirement({
      engine: input.engine,
      resolutionWidth: input.resolutionWidth,
      resolutionHeight: input.resolutionHeight,
      totalFrames: input.totalFrames,
      samplesPerFrame: input.samplesPerFrame,
      complexityScore: input.complexityScore,
    });

    const baseRateUsd = input.baseRateMinorUsd ?? DEFAULT_BASE_RATE_MINOR_USD;
    const minMarginPct = input.minMarginPct ?? DEFAULT_MIN_MARGIN_PCT;
    const utilization = Math.max(0, Math.min(1, input.utilizationPct / 100));

    // Convert base rate deterministically into target currency minor units
    const baseUnitMinor = Math.max(1, Math.round(baseRateUsd * fxRate));
    const baseComputeMinor = compute.estimatedGpuMinutes * baseUnitMinor;

    // Resource/complexity adjustment (accounts for high-res, sample depth, and 80GB H100 tier)
    const vramTierPremium = requiredVramGb >= 80 ? 0.15 : requiredVramGb >= 48 ? 0.05 : 0;
    const complexityExcess = Math.max(0, compute.pixelRatio * compute.sampleRatio - 1.0);
    const complexityRate = Math.min(0.35, complexityExcess * 0.12 + vramTierPremium);
    const complexityMinor = Math.round(baseComputeMinor * complexityRate);

    // Cluster utilization surge piecewise curve (0% <= 60%, +20% up to 85%, +50% at 100%)
    let surgeRate = 0;
    if (utilization > 0.85) {
      surgeRate = 0.2 + (utilization - 0.85) * 2.0;
    } else if (utilization > 0.6) {
      surgeRate = (utilization - 0.6) * 0.8;
    }
    const utilizationSurgeMinor = Math.round(baseComputeMinor * surgeRate);

    // Lane multiplier + tight deadline urgency premium
    const laneMult = LANE_MULTIPLIERS[input.lane];
    const laneDelta = laneMult - 1.0;
    const availableWindowMin = Math.max(
      1,
      (input.requestedDeadlineAt.getTime() - now.getTime()) / 60000
    );
    const estimatedDurationMinutes = Math.max(
      1,
      input.estimatedQueueWaitMinutes + input.estimatedRenderMinutes
    );
    const slackRatio = availableWindowMin / estimatedDurationMinutes;
    const deadlineUrgencyRate = slackRatio < 1.5 ? 0.15 : 0;
    const laneUrgencyMinor = Math.round(
      baseComputeMinor * (laneDelta + deadlineUrgencyRate)
    );

    // Non-preemptible capacity reservation lock fee
    let reservationMinor = Math.round(
      (baseComputeMinor + complexityMinor) * RESERVATION_RATES[input.lane]
    );

    // Enforce 18% minimum gross margin floor
    const infraUnitMinor = Math.max(1, Math.round(INFRA_COST_MINOR_PER_MIN_USD * fxRate));
    const infraCostMinor = compute.estimatedGpuMinutes * infraUnitMinor;
    const minTotalForMargin = Math.ceil(infraCostMinor / (1 - minMarginPct / 100));

    const preliminaryTotal =
      baseComputeMinor +
      complexityMinor +
      utilizationSurgeMinor +
      laneUrgencyMinor +
      reservationMinor;

    if (preliminaryTotal < minTotalForMargin) {
      reservationMinor += minTotalForMargin - preliminaryTotal;
    }

    const lineItems: PricingLineItemOutput[] = [
      {
        code: "BASE_COMPUTE",
        label: "Base GPU Compute",
        description: `${compute.estimatedGpuMinutes} est. GPU-min × ${baseUnitMinor} minor units/min`,
        quantity: compute.estimatedGpuMinutes,
        unit: "gpu_minute",
        unitPriceMinor: baseUnitMinor,
        amountMinor: baseComputeMinor,
        sortOrder: 1,
      },
      {
        code: "COMPLEXITY_SURCHARGE",
        label: "Resource & Complexity Adjustment",
        description: `${input.resolutionWidth}×${input.resolutionHeight} @ ${input.samplesPerFrame} spp (${requiredVramGb}GB VRAM tier)`,
        quantity: 1,
        unit: "job",
        unitPriceMinor: complexityMinor,
        amountMinor: complexityMinor,
        sortOrder: 2,
      },
      {
        code: "UTILIZATION_SURGE",
        label: "Cluster Load & Queue Factor",
        description: `${Math.round(utilization * 100)}% simulated utilization, ${input.estimatedQueueWaitMinutes}m est. queue wait`,
        quantity: 1,
        unit: "job",
        unitPriceMinor: utilizationSurgeMinor,
        amountMinor: utilizationSurgeMinor,
        sortOrder: 3,
      },
      {
        code: "LANE_URGENCY",
        label: `${input.lane} Lane Priority`,
        description: `${laneMult.toFixed(2)}x lane guarantee multiplier${deadlineUrgencyRate > 0 ? " + tight deadline urgency (+15%)" : ""}`,
        quantity: 1,
        unit: "lane",
        unitPriceMinor: laneUrgencyMinor,
        amountMinor: laneUrgencyMinor,
        sortOrder: 4,
      },
      {
        code: "CAPACITY_RESERVATION",
        label: "Capacity Reservation Lock",
        description: `Non-preemptible slot lock & ${minMarginPct}% margin guardrail`,
        quantity: 1,
        unit: "lock",
        unitPriceMinor: reservationMinor,
        amountMinor: reservationMinor,
        sortOrder: 5,
      },
    ];

    const subtotalMinor = lineItems.reduce((sum, item) => sum + item.amountMinor, 0);
    const taxMinor = 0; // Per docs/PRICING_ENGINE.md: no tax rules apply in local Phase 4 engine
    const totalMinor = subtotalMinor + taxMinor;
    const marginMinor = Math.max(0, totalMinor - infraCostMinor);
    const marginPct =
      totalMinor > 0 ? Math.round((marginMinor / totalMinor) * 1000) / 10 : 0;

    const queueAndPriorityAdjustmentMinor = utilizationSurgeMinor + laneUrgencyMinor;
    const resourceAdjustmentMinor = complexityMinor + reservationMinor;
    const expiresAt = new Date(now.getTime() + QUOTE_TTL_MINUTES * 60 * 1000);

    const laneExplanation =
      input.lane === "STANDARD"
        ? "STANDARD applies 1.00x base pricing with up to 4 parallel GPUs and a 30-minute SLA grace buffer."
        : input.lane === "PRIORITY"
          ? "PRIORITY applies a 1.35x multiplier for preemptive queue placement (up to 8 GPUs) and a tighter 15-minute SLA buffer."
          : "RUSH applies a 1.85x multiplier for highest queue priority (up to 16 GPUs) and a strict 5-minute SLA buffer.";

    return {
      pricingFormulaVersion: "v1.0",
      lane: input.lane,
      currency,
      estimatedGpuMinutes: compute.estimatedGpuMinutes,
      estimatedDurationMinutes,
      estimatedQueueWaitMinutes: input.estimatedQueueWaitMinutes,
      estimatedRenderMinutes: input.estimatedRenderMinutes,
      requiredVramGb,
      utilizationPct: Math.round(utilization * 100),
      lineItems,
      baseComputeMinor,
      queueAndPriorityAdjustmentMinor,
      resourceAdjustmentMinor,
      infraCostMinor,
      marginMinor,
      marginPct,
      subtotalMinor,
      taxMinor,
      totalMinor,
      expiresAt,
      laneExplanation,
    };
  },
};
