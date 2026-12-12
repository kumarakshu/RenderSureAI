import { ensureSqliteHardened, prisma } from "@/lib/db";
import { withSqliteRetry } from "@/lib/db-retry";
import { ConflictError, NotFoundError } from "@/lib/errors";
import { systemClock, type IClock } from "@/lib/clock";
import {
  assertPermission,
  requireTenantCompanyId,
  type AuthenticatedActor,
} from "@/lib/auth/rbac";
import { BillingReconciliationService } from "@/services/billing/billing-reconciliation.service";
import { AuditLogService } from "@/services/audit/audit-log.service";
import { NotificationService } from "@/services/notifications/notification.service";

export const InvoiceService = {
  async createFromUnbilledUsage(
    actor: AuthenticatedActor,
    companyId: string,
    options?: {
      period?: string;
      dueDays?: number;
      issueImmediately?: boolean;
      clock?: IClock;
    }
  ) {
    return BillingReconciliationService.reconcileCompanyUsage(actor, companyId, options);
  },

  async issueInvoice(
    actor: AuthenticatedActor,
    invoiceId: string,
    clock: IClock = systemClock
  ) {
    await ensureSqliteHardened();
    assertPermission(actor, "ADMIN_BILLING_OPERATIONS");
    const now = clock.now();

    return withSqliteRetry(() =>
      prisma.$transaction(async (tx) => {
        const invoice = await tx.invoice.findUnique({ where: { id: invoiceId } });
        if (!invoice) throw new NotFoundError("Invoice not found.");

        if (invoice.status !== "DRAFT") {
          throw new ConflictError(
            `Only DRAFT invoices can be issued (current status: ${invoice.status}).`
          );
        }

        const dueAt = invoice.dueAt ?? new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
        const updated = await tx.invoice.update({
          where: { id: invoice.id },
          data: {
            status: "OPEN",
            issuedAt: now,
            dueAt,
          },
          include: { lineItems: { orderBy: { sortOrder: "asc" } } },
        });

        await AuditLogService.record(
          {
            actorUserId: actor.userId,
            companyId: invoice.companyId,
            action: "INVOICE_ISSUED",
            entityType: "Invoice",
            entityId: invoice.id,
            metadata: {
              invoiceNumber: invoice.invoiceNumber,
              totalMinor: invoice.totalMinor,
              currency: invoice.currency,
            },
          },
          tx
        );

        await NotificationService.emitForCompany(
          {
            companyId: invoice.companyId,
            category: "BILLING",
            severity: "INFO",
            title: `Invoice ${invoice.invoiceNumber} issued (Demo)`,
            message: `Demo invoice ${invoice.invoiceNumber} for ${invoice.totalMinor} minor ${invoice.currency} is ready for review.`,
            actionUrl: "/dashboard/invoices",
          },
          tx
        );

        return updated;
      })
    );
  },

  async voidInvoice(
    actor: AuthenticatedActor,
    invoiceId: string,
    reason: string,
    clock: IClock = systemClock
  ) {
    await ensureSqliteHardened();
    assertPermission(actor, "ADMIN_BILLING_OPERATIONS");
    const now = clock.now();

    return withSqliteRetry(() =>
      prisma.$transaction(async (tx) => {
        const invoice = await tx.invoice.findUnique({ where: { id: invoiceId } });
        if (!invoice) throw new NotFoundError("Invoice not found.");

        if (!["DRAFT", "OPEN", "OVERDUE"].includes(invoice.status)) {
          throw new ConflictError(
            `Cannot void invoice in ${invoice.status} state.`
          );
        }
        if (invoice.amountPaidMinor > 0) {
          throw new ConflictError(
            "Cannot void an invoice that already has recorded settlements. Reverse payments first."
          );
        }

        const updated = await tx.invoice.update({
          where: { id: invoice.id },
          data: {
            status: "VOID",
            voidedAt: now,
            voidReason: reason.trim(),
          },
          include: { lineItems: { orderBy: { sortOrder: "asc" } } },
        });

        // Release unbilled usage ONLY if invoice was still DRAFT (never issued)
        if (invoice.status === "DRAFT") {
          await tx.renderingUsage.updateMany({
            where: { invoiceId: invoice.id },
            data: { invoiceId: null },
          });
        }

        await AuditLogService.record(
          {
            actorUserId: actor.userId,
            companyId: invoice.companyId,
            action: "INVOICE_VOIDED",
            entityType: "Invoice",
            entityId: invoice.id,
            metadata: {
              invoiceNumber: invoice.invoiceNumber,
              previousStatus: invoice.status,
              reason: reason.trim(),
            },
          },
          tx
        );

        return updated;
      })
    );
  },

  async listCompanyInvoices(actor: AuthenticatedActor) {
    await ensureSqliteHardened();
    const companyId = requireTenantCompanyId(actor);
    return prisma.invoice.findMany({
      where: {
        companyId,
        status: { not: "DRAFT" }, // Customers see issued/settled/credited/void invoices
      },
      include: {
        lineItems: { orderBy: { sortOrder: "asc" } },
        payments: { orderBy: { createdAt: "desc" } },
        job: { select: { jobCode: true, title: true } },
      },
      orderBy: { issuedAt: "desc" },
    });
  },

  async getCompanyInvoiceById(actor: AuthenticatedActor, invoiceId: string) {
    await ensureSqliteHardened();
    const companyId = requireTenantCompanyId(actor);
    const invoice = await prisma.invoice.findFirst({
      where: { id: invoiceId, companyId },
      include: {
        company: {
          select: { name: true, billingEmail: true, defaultCurrency: true, countryCode: true },
        },
        lineItems: { orderBy: { sortOrder: "asc" } },
        payments: { orderBy: { createdAt: "desc" } },
        job: { select: { jobCode: true, title: true } },
      },
    });
    if (!invoice || invoice.status === "DRAFT") {
      throw new NotFoundError("Invoice not found.");
    }
    return invoice;
  },

  async listAdminInvoices(actor: AuthenticatedActor) {
    await ensureSqliteHardened();
    assertPermission(actor, "ADMIN_BILLING_OPERATIONS");
    return prisma.invoice.findMany({
      include: {
        company: { select: { id: true, name: true, defaultCurrency: true } },
        lineItems: { orderBy: { sortOrder: "asc" } },
        payments: { orderBy: { createdAt: "desc" } },
        job: { select: { jobCode: true, title: true } },
      },
      orderBy: { issuedAt: "desc" },
    });
  },

  async getAdminInvoiceById(actor: AuthenticatedActor, invoiceId: string) {
    await ensureSqliteHardened();
    assertPermission(actor, "ADMIN_BILLING_OPERATIONS");
    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        company: {
          select: { id: true, name: true, billingEmail: true, defaultCurrency: true },
        },
        lineItems: { orderBy: { sortOrder: "asc" } },
        payments: { orderBy: { createdAt: "desc" } },
        usages: { include: { job: { select: { jobCode: true, title: true } } } },
        job: { select: { jobCode: true, title: true } },
      },
    });
    if (!invoice) {
      throw new NotFoundError("Invoice not found.");
    }
    return invoice;
  },
};
