import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/lib/db";
import { seedDatabase } from "../../prisma/seed";
import { AuthService } from "../../src/services/auth/auth.service";
import { clearRateLimits } from "../../src/lib/security/rate-limit";
import {
  StripeCheckoutService,
  type MinimalStripeCheckoutClient,
} from "../../src/services/stripe/stripe-checkout.service";
import { StripePaymentService } from "../../src/services/stripe/stripe-payment.service";
import { createStripeCheckoutSchema } from "../../src/validators/phase6";
import { ConflictError, ForbiddenError, NotFoundError } from "../../src/lib/errors";

const TEST_ENV = {
  STRIPE_MODE: "test",
  PAYMENT_MODE: "STRIPE_TEST",
  APP_URL: "http://localhost:3000",
  STRIPE_SECRET_KEY: "sk_test_mocked_unit_key_12345",
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_test_mocked_unit_key_12345",
  STRIPE_WEBHOOK_SECRET: "whsec_mocked_unit_secret_12345",
};

test.before(async () => {
  clearRateLimits();
  await seedDatabase(prisma);
});

test("StripeCheckoutService: mocked checkout session creation, reuse, ownership, tampering, RBAC, and void/paid guards", async () => {
  clearRateLimits();

  const mayaOwner = (
    await AuthService.login({
      email: "maya@nebulavfx.demo",
      password: "RenderSure!Studio2026",
      ipAddress: "127.0.20.1",
    })
  ).actor;

  const liamMember = (
    await AuthService.login({
      email: "liam@nebulavfx.demo",
      password: "RenderSure!Artist2026",
      ipAddress: "127.0.20.2",
    })
  ).actor;

  const henrikKrono = (
    await AuthService.login({
      email: "henrik@kronoarchviz.demo",
      password: "RenderSure!Krono2026",
      ipAddress: "127.0.20.3",
    })
  ).actor;

  // Create fresh OPEN invoice for Nebula (Company A) for $45.00 (4500 minor USD)
  const openInv = await prisma.invoice.create({
    data: {
      companyId: mayaOwner.companyId!,
      invoiceNumber: `INV-P6-CHK-${Date.now()}`,
      status: "OPEN",
      currency: "USD",
      quotedMinor: 4500,
      actualUsageMinor: 4500,
      subtotalMinor: 4500,
      taxMinor: 0,
      amountPaidMinor: 0,
      totalMinor: 4500,
      isDemo: true,
    },
  });

  // Strict schema rejects client-supplied amountMinor / companyId tampering
  assert.throws(() =>
    createStripeCheckoutSchema.parse({
      invoiceId: openInv.id,
      amountMinor: 1,
      companyId: henrikKrono.companyId,
    })
  );

  // Mock Stripe SDK client recording parameters passed by server
  let capturedUnitAmount = 0;
  let capturedCurrency = "";
  let sessionCallCount = 0;

  const mockStripe: MinimalStripeCheckoutClient = {
    customers: {
      create: async (params) => ({ id: `cus_test_mock_${params.metadata?.companyId}` }),
    },
    checkout: {
      sessions: {
        create: async (params) => {
          sessionCallCount += 1;
          capturedUnitAmount = params.line_items[0].price_data.unit_amount;
          capturedCurrency = params.line_items[0].price_data.currency;
          const sid = `cs_test_mock_${Date.now()}_${sessionCallCount}`;
          return {
            id: sid,
            url: `https://checkout.stripe.com/c/pay/${sid}`,
            payment_intent: `pi_test_mock_${sessionCallCount}`,
            status: "open",
          };
        },
      },
    },
  };

  // 1. CUSTOMER_MEMBER lacks BILLING_CHECKOUT permission -> ForbiddenError
  await assert.rejects(
    () =>
      StripeCheckoutService.createInvoiceCheckoutSession(liamMember, openInv.id, {
        env: TEST_ENV,
        stripeClient: mockStripe,
      }),
    ForbiddenError
  );

  // 2. Company B cannot initiate checkout for Company A's invoice -> NotFoundError
  await assert.rejects(
    () =>
      StripeCheckoutService.createInvoiceCheckoutSession(henrikKrono, openInv.id, {
        env: TEST_ENV,
        stripeClient: mockStripe,
      }),
    NotFoundError
  );

  // 3. Company A owner initiates checkout -> creates PENDING Payment with server total (4500)
  const firstCheckout = await StripeCheckoutService.createInvoiceCheckoutSession(
    mayaOwner,
    openInv.id,
    { env: TEST_ENV, stripeClient: mockStripe }
  );
  assert.equal(firstCheckout.reusedExistingSession, false);
  assert.equal(capturedUnitAmount, 4500);
  assert.equal(capturedCurrency, "usd");
  assert.equal(firstCheckout.payment.status, "PENDING");
  assert.equal(firstCheckout.payment.mode, "STRIPE_TEST");
  assert.equal(firstCheckout.payment.paymentProvider, "STRIPE");
  assert.ok(firstCheckout.checkoutUrl.startsWith("https://checkout.stripe.com/"));

  // Invoice MUST still be OPEN until verified webhook arrives
  const invoiceAfterCreate = await prisma.invoice.findUniqueOrThrow({ where: { id: openInv.id } });
  assert.equal(invoiceAfterCreate.status, "OPEN");
  assert.equal(invoiceAfterCreate.amountPaidMinor, 0);

  // 4. Duplicate checkout click returns existing active PENDING session without calling Stripe twice
  const secondCheckout = await StripeCheckoutService.createInvoiceCheckoutSession(
    mayaOwner,
    openInv.id,
    { env: TEST_ENV, stripeClient: mockStripe }
  );
  assert.equal(secondCheckout.reusedExistingSession, true);
  assert.equal(secondCheckout.sessionId, firstCheckout.sessionId);
  assert.equal(sessionCallCount, 1);

  // 5. Company B cannot read Company A's invoice payment status -> NotFoundError
  await assert.rejects(
    () => StripePaymentService.getCompanyInvoicePaymentStatus(henrikKrono, openInv.id, TEST_ENV),
    NotFoundError
  );

  // 6. Voided & Paid invoices reject checkout
  const voidInv = await prisma.invoice.create({
    data: {
      companyId: mayaOwner.companyId!,
      invoiceNumber: `INV-P6-VOID-${Date.now()}`,
      status: "VOID",
      currency: "USD",
      quotedMinor: 1000,
      actualUsageMinor: 1000,
      subtotalMinor: 1000,
      totalMinor: 1000,
      isDemo: true,
    },
  });
  await assert.rejects(
    () =>
      StripeCheckoutService.createInvoiceCheckoutSession(mayaOwner, voidInv.id, {
        env: TEST_ENV,
        stripeClient: mockStripe,
      }),
    ConflictError
  );

  const paidInv = await prisma.invoice.create({
    data: {
      companyId: mayaOwner.companyId!,
      invoiceNumber: `INV-P6-PAID-${Date.now()}`,
      status: "PAID",
      currency: "USD",
      quotedMinor: 1000,
      actualUsageMinor: 1000,
      subtotalMinor: 1000,
      amountPaidMinor: 1000,
      totalMinor: 1000,
      isDemo: true,
    },
  });
  await assert.rejects(
    () =>
      StripeCheckoutService.createInvoiceCheckoutSession(mayaOwner, paidInv.id, {
        env: TEST_ENV,
        stripeClient: mockStripe,
      }),
    ConflictError
  );
});
