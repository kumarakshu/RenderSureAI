import { ensureSqliteHardened, prisma } from "@/lib/db";
import { ForbiddenError, NotFoundError } from "@/lib/errors";
import {
  assertPermission,
  requireTenantCompanyId,
  type AuthenticatedActor,
} from "@/lib/auth/rbac";
import { AuditLogService } from "@/services/audit/audit-log.service";

export const CompanyService = {
  async getCompanyDetails(actor: AuthenticatedActor) {
    await ensureSqliteHardened();
    const companyId = requireTenantCompanyId(actor);

    const company = await prisma.company.findUnique({
      where: { id: companyId },
      select: {
        id: true,
        name: true,
        slug: true,
        studioType: true,
        billingEmail: true,
        defaultCurrency: true,
        countryCode: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!company) {
      throw new NotFoundError("Company workspace not found.");
    }
    return company;
  },

  async updatePermittedSettings(
    actor: AuthenticatedActor,
    input: { name?: string; billingEmail?: string; defaultCurrency?: "USD" | "EUR" | "GBP" }
  ) {
    await ensureSqliteHardened();
    assertPermission(actor, "COMPANY_SETTINGS_WRITE");
    const companyId = requireTenantCompanyId(actor);

    return prisma.$transaction(async (tx) => {
      const updated = await tx.company.update({
        where: { id: companyId },
        data: {
          ...(input.name ? { name: input.name.trim() } : {}),
          ...(input.billingEmail ? { billingEmail: input.billingEmail.trim().toLowerCase() } : {}),
          ...(input.defaultCurrency ? { defaultCurrency: input.defaultCurrency } : {}),
        },
        select: {
          id: true,
          name: true,
          slug: true,
          studioType: true,
          billingEmail: true,
          defaultCurrency: true,
          updatedAt: true,
        },
      });

      await AuditLogService.record(
        {
          actorUserId: actor.userId,
          companyId,
          action: "COMPANY_SETTINGS_UPDATED",
          entityType: "Company",
          entityId: companyId,
          metadata: {
            updatedFields: Object.keys(input),
          },
        },
        tx
      );

      return updated;
    });
  },

  async verifyMembership(actor: AuthenticatedActor, targetCompanyId: string): Promise<void> {
    if (!actor.companyId || actor.companyId !== targetCompanyId) {
      throw new ForbiddenError("You do not belong to the requested company.");
    }
    await ensureSqliteHardened();
    const membership = await prisma.user.findFirst({
      where: { id: actor.userId, companyId: targetCompanyId, isActive: true },
      select: { id: true },
    });
    if (!membership) {
      throw new ForbiddenError("Company membership verification failed.");
    }
  },

  // Tenant-scoped read guards (returns NotFoundError on cross-company IDs to prevent IDOR enumeration)
  async listCompanyJobs(actor: AuthenticatedActor) {
    await ensureSqliteHardened();
    const companyId = requireTenantCompanyId(actor);
    return prisma.renderingJob.findMany({
      where: { companyId },
      orderBy: { createdAt: "desc" },
    });
  },

  async getCompanyJobById(actor: AuthenticatedActor, jobId: string) {
    await ensureSqliteHardened();
    const companyId = requireTenantCompanyId(actor);
    const job = await prisma.renderingJob.findFirst({
      where: { id: jobId, companyId },
      include: {
        assets: { where: { companyId } },
        quotes: { where: { companyId }, include: { lineItems: true } },
        events: { where: { companyId }, orderBy: { createdAt: "desc" } },
        usages: { where: { companyId } },
      },
    });
    if (!job) {
      throw new NotFoundError("Rendering job not found.");
    }
    return job;
  },

  async listCompanyQuotes(actor: AuthenticatedActor) {
    await ensureSqliteHardened();
    const companyId = requireTenantCompanyId(actor);
    return prisma.renderingQuote.findMany({
      where: { companyId },
      include: { lineItems: { orderBy: { sortOrder: "asc" } } },
      orderBy: { createdAt: "desc" },
    });
  },

  async listCompanyInvoices(actor: AuthenticatedActor) {
    await ensureSqliteHardened();
    const companyId = requireTenantCompanyId(actor);
    return prisma.invoice.findMany({
      where: { companyId },
      include: { lineItems: { orderBy: { sortOrder: "asc" } } },
      orderBy: { issuedAt: "desc" },
    });
  },

  async getCompanyInvoiceById(actor: AuthenticatedActor, invoiceId: string) {
    await ensureSqliteHardened();
    const companyId = requireTenantCompanyId(actor);
    const invoice = await prisma.invoice.findFirst({
      where: { id: invoiceId, companyId },
      include: { lineItems: { orderBy: { sortOrder: "asc" } } },
    });
    if (!invoice) {
      throw new NotFoundError("Invoice not found.");
    }
    return invoice;
  },

  async listCompanyUsage(actor: AuthenticatedActor) {
    await ensureSqliteHardened();
    const companyId = requireTenantCompanyId(actor);
    return prisma.renderingUsage.findMany({
      where: { companyId },
      orderBy: { recordedAt: "desc" },
    });
  },

  async listCompanyAssets(actor: AuthenticatedActor) {
    await ensureSqliteHardened();
    const companyId = requireTenantCompanyId(actor);
    return prisma.renderingAsset.findMany({
      where: { companyId },
      orderBy: { createdAt: "desc" },
    });
  },
};
