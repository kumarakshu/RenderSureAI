import { ensureSqliteHardened, prisma } from "@/lib/db";
import { systemClock, type IClock } from "@/lib/clock";
import {
  assertPermission,
  requireTenantCompanyId,
  type AuthenticatedActor,
} from "@/lib/auth/rbac";
import { BillingPeriodService } from "@/services/billing/billing-period.service";
import { NotificationService } from "@/services/notifications/notification.service";

export const BillingService = {
  async refreshOverdueInvoices(clock: IClock = systemClock) {
    await ensureSqliteHardened();
    const now = clock.now();
    const overdueCandidates = await prisma.invoice.findMany({
      where: {
        status: "OPEN",
        dueAt: { lt: now },
      },
      select: { id: true, companyId: true, invoiceNumber: true, totalMinor: true, currency: true },
    });

    for (const inv of overdueCandidates) {
      await prisma.$transaction(async (tx) => {
        const res = await tx.invoice.updateMany({
          where: { id: inv.id, status: "OPEN" },
          data: { status: "OVERDUE" },
        });
        if (res.count === 1) {
          await NotificationService.emitForCompany(
            {
              companyId: inv.companyId,
              category: "BILLING",
              severity: "WARNING",
              title: `Invoice ${inv.invoiceNumber} is overdue (Demo)`,
              message: `Offline demo invoice ${inv.invoiceNumber} passed its due date.`,
              actionUrl: "/dashboard/invoices",
            },
            tx
          );
        }
      });
    }
  },

  async getCompanyBillingSummary(
    actor: AuthenticatedActor,
    periodKey?: string,
    clock: IClock = systemClock
  ) {
    await ensureSqliteHardened();
    const companyId = requireTenantCompanyId(actor);
    await this.refreshOverdueInvoices(clock);

    const period = BillingPeriodService.resolvePeriod(periodKey, clock);

    const [company, usages, invoices, payments, jobs, compensations] = await Promise.all([
      prisma.company.findUnique({
        where: { id: companyId },
        select: { id: true, name: true, defaultCurrency: true, billingEmail: true },
      }),
      prisma.renderingUsage.findMany({
        where: {
          companyId,
          recordedAt: { gte: period.start, lt: period.end },
        },
      }),
      prisma.invoice.findMany({
        where: { companyId },
        orderBy: { issuedAt: "desc" },
      }),
      prisma.payment.findMany({
        where: { companyId },
        orderBy: { createdAt: "desc" },
      }),
      prisma.renderingJob.findMany({
        where: {
          companyId,
          createdAt: { gte: period.start, lt: period.end },
        },
        select: { estimatedGpuMinutes: true, actualGpuMinutes: true },
      }),
      prisma.compensation.findMany({
        where: { companyId, status: { in: ["APPLIED", "APPROVED"] } },
      }),
    ]);

    const periodEstimatedGpuMinutes = jobs.reduce((s, j) => s + j.estimatedGpuMinutes, 0);
    const periodActualGpuMinutes = usages.reduce((s, u) => s + u.billableMinutes, 0);
    const unbilledUsageMinor = usages
      .filter((u) => !u.invoiceId)
      .reduce((s, u) => s + u.computedCostMinor, 0);

    const outstandingMinor = invoices
      .filter((i) => ["OPEN", "OVERDUE"].includes(i.status))
      .reduce((s, i) => s + Math.max(0, i.totalMinor - i.amountPaidMinor), 0);

    const paidMinor = invoices
      .filter((i) => i.status === "PAID")
      .reduce((s, i) => s + i.amountPaidMinor, 0);

    const overdueCount = invoices.filter((i) => i.status === "OVERDUE").length;
    const totalCreditsMinor = compensations.reduce((s, c) => s + c.amountMinor, 0);

    return {
      isOfflineDemo: true as const,
      demoBanner: "OFFLINE DEMO MODE — NO REAL PAYMENT PROCESSED",
      period,
      company,
      metrics: {
        periodEstimatedGpuMinutes,
        periodActualGpuMinutes,
        unbilledUsageMinor,
        outstandingMinor,
        paidMinor,
        overdueCount,
        totalCreditsMinor,
        invoiceCount: invoices.length,
        paymentCount: payments.length,
      },
      recentInvoices: invoices.slice(0, 5),
      recentPayments: payments.slice(0, 5),
    };
  },

  async getAdminBillingSummary(
    actor: AuthenticatedActor,
    periodKey?: string,
    clock: IClock = systemClock
  ) {
    await ensureSqliteHardened();
    assertPermission(actor, "ADMIN_BILLING_OPERATIONS");
    await this.refreshOverdueInvoices(clock);

    const period = BillingPeriodService.resolvePeriod(periodKey, clock);

    const [companies, invoices, payments, unbilledUsages, compensations] =
      await Promise.all([
        prisma.company.findMany({
          where: { slug: { not: "rendersure-ops-internal" } },
          include: {
            _count: { select: { jobs: true, invoices: true } },
            invoices: {
              select: { status: true, totalMinor: true, amountPaidMinor: true, currency: true },
            },
            slaCases: {
              select: { status: true },
            },
          },
          orderBy: { name: "asc" },
        }),
        prisma.invoice.findMany({
          include: { company: { select: { name: true } } },
          orderBy: { issuedAt: "desc" },
        }),
        prisma.payment.findMany({
          include: {
            company: { select: { name: true } },
            invoice: { select: { invoiceNumber: true } },
          },
          orderBy: { createdAt: "desc" },
        }),
        prisma.renderingUsage.findMany({
          where: { invoiceId: null },
          select: { id: true, billableMinutes: true, computedCostMinor: true },
        }),
        prisma.compensation.findMany({
          select: { status: true, amountMinor: true },
        }),
      ]);

    const totalBilledMinor = invoices
      .filter((i) => !["VOID", "CANCELLED"].includes(i.status))
      .reduce((s, i) => s + i.totalMinor, 0);
    const totalSettledMinor = payments
      .filter((p) => p.status === "SUCCEEDED")
      .reduce((s, p) => s + p.amountMinor, 0);
    const outstandingMinor = invoices
      .filter((i) => ["OPEN", "OVERDUE"].includes(i.status))
      .reduce((s, i) => s + Math.max(0, i.totalMinor - i.amountPaidMinor), 0);
    const unbilledMinor = unbilledUsages.reduce((s, u) => s + u.computedCostMinor, 0);
    const appliedCreditsMinor = compensations
      .filter((c) => c.status === "APPLIED")
      .reduce((s, c) => s + c.amountMinor, 0);

    return {
      isOfflineDemo: true as const,
      demoBanner: "OFFLINE DEMO MODE — NO REAL PAYMENT PROCESSED",
      period,
      metrics: {
        totalBilledMinor,
        totalSettledMinor,
        outstandingMinor,
        unbilledMinor,
        unbilledUsageCount: unbilledUsages.length,
        appliedCreditsMinor,
        invoiceCount: invoices.length,
        paymentCount: payments.length,
      },
      customers: companies.map((c) => {
        const billed = c.invoices
          .filter((i) => !["VOID", "CANCELLED"].includes(i.status))
          .reduce((s, i) => s + i.totalMinor, 0);
        const paid = c.invoices.reduce((s, i) => s + i.amountPaidMinor, 0);
        const totalSla = c.slaCases.length;
        const metSla = c.slaCases.filter((s) => s.status === "MET").length;
        return {
          id: c.id,
          name: c.name,
          studioType: c.studioType,
          defaultCurrency: c.defaultCurrency,
          status: c.status,
          jobsCount: c._count.jobs,
          invoicesCount: c._count.invoices,
          billedMinor: billed,
          paidMinor: paid,
          slaRatePct: totalSla > 0 ? Math.round((metSla / totalSla) * 1000) / 10 : 100,
        };
      }),
    };
  },
};
