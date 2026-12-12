import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/lib/db";
import { seedDatabase } from "../../prisma/seed";
import { FixedClock } from "../../src/lib/clock";
import { CapacityReservationService } from "../../src/services/gpu/capacity-reservation.service";
import { GPUCapacityService } from "../../src/services/gpu/gpu-capacity.service";
import {
  computeQueuePriorityScore,
  RenderingSchedulerService,
} from "../../src/services/scheduling/rendering-scheduler.service";

test.before(async () => {
  await seedDatabase(prisma);
});

test("Scheduler: ranks RUSH > PRIORITY > STANDARD and prevents STANDARD starvation via aging", () => {
  const now = new Date("2026-12-12T14:00:00.000Z");

  const freshRush = computeQueuePriorityScore({
    lane: "RUSH",
    createdAt: new Date("2026-12-12T13:58:00.000Z"),
    promisedDeliveryAt: new Date("2026-12-12T18:00:00.000Z"),
    now,
  });

  const freshStandard = computeQueuePriorityScore({
    lane: "STANDARD",
    createdAt: new Date("2026-12-12T13:58:00.000Z"),
    promisedDeliveryAt: new Date("2026-12-12T22:00:00.000Z"),
    now,
  });

  const starvedStandard = computeQueuePriorityScore({
    lane: "STANDARD",
    createdAt: new Date("2026-12-12T10:00:00.000Z"), // waited 4 hours
    promisedDeliveryAt: new Date("2026-12-12T15:00:00.000Z"),
    now,
  });

  assert.ok(freshRush > freshStandard);
  assert.ok(starvedStandard > freshRush);
});

test("Scheduler Concurrency: prevents double-booking when concurrent reservations target the same GPU node", async () => {
  const clock = new FixedClock("2026-12-12T12:00:00.000Z");
  const freeNode = await prisma.gPUResource.findFirst({
    where: { status: "AVAILABLE", cluster: { code: "CLUSTER-A" } },
  });
  assert.ok(freeNode);

  // Create two lightweight draft jobs & quotes for the concurrency race
  const [j1, j2] = await Promise.all([
    prisma.renderingJob.create({
      data: {
        companyId: "cmp_nebula_demo",
        createdById: "usr_maya_owner",
        jobCode: `RS-RACE-1-${Date.now()}`,
        title: "Race Job 1",
        engine: "CYCLES",
        resolutionWidth: 1920,
        resolutionHeight: 1080,
        totalFrames: 100,
        samplesPerFrame: 128,
        lane: "PRIORITY",
        status: "QUOTED",
        requestedDeadlineAt: new Date("2026-12-12T18:00:00.000Z"),
        estimatedGpuMinutes: 60,
      },
    }),
    prisma.renderingJob.create({
      data: {
        companyId: "cmp_krono_demo",
        createdById: "usr_henrik_owner",
        jobCode: `RS-RACE-2-${Date.now()}`,
        title: "Race Job 2",
        engine: "CYCLES",
        resolutionWidth: 1920,
        resolutionHeight: 1080,
        totalFrames: 100,
        samplesPerFrame: 128,
        lane: "PRIORITY",
        status: "QUOTED",
        requestedDeadlineAt: new Date("2026-12-12T18:00:00.000Z"),
        estimatedGpuMinutes: 60,
      },
    }),
  ]);

  const [q1, q2] = await Promise.all([
    prisma.renderingQuote.create({
      data: {
        jobId: j1.id,
        companyId: j1.companyId,
        quoteCode: `QT-RACE-1-${Date.now()}`,
        lane: "PRIORITY",
        status: "ACCEPTED",
        isFeasible: true,
        estimatedGpuMinutes: 60,
        estimatedQueueWaitMinutes: 0,
        estimatedRenderMinutes: 60,
        utilizationAtQuotePct: 50,
        subtotalMinor: 1000,
        marginMinor: 300,
        totalMinor: 1300,
        expiresAt: new Date("2026-12-12T13:00:00.000Z"),
      },
    }),
    prisma.renderingQuote.create({
      data: {
        jobId: j2.id,
        companyId: j2.companyId,
        quoteCode: `QT-RACE-2-${Date.now()}`,
        lane: "PRIORITY",
        status: "ACCEPTED",
        isFeasible: true,
        estimatedGpuMinutes: 60,
        estimatedQueueWaitMinutes: 0,
        estimatedRenderMinutes: 60,
        utilizationAtQuotePct: 50,
        subtotalMinor: 1000,
        marginMinor: 300,
        totalMinor: 1300,
        expiresAt: new Date("2026-12-12T13:00:00.000Z"),
      },
    }),
  ]);

  const start = new Date("2026-12-12T12:00:00.000Z");
  const end = new Date("2026-12-12T13:00:00.000Z");

  const outcomes = await Promise.allSettled([
    CapacityReservationService.reserveAtomically(
      {
        jobId: j1.id,
        quoteId: q1.id,
        companyId: j1.companyId,
        gpuResourceIds: [freeNode.id],
        windowStartAt: start,
        windowEndAt: end,
      },
      undefined,
      clock
    ),
    CapacityReservationService.reserveAtomically(
      {
        jobId: j2.id,
        quoteId: q2.id,
        companyId: j2.companyId,
        gpuResourceIds: [freeNode.id],
        windowStartAt: start,
        windowEndAt: end,
      },
      undefined,
      clock
    ),
  ]);

  const fulfilled = outcomes.filter((o) => o.status === "fulfilled").length;
  const rejected = outcomes.filter((o) => o.status === "rejected").length;

  // Strictly ONE reservation succeeds; the concurrent challenger MUST fail
  assert.equal(fulfilled, 1);
  assert.equal(rejected, 1);

  // Verify non-negative available capacity
  const summary = await GPUCapacityService.getCapacitySummary();
  assert.ok(summary.availableNodes >= 0);

  // Clean up test reservations so subsequent tests have clean capacity
  await CapacityReservationService.releaseForJob(j1.id, "CANCELLED", undefined, clock);
  await CapacityReservationService.releaseForJob(j2.id, "CANCELLED", undefined, clock);
  await RenderingSchedulerService.recalculateQueuePositions(undefined, clock);
});
