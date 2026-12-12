import test from "node:test";
import assert from "node:assert/strict";
import Stripe from "stripe";
import { prisma } from "../../src/lib/db";
import { seedDatabase } from "../../prisma/seed";
import { AuthService } from "../../src/services/auth/auth.service";
import { clearRateLimits } from "../../src/lib/security/rate-limit";
import { StripeWebhookService } from "../../src/services/stripe/stripe-webhook.service";
import { StripePaymentService } from "../../src/services/stripe/stripe-payment.service";
import { StripeEventService } from "../../src/services/stripe/stripe-event.service";
import { PaymentReconciliationService } from "../../src/services/stripe/payment-reconciliation.service";
import { AppError, ForbiddenError } from "../../src/lib/errors";

const TEST_WEBHOOK_SECRET = "whsec_rendersure_test_hmac_secret_2026";
const TEST_ENV = {
  STRIPE_MODE: "test",
  PAYMENT_MODE: "STRIPE_TEST",
  APP_URL: "http://localhost:3000",
  STRIPE_SECRET_KEY: "sk_test_rendersure_unit_2026",
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_test_rendersure_unit_2026",
  STRIPE_WEBHOOK_SECRET: TEST_WEBHOOK_SECRET,
};

const stripeTestHelper = new Stripe("sk_test_rendersure_unit_2026");

function signStripeTestPayload(payload: object): { rawBody: string; signature: string } {
  const rawBody = JSON.stringify(payload);
  const signature = stripeTestHelper.webhooks.generateTestHeaderString({
    payload: rawBody,
    secret: TEST_WEBHOOK_SECRET,
  });
  return { rawBody, signature };
}

test.before(async () => {
  clearRateLimits();
  await seedDatabase(prisma);
});

test("StripeWebhooks & Reconciliation: HMAC signature, idempotency, partial, failed, expired, overpayment, void, currency, and RBAC", async () => {
  clearRateLimits();

  const mayaOwner = (
    await AuthService.login({
      email: "maya@nebulavfx.demo",
      password: "RenderSure!Studio2026",
      ipAddress: "127.0.21.1",
    })
  ).actor;

  const superAdmin = (
    await AuthService.login({
      email: "superadmin@rendersure.demo",
      password: "RenderSure!Root2026",
      ipAddress: "127.0.21.2",
    })
  ).actor;

  // 1. Invalid webhook signature rejected with AppError (400)
  await assert.rejects(
    () =>
      StripeWebhookService.processRawWebhook('{"id":"evt_bad"}', "t=123,v1=bad_sig", {
        env: TEST_ENV,
      }),
    AppError
  );

  // 2. Live mode event rejected cleanly
  const liveSigned = signStripeTestPayload({
    id: `evt_live_${Date.now()}`,
    object: "event",
    type: "checkout.session.completed",
    livemode: true,
    created: Math.floor(Date.now() / 1000),
    data: { object: { id: "cs_live_1" } },
  });
  await assert.rejects(
    () =>
      StripeWebhookService.processRawWebhook(liveSigned.rawBody, liveSigned.signature, {
        env: TEST_ENV,
      }),
    AppError
  );

  // Create invoice ($30.00 = 3000 minor USD) for partial -> full settlement & duplicate tests
  const inv = await prisma.invoice.create({
    data: {
      companyId: mayaOwner.companyId!,
      invoiceNumber: `INV-P6-WH-${Date.now()}`,
      status: "OPEN",
      currency: "USD",
      quotedMinor: 3000,
      actualUsageMinor: 3000,
      subtotalMinor: 3000,
      amountPaidMinor: 0,
      totalMinor: 3000,
      isDemo: true,
    },
  });

  // Create pending payment matching first session
  const sess1 = `cs_test_part1_${Date.now()}`;
  const pay1 = await prisma.payment.create({
    data: {
      companyId: mayaOwner.companyId!,
      invoiceId: inv.id,
      mode: "STRIPE_TEST",
      paymentProvider: "STRIPE",
      providerSessionId: sess1,
      idempotencyKey: `idem_${sess1}`,
      status: "PENDING",
      amountMinor: 1200,
      currency: "USD",
    },
  });

  // 3. Partial payment checkout.session.completed ($12.00 of $30.00) -> remains OPEN
  const evtPart1Id = `evt_test_part1_${Date.now()}`;
  const part1 = signStripeTestPayload({
    id: evtPart1Id,
    object: "event",
    type: "checkout.session.completed",
    livemode: false,
    created: Math.floor(Date.now() / 1000),
    data: {
      object: {
        id: sess1,
        object: "checkout.session",
        payment_status: "paid",
        payment_intent: `pi_part1_${Date.now()}`,
        amount_total: 1200,
        currency: "usd",
        client_reference_id: inv.id,
        metadata: {
          companyId: mayaOwner.companyId!,
          invoiceId: inv.id,
          paymentId: pay1.id,
        },
      },
    },
  });

  const resPart1 = await StripeWebhookService.processRawWebhook(part1.rawBody, part1.signature, {
    env: TEST_ENV,
  });
  assert.equal(resPart1.received, true);
  assert.equal(resPart1.deduplicated, false);
  assert.equal(resPart1.processingStatus, "PROCESSED");

  const invAfterPart1 = await prisma.invoice.findUniqueOrThrow({ where: { id: inv.id } });
  assert.equal(invAfterPart1.amountPaidMinor, 1200);
  assert.equal(invAfterPart1.status, "OPEN");

  // 4. Duplicate delivery of same webhook eventId is ignored safely (no double settlement)
  const dupPart1 = await StripeWebhookService.processRawWebhook(part1.rawBody, part1.signature, {
    env: TEST_ENV,
  });
  assert.equal(dupPart1.deduplicated, true);
  const invAfterDup = await prisma.invoice.findUniqueOrThrow({ where: { id: inv.id } });
  assert.equal(invAfterDup.amountPaidMinor, 1200);

  // 5. Failed payment does not change invoice balance
  const sessFail = `cs_test_fail_${Date.now()}`;
  const payFail = await prisma.payment.create({
    data: {
      companyId: mayaOwner.companyId!,
      invoiceId: inv.id,
      mode: "STRIPE_TEST",
      paymentProvider: "STRIPE",
      providerSessionId: sessFail,
      providerPaymentIntentId: `pi_fail_${Date.now()}`,
      idempotencyKey: `idem_${sessFail}`,
      status: "PENDING",
      amountMinor: 1800,
      currency: "USD",
    },
  });

  const failSigned = signStripeTestPayload({
    id: `evt_test_fail_${Date.now()}`,
    object: "event",
    type: "payment_intent.payment_failed",
    livemode: false,
    created: Math.floor(Date.now() / 1000),
    data: {
      object: {
        id: payFail.providerPaymentIntentId,
        object: "payment_intent",
        status: "requires_payment_method",
        last_payment_error: { message: "Your test card was declined." },
        metadata: { invoiceId: inv.id, companyId: mayaOwner.companyId!, paymentId: payFail.id },
      },
    },
  });
  await StripeWebhookService.processRawWebhook(failSigned.rawBody, failSigned.signature, {
    env: TEST_ENV,
  });
  const payFailAfter = await prisma.payment.findUniqueOrThrow({ where: { id: payFail.id } });
  assert.equal(payFailAfter.status, "FAILED");
  const invAfterFail = await prisma.invoice.findUniqueOrThrow({ where: { id: inv.id } });
  assert.equal(invAfterFail.amountPaidMinor, 1200);
  assert.equal(invAfterFail.status, "OPEN");

  // 6. Expired checkout marks payment EXPIRED, does not settle invoice
  const sessExp = `cs_test_exp_${Date.now()}`;
  const payExp = await prisma.payment.create({
    data: {
      companyId: mayaOwner.companyId!,
      invoiceId: inv.id,
      mode: "STRIPE_TEST",
      paymentProvider: "STRIPE",
      providerSessionId: sessExp,
      idempotencyKey: `idem_${sessExp}`,
      status: "PENDING",
      amountMinor: 1800,
      currency: "USD",
    },
  });
  const expSigned = signStripeTestPayload({
    id: `evt_test_exp_${Date.now()}`,
    object: "event",
    type: "checkout.session.expired",
    livemode: false,
    created: Math.floor(Date.now() / 1000),
    data: {
      object: {
        id: sessExp,
        object: "checkout.session",
        metadata: { invoiceId: inv.id, companyId: mayaOwner.companyId!, paymentId: payExp.id },
      },
    },
  });
  await StripeWebhookService.processRawWebhook(expSigned.rawBody, expSigned.signature, {
    env: TEST_ENV,
  });
  const payExpAfter = await prisma.payment.findUniqueOrThrow({ where: { id: payExp.id } });
  assert.equal(payExpAfter.status, "EXPIRED");

  // 7. Overpayment & currency mismatch are safely blocked without modifying invoice balance
  const overpaySigned = signStripeTestPayload({
    id: `evt_test_over_${Date.now()}`,
    object: "event",
    type: "checkout.session.completed",
    livemode: false,
    created: Math.floor(Date.now() / 1000),
    data: {
      object: {
        id: `cs_over_${Date.now()}`,
        payment_status: "paid",
        amount_total: 5000, // exceeds 1800 remaining
        currency: "usd",
        metadata: { invoiceId: inv.id, companyId: mayaOwner.companyId! },
      },
    },
  });
  const overRes = await StripeWebhookService.processRawWebhook(
    overpaySigned.rawBody,
    overpaySigned.signature,
    { env: TEST_ENV }
  );
  assert.equal(overRes.processingStatus, "FAILED");
  const invAfterOver = await prisma.invoice.findUniqueOrThrow({ where: { id: inv.id } });
  assert.equal(invAfterOver.amountPaidMinor, 1200);

  const curMismatchSigned = signStripeTestPayload({
    id: `evt_test_eur_${Date.now()}`,
    object: "event",
    type: "checkout.session.completed",
    livemode: false,
    created: Math.floor(Date.now() / 1000),
    data: {
      object: {
        id: `cs_eur_${Date.now()}`,
        payment_status: "paid",
        amount_total: 1800,
        currency: "eur",
        metadata: { invoiceId: inv.id, companyId: mayaOwner.companyId! },
      },
    },
  });
  const curRes = await StripeWebhookService.processRawWebhook(
    curMismatchSigned.rawBody,
    curMismatchSigned.signature,
    { env: TEST_ENV }
  );
  assert.equal(curRes.processingStatus, "FAILED");

  // 8. Concurrent final settlement race (two webhooks trying to settle final $18.00 simultaneously)
  const raceA = signStripeTestPayload({
    id: `evt_race_a_${Date.now()}`,
    object: "event",
    type: "checkout.session.async_payment_succeeded",
    livemode: false,
    created: Math.floor(Date.now() / 1000),
    data: {
      object: {
        id: `cs_race_a_${Date.now()}`,
        payment_status: "paid",
        amount_total: 1800,
        currency: "usd",
        metadata: { invoiceId: inv.id, companyId: mayaOwner.companyId! },
      },
    },
  });
  const raceB = signStripeTestPayload({
    id: `evt_race_b_${Date.now()}`,
    object: "event",
    type: "checkout.session.async_payment_succeeded",
    livemode: false,
    created: Math.floor(Date.now() / 1000),
    data: {
      object: {
        id: `cs_race_b_${Date.now()}`,
        payment_status: "paid",
        amount_total: 1800,
        currency: "usd",
        metadata: { invoiceId: inv.id, companyId: mayaOwner.companyId! },
      },
    },
  });

  const raceResults = await Promise.all([
    StripeWebhookService.processRawWebhook(raceA.rawBody, raceA.signature, { env: TEST_ENV }),
    StripeWebhookService.processRawWebhook(raceB.rawBody, raceB.signature, { env: TEST_ENV }),
  ]);
  const processedCount = raceResults.filter((r) => r.processingStatus === "PROCESSED").length;
  const failedCount = raceResults.filter((r) => r.processingStatus === "FAILED").length;
  assert.equal(processedCount, 1);
  assert.equal(failedCount, 1);

  const settledInv = await prisma.invoice.findUniqueOrThrow({ where: { id: inv.id } });
  assert.equal(settledInv.amountPaidMinor, 3000);
  assert.equal(settledInv.status, "PAID");
  assert.ok(settledInv.paidAt);

  // 9. Voided invoice rejects webhook settlement
  const voidInv = await prisma.invoice.create({
    data: {
      companyId: mayaOwner.companyId!,
      invoiceNumber: `INV-P6-WHVOID-${Date.now()}`,
      status: "VOID",
      currency: "USD",
      quotedMinor: 1000,
      actualUsageMinor: 1000,
      subtotalMinor: 1000,
      totalMinor: 1000,
      isDemo: true,
    },
  });
  const voidHook = signStripeTestPayload({
    id: `evt_void_${Date.now()}`,
    object: "event",
    type: "checkout.session.completed",
    livemode: false,
    created: Math.floor(Date.now() / 1000),
    data: {
      object: {
        id: `cs_void_${Date.now()}`,
        payment_status: "paid",
        amount_total: 1000,
        currency: "usd",
        metadata: { invoiceId: voidInv.id, companyId: mayaOwner.companyId! },
      },
    },
  });
  const voidRes = await StripeWebhookService.processRawWebhook(voidHook.rawBody, voidHook.signature, {
    env: TEST_ENV,
  });
  assert.equal(voidRes.processingStatus, "FAILED");

  // 10. RBAC: Customers blocked from Admin payment & webhook views; SuperAdmin allowed
  await assert.rejects(
    () => StripePaymentService.listAdminPaymentsFiltered(mayaOwner),
    ForbiddenError
  );
  await assert.rejects(
    () => StripeEventService.listSafeWebhookEvents(mayaOwner),
    ForbiddenError
  );
  await assert.rejects(
    () => PaymentReconciliationService.getAdminReconciliationOverview(mayaOwner),
    ForbiddenError
  );

  const adminOverview = await PaymentReconciliationService.getAdminReconciliationOverview(superAdmin);
  assert.ok(adminOverview.stripeTestSucceededCount >= 2);
  assert.ok(adminOverview.webhookEventsProcessed >= 4);
});
