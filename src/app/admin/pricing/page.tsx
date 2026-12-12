"use client";

import React, { useState } from "react";
import { Card, PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DemoDataBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/Toast";
import { InteractivePricingDemo } from "@/components/marketing/InteractiveDemos";

export default function AdminPricingPage() {
  const { pushToast } = useToast();
  const [baseRateCents, setBaseRateCents] = useState(18);
  const [minMarginPct, setMinMarginPct] = useState(18);

  return (
    <div className="space-y-6">
      <PageHeading
        title="Deterministic Pricing Rules"
        description="Govern base GPU-minute rates, lane multipliers, and minimum gross margin guardrails."
        badge={<DemoDataBadge label="Governance Preview" />}
      />

      <Card className="p-6 grid grid-cols-1 gap-4 sm:grid-cols-3 items-end">
        <div>
          <label htmlFor="adm-base" className="block text-xs text-[var(--text-secondary)] mb-1.5">
            Base Rate (Minor Units / GPU-min)
          </label>
          <input
            id="adm-base"
            type="number"
            value={baseRateCents}
            onChange={(e) => setBaseRateCents(Number(e.target.value))}
            className="h-10 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-inset)] px-3 font-mono-tabular text-sm text-white"
          />
        </div>
        <div>
          <label htmlFor="adm-margin" className="block text-xs text-[var(--text-secondary)] mb-1.5">
            Minimum Margin Floor (%)
          </label>
          <input
            id="adm-margin"
            type="number"
            value={minMarginPct}
            onChange={(e) => setMinMarginPct(Number(e.target.value))}
            className="h-10 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-inset)] px-3 font-mono-tabular text-sm text-white"
          />
        </div>
        <Button
          onClick={() =>
            pushToast({
              tone: "info",
              title: "Pricing Governance Preview",
              description: `Base ${baseRateCents}¢ / ${minMarginPct}% floor verified. Audit-logged persistence lands in Phase 4.`,
            })
          }
        >
          Preview Policy Update
        </Button>
      </Card>

      <InteractivePricingDemo />
    </div>
  );
}
