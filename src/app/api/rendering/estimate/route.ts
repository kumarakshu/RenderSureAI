import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requireAuthenticatedUser } from "@/lib/auth/server-auth";
import { prisma } from "@/lib/db";
import {
  deriveRequiredVramGb,
  estimateComputeRequirement,
  PricingEngine,
  type SupportedCurrency,
} from "@/services/pricing/pricing.engine";
import { DeadlineGuaranteeService } from "@/services/scheduling/deadline-guarantee.service";
import { estimateWorkloadSchema } from "@/validators/phase4";

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuthenticatedUser();
    const body = await req.json();
    const parsed = estimateWorkloadSchema.parse(body);

    const requestedDeadlineAt = new Date(parsed.requestedDeadlineAt);
    const requiredVramGb = deriveRequiredVramGb(
      parsed.resolutionWidth,
      parsed.resolutionHeight,
      parsed.gpuTierVramGb
    );

    const compute = estimateComputeRequirement({
      engine: parsed.engine,
      resolutionWidth: parsed.resolutionWidth,
      resolutionHeight: parsed.resolutionHeight,
      totalFrames: parsed.totalFrames,
      samplesPerFrame: parsed.samplesPerFrame,
      complexityScore: parsed.complexityScore,
    });

    const feasibility = await DeadlineGuaranteeService.evaluate({
      estimatedGpuMinutes: compute.estimatedGpuMinutes,
      totalFrames: parsed.totalFrames,
      lane: parsed.lane,
      requiredVramGb,
      requestedDeadlineAt,
    });

    const settingsRows = await prisma.systemSetting.findMany({
      where: { key: { in: ["pricing.base_rate_minor", "pricing.min_margin_pct"] } },
    });
    let baseRateMinorUsd = 18;
    let minMarginPct = 18;
    for (const r of settingsRows) {
      try {
        const val = JSON.parse(r.valueJson);
        if (r.key === "pricing.base_rate_minor" && typeof val === "number") baseRateMinorUsd = val;
        if (r.key === "pricing.min_margin_pct" && typeof val === "number") minMarginPct = val;
      } catch {
        // default
      }
    }

    const pricing = PricingEngine.calculate({
      engine: parsed.engine,
      resolutionWidth: parsed.resolutionWidth,
      resolutionHeight: parsed.resolutionHeight,
      totalFrames: parsed.totalFrames,
      samplesPerFrame: parsed.samplesPerFrame,
      complexityScore: parsed.complexityScore,
      lane: parsed.lane,
      utilizationPct: feasibility.utilizationPct,
      estimatedQueueWaitMinutes: feasibility.estimatedQueueWaitMinutes,
      estimatedRenderMinutes: feasibility.estimatedRenderMinutes,
      requestedDeadlineAt,
      gpuTierVramGb: parsed.gpuTierVramGb,
      currency: (actor.companyCurrency as SupportedCurrency) ?? "USD",
      baseRateMinorUsd,
      minMarginPct,
    });

    return NextResponse.json({
      simulated: true,
      feasibility,
      pricing,
    });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
