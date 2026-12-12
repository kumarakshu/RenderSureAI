import { ensureSqliteHardened, prisma } from "@/lib/db";
import { withSqliteRetry } from "@/lib/db-retry";
import { systemClock, type IClock } from "@/lib/clock";
import { assertPermission, type AuthenticatedActor } from "@/lib/auth/rbac";
import { AuditLogService } from "@/services/audit/audit-log.service";
import { NotificationService } from "@/services/notifications/notification.service";

export interface ReconcileStripeSuccessInput {
  stripeEventId: string;
  eventType: string;
  sessionId: string;
  paymentIntentId?: string | null;
  stripeCustomerId?: string | null;
  amountTotalMinor: number;
  currency: string;
  invoiceId?: string | null;
  companyId?: string | null;
  paymentId?: string | null;
  providerStatus?: string | null;
  safeSummaryJson: string;
  clock?: IClock;
}

export interface ReconcileStripeOutcomeInput {
  stripeEventId: string;
  eventType: string;
  sessionId?: string | null;
  paymentIntentId?: string | null;
  invoiceId?: string | null;
  companyId?: string | null;
  paymentId?: string | null;
  providerStatus?: string | null;
  reason?: string;
  safeSummaryJson: string;
  clock?: IClock;
}

export const PaymentReconciliationService = {
  async reconcileSuccess(input: ReconcileStripeSuccessInput) {
    await ensureSqliteHardened();
    const now = (input.clock ?? systemClock).now();

    return withSqliteRetry(() =>
      prisma.$transaction(async (tx) => {
        const existingEvent = await tx.stripeWebhookEvent.findUnique({
          where: { eventId: input.stripeEventId },
        });
        if (
          existingEvent &&
          (existingEvent.processingStatus === "PROCESSED" ||
            existingEvent.processingStatus === "IGNORED")
        ) {
          return {
            deduplicated: true,
            processingStatus: existingEvent.processingStatus,
            invoice: null,
            payment: null,
          };
        }

        // Locate existing Payment row
        const existingPayment = input.paymentId
          ? await tx.payment.findUnique({ where: { id: input.paymentId } })
          : await tx.payment.findUnique({
              where: { providerSessionId: input.sessionId },
            });

        const resolvedInvoiceId = input.invoiceId ?? existingPayment?.invoiceId ?? null;
        if (!resolvedInvoiceId) {
          const evt = await tx.stripeWebhookEvent.upsert({
            where: { eventId: input.stripeEventId },
            update: {
              processingStatus: "FAILED",
              errorMessage: "Missing invoice reference in Stripe event metadata.",
              processedAt: now,
            },
            create: {
              eventId: input.stripeEventId,
              eventType: input.eventType,
              mode: "STRIPE_TEST",
              signatureVerified: true,
              processingStatus: "FAILED",
              payloadJson: input.safeSummaryJson,
              errorMessage: "Missing invoice reference in Stripe event metadata.",
              processedAt: now,
            },
          });
          return {
            deduplicated: false,
            processingStatus: evt.processingStatus,
            invoice: null,
            payment: existingPayment,
          };
        }

        const invoice = await tx.invoice.findUnique({ where: { id: resolvedInvoiceId } });
        if (!invoice) {
          const evt = await tx.stripeWebhookEvent.upsert({
            where: { eventId: input.stripeEventId },
            update: {
              processingStatus: "FAILED",
              relatedInvoiceId: resolvedInvoiceId,
              errorMessage: "Referenced invoice does not exist.",
              processedAt: now,
            },
            create: {
              eventId: input.stripeEventId,
              eventType: input.eventType,
              mode: "STRIPE_TEST",
              signatureVerified: true,
              processingStatus: "FAILED",
              relatedInvoiceId: resolvedInvoiceId,
              payloadJson: input.safeSummaryJson,
              errorMessage: "Referenced invoice does not exist.",
              processedAt: now,
            },
          });
          return {
            deduplicated: false,
            processingStatus: evt.processingStatus,
            invoice: null,
            payment: existingPayment,
          };
        }

        // Verify tenant ownership match if metadata supplied companyId
        if (input.companyId && input.companyId !== invoice.companyId) {
          await tx.stripeWebhookEvent.upsert({
            where: { eventId: input.stripeEventId },
            update: {
              processingStatus: "FAILED",
              relatedInvoiceId: invoice.id,
              errorMessage: "Company mismatch between Stripe metadata and invoice owner.",
              processedAt: now,
            },
            create: {
              eventId: input.stripeEventId,
              eventType: input.eventType,
              mode: "STRIPE_TEST",
              signatureVerified: true,
              processingStatus: "FAILED",
              relatedInvoiceId: invoice.id,
              payloadJson: input.safeSummaryJson,
              errorMessage: "Company mismatch between Stripe metadata and invoice owner.",
              processedAt: now,
            },
          });
          return {
            deduplicated: false,
            processingStatus: "FAILED" as const,
            invoice,
            payment: existingPayment,
          };
        }

        // Idempotency guard if this specific Payment row was already settled
        if (existingPayment?.status === "SUCCEEDED") {
          await tx.stripeWebhookEvent.upsert({
            where: { eventId: input.stripeEventId },
            update: {
              processingStatus: "PROCESSED",
              relatedInvoiceId: invoice.id,
              relatedPaymentId: existingPayment.id,
              processedAt: now,
            },
            create: {
              eventId: input.stripeEventId,
              eventType: input.eventType,
              mode: "STRIPE_TEST",
              signatureVerified: true,
              processingStatus: "PROCESSED",
              relatedInvoiceId: invoice.id,
              relatedPaymentId: existingPayment.id,
              payloadJson: input.safeSummaryJson,
              processedAt: now,
            },
          });
          return {
            deduplicated: true,
            processingStatus: "PROCESSED" as const,
            invoice,
            payment: existingPayment,
          };
        }

        // Reject VOID / CANCELLED / DRAFT invoices
        if (["VOID", "CANCELLED", "DRAFT"].includes(invoice.status)) {
          await tx.stripeWebhookEvent.upsert({
            where: { eventId: input.stripeEventId },
            update: {
              processingStatus: "FAILED",
              relatedInvoiceId: invoice.id,
              relatedPaymentId: existingPayment?.id ?? null,
              errorMessage: `Invoice ${invoice.invoiceNumber} is ${invoice.status} and cannot be settled.`,
              processedAt: now,
            },
            create: {
              eventId: input.stripeEventId,
              eventType: input.eventType,
              mode: "STRIPE_TEST",
              signatureVerified: true,
              processingStatus: "FAILED",
              relatedInvoiceId: invoice.id,
              relatedPaymentId: existingPayment?.id ?? null,
              payloadJson: input.safeSummaryJson,
              errorMessage: `Invoice ${invoice.invoiceNumber} is ${invoice.status} and cannot be settled.`,
              processedAt: now,
            },
          });
          return {
            deduplicated: false,
            processingStatus: "FAILED" as const,
            invoice,
            payment: existingPayment,
          };
        }

        // Verify currency match
        if (input.currency.toUpperCase() !== invoice.currency.toUpperCase()) {
          await tx.stripeWebhookEvent.upsert({
            where: { eventId: input.stripeEventId },
            update: {
              processingStatus: "FAILED",
              relatedInvoiceId: invoice.id,
              relatedPaymentId: existingPayment?.id ?? null,
              errorMessage: `Currency mismatch: invoice=${invoice.currency}, event=${input.currency}.`,
              processedAt: now,
            },
            create: {
              eventId: input.stripeEventId,
              eventType: input.eventType,
              mode: "STRIPE_TEST",
              signatureVerified: true,
              processingStatus: "FAILED",
              relatedInvoiceId: invoice.id,
              relatedPaymentId: existingPayment?.id ?? null,
              payloadJson: input.safeSummaryJson,
              errorMessage: `Currency mismatch: invoice=${invoice.currency}, event=${input.currency}.`,
              processedAt: now,
            },
          });
          return {
            deduplicated: false,
            processingStatus: "FAILED" as const,
            invoice,
            payment: existingPayment,
          };
        }

        const remainingBalance = Math.max(0, invoice.totalMinor - invoice.amountPaidMinor);
        if (
          !Number.isInteger(input.amountTotalMinor) ||
          input.amountTotalMinor <= 0 ||
          remainingBalance === 0 ||
          input.amountTotalMinor > remainingBalance
        ) {
          const msg = `Overpayment or settled invoice guard: amount=${input.amountTotalMinor}, remaining=${remainingBalance}.`;
          await tx.stripeWebhookEvent.upsert({
            where: { eventId: input.stripeEventId },
            update: {
              processingStatus: "FAILED",
              relatedInvoiceId: invoice.id,
              relatedPaymentId: existingPayment?.id ?? null,
              errorMessage: msg,
              processedAt: now,
            },
            create: {
              eventId: input.stripeEventId,
              eventType: input.eventType,
              mode: "STRIPE_TEST",
              signatureVerified: true,
              processingStatus: "FAILED",
              relatedInvoiceId: invoice.id,
              relatedPaymentId: existingPayment?.id ?? null,
              payloadJson: input.safeSummaryJson,
              errorMessage: msg,
              processedAt: now,
            },
          });
          await AuditLogService.record(
            {
              companyId: invoice.companyId,
              action: "STRIPE_OVERPAYMENT_OR_CONFLICT_BLOCKED",
              entityType: "Invoice",
              entityId: invoice.id,
              metadata: {
                stripeEventId: input.stripeEventId,
                amountTotalMinor: input.amountTotalMinor,
                remainingBalance,
              },
            },
            tx
          );
          return {
            deduplicated: false,
            processingStatus: "FAILED" as const,
            invoice,
            payment: existingPayment,
          };
        }

        // Upsert or update local Payment row -> SUCCEEDED
        const payment = existingPayment
          ? await tx.payment.update({
              where: { id: existingPayment.id },
              data: {
                mode: "STRIPE_TEST",
                paymentProvider: "STRIPE",
                stripeCustomerId: input.stripeCustomerId ?? existingPayment.stripeCustomerId,
                providerPaymentIntentId:
                  input.paymentIntentId ?? existingPayment.providerPaymentIntentId,
                providerStatus: input.providerStatus ?? "paid",
                status: "SUCCEEDED",
                paidAt: now,
                failureReason: null,
                notes: "STRIPE TEST MODE — NO REAL MONEY CHARGED.",
              },
            })
          : await tx.payment.create({
              data: {
                companyId: invoice.companyId,
                invoiceId: invoice.id,
                mode: "STRIPE_TEST",
                paymentProvider: "STRIPE",
                stripeCustomerId: input.stripeCustomerId ?? null,
                providerSessionId: input.sessionId,
                providerPaymentIntentId: input.paymentIntentId ?? null,
                providerStatus: input.providerStatus ?? "paid",
                idempotencyKey: `stripe_evt_${input.stripeEventId}`,
                status: "SUCCEEDED",
                amountMinor: input.amountTotalMinor,
                currency: invoice.currency,
                paidAt: now,
                notes: "STRIPE TEST MODE — NO REAL MONEY CHARGED.",
              },
            });

        const newPaidMinor = invoice.amountPaidMinor + input.amountTotalMinor;
        const isFullyPaid = newPaidMinor >= invoice.totalMinor;

        const updatedInvoice = await tx.invoice.update({
          where: { id: invoice.id },
          data: {
            amountPaidMinor: newPaidMinor,
            status: isFullyPaid ? "PAID" : invoice.status,
            paidAt: isFullyPaid ? now : null,
          },
        });

        await tx.stripeWebhookEvent.upsert({
          where: { eventId: input.stripeEventId },
          update: {
            processingStatus: "PROCESSED",
            relatedInvoiceId: updatedInvoice.id,
            relatedPaymentId: payment.id,
            errorMessage: null,
            processedAt: now,
          },
          create: {
            eventId: input.stripeEventId,
            eventType: input.eventType,
            mode: "STRIPE_TEST",
            signatureVerified: true,
            processingStatus: "PROCESSED",
            relatedInvoiceId: updatedInvoice.id,
            relatedPaymentId: payment.id,
            payloadJson: input.safeSummaryJson,
            processedAt: now,
          },
        });

        await AuditLogService.record(
          {
            companyId: invoice.companyId,
            action: "STRIPE_PAYMENT_RECONCILED",
            entityType: "Payment",
            entityId: payment.id,
            metadata: {
              invoiceId: updatedInvoice.id,
              invoiceNumber: updatedInvoice.invoiceNumber,
              stripeEventId: input.stripeEventId,
              amountMinor: input.amountTotalMinor,
              currency: updatedInvoice.currency,
              fullyPaid: isFullyPaid,
              mode: "STRIPE_TEST",
            },
          },
          tx
        );

        await NotificationService.emitForCompany(
          {
            companyId: invoice.companyId,
            category: "BILLING",
            severity: "SUCCESS",
            title: `Stripe Test Payment Confirmed · ${updatedInvoice.invoiceNumber}`,
            message: `Verified Stripe Test payment of ${input.amountTotalMinor} minor ${updatedInvoice.currency} applied (NO REAL MONEY CHARGED).`,
            actionUrl: "/dashboard/invoices",
          },
          tx
        );

        return {
          deduplicated: false,
          processingStatus: "PROCESSED" as const,
          invoice: updatedInvoice,
          payment,
        };
      })
    );
  },

  async reconcilePendingAsync(input: ReconcileStripeOutcomeInput) {
    await ensureSqliteHardened();
    const now = (input.clock ?? systemClock).now();

    return withSqliteRetry(() =>
      prisma.$transaction(async (tx) => {
        const existingEvent = await tx.stripeWebhookEvent.findUnique({
          where: { eventId: input.stripeEventId },
        });
        if (existingEvent?.processingStatus === "PROCESSED") {
          return { deduplicated: true, processingStatus: "PROCESSED" as const, payment: null };
        }

        const existingPayment = await findTargetPayment(tx, input);
        let updatedPayment = existingPayment;
        if (existingPayment && existingPayment.status !== "SUCCEEDED") {
          updatedPayment = await tx.payment.update({
            where: { id: existingPayment.id },
            data: {
              status: "PENDING",
              providerStatus: input.providerStatus ?? "unpaid",
              providerPaymentIntentId:
                input.paymentIntentId ?? existingPayment.providerPaymentIntentId,
            },
          });
        }

        await tx.stripeWebhookEvent.upsert({
          where: { eventId: input.stripeEventId },
          update: {
            processingStatus: "PROCESSED",
            relatedInvoiceId: updatedPayment?.invoiceId ?? input.invoiceId ?? null,
            relatedPaymentId: updatedPayment?.id ?? null,
            processedAt: now,
          },
          create: {
            eventId: input.stripeEventId,
            eventType: input.eventType,
            mode: "STRIPE_TEST",
            signatureVerified: true,
            processingStatus: "PROCESSED",
            relatedInvoiceId: updatedPayment?.invoiceId ?? input.invoiceId ?? null,
            relatedPaymentId: updatedPayment?.id ?? null,
            payloadJson: input.safeSummaryJson,
            processedAt: now,
          },
        });

        return {
          deduplicated: false,
          processingStatus: "PROCESSED" as const,
          payment: updatedPayment,
        };
      })
    );
  },

  async reconcileFailed(input: ReconcileStripeOutcomeInput) {
    await ensureSqliteHardened();
    const now = (input.clock ?? systemClock).now();

    return withSqliteRetry(() =>
      prisma.$transaction(async (tx) => {
        const existingEvent = await tx.stripeWebhookEvent.findUnique({
          where: { eventId: input.stripeEventId },
        });
        if (existingEvent?.processingStatus === "PROCESSED") {
          return { deduplicated: true, processingStatus: "PROCESSED" as const, payment: null };
        }

        const existingPayment = await findTargetPayment(tx, input);
        let updatedPayment = existingPayment;
        if (existingPayment && existingPayment.status !== "SUCCEEDED") {
          updatedPayment = await tx.payment.update({
            where: { id: existingPayment.id },
            data: {
              status: "FAILED",
              providerStatus: input.providerStatus ?? "payment_failed",
              providerPaymentIntentId:
                input.paymentIntentId ?? existingPayment.providerPaymentIntentId,
              failureReason:
                input.reason ?? "Stripe Test Mode payment failed or was declined.",
            },
          });

          await AuditLogService.record(
            {
              companyId: existingPayment.companyId,
              action: "STRIPE_PAYMENT_FAILED",
              entityType: "Payment",
              entityId: existingPayment.id,
              metadata: {
                stripeEventId: input.stripeEventId,
                invoiceId: existingPayment.invoiceId,
                reason: updatedPayment.failureReason,
              },
            },
            tx
          );

          await NotificationService.emitForCompany(
            {
              companyId: existingPayment.companyId,
              category: "BILLING",
              severity: "WARNING",
              title: "Stripe Test Payment Failed",
              message:
                updatedPayment.failureReason ??
                "Your test payment failed. Invoice balance remains unchanged; you may retry checkout.",
              actionUrl: "/dashboard/invoices",
            },
            tx
          );
        }

        await tx.stripeWebhookEvent.upsert({
          where: { eventId: input.stripeEventId },
          update: {
            processingStatus: "PROCESSED",
            relatedInvoiceId: updatedPayment?.invoiceId ?? input.invoiceId ?? null,
            relatedPaymentId: updatedPayment?.id ?? null,
            processedAt: now,
          },
          create: {
            eventId: input.stripeEventId,
            eventType: input.eventType,
            mode: "STRIPE_TEST",
            signatureVerified: true,
            processingStatus: "PROCESSED",
            relatedInvoiceId: updatedPayment?.invoiceId ?? input.invoiceId ?? null,
            relatedPaymentId: updatedPayment?.id ?? null,
            payloadJson: input.safeSummaryJson,
            processedAt: now,
          },
        });

        return {
          deduplicated: false,
          processingStatus: "PROCESSED" as const,
          payment: updatedPayment,
        };
      })
    );
  },

  async reconcileExpired(input: ReconcileStripeOutcomeInput) {
    await ensureSqliteHardened();
    const now = (input.clock ?? systemClock).now();

    return withSqliteRetry(() =>
      prisma.$transaction(async (tx) => {
        const existingEvent = await tx.stripeWebhookEvent.findUnique({
          where: { eventId: input.stripeEventId },
        });
        if (existingEvent?.processingStatus === "PROCESSED") {
          return { deduplicated: true, processingStatus: "PROCESSED" as const, payment: null };
        }

        const existingPayment = await findTargetPayment(tx, input);
        let updatedPayment = existingPayment;
        if (existingPayment && ["INITIATED", "PENDING"].includes(existingPayment.status)) {
          updatedPayment = await tx.payment.update({
            where: { id: existingPayment.id },
            data: {
              status: "EXPIRED",
              providerStatus: input.providerStatus ?? "expired",
              failureReason: "Stripe Checkout Session expired prior to completion.",
            },
          });

          await AuditLogService.record(
            {
              companyId: existingPayment.companyId,
              action: "STRIPE_CHECKOUT_EXPIRED",
              entityType: "Payment",
              entityId: existingPayment.id,
              metadata: {
                stripeEventId: input.stripeEventId,
                invoiceId: existingPayment.invoiceId,
              },
            },
            tx
          );
        }

        await tx.stripeWebhookEvent.upsert({
          where: { eventId: input.stripeEventId },
          update: {
            processingStatus: "PROCESSED",
            relatedInvoiceId: updatedPayment?.invoiceId ?? input.invoiceId ?? null,
            relatedPaymentId: updatedPayment?.id ?? null,
            processedAt: now,
          },
          create: {
            eventId: input.stripeEventId,
            eventType: input.eventType,
            mode: "STRIPE_TEST",
            signatureVerified: true,
            processingStatus: "PROCESSED",
            relatedInvoiceId: updatedPayment?.invoiceId ?? input.invoiceId ?? null,
            relatedPaymentId: updatedPayment?.id ?? null,
            payloadJson: input.safeSummaryJson,
            processedAt: now,
          },
        });

        return {
          deduplicated: false,
          processingStatus: "PROCESSED" as const,
          payment: updatedPayment,
        };
      })
    );
  },

  async getAdminReconciliationOverview(actor: AuthenticatedActor) {
    await ensureSqliteHardened();
    assertPermission(actor, "ADMIN_BILLING_OPERATIONS");

    const [payments, events] = await Promise.all([
      prisma.payment.findMany({
        select: { mode: true, status: true, amountMinor: true },
      }),
      prisma.stripeWebhookEvent.findMany({
        select: { processingStatus: true, signatureVerified: true },
      }),
    ]);

    return {
      totalPayments: payments.length,
      stripeTestSucceededCount: payments.filter(
        (p) => p.mode === "STRIPE_TEST" && p.status === "SUCCEEDED"
      ).length,
      stripeTestPendingCount: payments.filter(
        (p) => p.mode === "STRIPE_TEST" && ["INITIATED", "PENDING"].includes(p.status)
      ).length,
      stripeTestFailedOrExpiredCount: payments.filter(
        (p) => p.mode === "STRIPE_TEST" && ["FAILED", "EXPIRED"].includes(p.status)
      ).length,
      offlineDemoSucceededCount: payments.filter(
        (p) => p.mode === "OFFLINE_DEMO" && p.status === "SUCCEEDED"
      ).length,
      webhookEventsProcessed: events.filter((e) => e.processingStatus === "PROCESSED").length,
      webhookEventsFailed: events.filter((e) => e.processingStatus === "FAILED").length,
      webhookEventsTotal: events.length,
    };
  },
};

async function findTargetPayment(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  input: ReconcileStripeOutcomeInput
) {
  if (input.paymentId) {
    const byId = await tx.payment.findUnique({ where: { id: input.paymentId } });
    if (byId) return byId;
  }
  if (input.sessionId) {
    const bySession = await tx.payment.findUnique({
      where: { providerSessionId: input.sessionId },
    });
    if (bySession) return bySession;
  }
  if (input.paymentIntentId) {
    return tx.payment.findFirst({
      where: { providerPaymentIntentId: input.paymentIntentId },
      orderBy: { createdAt: "desc" },
    });
  }
  return null;
}
