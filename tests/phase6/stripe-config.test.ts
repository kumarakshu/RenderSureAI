import test from "node:test";
import assert from "node:assert/strict";
import { StripeConfigurationService } from "../../src/services/stripe/stripe-config.service";
import { AppError } from "../../src/lib/errors";

test("StripeConfig: falls back cleanly to OFFLINE_DEMO_MODE when credentials are absent", () => {
  const cap = StripeConfigurationService.getSafeCapabilityStatus({});
  assert.equal(cap.mode, "OFFLINE_DEMO_MODE");
  assert.equal(cap.configurationState, "OFFLINE_FALLBACK");
  assert.equal(cap.stripeCheckoutEnabled, false);
  assert.equal(cap.offlineDemoFallbackActive, true);
  assert.equal(cap.liveKeyRejected, false);
});

test("StripeConfig: respects PAYMENT_MODE=OFFLINE_DEMO even when test keys exist", () => {
  const cap = StripeConfigurationService.getSafeCapabilityStatus({
    PAYMENT_MODE: "OFFLINE_DEMO",
    STRIPE_MODE: "test",
    STRIPE_SECRET_KEY: "sk_test_mock123",
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_test_mock123",
    STRIPE_WEBHOOK_SECRET: "whsec_mock123",
  });
  assert.equal(cap.mode, "OFFLINE_DEMO_MODE");
  assert.equal(cap.stripeCheckoutEnabled, false);
  assert.equal(cap.offlineDemoFallbackActive, true);
});

test("StripeConfig: accepts valid Stripe Test Mode keys cleanly without exposing secrets", () => {
  const cap = StripeConfigurationService.getSafeCapabilityStatus({
    STRIPE_MODE: "test",
    STRIPE_SECRET_KEY: "sk_test_51mockSecretKeyForUnitTests",
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_test_51mockPublishableKey",
    STRIPE_WEBHOOK_SECRET: "whsec_mockWebhookSecretValue",
  });
  assert.equal(cap.mode, "STRIPE_TEST_MODE");
  assert.equal(cap.configurationState, "READY_TEST_MODE");
  assert.equal(cap.stripeCheckoutEnabled, true);
  assert.equal(cap.webhookVerificationEnabled, true);
  assert.equal(JSON.stringify(cap).includes("sk_test_"), false);
  assert.equal(JSON.stringify(cap).includes("whsec_"), false);
});

test("StripeConfig: handles incomplete test credentials cleanly", () => {
  const cap = StripeConfigurationService.getSafeCapabilityStatus({
    STRIPE_MODE: "test",
    STRIPE_SECRET_KEY: "sk_test_partialOnly",
  });
  assert.equal(cap.mode, "OFFLINE_DEMO_MODE");
  assert.equal(cap.configurationState, "INCOMPLETE");
  assert.equal(cap.stripeCheckoutEnabled, false);
  assert.ok(cap.missingFields.includes("STRIPE_WEBHOOK_SECRET"));
});

test("StripeConfig: rejects live secret key, live publishable key, and STRIPE_MODE=live", () => {
  assert.throws(
    () =>
      StripeConfigurationService.assertNoLiveStripeKeys({
        STRIPE_SECRET_KEY: "sk_live_forbidden123",
      }),
    AppError
  );

  assert.throws(
    () =>
      StripeConfigurationService.assertNoLiveStripeKeys({
        NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_live_forbidden123",
      }),
    AppError
  );

  assert.throws(
    () =>
      StripeConfigurationService.assertNoLiveStripeKeys({
        STRIPE_MODE: "live",
      }),
    AppError
  );

  const capLive = StripeConfigurationService.getSafeCapabilityStatus({
    STRIPE_SECRET_KEY: "sk_live_forbidden",
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_live_forbidden",
  });
  assert.equal(capLive.configurationState, "BLOCKED_LIVE_KEY");
  assert.equal(capLive.liveKeyRejected, true);
  assert.equal(capLive.stripeCheckoutEnabled, false);
});
