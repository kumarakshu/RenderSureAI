import Stripe from "stripe";
import { AppError } from "@/lib/errors";

export type ActivePaymentMode = "STRIPE_TEST_MODE" | "OFFLINE_DEMO_MODE";

export type StripeConfigurationState =
  | "READY_TEST_MODE"
  | "OFFLINE_FALLBACK"
  | "INCOMPLETE"
  | "BLOCKED_LIVE_KEY";

export interface StripeSafeCapabilityStatus {
  mode: ActivePaymentMode;
  configurationState: StripeConfigurationState;
  stripeCheckoutEnabled: boolean;
  webhookVerificationEnabled: boolean;
  offlineDemoFallbackActive: boolean;
  liveKeyRejected: boolean;
  missingFields: string[];
  banner: string;
  warnings: string[];
  stripeModeEnv: string;
}

export interface EnvLike {
  [key: string]: string | undefined;
}

function isLiveSecretKey(val?: string): boolean {
  if (!val) return false;
  const trimmed = val.trim();
  return (
    trimmed.startsWith("sk_live_") ||
    trimmed.startsWith("rk_live_") ||
    trimmed.startsWith("whsec_live_")
  );
}

function isLivePublishableKey(val?: string): boolean {
  if (!val) return false;
  return val.trim().startsWith("pk_live_");
}

function isValidTestSecretKey(val?: string): boolean {
  if (!val) return false;
  const trimmed = val.trim();
  return trimmed.startsWith("sk_test_") || trimmed.startsWith("rk_test_");
}

function isValidTestPublishableKey(val?: string): boolean {
  if (!val) return false;
  return val.trim().startsWith("pk_test_");
}

export const StripeConfigurationService = {
  /**
   * Startup/request guardrail: strictly blocks any live Stripe secret or publishable key.
   */
  assertNoLiveStripeKeys(env: EnvLike = process.env): void {
    const sk = env.STRIPE_SECRET_KEY;
    const pk = env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
    const stripeMode = (env.STRIPE_MODE ?? "test").trim().toLowerCase();

    if (isLiveSecretKey(sk)) {
      throw new AppError(
        "Live Stripe secret keys (sk_live_/rk_live_) are strictly forbidden. Use TEST MODE keys (sk_test_) only.",
        500,
        "LIVE_STRIPE_KEY_FORBIDDEN"
      );
    }

    if (isLivePublishableKey(pk)) {
      throw new AppError(
        "Live Stripe publishable keys (pk_live_) are strictly forbidden. Use TEST MODE keys (pk_test_) only.",
        500,
        "LIVE_STRIPE_KEY_FORBIDDEN"
      );
    }

    if (stripeMode === "live" || stripeMode === "production") {
      throw new AppError(
        "STRIPE_MODE=live is strictly forbidden. Only STRIPE_MODE=test is allowed.",
        500,
        "LIVE_STRIPE_MODE_FORBIDDEN"
      );
    }
  },

  /**
   * Inspects environment configuration without exposing any secret values or crashing when absent.
   */
  getSafeCapabilityStatus(env: EnvLike = process.env): StripeSafeCapabilityStatus {
    const sk = env.STRIPE_SECRET_KEY?.trim() || "";
    const pk = env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.trim() || "";
    const whsec = env.STRIPE_WEBHOOK_SECRET?.trim() || "";
    const stripeModeEnv = (env.STRIPE_MODE ?? "test").trim().toLowerCase();
    const paymentModeEnv = (env.PAYMENT_MODE ?? "").trim().toUpperCase();

    const warnings: string[] = [];

    if (
      isLiveSecretKey(sk) ||
      isLivePublishableKey(pk) ||
      stripeModeEnv === "live" ||
      stripeModeEnv === "production"
    ) {
      return {
        mode: "OFFLINE_DEMO_MODE",
        configurationState: "BLOCKED_LIVE_KEY",
        stripeCheckoutEnabled: false,
        webhookVerificationEnabled: false,
        offlineDemoFallbackActive: true,
        liveKeyRejected: true,
        missingFields: [],
        banner: "OFFLINE DEMO MODE — Live Stripe keys rejected by zero-budget guardrail.",
        warnings: [
          "Live Stripe credentials (sk_live_/pk_live_) or live mode detected and blocked.",
        ],
        stripeModeEnv,
      };
    }

    // Explicit offline override via PAYMENT_MODE=OFFLINE_DEMO when no Stripe test intent is requested
    const anyStripeKeySet = Boolean(sk || pk || whsec);
    if (!anyStripeKeySet || paymentModeEnv === "OFFLINE_DEMO") {
      if (anyStripeKeySet && paymentModeEnv === "OFFLINE_DEMO") {
        warnings.push("PAYMENT_MODE=OFFLINE_DEMO is active; Stripe Test Checkout is paused.");
      }
      return {
        mode: "OFFLINE_DEMO_MODE",
        configurationState: "OFFLINE_FALLBACK",
        stripeCheckoutEnabled: false,
        webhookVerificationEnabled: Boolean(whsec),
        offlineDemoFallbackActive: true,
        liveKeyRejected: false,
        missingFields: anyStripeKeySet
          ? []
          : ["STRIPE_SECRET_KEY", "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY", "STRIPE_WEBHOOK_SECRET"],
        banner: "OFFLINE DEMO MODE — NO REAL PAYMENT PROCESSED.",
        warnings,
        stripeModeEnv,
      };
    }

    const missingFields: string[] = [];
    if (!sk) missingFields.push("STRIPE_SECRET_KEY");
    else if (!isValidTestSecretKey(sk)) {
      warnings.push("STRIPE_SECRET_KEY must start with sk_test_ in test mode.");
      missingFields.push("STRIPE_SECRET_KEY");
    }

    if (!pk) missingFields.push("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY");
    else if (!isValidTestPublishableKey(pk)) {
      warnings.push("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY must start with pk_test_ in test mode.");
      missingFields.push("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY");
    }

    if (!whsec) {
      missingFields.push("STRIPE_WEBHOOK_SECRET");
    }

    if (missingFields.length > 0) {
      return {
        mode: "OFFLINE_DEMO_MODE",
        configurationState: "INCOMPLETE",
        stripeCheckoutEnabled: false,
        webhookVerificationEnabled: Boolean(whsec),
        offlineDemoFallbackActive: true,
        liveKeyRejected: false,
        missingFields,
        banner:
          "OFFLINE DEMO MODE — Stripe Test configuration incomplete; safely using local demo fallback.",
        warnings,
        stripeModeEnv,
      };
    }

    return {
      mode: "STRIPE_TEST_MODE",
      configurationState: "READY_TEST_MODE",
      stripeCheckoutEnabled: true,
      webhookVerificationEnabled: true,
      offlineDemoFallbackActive: false,
      liveKeyRejected: false,
      missingFields: [],
      banner: "STRIPE TEST MODE — NO REAL MONEY WILL BE CHARGED.",
      warnings,
      stripeModeEnv,
    };
  },

  assertTestModeReady(env: EnvLike = process.env): StripeSafeCapabilityStatus {
    this.assertNoLiveStripeKeys(env);
    const status = this.getSafeCapabilityStatus(env);
    if (!status.stripeCheckoutEnabled) {
      throw new AppError(
        `Stripe Test Mode checkout is unavailable (${status.configurationState}). Missing or disabled: ${status.missingFields.join(", ") || "PAYMENT_MODE=OFFLINE_DEMO"}.`,
        503,
        "STRIPE_TEST_MODE_UNAVAILABLE"
      );
    }
    return status;
  },

  getWebhookSecret(env: EnvLike = process.env): string {
    this.assertNoLiveStripeKeys(env);
    const secret = env.STRIPE_WEBHOOK_SECRET?.trim();
    if (!secret) {
      throw new AppError(
        "STRIPE_WEBHOOK_SECRET is not configured.",
        503,
        "STRIPE_WEBHOOK_NOT_CONFIGURED"
      );
    }
    return secret;
  },

  getAppUrl(env: EnvLike = process.env): string {
    const raw = env.APP_URL?.trim() || "http://localhost:3000";
    return raw.endsWith("/") ? raw.slice(0, -1) : raw;
  },

  createStripeClient(env: EnvLike = process.env): Stripe {
    this.assertNoLiveStripeKeys(env);
    const sk = env.STRIPE_SECRET_KEY?.trim();
    if (!sk || !isValidTestSecretKey(sk)) {
      throw new AppError(
        "A valid Stripe TEST MODE secret key (sk_test_...) is required.",
        503,
        "STRIPE_SECRET_MISSING"
      );
    }
    return new Stripe(sk);
  },
};
