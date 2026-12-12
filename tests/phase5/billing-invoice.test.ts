import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/lib/db";
import { seedDatabase } from "../../prisma/seed";
import { FixedClock } from "../../src/lib/clock";
import { AuthService } from "../../src/services/auth/auth.service";
import { clearRateLimits } from "../../src/lib/security/rate-limit";
import { BillingCalculationService } from "../../src/services/billing/billing-calculation.service";
import { BillingReconciliationService } from "../../src/services/billing/billing-reconciliation.service";
import { InvoiceService } from "../../src/services/invoices/invoice.service";
import { BillingService } from "../../src/services/billing/billing.service";
import { AppError, ConflictError } from "../../src/lib/errors";

test.before(async () => {
  clearRateLimits();
  await seedDatabase(prisma);
});

test("Billing Calculation: integer minor-unit arithmetic and historical snapshot preservation", async () => {
  const result = BillingCalculationService.calculateFromUsages(
    [
      {
        id: "u_1",
        jobId: "j_1",
        usageType: "RENDER_EXECUTION",
        framesRendered: 40,
        billableMinutes: 15,
        unitRateMinor: 35,
        computedCostMinor: 525,
        currency: "USD",
        job: {
          id: "j_1",
          jobCode: "RS-101",
          title: "Lookdev",
          lane: "PRIORITY",
          estimatedGpuMinutes: 20,
          quotes: [],
        },
      },
      {
        id: "u_2",
        jobId: "j_1",
        usageType: "RETRY_COMPUTE",
        framesRendered: 10,
        billableMinutes: 5,
        unitRateMinor: 35,
        computedCostMinor: 175,
        currency: "USD",
        job: {
          id: "j_1",
          jobCode: "RS-101",
          title: "Lookdev",
          lane: "PRIORITY",
          estimatedGpuMinutes: 20,
          quotes: [],
        },
      },
    ],
    "USD"
  );

  assert.equal(result.subtotalMinor, 700);
  assert.equal(result.taxMinor, 0);
  assert.equal(result.totalMinor, 700);
  assert.equal(Number.isInteger(result.totalMinor), true);
  assert.equal(result.lineItems.length, 2);
});

test("Invoice Management & Atomic Usage Reconciliation: concurrent guard prevents duplicate billing", async () => {
  clearRateLimits();
  const clock = new FixedClock(new Date("2026-12-10T12:00:00Z"));

  const superAdmin = (
    await AuthService.login({
      email: "superadmin@rendersure.demo",
      password: "RenderSure!Root2026",
      ipAddress: "127.0.10.1",
    })
  ).actor;

  const company = await prisma.company.findUniqueOrThrow({
    where: { slug: "nebula-vfx-demo" },
  });
  const gpu = await prisma.gPUResource.findFirstOrThrow();

  // Create an isolated job + two unbilled usage rows specifically for reconciliation test
  const job = await prisma.renderingJob.create({
    data: {
      jobCode: `RS-P5-REC-${Date.now()}`,
      companyId: company.id,
      createdById: superAdmin.userId,
      title: "Phase5_Concurrent_Reconcile",
      engine: "CYCLES",
      resolutionWidth: 1920,
      resolutionHeight: 1080,
      totalFrames: 24,
      samplesPerFrame: 128,
      complexityScore: 1,
      lane: "STANDARD",
      status: "COMPLETED",
      estimatedGpuMinutes: 20,
      actualGpuMinutes: 20,
      requestedDeadlineAt: clock.now(),
      completedAt: clock.now(),
    },
  });

  const suffix = `${Date.now()}_${Math.random().toString(16).slice(2, 6)}`;
  const u1 = await prisma.renderingUsage.create({
    data: {
      jobId: job.id,
      companyId: company.id,
      gpuResourceId: gpu.id,
      idempotencyKey: `p5_u1_${suffix}`,
      usageType: "RENDER_EXECUTION",
      framesRendered: 12,
      gpuMinutesConsumed: 10,
      billableMinutes: 10,
      unitRateMinor: 25,
      computedCostMinor: 250,
      currency: "USD",
      recordedAt: clock.now(),
    },
  });
  const u2 = await prisma.renderingUsage.create({
    data: {
      jobId: job.id,
      companyId: company.id,
      gpuResourceId: gpu.id,
      idempotencyKey: `p5_u2_${suffix}`,
      usageType: "RENDER_EXECUTION",
      framesRendered: 12,
      gpuMinutesConsumed: 10,
      billableMinutes: 10,
      unitRateMinor: 25,
      computedCostMinor: 250,
      currency: "USD",
      recordedAt: clock.now(),
    },
  });

  // Fire two concurrent reconciliations for the same company & period
  const results = await Promise.allSettled([
    BillingReconciliationService.reconcileCompanyUsage(superAdmin, company.id, {
      period: "2026-12",
      issueImmediately: false,
      clock,
    }),
    BillingReconciliationService.reconcileCompanyUsage(superAdmin, company.id, {
      period: "2026-12",
      issueImmediately: false,
      clock,
    }),
  ]);

  const fulfilled = results.filter((r) => r.status === "fulfilled");
  const rejected = results.filter((r) => r.status === "rejected");

  // Exactly one must succeed; the concurrent second must fail cleanly without double-billing
  assert.equal(fulfilled.length, 1);
  assert.equal(rejected.length, 1);
  assert.ok(rejected[0].reason instanceof ConflictError || rejected[0].reason instanceof AppError);

  const created = fulfilled[0].value;
  assert.equal(created.invoice.status, "DRAFT");
  assert.ok(created.invoice.subtotalMinor >= 500);
  assert.equal(created.invoice.lineItems.length, created.reconciledUsageCount);

  // Verify usage rows now reference the created invoice
  const [ru1, ru2] = await Promise.all([
    prisma.renderingUsage.findUniqueOrThrow({ where: { id: u1.id } }),
    prisma.renderingUsage.findUniqueOrThrow({ where: { id: u2.id } }),
  ]);
  assert.equal(ru1.invoiceId, created.invoice.id);
  assert.equal(ru2.invoiceId, created.invoice.id);

  // Issue draft invoice -> OPEN
  const issued = await InvoiceService.issueInvoice(superAdmin, created.invoice.id, clock);
  assert.equal(issued.status, "OPEN");

  // Re-issuing an already OPEN invoice must throw ConflictError (immutability guard)
  await assert.rejects(
    () => InvoiceService.issueInvoice(superAdmin, created.invoice.id, clock),
    ConflictError
  );

  // Void OPEN invoice -> VOID & verify billing summary runs cleanly
  const voided = await InvoiceService.voidInvoice(superAdmin, created.invoice.id, "Test cleanup", clock);
  assert.equal(voided.status, "VOID");

  // Clean up summary test
  const summary = await BillingService.getAdminBillingSummary(superAdmin, "2026-12", clock);
  assert.equal(summary.isOfflineDemo, true);
  assert.ok(summary.metrics.invoiceCount >= 1);
});
