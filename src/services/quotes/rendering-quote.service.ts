import { ensureSqliteHardened, prisma } from "@/lib/db";
import { withSqliteRetry } from "@/lib/db-retry";
import { ConflictError, NotFoundError } from "@/lib/errors";
import { systemClock, type IClock } from "@/lib/clock";
import { requireTenantCompanyId, type AuthenticatedActor } from "@/lib/auth/rbac";
import {
  deriveRequiredVramGb,
  estimateComputeRequirement,
  PricingEngine,
  type SupportedCurrency,
} from "@/services/pricing/pricing.engine";
import { DeadlineGuaranteeService } from "@/services/scheduling/deadline-guarantee.service";
import { RenderingSchedulerService } from "@/services/scheduling/rendering-scheduler.service";
import { AuditLogService } from "@/services/audit/audit-log.service";
import type { RenderEngine, ServiceLane } from "@/types/rendersure";

async function readPricingSettings() {
  const rows = await prisma.systemSetting.findMany({
    where: { key: { in: ["pricing.base_rate_minor", "pricing.min_margin_pct"] } },
  });
  let baseRateMinorUsd = 18;
  let minMarginPct = 18;
  for (const r of rows) {
    try {
      const parsed = JSON.parse(r.valueJson);
      if (r.key === "pricing.base_rate_minor" && typeof parsed === "number") {
        baseRateMinorUsd = parsed;
      }
      if (r.key === "pricing.min_margin_pct" && typeof parsed === "number") {
        minMarginPct = parsed;
      }
    } catch {
      // Keep conservative documented default
    }
  }
  return { baseRateMinorUsd, minMarginPct };
}

function generateQuoteCode(): string {
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `QT-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}${rand}`;
}

export const RenderingQuoteService = {
  async generateQuoteForJob(
    actor: AuthenticatedActor,
    jobId: string,
    options?: {
      lane?: ServiceLane;
      requestedDeadlineAt?: Date;
      gpuTierVramGb?: number;
      clock?: IClock;
    }
  ) {
    await ensureSqliteHardened();
    const companyId = requireTenantCompanyId(actor);
    const clock = options?.clock ?? systemClock;
    const now = clock.now();

    const job = await prisma.renderingJob.findFirst({
      where: { id: jobId, companyId },
      include: { company: { select: { defaultCurrency: true } } },
    });
    if (!job) {
      throw new NotFoundError("Rendering job not found.");
    }

    if (!["DRAFT", "QUOTED"].includes(job.status)) {
      throw new ConflictError(
        `Cannot generate a new quote while job is in ${job.status} state.`
      );
    }

    const lane = (options?.lane ?? job.lane) as ServiceLane;
    const requestedDeadlineAt = options?.requestedDeadlineAt ?? job.requestedDeadlineAt;
    const requiredVramGb = deriveRequiredVramGb(
      job.resolutionWidth,
      job.resolutionHeight,
      options?.gpuTierVramGb
    );

    const compute = estimateComputeRequirement({
      engine: job.engine as RenderEngine,
      resolutionWidth: job.resolutionWidth,
      resolutionHeight: job.resolutionHeight,
      totalFrames: job.totalFrames,
      samplesPerFrame: job.samplesPerFrame,
      complexityScore: job.complexityScore,
    });

    const feasibility = await DeadlineGuaranteeService.evaluate({
      estimatedGpuMinutes: compute.estimatedGpuMinutes,
      totalFrames: job.totalFrames,
      lane,
      requiredVramGb,
      requestedDeadlineAt,
      clock,
    });

    const settings = await readPricingSettings();
    const pricing = PricingEngine.calculate({
      engine: job.engine as RenderEngine,
      resolutionWidth: job.resolutionWidth,
      resolutionHeight: job.resolutionHeight,
      totalFrames: job.totalFrames,
      samplesPerFrame: job.samplesPerFrame,
      complexityScore: job.complexityScore,
      lane,
      utilizationPct: feasibility.utilizationPct,
      estimatedQueueWaitMinutes: feasibility.estimatedQueueWaitMinutes,
      estimatedRenderMinutes: feasibility.estimatedRenderMinutes,
      requestedDeadlineAt,
      gpuTierVramGb: options?.gpuTierVramGb,
      currency: (job.company.defaultCurrency as SupportedCurrency) ?? "USD",
      baseRateMinorUsd: settings.baseRateMinorUsd,
      minMarginPct: settings.minMarginPct,
      clock,
    });

    const quoteCode = generateQuoteCode();

    return withSqliteRetry(() =>
      prisma.$transaction(async (tx) => {
        // Supersede any existing PENDING quotes for this job
        await tx.renderingQuote.updateMany({
          where: { jobId: job.id, companyId, status: "PENDING" },
          data: { status: "SUPERSEDED" },
        });

        const quoteStatus = feasibility.isFeasible ? "PENDING" : "REJECTED_INFEASIBLE";

        const createdQuote = await tx.renderingQuote.create({
          data: {
            jobId: job.id,
            companyId,
            quoteCode,
            lane,
            status: quoteStatus,
            isFeasible: feasibility.isFeasible,
            rejectionReason: feasibility.isFeasible ? null : feasibility.explanation,
            suggestedAlternativeAt: feasibility.earliestFeasibleAt,
            estimatedGpuMinutes: pricing.estimatedGpuMinutes,
            estimatedQueueWaitMinutes: feasibility.estimatedQueueWaitMinutes,
            estimatedRenderMinutes: feasibility.estimatedRenderMinutes,
            projectedDeliveryAt: feasibility.estimatedCompletionAt,
            utilizationAtQuotePct: feasibility.utilizationPct,
            subtotalMinor: pricing.subtotalMinor,
            marginMinor: pricing.marginMinor,
            totalMinor: pricing.totalMinor,
            currency: pricing.currency,
            pricingFormulaVersion: pricing.pricingFormulaVersion,
            expiresAt: pricing.expiresAt,
            lineItems: {
              create: pricing.lineItems.map((li) => ({
                code: li.code,
                label: li.label,
                description: li.description,
                quantity: li.quantity,
                unit: li.unit,
                unitPriceMinor: li.unitPriceMinor,
                amountMinor: li.amountMinor,
                sortOrder: li.sortOrder,
              })),
            },
          },
          include: { lineItems: { orderBy: { sortOrder: "asc" } } },
        });

        await tx.renderingJob.update({
          where: { id: job.id },
          data: {
            lane,
            requestedDeadlineAt,
            estimatedGpuMinutes: pricing.estimatedGpuMinutes,
            status: feasibility.isFeasible ? "QUOTED" : "DRAFT",
            version: { increment: 1 },
          },
        });

        await tx.jobEvent.create({
          data: {
            jobId: job.id,
            companyId,
            eventType: feasibility.isFeasible ? "QUOTED" : "FEASIBILITY_REJECTED",
            message: feasibility.isFeasible
              ? `Quote ${quoteCode} generated (${pricing.totalMinor} minor ${pricing.currency}, ${feasibility.status}).`
              : `Deadline rejected by Deadline Guarantee Engine: ${feasibility.explanation}`,
            metadataJson: JSON.stringify({
              quoteId: createdQuote.id,
              feasibilityStatus: feasibility.status,
              recommendedLane: feasibility.recommendedLane,
              nowIso: now.toISOString(),
            }),
          },
        });

        await AuditLogService.record(
          {
            actorUserId: actor.userId,
            companyId,
            action: feasibility.isFeasible
              ? "QUOTE_GENERATED"
              : "QUOTE_REJECTED_INFEASIBLE",
            entityType: "RenderingQuote",
            entityId: createdQuote.id,
            metadata: {
              jobId: job.id,
              lane,
              totalMinor: pricing.totalMinor,
              currency: pricing.currency,
              feasibilityStatus: feasibility.status,
            },
          },
          tx
        );

        return {
          quote: createdQuote,
          feasibility,
          pricing,
        };
      })
    );
  },

  async acceptQuote(
    actor: AuthenticatedActor,
    jobId: string,
    quoteId?: string,
    clock: IClock = systemClock
  ) {
    await ensureSqliteHardened();
    const companyId = requireTenantCompanyId(actor);
    const now = clock.now();

    const quote = await prisma.renderingQuote.findFirst({
      where: {
        jobId,
        companyId,
        ...(quoteId ? { id: quoteId } : { status: "PENDING" }),
      },
      orderBy: { createdAt: "desc" },
    });

    if (!quote) {
      throw new NotFoundError("Quote not found for this studio.");
    }

    if (!quote.isFeasible || quote.status === "REJECTED_INFEASIBLE") {
      throw new ConflictError(
        quote.rejectionReason ?? "Cannot accept an infeasible deadline quote."
      );
    }

    if (quote.status === "ACCEPTED") {
      throw new ConflictError("This quote has already been accepted.");
    }

    if (quote.status !== "PENDING") {
      throw new ConflictError(`Quote cannot be accepted in ${quote.status} status.`);
    }

    if (quote.expiresAt <= now) {
      await prisma.renderingQuote.update({
        where: { id: quote.id },
        data: { status: "EXPIRED" },
      });
      throw new ConflictError("Quote has expired. Please generate a fresh quote.");
    }

    // Atomically lock quote PENDING -> ACCEPTED before reserving capacity
    const claimed = await prisma.renderingQuote.updateMany({
      where: {
        id: quote.id,
        companyId,
        status: "PENDING",
        expiresAt: { gt: now },
      },
      data: {
        status: "ACCEPTED",
        acceptedAt: now,
      },
    });

    if (claimed.count !== 1) {
      throw new ConflictError("Quote was already accepted or expired concurrently.");
    }

    try {
      const scheduled = await RenderingSchedulerService.scheduleJobAtomically({
        jobId,
        quoteId: quote.id,
        companyId,
        actorUserId: actor.userId,
        clock,
      });

      const acceptedQuote = await prisma.renderingQuote.findUnique({
        where: { id: quote.id },
        include: { lineItems: { orderBy: { sortOrder: "asc" } } },
      });

      return {
        quote: acceptedQuote,
        ...scheduled,
      };
    } catch (error) {
      // Roll back quote status back to PENDING if reservation failed due to capacity conflict
      await prisma.renderingQuote.updateMany({
        where: { id: quote.id, status: "ACCEPTED" },
        data: { status: "PENDING", acceptedAt: null },
      });
      throw error;
    }
  },

  async listQuotes(actor: AuthenticatedActor) {
    await ensureSqliteHardened();
    const companyId = requireTenantCompanyId(actor);
    return prisma.renderingQuote.findMany({
      where: { companyId },
      include: {
        job: { select: { id: true, jobCode: true, title: true, status: true } },
        lineItems: { orderBy: { sortOrder: "asc" } },
      },
      orderBy: { createdAt: "desc" },
    });
  },

  async getQuoteById(actor: AuthenticatedActor, quoteId: string) {
    await ensureSqliteHardened();
    const companyId = requireTenantCompanyId(actor);
    const quote = await prisma.renderingQuote.findFirst({
      where: { id: quoteId, companyId },
      include: {
        job: { select: { id: true, jobCode: true, title: true, status: true } },
        lineItems: { orderBy: { sortOrder: "asc" } },
      },
    });
    if (!quote) {
      throw new NotFoundError("Quote not found.");
    }
    return quote;
  },
};
