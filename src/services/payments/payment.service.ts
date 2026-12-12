import { ensureSqliteHardened, prisma } from "@/lib/db";
import { withSqliteRetry } from "@/lib/db-retry";
import { AppError, ConflictError, NotFoundError } from "@/lib/errors";
import { systemClock, type IClock } from "@/lib/clock";
import {
  assertPermission,
  requireTenantCompanyId,
  type AuthenticatedActor,
} from "@/lib/auth/rbac";
import { AuditLogService } from "@/services/audit/audit-log.service";
import { NotificationService } from "@/services/notifications/notification.service";

export interface DemoSettlementInput {
  amountMinor: number;
  currency: "USD" | "EUR" | "GBP";
  idempotencyKey?: string;
  notes?: string;
  simulateFailure?: boolean;
  clock?: IClock;
}

export const PaymentService = {
  /**
   * Records a strictly local OFFLINE DEMO settlement (no Stripe or real money).
   * Enforces currency matching, overpayment prevention, idempotency, and atomic invoice balance updates.
   */
  async recordDemoSettlement(
    actor: AuthenticatedActor,
    invoiceId: string,
    input: DemoSettlementInput
  ) {
    await ensureSqliteHardened();
    assertPermission(actor, "ADMIN_BILLING_OPERATIONS");
    const clock = input.clock ?? systemClock;
    const now = clock.now();

    if (!Number.isInteger(input.amountMinor) || input.amountMinor <= 0) {
      throw new AppError("Settlement amountMinor must be a positive integer.", 400, "INVALID_AMOUNT");
    }

    const idempotencyKey =
      input.idempotencyKey ??
      `demo_settle_${invoiceId}_${input.amountMinor}_${now.getTime()}`;

    return withSqliteRetry(() =>
      prisma.$transaction(async (tx) => {
        const existingIdemp = await tx.payment.findUnique({
          where: { idempotencyKey },
        });
        if (existingIdemp) {
          const inv = await tx.invoice.findUnique({ where: { id: invoiceId } });
          return { payment: existingIdemp, invoice: inv, deduplicated: true };
        }

        const invoice = await tx.invoice.findUnique({ where: { id: invoiceId } });
        if (!invoice) {
          throw new NotFoundError("Invoice not found.");
        }

        if (invoice.currency !== input.currency) {
          throw new AppError(
            `Currency mismatch: invoice is ${invoice.currency} but settlement requested ${input.currency}.`,
            400,
            "CURRENCY_MISMATCH"
          );
        }

        if (!["OPEN", "OVERDUE"].includes(invoice.status)) {
          throw new ConflictError(
            `Invoice in ${invoice.status} status cannot accept new demo settlements.`
          );
        }

        const remainingBalance = Math.max(0, invoice.totalMinor - invoice.amountPaidMinor);
        if (remainingBalance === 0) {
          throw new ConflictError("Invoice is already fully settled.");
        }

        if (input.amountMinor > remainingBalance) {
          throw new ConflictError(
            `Overpayment rejected: settlement ${input.amountMinor} exceeds remaining balance ${remainingBalance}.`
          );
        }

        const providerSessionId = `demo_offline_${invoice.invoiceNumber}_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

        if (input.simulateFailure) {
          const failedPayment = await tx.payment.create({
            data: {
              companyId: invoice.companyId,
              invoiceId: invoice.id,
              mode: "OFFLINE_DEMO",
              providerSessionId,
              idempotencyKey,
              status: "FAILED",
              amountMinor: input.amountMinor,
              currency: input.currency,
              failureReason: "Simulated offline demo settlement declined.",
              notes: input.notes ?? "OFFLINE DEMO MODE — NO REAL PAYMENT PROCESSED",
            },
          });

          await AuditLogService.record(
            {
              actorUserId: actor.userId,
              companyId: invoice.companyId,
              action: "DEMO_PAYMENT_FAILED",
              entityType: "Payment",
              entityId: failedPayment.id,
              metadata: {
                invoiceId: invoice.id,
                amountMinor: input.amountMinor,
                currency: input.currency,
              },
            },
            tx
          );

          return { payment: failedPayment, invoice, deduplicated: false };
        }

        const payment = await tx.payment.create({
          data: {
            companyId: invoice.companyId,
            invoiceId: invoice.id,
            mode: "OFFLINE_DEMO",
            providerSessionId,
            idempotencyKey,
            status: "SUCCEEDED",
            amountMinor: input.amountMinor,
            currency: input.currency,
            paidAt: now,
            notes: input.notes ?? "OFFLINE DEMO MODE — NO REAL PAYMENT PROCESSED",
          },
        });

        const newPaidMinor = invoice.amountPaidMinor + input.amountMinor;
        const isFullyPaid = newPaidMinor >= invoice.totalMinor;

        const updatedInvoice = await tx.invoice.update({
          where: { id: invoice.id },
          data: {
            amountPaidMinor: newPaidMinor,
            status: isFullyPaid ? "PAID" : invoice.status,
            paidAt: isFullyPaid ? now : null,
          },
        });

        await AuditLogService.record(
          {
            actorUserId: actor.userId,
            companyId: invoice.companyId,
            action: "DEMO_PAYMENT_RECORDED",
            entityType: "Payment",
            entityId: payment.id,
            metadata: {
              invoiceId: invoice.id,
              invoiceNumber: invoice.invoiceNumber,
              amountMinor: input.amountMinor,
              currency: input.currency,
              fullyPaid: isFullyPaid,
              mode: "OFFLINE_DEMO",
            },
          },
          tx
        );

        await NotificationService.emitForCompany(
          {
            companyId: invoice.companyId,
            category: "BILLING",
            severity: "SUCCESS",
            title: `Demo settlement recorded for ${invoice.invoiceNumber}`,
            message: `Offline demo payment of ${input.amountMinor} minor ${input.currency} applied (NO REAL PAYMENT PROCESSED).`,
            actionUrl: "/dashboard/billing",
          },
          tx
        );

        return { payment, invoice: updatedInvoice, deduplicated: false };
      })
    );
  },

  async listCompanyPayments(actor: AuthenticatedActor) {
    await ensureSqliteHardened();
    const companyId = requireTenantCompanyId(actor);
    return prisma.payment.findMany({
      where: { companyId },
      include: {
        invoice: { select: { invoiceNumber: true, status: true } },
        quote: { select: { quoteCode: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  },

  async listAdminPayments(actor: AuthenticatedActor) {
    await ensureSqliteHardened();
    assertPermission(actor, "ADMIN_BILLING_OPERATIONS");
    return prisma.payment.findMany({
      include: {
        company: { select: { id: true, name: true } },
        invoice: { select: { id: true, invoiceNumber: true, status: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  },
};
