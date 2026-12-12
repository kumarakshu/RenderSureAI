import React from "react";
import { CheckCircle2, ShieldAlert } from "lucide-react";
import { Card, SectionHeading } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";

const SLA_TIERS = [
  {
    lane: "STANDARD",
    grace: "30 minutes",
    tier1: "> 30 min delay → 15% credit",
    tier2: "> 120 min delay → 35% credit",
    cap: "50% max credit",
  },
  {
    lane: "PRIORITY",
    grace: "15 minutes",
    tier1: "> 15 min delay → 25% credit",
    tier2: "> 60 min delay → 50% credit",
    cap: "75% max credit",
  },
  {
    lane: "RUSH",
    grace: "5 minutes",
    tier1: "> 5 min delay → 50% credit",
    tier2: "> 30 min delay → 100% credit",
    cap: "100% max credit",
  },
];

export default function SlaProtectionPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 space-y-12">
      <SectionHeading
        eyebrow="Auditable Delivery Guarantees"
        title="SLA Protection & Verified Compensation Tiers"
        description="Every confirmed render job carries a promised delivery timestamp governed by deterministic SLA policy tiers."
      />

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {SLA_TIERS.map((tier) => (
          <Card key={tier.lane} className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <StatusBadge label={tier.lane} />
              <span className="text-xs font-mono-tabular text-cyan-300">
                Grace: {tier.grace}
              </span>
            </div>
            <ul className="space-y-2 text-sm text-[var(--text-primary)] font-mono-tabular">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                <span>{tier.tier1}</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-violet-400 shrink-0" />
                <span>{tier.tier2}</span>
              </li>
            </ul>
            <p className="text-xs text-[var(--text-tertiary)] border-t border-[var(--border-subtle)] pt-3">
              Maximum policy credit: {tier.cap}
            </p>
          </Card>
        ))}
      </div>

      <Card className="p-6 space-y-3 border-amber-400/25">
        <div className="flex items-center gap-2 text-white font-semibold">
          <ShieldAlert className="h-5 w-5 text-amber-400" />
          <span>Verification Gate (Zero Blind Payouts)</span>
        </div>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
          When a breach is detected, RenderSure opens an auditable SLA Case verifying infrastructure
          root cause (excluding customer-initiated pauses) before applying approved credits directly
          to the reconciled invoice.
        </p>
      </Card>
    </div>
  );
}
