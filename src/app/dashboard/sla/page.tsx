import React from "react";
import { ShieldCheck } from "lucide-react";
import { Card, PageHeading } from "@/components/ui/Card";
import { MetricCard } from "@/components/ui/MetricCard";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { DEMO_SLA_CASES } from "@/lib/demo/mock-data";
import { formatMoneyMinor } from "@/lib/utils/format";

export default function DashboardSlaPage() {
  return (
    <div className="space-y-6">
      <PageHeading
        title="SLA Protection"
        description="Track active deadline guarantees, compliance history, and verified compensation credits."
        badge={<DemoDataBadge />}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricCard
          label="Studio On-Time Rate"
          numericValue={99.4}
          decimals={1}
          suffix="%"
          delta="Demo SLA"
          deltaTone="positive"
          icon={<ShieldCheck className="h-4 w-4" />}
        />
        <MetricCard label="Active Protected Jobs" numericValue={4} subtitle="Monitored continuously" />
        <MetricCard label="Verified SLA Credits" value="$199.00" subtitle="Credited to reconciled invoices" />
      </div>

      <div className="space-y-3">
        {DEMO_SLA_CASES.map((c) => (
          <Card key={c.id} className="p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="font-mono-tabular text-xs font-bold text-cyan-300">{c.jobCode}</span>
                <StatusBadge label={c.lane} />
                <StatusBadge label={c.status} />
              </div>
              <p className="text-xs text-[var(--text-secondary)]">{c.rootCause}</p>
            </div>
            <div className="text-left sm:text-right font-mono-tabular text-xs shrink-0">
              <span className="block text-[var(--text-secondary)]">Promised: {c.promisedAtLabel}</span>
              <span className="block text-white">Actual: {c.actualAtLabel}</span>
              {c.compensationMinor > 0 && (
                <span className="block text-emerald-300 font-semibold mt-0.5">
                  Credit: {formatMoneyMinor(c.compensationMinor)} ({c.creditPct}%)
                </span>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
