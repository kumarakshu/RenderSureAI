import { ensureSqliteHardened, prisma } from "@/lib/db";
import { requireTenantCompanyId, type AuthenticatedActor } from "@/lib/auth/rbac";
import { GPUCapacityService } from "@/services/gpu/gpu-capacity.service";
import { StripeConfigurationService } from "@/services/stripe/stripe-config.service";

export interface CopilotResponsePayload {
  intent: "PRICING" | "DEADLINE" | "INVOICE" | "SLA" | "CAPACITY" | "OVERVIEW";
  answer: string;
  facts: string[];
  disclaimer: string;
}

export const CopilotService = {
  /**
   * Local deterministic read-only explanation engine grounded strictly in the tenant's SQLite data.
   * Never calls paid AI APIs and never modifies pricing, schedules, or financial records.
   */
  async answerStudioQuestion(
    actor: AuthenticatedActor,
    rawPrompt: string
  ): Promise<CopilotResponsePayload> {
    await ensureSqliteHardened();
    const companyId = requireTenantCompanyId(actor);
    const q = rawPrompt.toLowerCase();

    const [jobs, quotes, invoices, usages, slaCases, capacity] = await Promise.all([
      prisma.renderingJob.findMany({
        where: { companyId },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
      prisma.renderingQuote.findMany({
        where: { companyId },
        include: { job: { select: { jobCode: true, title: true } } },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      prisma.invoice.findMany({
        where: { companyId, status: { not: "DRAFT" } },
        orderBy: { issuedAt: "desc" },
        take: 5,
      }),
      prisma.renderingUsage.findMany({
        where: { companyId },
        orderBy: { recordedAt: "desc" },
        take: 25,
      }),
      prisma.sLACase.findMany({
        where: { companyId },
        include: { job: { select: { jobCode: true } }, compensation: true },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      GPUCapacityService.getCapacitySummary(),
    ]);

    const currency = actor.companyCurrency || "USD";
    const disclaimer =
      "Deterministic local explanation engine (zero external AI APIs). Read-only over your studio's SQLite records.";

    if (q.includes("price") || q.includes("quote") || q.includes("cost") || q.includes("rush")) {
      const latestQuote = quotes[0];
      const facts = [
        "STANDARD (1.0x, 30m grace), PRIORITY (1.35x, 15m grace), RUSH (1.85x, 5m grace)",
        "Deterministic minimum 18% gross margin floor enforced server-side in integer minor units",
        latestQuote
          ? `Latest Quote (${latestQuote.quoteCode} · ${latestQuote.job.jobCode}): ${(latestQuote.totalMinor / 100).toFixed(2)} ${latestQuote.currency} (${latestQuote.lane}, status=${latestQuote.status})`
          : "No quotes generated yet for this studio.",
      ];
      return {
        intent: "PRICING",
        answer: latestQuote
          ? `Your latest quote ${latestQuote.quoteCode} (${latestQuote.job.jobCode}) totaled ${(latestQuote.totalMinor / 100).toFixed(2)} ${latestQuote.currency} on the ${latestQuote.lane} lane. Pricing is calculated deterministically from estimated GPU-minutes, resolution/sample multipliers, lane urgency, and cluster load — never by AI.`
          : "Quotes use deterministic integer math over estimated GPU-minutes, resolution/samples, cluster utilization, and your selected lane (STANDARD 1.0x, PRIORITY 1.35x, RUSH 1.85x).",
        facts,
        disclaimer,
      };
    }

    if (q.includes("deadline") || q.includes("feasible") || q.includes("eta") || q.includes("sla")) {
      const breached = slaCases.filter((s) =>
        ["BREACH_DETECTED", "VERIFIED_ELIGIBLE", "COMPENSATED"].includes(s.status)
      ).length;
      const activeJobs = jobs.filter((j) => ["QUEUED", "SCHEDULED", "RENDERING"].includes(j.status));
      return {
        intent: "SLA",
        answer: `You currently have ${activeJobs.length} active/queued job(s) and ${slaCases.length} tracked SLA case(s) (${breached} breached). The Deadline Guarantee Engine validates queue wait + simulated render duration + safety buffer before accepting checkout so impossible deadlines are rejected upfront.`,
        facts: [
          `Cluster pool free GPUs (simulated): ${capacity.availableNodes}/${capacity.totalNodes} (${capacity.utilizationPct}% utilized)`,
          ...slaCases.slice(0, 3).map(
            (s) =>
              `${s.job.jobCode}: status=${s.status}, delay=${s.delayMinutes}m${s.compensation ? `, demoCredit=${(s.compensation.amountMinor / 100).toFixed(2)} ${s.compensation.currency} (${s.compensation.status})` : ""}`
          ),
        ],
        disclaimer,
      };
    }

    if (q.includes("invoice") || q.includes("bill") || q.includes("stripe") || q.includes("pay")) {
      const cap = StripeConfigurationService.getSafeCapabilityStatus();
      const openInv = invoices.filter((i) => ["OPEN", "OVERDUE"].includes(i.status));
      const outstandingMinor = openInv.reduce(
        (s, i) => s + Math.max(0, i.totalMinor - i.amountPaidMinor),
        0
      );
      return {
        intent: "INVOICE",
        answer: `Studio ${actor.companyName ?? ""} has ${invoices.length} issued invoice(s) and ${openInv.length} unpaid invoice(s) totaling ${(outstandingMinor / 100).toFixed(2)} ${currency}. Active payment mode is ${cap.mode} (${cap.banner}).`,
        facts: invoices
          .slice(0, 4)
          .map(
            (i) =>
              `${i.invoiceNumber}: ${(i.totalMinor / 100).toFixed(2)} ${i.currency} · status=${i.status} · paid=${(i.amountPaidMinor / 100).toFixed(2)}`
          ),
        disclaimer,
      };
    }

    if (q.includes("capacity") || q.includes("gpu") || q.includes("cluster")) {
      return {
        intent: "CAPACITY",
        answer: `Simulated GPU pool currently has ${capacity.availableNodes} of ${capacity.totalNodes} nodes available (${capacity.utilizationPct}% simulated utilization).`,
        facts: capacity.clusters.map(
          (c) => `${c.code}: ${c.availableNodes}/${c.totalNodes} GPUs free (${c.healthStatus})`
        ),
        disclaimer,
      };
    }

    const totalActualMin = usages.reduce((s, u) => s + u.billableMinutes, 0);
    return {
      intent: "OVERVIEW",
      answer: `${actor.companyName ?? "Your studio"} currently has ${jobs.length} recent job(s), ${totalActualMin} simulated GPU-minutes metered, and ${invoices.length} issued invoice(s). Ask about "pricing", "deadlines/SLA", "invoices/Stripe", or "GPU capacity" for targeted breakdowns.`,
      facts: [
        `Recent jobs: ${jobs.slice(0, 3).map((j) => `${j.jobCode} (${j.status})`).join(", ") || "None"}`,
        `Simulated GPU pool: ${capacity.availableNodes}/${capacity.totalNodes} free GPUs`,
      ],
      disclaimer,
    };
  },
};
