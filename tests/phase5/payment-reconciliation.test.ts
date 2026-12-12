import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/lib/db";
import { seedDatabase } from "../../prisma/seed";
import { FixedClock } from "../../src/lib/clock";
import { AuthService } from "../../src/services/auth/auth.service";
import { clearRateLimits } from "../../src/lib/security/rate-limit";
import { PaymentService } from "../../src/services/payments/payment.service";
import { AppError, ConflictError } from "../../src/lib/errors";

test.before(async () => {
  clearRateLimits();
  await seedDatabase(prisma);
});

test("Offline Demo Payments: validation, currency match, overpayment, idempotency, and settlement", async () => {
  clearRateLimits();
  const clock = new FixedClock(new Date("2026-12-10T15:00:00Z"));

  const superAdmin = (
    await AuthService.login({
      email: "superadmin@rendersure.demo",
      password: "RenderSure!Root2026",
      ipAddress: "127.0.10.2",
    })
  ).actor;

  const company = await prisma.company.findUniqueOrThrow({
    where: { slug: "nebula-vfx-demo" },
  });

  // Create an OPEN demo invoice for $10.00 (1000 minor USD)
  const inv = await prisma.invoice.create({
    data: {
      companyId: company.id,
      invoiceNumber: `INV-P5-PAY-${Date.now()}`,
      status: "OPEN",
      currency: "USD",
      quotedMinor: 1000,
      actualUsageMinor: 1000,
      subtotalMinor: 1000,
      taxMinor: 0,
      totalMinor: 1000,
      amountPaidMinor: 0,
      isDemo: true,
      issuedAt: clock.now(),
      dueAt: new Date(clock.now().getTime() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  // 1. Invalid zero/negative/float amount rejected
  await assert.rejects(
    () =>
      PaymentService.recordDemoSettlement(superAdmin, inv.id, {
        amountMinor: 0,
        currency: "USD",
        clock,
      }),
    AppError
  );

  await assert.rejects(
    () =>
      PaymentService.recordDemoSettlement(superAdmin, inv.id, {
        amountMinor: 10.5,
        currency: "USD",
        clock,
      }),
    AppError
  );

  // 2. Currency mismatch rejected
  await assert.rejects(
    () =>
      PaymentService.recordDemoSettlement(superAdmin, inv.id, {
        amountMinor: 500,
        currency: "EUR",
        clock,
      }),
    AppError
  );

  // 3. Overpayment rejected
  await assert.rejects(
    () =>
      PaymentService.recordDemoSettlement(superAdmin, inv.id, {
        amountMinor: 1500,
        currency: "USD",
        clock,
      }),
    ConflictError
  );

  // 4. Simulated failure leaves balance unchanged
  const failedAttempt = await PaymentService.recordDemoSettlement(superAdmin, inv.id, {
    amountMinor: 500,
    currency: "USD",
    idempotencyKey: `idem_fail_${inv.id}`,
    simulateFailure: true,
    clock,
  });
  assert.equal(failedAttempt.payment.status, "FAILED");
  assert.equal(failedAttempt.invoice!.amountPaidMinor, 0);
  assert.equal(failedAttempt.invoice!.status, "OPEN");

  // 5. Partial settlement succeeds + idempotency deduplicates
  const partialKey = `idem_partial_${inv.id}`;
  const firstPartial = await PaymentService.recordDemoSettlement(superAdmin, inv.id, {
    amountMinor: 400,
    currency: "USD",
    idempotencyKey: partialKey,
    clock,
  });
  assert.equal(firstPartial.deduplicated, false);
  assert.equal(firstPartial.invoice!.amountPaidMinor, 400);
  assert.equal(firstPartial.invoice!.status, "OPEN");

  const dupPartial = await PaymentService.recordDemoSettlement(superAdmin, inv.id, {
    amountMinor: 400,
    currency: "USD",
    idempotencyKey: partialKey,
    clock,
  });
  assert.equal(dupPartial.deduplicated, true);
  assert.equal(dupPartial.invoice!.amountPaidMinor, 400);

  // 6. Final settlement transitions invoice to PAID
  const finalSettle = await PaymentService.recordDemoSettlement(superAdmin, inv.id, {
    amountMinor: 600,
    currency: "USD",
    idempotencyKey: `idem_final_${inv.id}`,
    clock,
  });
  assert.equal(finalSettle.invoice!.amountPaidMinor, 1000);
  assert.equal(finalSettle.invoice!.status, "PAID");
  assert.ok(finalSettle.invoice!.paidAt);

  // 7. Duplicate settlement against PAID invoice rejected
  await assert.rejects(
    () =>
      PaymentService.recordDemoSettlement(superAdmin, inv.id, {
        amountMinor: 100,
        currency: "USD",
        idempotencyKey: `idem_extra_${inv.id}`,
        clock,
      }),
    ConflictError
  );
});
