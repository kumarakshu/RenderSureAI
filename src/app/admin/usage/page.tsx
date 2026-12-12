"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ArrowLeftRight, RefreshCw, ShieldAlert } from "lucide-react";
import { Card, PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { DemoDataBadge } from "@/components/ui/StatusBadge";
import { EmptyState, LoadingSkeleton } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import { formatMoneyMinor, type SupportedCurrency } from "@/lib/utils/format";

interface UnbilledCompanySummary {
  companyId: string;
  companyName: string;
  currency: SupportedCurrency;
  unbilledCount: number;
  totalMinutes: number;
  totalMinor: number;
}

export default function AdminUsageReconciliationPage() {
  const { pushToast } = useToast();
  const [rows, setRows] = useState<UnbilledCompanySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [runningCompany, setRunningCompany] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/usage/reconciliation", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setRows(json.companies ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetch("/api/admin/usage/reconciliation", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json) setRows(json.companies ?? []);
      })
      .finally(() => setLoading(false));
  }, []);

  const reconcile = async (companyId: string, issueImmediately: boolean) => {
    setRunningCompany(companyId);
    try {
      const res = await fetch("/api/admin/billing/reconcile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId, issueImmediately }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast({ tone: "error", title: "Reconciliation failed", description: json?.error?.message });
      } else {
        pushToast({
          tone: "success",
          title: `Invoice ${json.invoice?.invoiceNumber ?? ""} generated`,
          description: `Locked ${json.reconciledUsageCount ?? 0} simulated usage records transactionally.`,
        });
        await loadData();
      }
    } finally {
      setRunningCompany(null);
    }
  };

  const columns: DataTableColumn<UnbilledCompanySummary>[] = [
    {
      key: "company",
      header: "Customer Studio",
      render: (r) => <span className="font-medium text-white">{r.companyName}</span>,
    },
    {
      key: "count",
      header: "Unbilled Usage Rows",
      align: "right",
      render: (r) => <span className="font-mono-tabular text-xs">{r.unbilledCount}</span>,
    },
    {
      key: "mins",
      header: "Simulated GPU-Min",
      align: "right",
      render: (r) => <span className="font-mono-tabular text-xs">{r.totalMinutes} min</span>,
    },
    {
      key: "total",
      header: "Billable Subtotal",
      align: "right",
      render: (r) => (
        <span className="font-mono-tabular font-semibold text-white">
          {formatMoneyMinor(r.totalMinor, r.currency)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Atomic Reconciliation",
      align: "right",
      render: (r) => (
        <div className="flex justify-end gap-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={runningCompany === r.companyId}
            onClick={() => void reconcile(r.companyId, false)}
          >
            Create Draft
          </Button>
          <Button
            size="sm"
            variant="primary"
            leftIcon={<ArrowLeftRight className="h-3.5 w-3.5" />}
            disabled={runningCompany === r.companyId}
            onClick={() => void reconcile(r.companyId, true)}
          >
            Reconcile & Issue
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeading
        title="Usage-to-Invoice Reconciliation"
        description="Atomically lock unbilled simulated RenderingUsage records into immutable invoices without double-billing."
        badge={<DemoDataBadge label="LOCAL SIMULATION · ATOMIC TX" />}
      />

      <Card className="p-3.5 border-amber-500/30 bg-amber-500/10 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-200">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-amber-300 shrink-0" />
          <span>
            <strong>OFFLINE DEMO MODE — NO REAL PAYMENT PROCESSED.</strong> Concurrent reconciliation requests use conditional SQLite updates (<code className="text-amber-100">invoiceId IS NULL</code>) to prevent double billing.
          </span>
        </div>
        <Button
          size="sm"
          variant="ghost"
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          onClick={() => void loadData()}
        >
          Refresh
        </Button>
      </Card>

      {loading ? (
        <LoadingSkeleton lines={5} />
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(r) => r.companyId}
          emptyState={
            <EmptyState
              title="All metered usage is reconciled"
              description="New unbilled simulated RenderingUsage rows will appear here after rendering ticks execute."
            />
          }
        />
      )}
    </div>
  );
}
