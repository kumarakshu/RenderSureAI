import { ensureSqliteHardened, prisma } from "@/lib/db";
import {
  assertPermission,
  requireTenantCompanyId,
  type AuthenticatedActor,
} from "@/lib/auth/rbac";

export const SLAReportingService = {
  async buildReport(whereCompanyId?: string) {
    await ensureSqliteHardened();
    const cases = await prisma.sLACase.findMany({
      where: whereCompanyId ? { companyId: whereCompanyId } : undefined,
      include: {
        company: { select: { id: true, name: true } },
        job: { select: { lane: true } },
        compensation: { select: { status: true, amountMinor: true } },
      },
      orderBy: { createdAt: "asc" },
    });

    const totalEligibleJobs = cases.length;
    const onTimeCount = cases.filter((c) => c.status === "MET").length;
    const atRiskCount = cases.filter((c) => c.status === "AT_RISK").length;
    const monitoringCount = cases.filter((c) => c.status === "MONITORING").length;
    const breachedCases = cases.filter((c) =>
      ["BREACH_DETECTED", "VERIFIED_ELIGIBLE", "COMPENSATED", "RESOLVED"].includes(
        c.status
      )
    );
    const breachedCount = breachedCases.length;

    const settledDenominator = onTimeCount + breachedCount;
    const slaCompliancePct =
      settledDenominator > 0
        ? Math.round((onTimeCount / settledDenominator) * 1000) / 10
        : totalEligibleJobs > 0
          ? 100
          : 100;

    const averageDelayMinutes =
      breachedCount > 0
        ? Math.round(
            breachedCases.reduce((s, c) => s + c.delayMinutes, 0) / breachedCount
          )
        : 0;

    const compensationExposureMinor = cases.reduce((s, c) => {
      if (
        c.compensation &&
        ["PENDING_REVIEW", "APPROVED"].includes(c.compensation.status)
      ) {
        return s + c.compensation.amountMinor;
      }
      return s;
    }, 0);

    const appliedCompensationMinor = cases.reduce((s, c) => {
      if (c.compensation && c.compensation.status === "APPLIED") {
        return s + c.compensation.amountMinor;
      }
      return s;
    }, 0);

    // Trend by UTC date
    const dateMap = new Map<
      string,
      { date: string; met: number; breached: number; atRisk: number }
    >();
    for (const c of cases) {
      const dateKey = c.promisedDeliveryAt.toISOString().slice(0, 10);
      const bucket = dateMap.get(dateKey) ?? {
        date: dateKey,
        met: 0,
        breached: 0,
        atRisk: 0,
      };
      if (c.status === "MET") bucket.met += 1;
      else if (c.status === "AT_RISK") bucket.atRisk += 1;
      else if (
        ["BREACH_DETECTED", "VERIFIED_ELIGIBLE", "COMPENSATED", "RESOLVED"].includes(
          c.status
        )
      ) {
        bucket.breached += 1;
      }
      dateMap.set(dateKey, bucket);
    }

    // Performance by lane
    const laneMap = new Map<
      string,
      { lane: string; total: number; met: number; breached: number; compliancePct: number }
    >();
    for (const lane of ["STANDARD", "PRIORITY", "RUSH"]) {
      laneMap.set(lane, { lane, total: 0, met: 0, breached: 0, compliancePct: 100 });
    }
    for (const c of cases) {
      const entry = laneMap.get(c.job.lane) ?? {
        lane: c.job.lane,
        total: 0,
        met: 0,
        breached: 0,
        compliancePct: 100,
      };
      entry.total += 1;
      if (c.status === "MET") entry.met += 1;
      if (
        ["BREACH_DETECTED", "VERIFIED_ELIGIBLE", "COMPENSATED", "RESOLVED"].includes(
          c.status
        )
      ) {
        entry.breached += 1;
      }
      const denom = entry.met + entry.breached;
      entry.compliancePct =
        denom > 0 ? Math.round((entry.met / denom) * 1000) / 10 : 100;
      laneMap.set(c.job.lane, entry);
    }

    // Performance by company
    const companyMap = new Map<
      string,
      { companyId: string; companyName: string; total: number; met: number; breached: number; compliancePct: number }
    >();
    for (const c of cases) {
      const entry = companyMap.get(c.companyId) ?? {
        companyId: c.companyId,
        companyName: c.company.name,
        total: 0,
        met: 0,
        breached: 0,
        compliancePct: 100,
      };
      entry.total += 1;
      if (c.status === "MET") entry.met += 1;
      if (
        ["BREACH_DETECTED", "VERIFIED_ELIGIBLE", "COMPENSATED", "RESOLVED"].includes(
          c.status
        )
      ) {
        entry.breached += 1;
      }
      const denom = entry.met + entry.breached;
      entry.compliancePct =
        denom > 0 ? Math.round((entry.met / denom) * 1000) / 10 : 100;
      companyMap.set(c.companyId, entry);
    }

    return {
      timezone: "UTC" as const,
      aggregationPeriod: "ALL_TIME_UTC",
      totalEligibleJobs,
      onTimeCount,
      breachedCount,
      atRiskCount,
      monitoringCount,
      slaCompliancePct,
      averageDelayMinutes,
      compensationExposureMinor,
      appliedCompensationMinor,
      breachTrendsByDate: Array.from(dateMap.values()),
      performanceByLane: Array.from(laneMap.values()),
      performanceByCompany: Array.from(companyMap.values()),
    };
  },

  async getCompanyReport(actor: AuthenticatedActor) {
    const companyId = requireTenantCompanyId(actor);
    return this.buildReport(companyId);
  },

  async getAdminReport(actor: AuthenticatedActor) {
    assertPermission(actor, "SLA_REVIEW");
    return this.buildReport();
  },
};
