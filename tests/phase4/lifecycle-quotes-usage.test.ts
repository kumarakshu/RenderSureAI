import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/lib/db";
import { seedDatabase } from "../../prisma/seed";
import { FixedClock } from "../../src/lib/clock";
import { AuthService } from "../../src/services/auth/auth.service";
import {
  isValidJobTransition,
  RenderingJobService,
} from "../../src/services/jobs/rendering-job.service";
import { RenderingQuoteService } from "../../src/services/quotes/rendering-quote.service";
import { RenderWorkerService } from "../../src/services/worker/render-worker.service";
import { UsageMeteringService } from "../../src/services/usage/usage-metering.service";
import { SystemSettingService } from "../../src/services/system/system-setting.service";
import { clearRateLimits } from "../../src/lib/security/rate-limit";

test.before(async () => {
  clearRateLimits();
  await seedDatabase(prisma);
});

test("Lifecycle, Quotes, Simulator & Usage: full end-to-end flow with historical price preservation & tenant isolation", async () => {
  clearRateLimits();
  const clock = new FixedClock(new Date());

  const nebulaOwner = (
    await AuthService.login({
      email: "maya@nebulavfx.demo",
      password: "RenderSure!Studio2026",
      ipAddress: "127.0.0.51",
    })
  ).actor;

  const kronoOwner = (
    await AuthService.login({
      email: "henrik@kronoarchviz.demo",
      password: "RenderSure!Krono2026",
      ipAddress: "127.0.0.52",
    })
  ).actor;

  const superAdmin = (
    await AuthService.login({
      email: "superadmin@rendersure.demo",
      password: "RenderSure!Root2026",
      ipAddress: "127.0.0.53",
    })
  ).actor;

  // 1. Create job + generate quote
  const deadline = new Date(clock.now().getTime() + 6 * 60 * 60 * 1000);
  const created = await RenderingJobService.createJob(nebulaOwner, {
    title: "Phase4_E2E_Test_Shot",
    engine: "CYCLES",
    resolutionWidth: 1920,
    resolutionHeight: 1080,
    totalFrames: 40,
    samplesPerFrame: 128,
    lane: "PRIORITY",
    requestedDeadlineAt: deadline,
    generateQuote: true,
    clock,
  });

  assert.ok(created.job);
  assert.ok(created.quote);
  assert.equal(created.quote.isFeasible, true);
  const originalQuoteTotal = created.quote.totalMinor;

  // 2. Historical quote snapshot remains unchanged when admin updates pricing rate
  await SystemSettingService.updateSetting(superAdmin, {
    key: "pricing.base_rate_minor",
    valueJson: "30",
    reason: "Test snapshot isolation",
  });
  const refetchedQuote = await RenderingQuoteService.getQuoteById(
    nebulaOwner,
    created.quote.id
  );
  assert.equal(refetchedQuote.totalMinor, originalQuoteTotal);

  // Restore default base rate
  await SystemSettingService.updateSetting(superAdmin, {
    key: "pricing.base_rate_minor",
    valueJson: "18",
    reason: "Restore default rate",
  });

  // 3. Cross-tenant isolation: Krono CANNOT read or accept Nebula's job/quote
  await assert.rejects(
    () => RenderingJobService.getJobById(kronoOwner, created.job.id),
    (err: unknown) => (err as { statusCode?: number }).statusCode === 404
  );
  await assert.rejects(
    () => RenderingQuoteService.getQuoteById(kronoOwner, created.quote!.id),
    (err: unknown) => (err as { statusCode?: number }).statusCode === 404
  );
  await assert.rejects(
    () =>
      RenderingQuoteService.acceptQuote(
        kronoOwner,
        created.job.id,
        created.quote!.id,
        clock
      ),
    (err: unknown) => (err as { statusCode?: number }).statusCode === 404
  );

  // 4. Accept quote + schedule atomically; duplicate acceptance must fail
  const accepted = await RenderingQuoteService.acceptQuote(
    nebulaOwner,
    created.job.id,
    created.quote.id,
    clock
  );
  assert.ok(accepted.reservations.length >= 1);

  await assert.rejects(() =>
    RenderingQuoteService.acceptQuote(
      nebulaOwner,
      created.job.id,
      created.quote!.id,
      clock
    )
  );

  // 5. Pause & Resume releases and re-queues cleanly
  const paused = await RenderingJobService.pauseJob(nebulaOwner, created.job.id, clock);
  assert.equal(paused?.status, "PAUSED");
  const resumed = await RenderingJobService.resumeJob(nebulaOwner, created.job.id, clock);
  assert.equal(resumed?.status, "QUEUED");

  // 6. Simulate failure + Admin retry + Complete + Duplicate completion idempotency
  const failedTick = await RenderWorkerService.tickJob(created.job.id, {
    simulateFailure: true,
    clock,
  });
  assert.equal(failedTick.newStatus, "FAILED");

  // Customer cannot call admin-only retry endpoint flag
  const retried = await RenderingJobService.retryFailedJob(superAdmin, created.job.id, {
    asAdmin: true,
    clock,
  });
  assert.equal(retried?.status, "QUEUED");
  assert.equal(retried?.retryCount, 1);

  // Advance frames to completion
  const completeTick = await RenderWorkerService.tickJob(created.job.id, {
    framesStep: 100,
    clock,
  });
  assert.equal(completeTick.newStatus, "COMPLETED");
  assert.equal(completeTick.completedFrames, 40);

  // Duplicate tick on COMPLETED job is deduplicated and records 0 extra minutes
  const dupTick = await RenderWorkerService.tickJob(created.job.id, { clock });
  assert.equal(dupTick.deduplicated, true);
  assert.equal(dupTick.gpuMinutesRecorded, 0);

  // Invalid transition COMPLETED -> PAUSED blocked
  assert.equal(isValidJobTransition("COMPLETED", "PAUSED"), false);
  await assert.rejects(() =>
    RenderingJobService.pauseJob(nebulaOwner, created.job.id, clock)
  );

  // 7. Usage idempotency & company isolation
  const usageSummary = await UsageMeteringService.getCompanyUsageSummary(nebulaOwner);
  assert.ok(usageSummary.retryComputeMinutes > 0);

  const firstUsage = await prisma.renderingUsage.findFirst({
    where: { jobId: created.job.id },
  });
  assert.ok(firstUsage?.idempotencyKey);
  const dupUsage = await UsageMeteringService.recordUsageIdempotently({
    jobId: created.job.id,
    companyId: nebulaOwner.companyId!,
    gpuResourceId: firstUsage!.gpuResourceId,
    idempotencyKey: firstUsage!.idempotencyKey!,
    framesRendered: 40,
    gpuMinutesConsumed: 999,
    unitRateMinor: 18,
  });
  assert.equal(dupUsage.deduplicated, true);
});

test("Quote expiration: rejects acceptance when clock passes quote expiresAt", async () => {
  clearRateLimits();
  const clock = new FixedClock("2026-12-12T12:00:00.000Z");

  const nebulaOwner = (
    await AuthService.login({
      email: "maya@nebulavfx.demo",
      password: "RenderSure!Studio2026",
      ipAddress: "127.0.0.54",
    })
  ).actor;

  const created = await RenderingJobService.createJob(nebulaOwner, {
    title: "Expiring_Quote_Shot",
    engine: "UNREAL",
    resolutionWidth: 1920,
    resolutionHeight: 1080,
    totalFrames: 24,
    samplesPerFrame: 64,
    lane: "STANDARD",
    requestedDeadlineAt: new Date("2026-12-12T20:00:00.000Z"),
    generateQuote: true,
    clock,
  });

  // Advance clock 20 minutes past 15-min quote TTL
  clock.advanceMinutes(20);

  await assert.rejects(
    () =>
      RenderingQuoteService.acceptQuote(
        nebulaOwner,
        created.job.id,
        created.quote!.id,
        clock
      ),
    (err: unknown) => /expired/i.test((err as { message?: string }).message ?? "")
  );
});
