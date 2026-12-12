"use client";

import React, { useEffect, useState } from "react";
import { Award, ShieldAlert, ShieldCheck } from "lucide-react";
import { Card, PageHeading } from "@/components/ui/Card";
import { MetricCard } from "@/components/ui/MetricCard";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState, LoadingSkeleton } from "@/components/ui/EmptyState";
import { formatMoneyMinor, type SupportedCurrency } from "@/lib/utils/format";

interface SLACaseItem {
  id: string;
  status: string;
  promisedDeliveryAt: string;
  delayMinutes: number;
  job: { id: string; jobCode: string; title: string; lane: string };
  compensation?: {
    id: string;
    status: string;
    amountMinor: number;
    currency: SupportedCurrency;
    creditPctApplied: number;
  } | null;
}

interface SLAReport {
  slaCompliancePct: number;
  atRiskCount: number;
  breachedCount: number;
  appliedCompensationMinor: number;
}

export default function DashboardSlaPage() {
  const [cases, setCases] = useState<SLACaseItem[]>([]);
  const [report, setReport] = useState<SLAReport | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/billing/sla", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json) {
          setCases(json.cases ?? []);
          setReport(json.report ?? null);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const columns: DataTableColumn<SLACaseItem>[] = [
    {
      key: "job",
      header: "Job",
      render: (c) => (
        <div>
          <span className="font-medium text-[var(--text-primary)] block">{c.job.title}</span>
          <span className="font-mono-tabular text-[11px] text-[var(--text-tertiary)]">
            {c.job.jobCode} · {c.job.lane}
          </span>
        </div>
      ),
    },
    { key: "status", header: "SLA Status", render: (c) => <StatusBadge label={c.status} /> },
    {
      key: "delay",
      header: "Delay",
      align: "right",
      render: (c) => (
        <span className="font-mono-tabular text-xs">
          {c.delayMinutes > 0 ? `${c.delayMinutes}m` : "On time"}
        </span>
      ),
    },
    {
      key: "comp",
      header: "Compensation",
      align: "right",
      render: (c) =>
        c.compensation ? (
          <div className="inline-flex items-center gap-2">
            <StatusBadge label={c.compensation.status} />
            <span className="font-mono-tabular text-xs font-medium text-[var(--status-healthy)]">
              {formatMoneyMinor(c.compensation.amountMinor, c.compensation.currency)}
            </span>
          </div>
        ) : (
          <span className="text-xs text-[var(--text-tertiary)]">—</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeading title="SLA Protection" />

      {loading || !report ? (
        <LoadingSkeleton lines={5} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard
              label="SLA Status"
              numericValue={report.slaCompliancePct}
              decimals={1}
              suffix="%"
              icon={<ShieldCheck className="h-4 w-4" />}
            />
            <MetricCard label="At-Risk Jobs" numericValue={report.atRiskCount} />
            <MetricCard
              label="Breached Jobs"
              numericValue={report.breachedCount}
              icon={<ShieldAlert className="h-4 w-4" />}
            />
            <MetricCard
              label="Applied Credits"
              value={formatMoneyMinor(report.appliedCompensationMinor, "USD")}
              subtitle="Offline demo credit"
              icon={<Award className="h-4 w-4" />}
            />
          </div>

          <DataTable
            columns={columns}
            rows={cases}
            rowKey={(c) => c.id}
            emptyState={
              <Card className="p-6">
                <EmptyState
                  title="No SLA cases recorded"
                  description="Guaranteed deadline evaluations appear here."
                />
              </Card>
            }
          />
        </>
      )}
    </div>
  );
}
