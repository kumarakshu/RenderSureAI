import type { Prisma } from "@prisma/client";
import { ensureSqliteHardened, prisma } from "@/lib/db";
import { withSqliteRetry } from "@/lib/db-retry";
import { ConflictError, NotFoundError } from "@/lib/errors";
import { systemClock, type IClock } from "@/lib/clock";
import {
  assertPermission,
  requireTenantCompanyId,
  type AuthenticatedActor,
} from "@/lib/auth/rbac";
import { AuditLogService } from "@/services/audit/audit-log.service";
import { NotificationService } from "@/services/notifications/notification.service";

export const CompensationService = {
  /**
   * Idempotently creates a PENDING_REVIEW compensation record from a detected SLA breach.
   * Never automatically approves or applies credits without admin verification.
   */
  async createPendingFromBreach(
    params: {
      slaCaseId: string;
      jobId: string;
      companyId: string;
      creditPct: number;
    },
    txClient?: Prisma.TransactionClient
  ) {
    const run = async (tx: Prisma.TransactionClient) => {
      const existing = await tx.compensation.findUnique({
        where: { slaCaseId: params.slaCaseId },
      });
      if (existing) {
        return { compensation: existing, created: false };
      }

      // Determine integer minor-unit basis from linked job invoice or accepted quote
      const invoice = await tx.invoice.findFirst({
        where: { jobId: params.jobId, companyId: params.companyId, status: { not: "VOID" } },
        orderBy: { createdAt: "desc" },
      });
      const quote = await tx.renderingQuote.findFirst({
        where: { jobId: params.jobId, companyId: params.companyId, status: "ACCEPTED" },
        orderBy: { acceptedAt: "desc" },
      });
      const company = await tx.company.findUnique({
        where: { id: params.companyId },
        select: { defaultCurrency: true },
      });

      const basisMinor = invoice?.totalMinor ?? quote?.totalMinor ?? 0;
      const currency = invoice?.currency ?? quote?.currency ?? company?.defaultCurrency ?? "USD";
      const amountMinor = Math.max(
        0,
        Math.round((basisMinor * Math.max(0, Math.min(100, params.creditPct))) / 100)
      );

      if (amountMinor <= 0) {
        return { compensation: null, created: false };
      }

      const comp = await tx.compensation.create({
        data: {
          slaCaseId: params.slaCaseId,
          companyId: params.companyId,
          invoiceId: invoice?.id ?? null,
          compensationType: "INVOICE_CREDIT",
          creditPctApplied: params.creditPct,
          amountMinor,
          currency,
          status: "PENDING_REVIEW",
          isDemoCredit: true,
          notes: "OFFLINE DEMO CREDIT — Pending operator review.",
        },
      });

      await NotificationService.emitForCompany(
        {
          companyId: params.companyId,
          category: "SLA",
          severity: "INFO",
          title: `SLA compensation pending review (${params.creditPct}%)`,
          message: `Eligible OFFLINE DEMO CREDIT of ${amountMinor} minor ${currency} created for operator review.`,
          actionUrl: "/dashboard/sla",
        },
        tx
      );

      await AuditLogService.record(
        {
          companyId: params.companyId,
          action: "COMPENSATION_PENDING_REVIEW",
          entityType: "Compensation",
          entityId: comp.id,
          metadata: {
            slaCaseId: params.slaCaseId,
            creditPctApplied: params.creditPct,
            amountMinor,
            currency,
            demo: true,
          },
        },
        tx
      );

      return { compensation: comp, created: true };
    };

    if (txClient) return run(txClient);
    await ensureSqliteHardened();
    return withSqliteRetry(() => prisma.$transaction(run));
  },

  async approveCompensation(
    actor: AuthenticatedActor,
    compensationId: string,
    notes?: string,
    clock: IClock = systemClock
  ) {
    await ensureSqliteHardened();
    assertPermission(actor, "COMPENSATION_APPROVE");
    const now = clock.now();

    return withSqliteRetry(() =>
      prisma.$transaction(async (tx) => {
        const comp = await tx.compensation.findUnique({ where: { id: compensationId } });
        if (!comp) throw new NotFoundError("Compensation record not found.");

        if (comp.status !== "PENDING_REVIEW") {
          throw new ConflictError(
            `Only PENDING_REVIEW compensations can be approved (current: ${comp.status}).`
          );
        }

        const updated = await tx.compensation.update({
          where: { id: comp.id },
          data: {
            status: "APPROVED",
            reviewedById: actor.userId,
            reviewedAt: now,
            approvedById: actor.userId,
            notes: notes?.trim() || comp.notes,
          },
        });

        await tx.sLACase.update({
          where: { id: comp.slaCaseId },
          data: { status: "VERIFIED_ELIGIBLE", verifiedById: actor.userId },
        });

        await AuditLogService.record(
          {
            actorUserId: actor.userId,
            companyId: comp.companyId,
            action: "COMPENSATION_APPROVED",
            entityType: "Compensation",
            entityId: comp.id,
            metadata: { amountMinor: comp.amountMinor, currency: comp.currency, demo: true },
          },
          tx
        );

        await NotificationService.emitForCompany(
          {
            companyId: comp.companyId,
            category: "SLA",
            severity: "SUCCESS",
            title: "SLA compensation approved (Demo Credit)",
            message: `OFFLINE DEMO CREDIT of ${comp.amountMinor} minor ${comp.currency} approved and ready to apply.`,
            actionUrl: "/dashboard/sla",
          },
          tx
        );

        return updated;
      })
    );
  },

  async rejectCompensation(
    actor: AuthenticatedActor,
    compensationId: string,
    reason: string,
    clock: IClock = systemClock
  ) {
    await ensureSqliteHardened();
    assertPermission(actor, "COMPENSATION_APPROVE");
    const now = clock.now();

    return withSqliteRetry(() =>
      prisma.$transaction(async (tx) => {
        const comp = await tx.compensation.findUnique({ where: { id: compensationId } });
        if (!comp) throw new NotFoundError("Compensation record not found.");

        if (!["PENDING_REVIEW", "APPROVED"].includes(comp.status)) {
          throw new ConflictError(
            `Cannot reject compensation in ${comp.status} status.`
          );
        }

        const updated = await tx.compensation.update({
          where: { id: comp.id },
          data: {
            status: "REJECTED",
            reviewedById: actor.userId,
            reviewedAt: now,
            rejectionReason: reason.trim(),
          },
        });

        await tx.sLACase.update({
          where: { id: comp.slaCaseId },
          data: {
            status: "DISMISSED",
            resolvedAt: now,
            verifiedById: actor.userId,
          },
        });

        await AuditLogService.record(
          {
            actorUserId: actor.userId,
            companyId: comp.companyId,
            action: "COMPENSATION_REJECTED",
            entityType: "Compensation",
            entityId: comp.id,
            metadata: { reason: reason.trim() },
          },
          tx
        );

        await NotificationService.emitForCompany(
          {
            companyId: comp.companyId,
            category: "SLA",
            severity: "INFO",
            title: "SLA compensation claim closed",
            message: `Claim reviewed and closed: ${reason.trim()}`,
            actionUrl: "/dashboard/sla",
          },
          tx
        );

        return updated;
      })
    );
  },

  async applyCompensation(
    actor: AuthenticatedActor,
    compensationId: string,
    clock: IClock = systemClock
  ) {
    await ensureSqliteHardened();
    assertPermission(actor, "COMPENSATION_APPROVE");
    const now = clock.now();

    return withSqliteRetry(() =>
      prisma.$transaction(async (tx) => {
        const comp = await tx.compensation.findUnique({
          where: { id: compensationId },
          include: { slaCase: true },
        });
        if (!comp) throw new NotFoundError("Compensation record not found.");

        if (comp.status !== "APPROVED") {
          throw new ConflictError(
            `Compensation must be APPROVED before applying (current: ${comp.status}).`
          );
        }

        // Apply OFFLINE DEMO CREDIT to linked invoice, latest company open invoice, or create a credit memo invoice
        let targetInvoice = comp.invoiceId
          ? await tx.invoice.findUnique({
              where: { id: comp.invoiceId },
              include: { lineItems: true },
            })
          : await tx.invoice.findFirst({
              where: {
                companyId: comp.companyId,
                status: { in: ["OPEN", "OVERDUE"] },
                currency: comp.currency,
              },
              include: { lineItems: true },
              orderBy: { issuedAt: "desc" },
            });

        if (targetInvoice && !["VOID", "CANCELLED"].includes(targetInvoice.status)) {
          const appliedAmount = Math.min(comp.amountMinor, targetInvoice.totalMinor);
          const newTotal = Math.max(0, targetInvoice.totalMinor - comp.amountMinor);
          const nextStatus =
            newTotal <= targetInvoice.amountPaidMinor && targetInvoice.status !== "PAID"
              ? "CREDITED"
              : targetInvoice.status;

          targetInvoice = await tx.invoice.update({
            where: { id: targetInvoice.id },
            data: {
              slaCreditMinor: targetInvoice.slaCreditMinor + comp.amountMinor,
              totalMinor: newTotal,
              status: nextStatus,
              lineItems: {
                create: {
                  itemType: "SLA_CREDIT",
                  description: `OFFLINE DEMO CREDIT — SLA Breach (${comp.creditPctApplied}% tier credit)`,
                  quantity: 1,
                  unitMinor: -appliedAmount,
                  amountMinor: -comp.amountMinor,
                  sortOrder: targetInvoice.lineItems.length + 1,
                },
              },
            },
            include: { lineItems: true },
          });
        } else {
          const creditNum = `CRD-${now.getUTCFullYear()}-${Date.now().toString().slice(-5)}`;
          targetInvoice = await tx.invoice.create({
            data: {
              companyId: comp.companyId,
              jobId: comp.slaCase.jobId,
              invoiceNumber: creditNum,
              status: "CREDITED",
              quotedMinor: 0,
              actualUsageMinor: 0,
              subtotalMinor: 0,
              taxMinor: 0,
              adjustmentMinor: 0,
              slaCreditMinor: comp.amountMinor,
              amountPaidMinor: 0,
              totalMinor: 0,
              currency: comp.currency,
              issuedAt: now,
              isDemo: true,
              lineItems: {
                create: {
                  itemType: "SLA_CREDIT",
                  description: `OFFLINE DEMO CREDIT MEMO — SLA Breach (${comp.creditPctApplied}% tier credit)`,
                  quantity: 1,
                  unitMinor: -comp.amountMinor,
                  amountMinor: -comp.amountMinor,
                  sortOrder: 1,
                },
              },
            },
            include: { lineItems: true },
          });
        }

        const updatedComp = await tx.compensation.update({
          where: { id: comp.id },
          data: {
            status: "APPLIED",
            invoiceId: targetInvoice.id,
            issuedAt: now,
            appliedAt: now,
          },
        });

        await tx.sLACase.update({
          where: { id: comp.slaCaseId },
          data: { status: "COMPENSATED", resolvedAt: now },
        });

        await AuditLogService.record(
          {
            actorUserId: actor.userId,
            companyId: comp.companyId,
            action: "COMPENSATION_APPLIED",
            entityType: "Compensation",
            entityId: comp.id,
            metadata: {
              invoiceId: targetInvoice.id,
              invoiceNumber: targetInvoice.invoiceNumber,
              amountMinor: comp.amountMinor,
              currency: comp.currency,
              demoCredit: true,
            },
          },
          tx
        );

        await NotificationService.emitForCompany(
          {
            companyId: comp.companyId,
            category: "SLA",
            severity: "SUCCESS",
            title: `Offline Demo Credit applied to ${targetInvoice.invoiceNumber}`,
            message: `Applied ${comp.amountMinor} minor ${comp.currency} OFFLINE DEMO CREDIT.`,
            actionUrl: "/dashboard/invoices",
          },
          tx
        );

        return { compensation: updatedComp, invoice: targetInvoice };
      })
    );
  },

  async listCompanyCompensations(actor: AuthenticatedActor) {
    await ensureSqliteHardened();
    const companyId = requireTenantCompanyId(actor);
    return prisma.compensation.findMany({
      where: { companyId },
      include: {
        slaCase: {
          include: {
            job: { select: { jobCode: true, title: true, lane: true } },
          },
        },
        invoice: { select: { id: true, invoiceNumber: true, status: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  },

  async listAdminCompensations(actor: AuthenticatedActor) {
    await ensureSqliteHardened();
    assertPermission(actor, "COMPENSATION_APPROVE");
    return prisma.compensation.findMany({
      include: {
        company: { select: { id: true, name: true, defaultCurrency: true } },
        slaCase: {
          include: {
            job: { select: { jobCode: true, title: true, lane: true } },
          },
        },
        invoice: { select: { id: true, invoiceNumber: true, status: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  },
};
