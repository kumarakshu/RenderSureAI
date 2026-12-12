import { ensureSqliteHardened, prisma } from "@/lib/db";
import { withSqliteRetry } from "@/lib/db-retry";
import { AppError, ConflictError, NotFoundError } from "@/lib/errors";
import { systemClock, type IClock } from "@/lib/clock";
import { assertPermission, type AuthenticatedActor } from "@/lib/auth/rbac";
import { BillingPeriodService } from "@/services/billing/billing-period.service";
import { BillingCalculationService } from "@/services/billing/billing-calculation.service";
import { AuditLogService } from "@/services/audit/audit-log.service";
import { NotificationService } from "@/services/notifications/notification.service";

function generateInvoiceNumber(now: Date): string {
  const rand = Math.floor(1000 + Math.random() * 9000);
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `INV-${yyyy}${mm}-${Date.now().toString().slice(-4)}${rand}`;
}

export const BillingReconciliationService = {
  /**
   * Atomically reconciles eligible unbilled RenderingUsage rows into a single immutable Invoice.
   * Uses conditional updateMany({ invoiceId: null }) inside an interactive transaction to guarantee
   * zero duplicate billing under concurrent reconciliation requests.
   */
  async reconcileCompanyUsage(
    actor: AuthenticatedActor,
    targetCompanyId: string,
    options?: {
      period?: string;
      dueDays?: number;
      issueImmediately?: boolean;
      clock?: IClock;
    }
  ) {
    await ensureSqliteHardened();
    assertPermission(actor, "ADMIN_BILLING_OPERATIONS");
    const clock = options?.clock ?? systemClock;
    const now = clock.now();
    const periodWindow = options?.period
      ? BillingPeriodService.resolvePeriod(options.period, clock)
      : null;

    const company = await prisma.company.findUnique({
      where: { id: targetCompanyId },
      select: { id: true, name: true, defaultCurrency: true },
    });
    if (!company) {
      throw new NotFoundError("Target company not found.");
    }

    return withSqliteRetry(() =>
      prisma.$transaction(async (tx) => {
        const unbilledUsages = await tx.renderingUsage.findMany({
          where: {
            companyId: targetCompanyId,
            invoiceId: null,
            ...(periodWindow
              ? {
                  recordedAt: {
                    gte: periodWindow.start,
                    lt: periodWindow.end,
                  },
                }
              : {}),
          },
          include: {
            job: {
              select: {
                id: true,
                jobCode: true,
                title: true,
                lane: true,
                estimatedGpuMinutes: true,
                quotes: {
                  where: { status: "ACCEPTED" },
                  orderBy: { acceptedAt: "desc" },
                  take: 1,
                  select: {
                    id: true,
                    totalMinor: true,
                    subtotalMinor: true,
                    lineItems: {
                      select: { code: true, amountMinor: true },
                    },
                  },
                },
              },
            },
          },
          orderBy: { recordedAt: "asc" },
        });

        if (unbilledUsages.length === 0) {
          throw new AppError(
            "No eligible unbilled rendering usage records found for reconciliation.",
            409,
            "NO_UNBILLED_USAGE"
          );
        }

        const calc = BillingCalculationService.calculateFromUsages(
          unbilledUsages,
          company.defaultCurrency
        );

        const dueDays = options?.dueDays ?? 14;
        const dueAt = new Date(now.getTime() + dueDays * 24 * 60 * 60 * 1000);
        const status = options?.issueImmediately ? "OPEN" : "DRAFT";
        const invoiceNumber = generateInvoiceNumber(now);
        const primaryJobId =
          new Set(unbilledUsages.map((u) => u.jobId)).size === 1
            ? unbilledUsages[0].jobId
            : null;

        const invoice = await tx.invoice.create({
          data: {
            companyId: targetCompanyId,
            jobId: primaryJobId,
            invoiceNumber,
            status,
            quotedMinor: calc.quotedMinor,
            actualUsageMinor: calc.actualUsageMinor,
            subtotalMinor: calc.subtotalMinor,
            taxMinor: calc.taxMinor,
            adjustmentMinor: calc.adjustmentMinor,
            slaCreditMinor: 0,
            amountPaidMinor: 0,
            totalMinor: calc.totalMinor,
            currency: calc.currency,
            billingPeriodStart: periodWindow?.start ?? unbilledUsages[0].recordedAt,
            billingPeriodEnd:
              periodWindow?.end ?? unbilledUsages[unbilledUsages.length - 1].recordedAt,
            issuedAt: now,
            dueAt,
            reconciledAt: now,
            isDemo: true,
            lineItems: {
              create: calc.lineItems,
            },
          },
          include: { lineItems: { orderBy: { sortOrder: "asc" } } },
        });

        const usageIds = unbilledUsages.map((u) => u.id);
        const claimed = await tx.renderingUsage.updateMany({
          where: {
            id: { in: usageIds },
            companyId: targetCompanyId,
            invoiceId: null,
          },
          data: { invoiceId: invoice.id },
        });

        if (claimed.count !== usageIds.length) {
          throw new ConflictError(
            "Concurrent reconciliation already billed one or more usage records."
          );
        }

        await AuditLogService.record(
          {
            actorUserId: actor.userId,
            companyId: targetCompanyId,
            action: "USAGE_RECONCILED_TO_INVOICE",
            entityType: "Invoice",
            entityId: invoice.id,
            metadata: {
              invoiceNumber: invoice.invoiceNumber,
              usageCount: usageIds.length,
              totalMinor: invoice.totalMinor,
              currency: invoice.currency,
              status: invoice.status,
              demo: true,
            },
          },
          tx
        );

        if (status === "OPEN") {
          await NotificationService.emitForCompany(
            {
              companyId: targetCompanyId,
              category: "BILLING",
              severity: "INFO",
              title: `Invoice ${invoice.invoiceNumber} issued (Demo)`,
              message: `Reconciled ${usageIds.length} simulated usage record(s) totaling ${invoice.totalMinor} minor ${invoice.currency}.`,
              actionUrl: `/dashboard/invoices`,
            },
            tx
          );
        }

        return {
          invoice,
          reconciledUsageCount: usageIds.length,
        };
      })
    );
  },

  async listUnbilledUsageSummary(actor: AuthenticatedActor) {
    await ensureSqliteHardened();
    assertPermission(actor, "ADMIN_BILLING_OPERATIONS");

    const unbilled = await prisma.renderingUsage.findMany({
      where: { invoiceId: null },
      include: {
        company: { select: { id: true, name: true, defaultCurrency: true } },
        job: { select: { jobCode: true, title: true } },
      },
      orderBy: { recordedAt: "desc" },
    });

    const byCompanyMap = new Map<
      string,
      {
        companyId: string;
        companyName: string;
        currency: string;
        usageCount: number;
        totalMinutes: number;
        totalMinor: number;
      }
    >();

    for (const u of unbilled) {
      const entry = byCompanyMap.get(u.companyId) ?? {
        companyId: u.companyId,
        companyName: u.company.name,
        currency: u.currency,
        usageCount: 0,
        totalMinutes: 0,
        totalMinor: 0,
      };
      entry.usageCount += 1;
      entry.totalMinutes += u.billableMinutes;
      entry.totalMinor += u.computedCostMinor;
      byCompanyMap.set(u.companyId, entry);
    }

    return {
      isDemo: true as const,
      unbilledCount: unbilled.length,
      byCompany: Array.from(byCompanyMap.values()),
      records: unbilled,
    };
  },
};
