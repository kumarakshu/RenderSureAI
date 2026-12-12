export interface UsageWithJobQuote {
  id: string;
  jobId: string;
  usageType: string;
  framesRendered: number;
  billableMinutes: number;
  unitRateMinor: number;
  computedCostMinor: number;
  currency: string;
  job: {
    id: string;
    jobCode: string;
    title: string;
    lane: string;
    estimatedGpuMinutes: number;
    quotes: Array<{
      id: string;
      totalMinor: number;
      subtotalMinor: number;
      lineItems: Array<{
        code: string;
        amountMinor: number;
      }>;
    }>;
  };
}

export interface CalculatedLineItem {
  itemType: "RESERVED_COMPUTE" | "USAGE_ADJUSTMENT" | "SLA_CREDIT" | "RUSH_SURCHARGE";
  description: string;
  quantity: number;
  unitMinor: number;
  amountMinor: number;
  sortOrder: number;
}

export interface BillingCalculationResult {
  currency: string;
  quotedMinor: number;
  actualUsageMinor: number;
  adjustmentMinor: number;
  subtotalMinor: number;
  taxMinor: number;
  totalMinor: number;
  lineItems: CalculatedLineItem[];
}

export const BillingCalculationService = {
  /**
   * Computes deterministic integer minor-unit invoice totals strictly from recorded
   * Phase 4 RenderingUsage rows and immutable RenderingQuote snapshots.
   */
  calculateFromUsages(
    usages: UsageWithJobQuote[],
    companyCurrency: string
  ): BillingCalculationResult {
    const currency = usages[0]?.currency ?? companyCurrency;

    const executionUsages = usages.filter((u) => u.usageType !== "RETRY_COMPUTE");
    const retryUsages = usages.filter((u) => u.usageType === "RETRY_COMPUTE");

    const executionMinutes = executionUsages.reduce((s, u) => s + u.billableMinutes, 0);
    const executionCostMinor = executionUsages.reduce((s, u) => s + u.computedCostMinor, 0);
    const retryMinutes = retryUsages.reduce((s, u) => s + u.billableMinutes, 0);
    const retryCostMinor = retryUsages.reduce((s, u) => s + u.computedCostMinor, 0);

    // Sum immutable quote adjustments (priority/rush/complexity) per unique job
    const seenJobs = new Map<string, UsageWithJobQuote["job"]>();
    for (const u of usages) {
      if (!seenJobs.has(u.jobId)) {
        seenJobs.set(u.jobId, u.job);
      }
    }

    let quotedMinor = 0;
    let laneAndResourceSurchargeMinor = 0;

    for (const job of seenJobs.values()) {
      const acceptedQuote = job.quotes[0];
      if (acceptedQuote) {
        quotedMinor += acceptedQuote.totalMinor;
        const surcharge = acceptedQuote.lineItems
          .filter((li) =>
            ["COMPLEXITY_SURCHARGE", "UTILIZATION_SURGE", "LANE_URGENCY", "CAPACITY_RESERVATION"].includes(
              li.code
            )
          )
          .reduce((s, li) => s + li.amountMinor, 0);
        laneAndResourceSurchargeMinor += surcharge;
      }
    }

    const actualUsageMinor = executionCostMinor + retryCostMinor;
    if (quotedMinor === 0) {
      quotedMinor = actualUsageMinor;
    }

    const lineItems: CalculatedLineItem[] = [];
    let sortOrder = 1;

    if (executionCostMinor > 0) {
      const avgUnit =
        executionMinutes > 0 ? Math.round(executionCostMinor / executionMinutes) : 18;
      lineItems.push({
        itemType: "RESERVED_COMPUTE",
        description: `Simulated GPU Compute (${executionMinutes} billable GPU-min across ${seenJobs.size} job(s))`,
        quantity: executionMinutes,
        unitMinor: avgUnit,
        amountMinor: executionCostMinor,
        sortOrder: sortOrder++,
      });
    }

    if (retryCostMinor > 0) {
      const avgRetryUnit =
        retryMinutes > 0 ? Math.round(retryCostMinor / retryMinutes) : 18;
      lineItems.push({
        itemType: "USAGE_ADJUSTMENT",
        description: `Simulated Retry Compute (${retryMinutes} GPU-min)`,
        quantity: retryMinutes,
        unitMinor: avgRetryUnit,
        amountMinor: retryCostMinor,
        sortOrder: sortOrder++,
      });
    }

    if (laneAndResourceSurchargeMinor > 0) {
      lineItems.push({
        itemType: "RUSH_SURCHARGE",
        description: "Priority / Rush Lane & Resource Complexity Snapshot Adjustment",
        quantity: 1,
        unitMinor: laneAndResourceSurchargeMinor,
        amountMinor: laneAndResourceSurchargeMinor,
        sortOrder: sortOrder++,
      });
    }

    const subtotalMinor = lineItems.reduce((s, li) => s + li.amountMinor, 0);
    const taxMinor = 0; // Per docs/PRICING_ENGINE.md: no tax rules configured in local zero-budget mode
    const totalMinor = Math.max(0, subtotalMinor + taxMinor);
    const adjustmentMinor = laneAndResourceSurchargeMinor;

    return {
      currency,
      quotedMinor,
      actualUsageMinor,
      adjustmentMinor,
      subtotalMinor,
      taxMinor,
      totalMinor,
      lineItems,
    };
  },
};
