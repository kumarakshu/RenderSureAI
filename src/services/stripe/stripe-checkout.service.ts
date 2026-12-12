import crypto from "crypto";
import { ensureSqliteHardened, prisma } from "@/lib/db";
import { AppError, ConflictError, NotFoundError } from "@/lib/errors";
import {
  assertPermission,
  requireTenantCompanyId,
  type AuthenticatedActor,
} from "@/lib/auth/rbac";
import { StripeConfigurationService, type EnvLike } from "@/services/stripe/stripe-config.service";
import {
  StripePaymentService,
  type MinimalStripeCustomerClient,
} from "@/services/stripe/stripe-payment.service";
import { AuditLogService } from "@/services/audit/audit-log.service";

export interface MinimalStripeCheckoutClient extends MinimalStripeCustomerClient {
  checkout: {
    sessions: {
      create(
        params: {
          mode: "payment";
          customer: string;
          client_reference_id: string;
          payment_method_types?: Array<"card">;
          line_items: Array<{
            quantity: number;
            price_data: {
              currency: string;
              unit_amount: number;
              product_data: {
                name: string;
                description?: string;
              };
            };
          }>;
          metadata: Record<string, string>;
          payment_intent_data?: {
            metadata: Record<string, string>;
          };
          success_url: string;
          cancel_url: string;
        },
        options?: { idempotencyKey?: string }
      ): Promise<{
        id: string;
        url: string | null;
        payment_intent?: string | { id: string } | null;
        status?: string | null;
      }>;
    };
  };
}

export interface CreateCheckoutDeps {
  env?: EnvLike;
  stripeClient?: MinimalStripeCheckoutClient;
}

export const StripeCheckoutService = {
  async createInvoiceCheckoutSession(
    actor: AuthenticatedActor,
    invoiceId: string,
    deps?: CreateCheckoutDeps
  ) {
    await ensureSqliteHardened();
    assertPermission(actor, "BILLING_CHECKOUT");
    const companyId = requireTenantCompanyId(actor);

    const env = deps?.env ?? process.env;
    StripeConfigurationService.assertTestModeReady(env);
    const appUrl = StripeConfigurationService.getAppUrl(env);

    // Tenant-scoped server lookup — never trust client amount, currency, or companyId
    const invoice = await prisma.invoice.findFirst({
      where: { id: invoiceId, companyId },
      include: {
        company: {
          select: { id: true, name: true, billingEmail: true, defaultCurrency: true },
        },
      },
    });

    if (!invoice || invoice.status === "DRAFT") {
      throw new NotFoundError("Invoice not found.");
    }

    if (["VOID", "CANCELLED"].includes(invoice.status)) {
      throw new ConflictError(`Invoice ${invoice.invoiceNumber} is ${invoice.status} and cannot be paid.`);
    }

    if (["PAID", "CREDITED"].includes(invoice.status)) {
      throw new ConflictError(`Invoice ${invoice.invoiceNumber} is already settled (${invoice.status}).`);
    }

    if (!["OPEN", "OVERDUE"].includes(invoice.status)) {
      throw new ConflictError(`Invoice in ${invoice.status} status is not eligible for checkout.`);
    }

    const remainingMinor = Math.max(0, invoice.totalMinor - invoice.amountPaidMinor);
    if (!Number.isInteger(remainingMinor) || remainingMinor <= 0) {
      throw new ConflictError("Remaining invoice balance is zero.");
    }

    if (!["USD", "EUR", "GBP"].includes(invoice.currency)) {
      throw new AppError(`Unsupported invoice currency: ${invoice.currency}`, 400, "UNSUPPORTED_CURRENCY");
    }

    // Prevent duplicate active open checkout attempts for identical invoice + balance
    const existingPending = await prisma.payment.findFirst({
      where: {
        invoiceId: invoice.id,
        companyId,
        mode: "STRIPE_TEST",
        paymentProvider: "STRIPE",
        status: "PENDING",
        amountMinor: remainingMinor,
        currency: invoice.currency,
        checkoutUrl: { not: null },
      },
      orderBy: { createdAt: "desc" },
    });

    if (existingPending && existingPending.checkoutUrl) {
      return {
        payment: existingPending,
        checkoutUrl: existingPending.checkoutUrl,
        sessionId: existingPending.providerSessionId,
        reusedExistingSession: true,
        banner: "STRIPE TEST MODE — NO REAL MONEY WILL BE CHARGED.",
      };
    }

    const stripeClient = deps?.stripeClient ?? StripeConfigurationService.createStripeClient(env);
    const stripeCustomer = await StripePaymentService.ensureStripeTestCustomer(
      invoice.company,
      stripeClient
    );

    const attemptNonce = crypto.randomBytes(6).toString("hex");
    const idempotencyKey = `chk_${invoice.id}_${remainingMinor}_${attemptNonce}`;
    const tempSessionPlaceholder = `pending_${idempotencyKey}`;

    const payment = await prisma.payment.create({
      data: {
        companyId,
        invoiceId: invoice.id,
        mode: "STRIPE_TEST",
        paymentProvider: "STRIPE",
        stripeCustomerId: stripeCustomer.stripeCustomerId,
        providerSessionId: tempSessionPlaceholder,
        providerStatus: "creating",
        idempotencyKey,
        status: "INITIATED",
        amountMinor: remainingMinor,
        currency: invoice.currency,
        notes: "STRIPE TEST MODE — NO REAL MONEY CHARGED.",
      },
    });

    const metadata: Record<string, string> = {
      companyId,
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      paymentId: payment.id,
      expectedAmountMinor: String(remainingMinor),
      expectedCurrency: invoice.currency,
      envMode: "STRIPE_TEST",
    };

    try {
      const session = await stripeClient.checkout.sessions.create(
        {
          mode: "payment",
          customer: stripeCustomer.stripeCustomerId,
          client_reference_id: invoice.id,
          payment_method_types: ["card"],
          line_items: [
            {
              quantity: 1,
              price_data: {
                currency: invoice.currency.toLowerCase(),
                unit_amount: remainingMinor,
                product_data: {
                  name: `RenderSure AI Invoice ${invoice.invoiceNumber} (Test Mode)`,
                  description: "Simulated GPU rendering compute settlement — NO REAL MONEY CHARGED",
                },
              },
            },
          ],
          metadata,
          payment_intent_data: { metadata },
          success_url: `${appUrl}/dashboard/invoices?checkout=success&invoiceId=${encodeURIComponent(invoice.id)}&session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: `${appUrl}/dashboard/invoices?checkout=cancelled&invoiceId=${encodeURIComponent(invoice.id)}`,
        },
        { idempotencyKey }
      );

      if (!session.url) {
        throw new AppError("Stripe Checkout Session did not return a redirect URL.", 502, "STRIPE_NO_URL");
      }

      const paymentIntentId =
        typeof session.payment_intent === "string"
          ? session.payment_intent
          : session.payment_intent?.id ?? null;

      const updatedPayment = await prisma.payment.update({
        where: { id: payment.id },
        data: {
          providerSessionId: session.id,
          providerPaymentIntentId: paymentIntentId,
          providerStatus: session.status ?? "open",
          checkoutUrl: session.url,
          status: "PENDING",
        },
      });

      await AuditLogService.record({
        actorUserId: actor.userId,
        companyId,
        action: "STRIPE_CHECKOUT_SESSION_CREATED",
        entityType: "Payment",
        entityId: updatedPayment.id,
        metadata: {
          invoiceId: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          amountMinor: remainingMinor,
          currency: invoice.currency,
          stripeSessionId: session.id,
          mode: "STRIPE_TEST",
        },
      });

      return {
        payment: updatedPayment,
        checkoutUrl: session.url,
        sessionId: session.id,
        reusedExistingSession: false,
        banner: "STRIPE TEST MODE — NO REAL MONEY WILL BE CHARGED.",
      };
    } catch (error) {
      await prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: "FAILED",
          providerStatus: "creation_failed",
          failureReason:
            error instanceof Error ? error.message.slice(0, 240) : "Checkout initialization failed.",
        },
      });
      throw error;
    }
  },
};
