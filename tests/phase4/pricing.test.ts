import test from "node:test";
import assert from "node:assert/strict";
import { FixedClock } from "../../src/lib/clock";
import { PricingEngine } from "../../src/services/pricing/pricing.engine";
import { estimateWorkloadSchema } from "../../src/validators/phase4";

test("PricingEngine: calculates deterministic quotes across STANDARD, PRIORITY, and RUSH lanes", () => {
  const clock = new FixedClock("2026-12-12T12:00:00.000Z");
  const deadline = new Date("2026-12-12T18:00:00.000Z");

  const common = {
    engine: "CYCLES" as const,
    resolutionWidth: 3840,
    resolutionHeight: 2160,
    totalFrames: 120,
    samplesPerFrame: 256,
    utilizationPct: 75,
    estimatedQueueWaitMinutes: 5,
    estimatedRenderMinutes: 50,
    requestedDeadlineAt: deadline,
    clock,
  };

  const std = PricingEngine.calculate({ ...common, lane: "STANDARD" });
  const pri = PricingEngine.calculate({ ...common, lane: "PRIORITY" });
  const rush = PricingEngine.calculate({ ...common, lane: "RUSH" });

  assert.ok(std.totalMinor < pri.totalMinor);
  assert.ok(pri.totalMinor < rush.totalMinor);
  assert.equal(std.estimatedGpuMinutes, pri.estimatedGpuMinutes);
  assert.equal(std.subtotalMinor, std.lineItems.reduce((s, l) => s + l.amountMinor, 0));
  assert.equal(std.taxMinor, 0);
  assert.match(pri.laneExplanation, /1\.35x/);
  assert.match(rush.laneExplanation, /1\.85x/);
});

test("PricingEngine: enforces 18% minimum margin floor and integer minor-unit rounding", () => {
  const clock = new FixedClock("2026-12-12T12:00:00.000Z");
  const quote = PricingEngine.calculate({
    engine: "UNREAL",
    resolutionWidth: 1920,
    resolutionHeight: 1080,
    totalFrames: 40,
    samplesPerFrame: 128,
    lane: "STANDARD",
    utilizationPct: 20,
    estimatedQueueWaitMinutes: 0,
    estimatedRenderMinutes: 15,
    requestedDeadlineAt: new Date("2026-12-12T20:00:00.000Z"),
    baseRateMinorUsd: 5, // artificially low base rate should trigger 18% margin floor
    minMarginPct: 18,
    currency: "EUR",
    clock,
  });

  assert.ok(Number.isInteger(quote.totalMinor));
  assert.ok(Number.isInteger(quote.marginMinor));
  assert.ok(quote.marginPct >= 18);
  assert.equal(quote.currency, "EUR");
  assert.equal(quote.totalMinor, quote.lineItems.reduce((s, l) => s + l.amountMinor, 0));
});

test("PricingEngine: rejects zero/invalid workloads and invalid GPU VRAM selections", () => {
  const base = {
    engine: "CYCLES" as const,
    resolutionWidth: 1920,
    resolutionHeight: 1080,
    totalFrames: 100,
    samplesPerFrame: 128,
    lane: "STANDARD" as const,
    utilizationPct: 50,
    estimatedQueueWaitMinutes: 0,
    estimatedRenderMinutes: 20,
    requestedDeadlineAt: new Date("2026-12-12T18:00:00.000Z"),
  };

  assert.throws(() => PricingEngine.calculate({ ...base, totalFrames: 0 }));
  assert.throws(() => PricingEngine.calculate({ ...base, samplesPerFrame: 4 }));
  assert.throws(() => PricingEngine.calculate({ ...base, resolutionWidth: 100 }));
  assert.throws(() => PricingEngine.calculate({ ...base, gpuTierVramGb: 12 }));
});

test("PricingEngine: handles very large workloads deterministically and ignores client price tampering", () => {
  const clock = new FixedClock("2026-12-12T12:00:00.000Z");
  const input = {
    engine: "ARNOLD" as const,
    resolutionWidth: 7680,
    resolutionHeight: 4320,
    totalFrames: 25000,
    samplesPerFrame: 512,
    lane: "RUSH" as const,
    utilizationPct: 90,
    estimatedQueueWaitMinutes: 15,
    estimatedRenderMinutes: 400,
    requestedDeadlineAt: new Date("2026-12-13T12:00:00.000Z"),
    clock,
  };

  const run1 = PricingEngine.calculate(input);
  const run2 = PricingEngine.calculate(input);
  assert.equal(run1.totalMinor, run2.totalMinor);
  assert.equal(run1.estimatedGpuMinutes, run2.estimatedGpuMinutes);
  assert.ok(run1.totalMinor > 0 && Number.isSafeInteger(run1.totalMinor));

  // Zod workload estimator ignores/strips any client-injected price fields
  const parsed = estimateWorkloadSchema.parse({
    engine: "CYCLES",
    resolutionWidth: 1920,
    resolutionHeight: 1080,
    totalFrames: 100,
    samplesPerFrame: 128,
    lane: "STANDARD",
    requestedDeadlineAt: "2026-12-12T20:00:00.000Z",
    totalMinor: 1, // tampering attempt
  });
  assert.equal("totalMinor" in parsed, false);
});
