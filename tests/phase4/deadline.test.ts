import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/lib/db";
import { seedDatabase } from "../../prisma/seed";
import { FixedClock } from "../../src/lib/clock";
import { DeadlineGuaranteeService } from "../../src/services/scheduling/deadline-guarantee.service";

test.before(async () => {
  await seedDatabase(prisma);
});

test("DeadlineGuaranteeService: returns FEASIBLE, AT_RISK, and INFEASIBLE deterministically with FixedClock", async () => {
  const clock = new FixedClock("2026-12-12T12:00:00.000Z");

  // 1. Comfortable 6-hour deadline -> FEASIBLE
  const feasible = await DeadlineGuaranteeService.evaluate({
    estimatedGpuMinutes: 120,
    totalFrames: 100,
    lane: "PRIORITY",
    requiredVramGb: 48,
    requestedDeadlineAt: new Date("2026-12-12T18:00:00.000Z"),
    clock,
  });
  assert.equal(feasible.status, "FEASIBLE");
  assert.equal(feasible.isFeasible, true);
  assert.ok(feasible.slackMinutes >= 10);

  // 2. Tight deadline with < 10m slack -> AT_RISK
  // Compute exact earliest completion first, then ask for +4m beyond it
  const tightTarget = new Date(
    (feasible.earliestFeasibleAt?.getTime() ?? clock.now().getTime()) + 4 * 60000
  );
  const atRisk = await DeadlineGuaranteeService.evaluate({
    estimatedGpuMinutes: 120,
    totalFrames: 100,
    lane: "PRIORITY",
    requiredVramGb: 48,
    requestedDeadlineAt: tightTarget,
    clock,
  });
  assert.equal(atRisk.status, "AT_RISK");
  assert.equal(atRisk.isFeasible, true);
  assert.ok(atRisk.slackMinutes < 10 && atRisk.slackMinutes >= 0);

  // 3. Impossible 15-minute deadline for 3000 GPU-min -> INFEASIBLE + preserves requestedDeadlineAt
  const impossibleTarget = new Date("2026-12-12T12:15:00.000Z");
  const infeasible = await DeadlineGuaranteeService.evaluate({
    estimatedGpuMinutes: 3000,
    totalFrames: 500,
    lane: "STANDARD",
    requiredVramGb: 48,
    requestedDeadlineAt: impossibleTarget,
    clock,
  });
  assert.equal(infeasible.status, "INFEASIBLE");
  assert.equal(infeasible.isFeasible, false);
  assert.equal(infeasible.requestedDeadlineAt.toISOString(), impossibleTarget.toISOString());
  assert.equal(infeasible.selectedGpuResourceIds.length, 0);
});

test("DeadlineGuaranteeService: rejects when all eligible clusters are offline/maintenance", async () => {
  const clock = new FixedClock("2026-12-12T12:00:00.000Z");

  // Temporarily mark CLUSTER-C (only 80GB cluster) OFFLINE
  await prisma.gPUCluster.update({
    where: { code: "CLUSTER-C" },
    data: { healthStatus: "OFFLINE" },
  });

  try {
    const shortage = await DeadlineGuaranteeService.evaluate({
      estimatedGpuMinutes: 100,
      totalFrames: 40,
      lane: "RUSH",
      requiredVramGb: 80,
      requestedDeadlineAt: new Date("2026-12-12T20:00:00.000Z"),
      clock,
    });
    assert.equal(shortage.status, "INFEASIBLE");
    assert.equal(shortage.isFeasible, false);
  } finally {
    await prisma.gPUCluster.update({
      where: { code: "CLUSTER-C" },
      data: { healthStatus: "HEALTHY" },
    });
  }
});
