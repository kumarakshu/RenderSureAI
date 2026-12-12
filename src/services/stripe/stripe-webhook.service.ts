import type Stripe from "stripe";
import { ensureSqliteHardened, prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { StripeConfigurationService, type EnvLike } from "@/services/stripe/stripe-config.service";
import { PaymentReconciliationService } from "@/services/stripe/payment-reconciliation.service";
import { AuditLogService } from "@/services/audit/audit-log.service";

export interface WebhookDeps {
  env?: EnvLike;
  constructEvent?: (rawBody: string, signature: string, webhookSecret: string) => Stripe.Event;
}

export const StripeWebhookService = {
  async processRawWebhook(rawBody: string, signature: string | null, deps?: WebhookDeps) {
    await ensureSqliteHardened();
    const env = deps?.env ?? process.env;
    const webhookSecret = StripeConfigurationService.getWebhookSecret(env);

    if (!signature || !rawBody) {
      await AuditLogService.record({
        action: "STRIPE_WEBHOOK_SIGNATURE_MISSING",
        entityType: "StripeWebhookEvent",
        entityId: "missing",
        metadata: { hasSignature: Boolean(signature), hasBody: Boolean(rawBody) },
      });
      throw new AppError("Missing Stripe-Signature header or raw body.", 400, "INVALID_WEBHOOK_SIGNATURE");
    }

    let event: Stripe.Event;
    try {
      if (deps?.constructEvent) {
        event = deps.constructEvent(rawBody, signature, webhookSecret);
      } else {
        const stripe = StripeConfigurationService.createStripeClient(env);
        event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
      }
    } catch {
      await AuditLogService.record({
        action: "STRIPE_WEBHOOK_SIGNATURE_INVALID",
        entityType: "StripeWebhookEvent",
        entityId: "invalid",
        metadata: { verified: false },
      });
      throw new AppError("Invalid Stripe webhook signature.", 400, "INVALID_WEBHOOK_SIGNATURE");
    }

    if (event.livemode) {
      throw new AppError("Live mode Stripe webhook events are rejected.", 400, "LIVE_WEBHOOK_REJECTED");
    }

    // Fast path idempotency check
    const existing = await prisma.stripeWebhookEvent.findUnique({
      where: { eventId: event.id },
    });
    if (
      existing &&
      (existing.processingStatus === "PROCESSED" || existing.processingStatus === "IGNORED")
    ) {
      return {
        received: true,
        deduplicated: true,
        eventId: event.id,
        eventType: event.type,
        processingStatus: existing.processingStatus,
      };
    }

    const safeSummary = JSON.stringify({
      eventId: event.id,
      type: event.type,
      created: event.created,
      livemode: event.livemode,
    });

    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const meta = session.metadata ?? {};
        const paymentIntentId =
          typeof session.payment_intent === "string"
            ? session.payment_intent
            : session.payment_intent?.id ?? null;

        if (session.payment_status === "paid") {
          const result = await PaymentReconciliationService.reconcileSuccess({
            stripeEventId: event.id,
            eventType: event.type,
            sessionId: session.id,
            paymentIntentId,
            stripeCustomerId: typeof session.customer === "string" ? session.customer : null,
            amountTotalMinor: session.amount_total ?? Number(meta.expectedAmountMinor ?? 0),
            currency: (session.currency ?? meta.expectedCurrency ?? "USD").toUpperCase(),
            invoiceId: meta.invoiceId ?? session.client_reference_id ?? null,
            companyId: meta.companyId ?? null,
            paymentId: meta.paymentId ?? null,
            providerStatus: session.payment_status,
            safeSummaryJson: safeSummary,
          });
          return {
            received: true,
            deduplicated: result.deduplicated,
            eventId: event.id,
            eventType: event.type,
            processingStatus: result.processingStatus,
          };
        }

        const pendingRes = await PaymentReconciliationService.reconcilePendingAsync({
          stripeEventId: event.id,
          eventType: event.type,
          sessionId: session.id,
          paymentIntentId,
          invoiceId: meta.invoiceId ?? session.client_reference_id ?? null,
          companyId: meta.companyId ?? null,
          paymentId: meta.paymentId ?? null,
          providerStatus: session.payment_status ?? "unpaid",
          safeSummaryJson: safeSummary,
        });
        return {
          received: true,
          deduplicated: pendingRes.deduplicated,
          eventId: event.id,
          eventType: event.type,
          processingStatus: pendingRes.processingStatus,
        };
      }

      case "checkout.session.async_payment_succeeded": {
        const session = event.data.object as Stripe.Checkout.Session;
        const meta = session.metadata ?? {};
        const paymentIntentId =
          typeof session.payment_intent === "string"
            ? session.payment_intent
            : session.payment_intent?.id ?? null;

        const result = await PaymentReconciliationService.reconcileSuccess({
          stripeEventId: event.id,
          eventType: event.type,
          sessionId: session.id,
          paymentIntentId,
          stripeCustomerId: typeof session.customer === "string" ? session.customer : null,
          amountTotalMinor: session.amount_total ?? Number(meta.expectedAmountMinor ?? 0),
          currency: (session.currency ?? meta.expectedCurrency ?? "USD").toUpperCase(),
          invoiceId: meta.invoiceId ?? session.client_reference_id ?? null,
          companyId: meta.companyId ?? null,
          paymentId: meta.paymentId ?? null,
          providerStatus: "paid",
          safeSummaryJson: safeSummary,
        });
        return {
          received: true,
          deduplicated: result.deduplicated,
          eventId: event.id,
          eventType: event.type,
          processingStatus: result.processingStatus,
        };
      }

      case "checkout.session.async_payment_failed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const meta = session.metadata ?? {};
        const paymentIntentId =
          typeof session.payment_intent === "string"
            ? session.payment_intent
            : session.payment_intent?.id ?? null;

        const result = await PaymentReconciliationService.reconcileFailed({
          stripeEventId: event.id,
          eventType: event.type,
          sessionId: session.id,
          paymentIntentId,
          invoiceId: meta.invoiceId ?? session.client_reference_id ?? null,
          companyId: meta.companyId ?? null,
          paymentId: meta.paymentId ?? null,
          providerStatus: "async_payment_failed",
          reason: "Asynchronous Stripe Test payment failed.",
          safeSummaryJson: safeSummary,
        });
        return {
          received: true,
          deduplicated: result.deduplicated,
          eventId: event.id,
          eventType: event.type,
          processingStatus: result.processingStatus,
        };
      }

      case "checkout.session.expired": {
        const session = event.data.object as Stripe.Checkout.Session;
        const meta = session.metadata ?? {};
        const result = await PaymentReconciliationService.reconcileExpired({
          stripeEventId: event.id,
          eventType: event.type,
          sessionId: session.id,
          invoiceId: meta.invoiceId ?? session.client_reference_id ?? null,
          companyId: meta.companyId ?? null,
          paymentId: meta.paymentId ?? null,
          providerStatus: "expired",
          safeSummaryJson: safeSummary,
        });
        return {
          received: true,
          deduplicated: result.deduplicated,
          eventId: event.id,
          eventType: event.type,
          processingStatus: result.processingStatus,
        };
      }

      case "payment_intent.payment_failed": {
        const pi = event.data.object as Stripe.PaymentIntent;
        const meta = pi.metadata ?? {};
        const result = await PaymentReconciliationService.reconcileFailed({
          stripeEventId: event.id,
          eventType: event.type,
          paymentIntentId: pi.id,
          invoiceId: meta.invoiceId ?? null,
          companyId: meta.companyId ?? null,
          paymentId: meta.paymentId ?? null,
          providerStatus: pi.status,
          reason: pi.last_payment_error?.message ?? "Stripe Test PaymentIntent failed.",
          safeSummaryJson: safeSummary,
        });
        return {
          received: true,
          deduplicated: result.deduplicated,
          eventId: event.id,
          eventType: event.type,
          processingStatus: result.processingStatus,
        };
      }

      default: {
        await prisma.stripeWebhookEvent.upsert({
          where: { eventId: event.id },
          update: { processingStatus: "IGNORED", processedAt: new Date() },
          create: {
            eventId: event.id,
            eventType: event.type,
            mode: "STRIPE_TEST",
            signatureVerified: true,
            processingStatus: "IGNORED",
            payloadJson: safeSummary,
            processedAt: new Date(),
          },
        });
        return {
          received: true,
          deduplicated: false,
          eventId: event.id,
          eventType: event.type,
          processingStatus: "IGNORED" as const,
        };
      }
    }
  },
};
