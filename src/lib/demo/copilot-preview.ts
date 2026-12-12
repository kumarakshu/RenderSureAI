export interface CopilotSampleResponse {
  id: string;
  question: string;
  intent: string;
  answer: string;
  citations: string[];
  deterministicNote: string;
}

export const COPILOT_SAMPLE_QA: CopilotSampleResponse[] = [
  {
    id: "qa-quote",
    question: "Why did quote QT-2048 increase by $24.57 compared to Standard?",
    intent: "EXPLAIN_QUOTE",
    answer:
      "Quote QT-2048 (Shot_042_Lighting, 390 est. GPU-min) uses the PRIORITY lane (1.35x multiplier), adding $24.57 for preemptive queue placement and a 15-minute SLA safety buffer. Cluster US-EAST-VFX is also at 75% simulated utilization, contributing a +12% load factor ($8.42). Switching to STANDARD removes the $24.57 lane surcharge but shifts projected ETA by +1h 35m.",
    citations: ["Quote QT-2048", "LineItem: LANE_URGENCY", "Cluster US-EAST-VFX (75%)"],
    deterministicNote: "Computed from QuoteLineItem records — zero AI price estimation.",
  },
  {
    id: "qa-deadline",
    question: "Can we finish a 1,200-frame 4K Cycles sequence in 2 hours?",
    intent: "DEADLINE_ADVICE",
    answer:
      "No — a 1,200-frame 4K Cycles sequence at 256 samples estimates at 3,894 GPU-minutes. Even across the maximum 16-node RUSH allocation (1.3x cluster speed), minimum wall-clock render + safety buffer is 3.3 hours. Earliest feasible delivery is 3.3h on RUSH or 6.1h on PRIORITY.",
    citations: ["Deadline Guarantee Engine", "Cluster RUSH-DEDICATED", "16-Node Cap"],
    deterministicNote: "Dry-run feasibility check — capacity not reserved.",
  },
  {
    id: "qa-invoice",
    question: "Why is Invoice INV-2026-0112 lower than our locked quote?",
    intent: "INVOICE_RECONCILE",
    answer:
      "Shot_019_HeroCity was quoted for 620 GPU-minutes ($176.40) in PRIORITY, but finished early using 558 actual metered GPU-minutes across Cluster EU-CENTRAL-ARCH. Post-render reconciliation automatically applied a -$11.16 USAGE_ADJUSTMENT credit line item, bringing the final settled invoice to $165.24.",
    citations: ["Invoice INV-2026-0112", "RenderingUsage (558 GPU-min)", "Offline Demo Ledger"],
    deterministicNote: "Reconciled strictly from metered usage logs.",
  },
  {
    id: "qa-sla",
    question: "How is SLA compensation calculated if a GPU node crashes mid-render?",
    intent: "SLA_EXPLANATION",
    answer:
      "If a confirmed job exceeds its promisedDeliveryAt + lane grace buffer due to infrastructure failure (not customer pause), SLAService opens a BREACH_DETECTED case. For PRIORITY (15m grace), delays over 15m qualify for 25% credit and delays over 60m qualify for 50% credit after operator root-cause verification.",
    citations: ["SLAPolicy: PRIORITY", "SLACase Workflow", "Verification Gate"],
    deterministicNote: "Governed by deterministic SLAPolicy tiers.",
  },
];

export function generateCopilotDemoAnswer(query: string): CopilotSampleResponse {
  const lower = query.toLowerCase();
  if (lower.includes("quote") || lower.includes("price") || lower.includes("cost") || lower.includes("rush")) {
    return COPILOT_SAMPLE_QA[0];
  }
  if (lower.includes("deadline") || lower.includes("hour") || lower.includes("frame") || lower.includes("feasible")) {
    return COPILOT_SAMPLE_QA[1];
  }
  if (lower.includes("invoice") || lower.includes("bill") || lower.includes("lower") || lower.includes("usage")) {
    return COPILOT_SAMPLE_QA[2];
  }
  if (lower.includes("sla") || lower.includes("crash") || lower.includes("credit") || lower.includes("compensat")) {
    return COPILOT_SAMPLE_QA[3];
  }

  return {
    id: "qa-summary",
    question: query,
    intent: "USAGE_SUMMARY",
    answer:
      "Demo Workspace Summary (Nebula VFX Studio): 4 active rendering jobs are running across US-EAST-VFX and EU-CENTRAL-ARCH with 100% projected SLA compliance. Month-to-date simulated consumption is 14,820 GPU-minutes ($3,142.80 across 11 reconciled invoices). Select a specific job or quote to inspect exact line-item math.",
    citations: ["Company: Nebula VFX (Demo)", "MTD Usage Ledger", "SLA Monitor"],
    deterministicNote: "Local rule-based assistant grounded in demo telemetry.",
  };
}
