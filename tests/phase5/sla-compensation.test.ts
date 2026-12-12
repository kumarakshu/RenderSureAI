import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/lib/db";
import { seedDatabase } from "../../prisma/seed";
import { FixedClock } from "../../src/lib/clock";
import { AuthService } from "../../src/services/auth/auth.service";
import { clearRateLimits } from "../../src/lib/security/rate-limit";
import { SLACalculationService } from "../../src/services/sla/sla-calculation.service";
import { SLAMonitoringService } from "../../src/services/sla/sla-monitoring.service";
import { CompensationService } from "../../src/services/compensation/compensation.service";
import { ConflictError } from "../../src/lib/errors";

test.before(async () => {
  clearRateLimits();
  await seedDatabase(prisma);
});

test("SLA Calculation: deterministic evaluation for on-time, active monitoring, at-risk, and breached jobs", async () => {
  const policy = await prisma.sLAPolicy.findUniqueOrThrow({
    where: { lane: "PRIORITY" }, // 15m grace
  });

  const promised = new Date("2026-12-10T12:00:00Z");

  // 1. Active queued job well before deadline -> MONITORING (never prematurely breached!)
  const earlyCheck = SLACalculationService.evaluateJobAgainstPolicy(
    {
      jobId: "j_1",
      jobCode: "RS-1",
      status: "QUEUED",
      lane: "PRIORITY",
      promisedDeliveryAt: promised,
      completedAt: null,
      retryCount: 0,
      pausedEventCount: 0,
    },
    policy,
    new FixedClock(new Date("2026-12-10T10:00:00Z"))
  );
  assert.equal(earlyCheck.status, "MONITORING");
  assert.equal(earlyCheck.delayMinutes, 0);

  // 2. Rendering job 5 mins before promised -> AT_RISK
  const riskCheck = SLACalculationService.evaluateJobAgainstPolicy(
    {
      jobId: "j_2",
      jobCode: "RS-2",
      status: "RENDERING",
      lane: "PRIORITY",
      promisedDeliveryAt: promised,
      completedAt: null,
      retryCount: 0,
      pausedEventCount: 0,
    },
    policy,
    new FixedClock(new Date("2026-12-10T11:55:00Z"))
  );
  assert.equal(riskCheck.status, "AT_RISK");

  // 3. Completed within grace window (+10m <= 15m grace) -> MET
  const metCheck = SLACalculationService.evaluateJobAgainstPolicy(
    {
      jobId: "j_3",
      jobCode: "RS-3",
      status: "COMPLETED",
      lane: "PRIORITY",
      promisedDeliveryAt: promised,
      completedAt: new Date("2026-12-10T12:10:00Z"),
      retryCount: 0,
      pausedEventCount: 0,
    },
    policy,
    new FixedClock(new Date("2026-12-10T12:11:00Z"))
  );
  assert.equal(metCheck.status, "MET");
  assert.equal(metCheck.creditPct, 0);

  // 4. Completed 90m past promised -> BREACH_DETECTED
  const breachCheck = SLACalculationService.evaluateJobAgainstPolicy(
    {
      jobId: "j_4",
      jobCode: "RS-4",
      status: "COMPLETED",
      lane: "PRIORITY",
      promisedDeliveryAt: promised,
      completedAt: new Date("2026-12-10T13:30:00Z"),
      retryCount: 1,
      pausedEventCount: 0,
    },
    policy,
    new FixedClock(new Date("2026-12-10T13:35:00Z"))
  );
  assert.equal(breachCheck.status, "BREACH_DETECTED");
  assert.equal(breachCheck.delayMinutes, 90);
  assert.ok(breachCheck.creditPct > 0);
});

test("SLA Breach Persistence & Compensation Approval/Apply Workflow", async () => {
  clearRateLimits();
  const clock = new FixedClock(new Date("2026-12-10T14:00:00Z"));

  const operator = (
    await AuthService.login({
      email: "elena.ops@rendersure.demo",
      password: "RenderSure!Ops2026",
      ipAddress: "127.0.10.3",
    })
  ).actor;

  const company = await prisma.company.findUniqueOrThrow({
    where: { slug: "nebula-vfx-demo" },
  });

  const promised = new Date("2026-12-10T12:00:00Z");
  const completedLate = new Date("2026-12-10T13:30:00Z"); // 90m late on RUSH (5m grace)

  const job = await prisma.renderingJob.create({
    data: {
      jobCode: `RS-P5-SLA-${Date.now()}`,
      companyId: company.id,
      createdById: operator.userId,
      title: "Phase5_SLA_Breach_Job",
      engine: "CYCLES",
      resolutionWidth: 1920,
      resolutionHeight: 1080,
      totalFrames: 30,
      samplesPerFrame: 128,
      complexityScore: 1,
      lane: "RUSH",
      status: "COMPLETED",
      estimatedGpuMinutes: 40,
      actualGpuMinutes: 40,
      requestedDeadlineAt: promised,
      promisedDeliveryAt: promised,
      completedAt: completedLate,
    },
  });

  const openInv = await prisma.invoice.create({
    data: {
      companyId: company.id,
      jobId: job.id,
      invoiceNumber: `INV-P5-SLA-${Date.now()}`,
      status: "OPEN",
      currency: "USD",
      quotedMinor: 2000,
      actualUsageMinor: 2000,
      subtotalMinor: 2000,
      taxMinor: 0,
      totalMinor: 2000,
      isDemo: true,
      issuedAt: clock.now(),
    },
  });

  // Evaluate job twice -> must NOT create duplicate SLACase or Compensation
  const eval1 = await SLAMonitoringService.evaluateJob(job.id, clock);
  const eval2 = await SLAMonitoringService.evaluateJob(job.id, clock);
  assert.ok(eval1?.slaCase);
  assert.equal(eval1.slaCase.id, eval2?.slaCase.id);
  assert.equal(eval1.slaCase.status, "BREACH_DETECTED");

  const comps = await prisma.compensation.findMany({
    where: { slaCaseId: eval1.slaCase.id },
  });
  assert.equal(comps.length, 1);
  assert.equal(comps[0].status, "PENDING_REVIEW");
  assert.equal(comps[0].isDemoCredit, true);

  // Applying before approval must fail with ConflictError
  await assert.rejects(
    () => CompensationService.applyCompensation(operator, comps[0].id, clock),
    ConflictError
  );

  // Approve -> APPROVED
  const approved = await CompensationService.approveCompensation(
    operator,
    comps[0].id,
    "Verified compute delay in RUSH lane",
    clock
  );
  assert.equal(approved.status, "APPROVED");

  // Apply -> APPLIED and linked invoice updated
  const applied = await CompensationService.applyCompensation(operator, comps[0].id, clock);
  assert.equal(applied.compensation.status, "APPLIED");

  const updatedInv = await prisma.invoice.findUniqueOrThrow({ where: { id: openInv.id } });
  assert.equal(updatedInv.slaCreditMinor, applied.compensation.amountMinor);

  // Reject after APPLIED must fail (invalid transition)
  await assert.rejects(
    () => CompensationService.rejectCompensation(operator, comps[0].id, "Post-apply reject", clock),
    ConflictError
  );
});
