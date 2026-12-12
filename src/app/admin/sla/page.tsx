"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Award, Play } from "lucide-react";
import { PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { MetricCard } from "@/components/ui/MetricCard";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState, LoadingSkeleton } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import { formatMoneyMinor, type SupportedCurrency } from "@/lib/utils/format";

interface AdminSlaReport {
  onTimeCount: number;
  atRiskCount: number;
  breachedCount: number;
}

interface AdminSlaCaseRow {
  id: string;
  status: string;
  delayMinutes: number;
  company: { name: string };
  job: { jobCode: string; title: string; lane: string };
  compensation?: {
    status: string;
    amountMinor: number;
    currency: SupportedCurrency;
  } | null;
}

export default function AdminSlaPage() {
  const { pushToast } = useToast();
  const [report, setReport] = useState<AdminSlaReport | null>(null);
  const [cases, setCases] = useState<AdminSlaCaseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [evaluating, setEvaluating] = useState(false);

  const loadSla = useCallback(async () => {
    const [sumRes, caseRes] = await Promise.all([
      fetch("/api/admin/sla/summary", { cache: "no-store" }),
      fetch("/api/admin/sla/cases", { cache: "no-store" }),
    ]);
    if (sumRes.ok) {
      const s = await sumRes.json();
      setReport(s.report ?? null);
    }
    if (caseRes.ok) {
      const c = await caseRes.json();
      setCases(c.cases ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    Promise.all([
      fetch("/api/admin/sla/summary", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/admin/sla/cases", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([sumJson, caseJson]) => {
        if (sumJson) setReport(sumJson.report ?? null);
        if (caseJson) setCases(caseJson.cases ?? []);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleEvaluateAll = async () => {
    setEvaluating(true);
    try {
      const res = await fetch("/api/admin/sla/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (res.ok) {
        pushToast({
          tone: "success",
          title: `Evaluated ${json.evaluatedCount ?? 0} job(s)`,
        });
        await loadSla();
      }
    } finally {
      setEvaluating(false);
    }
  };

  const columns: DataTableColumn<AdminSlaCaseRow>[] = [
    {
      key: "job",
      header: "Job",
      render: (c) => (
        <div>
          <span className="font-medium text-[var(--text-primary)] block">{c.job.title}</span>
          <span className="font-mono-tabular text-[11px] text-[var(--text-tertiary)]">
            {c.job.jobCode} · {c.company.name}
          </span>
        </div>
      ),
    },
    { key: "status", header: "Status", render: (c) => <StatusBadge label={c.status} /> },
    {
      key: "delay",
      header: "Delay",
      align: "right",
      render: (c) => (
        <span className="font-mono-tabular text-xs">
          {c.delayMinutes > 0 ? `${c.delayMinutes}m` : "0m"}
        </span>
      ),
    },
    {
      key: "comp",
      header: "Credit",
      align: "right",
      render: (c) =>
        c.compensation ? (
          <span className="font-mono-tabular text-xs font-medium text-[var(--status-healthy)]">
            {formatMoneyMinor(c.compensation.amountMinor, c.compensation.currency)} (
            {c.compensation.status})
          </span>
        ) : (
          <span className="text-xs text-[var(--text-tertiary)]">—</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeading
        title="SLA"
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="primary"
              leftIcon={<Play className="h-3.5 w-3.5" />}
              disabled={evaluating}
              onClick={() => void handleEvaluateAll()}
            >
              {evaluating ? "Evaluating..." : "Run SLA Sweep"}
            </Button>
            <Link href="/admin/compensation">
              <Button size="sm" variant="secondary" leftIcon={<Award className="h-3.5 w-3.5" />}>
                Compensation
              </Button>
            </Link>
          </div>
        }
      />

      {loading || !report ? (
        <LoadingSkeleton lines={5} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <MetricCard label="Healthy" numericValue={report.onTimeCount} />
            <MetricCard label="At Risk" numericValue={report.atRiskCount} />
            <MetricCard label="Breached" numericValue={report.breachedCount} />
          </div>

          <DataTable
            columns={columns}
            rows={cases}
            rowKey={(c) => c.id}
            emptyState={
              <EmptyState title="No SLA cases" description="Run SLA sweep to evaluate eligible jobs." />
            }
          />
        </>
      )}
    </div>
  );
}
