import { ensureSqliteHardened, prisma } from "@/lib/db";
import { NotFoundError } from "@/lib/errors";
import { systemClock, type IClock } from "@/lib/clock";
import {
  assertPermission,
  requireTenantCompanyId,
  type AuthenticatedActor,
} from "@/lib/auth/rbac";
import { SLABreachDetectionService } from "@/services/sla/sla-breach-detection.service";

export const SLAMonitoringService = {
  async evaluateJob(jobId: string, clock: IClock = systemClock) {
    return SLABreachDetectionService.evaluateAndPersistForJob(jobId, clock);
  },

  async evaluateAllEligibleJobs(clock: IClock = systemClock) {
    await ensureSqliteHardened();
    const eligibleJobs = await prisma.renderingJob.findMany({
      where: {
        promisedDeliveryAt: { not: null },
        status: { not: "CANCELLED" },
      },
      select: { id: true },
    });

    const results = [];
    for (const j of eligibleJobs) {
      const res = await SLABreachDetectionService.evaluateAndPersistForJob(j.id, clock);
      if (res) results.push(res.slaCase);
    }

    return {
      evaluatedCount: results.length,
      cases: results,
    };
  },

  async listCompanyCases(actor: AuthenticatedActor) {
    await ensureSqliteHardened();
    const companyId = requireTenantCompanyId(actor);
    return prisma.sLACase.findMany({
      where: { companyId },
      include: {
        job: { select: { id: true, jobCode: true, title: true, lane: true, status: true } },
        policy: { select: { name: true, graceMinutes: true } },
        compensation: true,
      },
      orderBy: { updatedAt: "desc" },
    });
  },

  async listAdminCases(actor: AuthenticatedActor) {
    await ensureSqliteHardened();
    assertPermission(actor, "SLA_REVIEW");
    return prisma.sLACase.findMany({
      include: {
        company: { select: { id: true, name: true, defaultCurrency: true } },
        job: { select: { id: true, jobCode: true, title: true, lane: true, status: true } },
        policy: true,
        compensation: true,
      },
      orderBy: { updatedAt: "desc" },
    });
  },

  async getAdminCaseById(actor: AuthenticatedActor, caseId: string) {
    await ensureSqliteHardened();
    assertPermission(actor, "SLA_REVIEW");
    const slaCase = await prisma.sLACase.findUnique({
      where: { id: caseId },
      include: {
        company: { select: { id: true, name: true, defaultCurrency: true } },
        job: {
          include: { events: { orderBy: { createdAt: "desc" } } },
        },
        policy: true,
        compensation: true,
      },
    });
    if (!slaCase) {
      throw new NotFoundError("SLA case not found.");
    }
    return slaCase;
  },
};
