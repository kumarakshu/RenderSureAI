"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { Card, PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { MetricCard } from "@/components/ui/MetricCard";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState, LoadingSkeleton } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import { formatMoneyMinor, type SupportedCurrency } from "@/lib/utils/format";

interface CustomerBillingSummary {
  id: string;
  name: string;
  defaultCurrency: SupportedCurrency;
  status: string;
  invoicesCount: number;
  billedMinor: number;
  paidMinor: number;
}

interface AdminBillingResponse {
  metrics: {
    totalBilledMinor: number;
    totalSettledMinor: number;
    outstandingMinor: number;
    unbilledMinor: number;
  };
  customers: CustomerBillingSummary[];
}

export default function AdminBillingPage() {
  const { pushToast } = useToast();
  const [data, setData] = useState<AdminBillingResponse | null>(null);
  const [stripeEnabled, setStripeEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [reconcilingId, setReconcilingId] = useState<string | null>(null);

  const loadSummary = useCallback(async () => {
    const [sumRes, payRes] = await Promise.all([
      fetch("/api/admin/billing/summary", { cache: "no-store" }),
      fetch("/api/admin/payments/reconciliation", { cache: "no-store" }),
    ]);
    if (sumRes.ok) setData(await sumRes.json());
    if (payRes.ok) {
      const p = await payRes.json();
      setStripeEnabled(Boolean(p.capability?.stripeCheckoutEnabled));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    Promise.all([
      fetch("/api/admin/billing/summary", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/admin/payments/reconciliation", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
    ])
      .then(([sumJson, payJson]) => {
        if (sumJson) setData(sumJson);
        if (payJson) setStripeEnabled(Boolean(payJson.capability?.stripeCheckoutEnabled));
      })
      .finally(() => setLoading(false));
  }, []);

  const handleQuickReconcile = async (companyId: string, companyName: string) => {
    setReconcilingId(companyId);
    try {
      const res = await fetch("/api/admin/billing/reconcile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId, issueImmediately: true }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast({
          tone: "warning",
          title: `No unbilled usage for ${companyName}`,
          description: json?.error?.message,
        });
      } else {
        pushToast({
          tone: "success",
          title: `Created invoice ${json.invoice?.invoiceNumber ?? ""}`,
        });
        await loadSummary();
      }
    } finally {
      setReconcilingId(null);
    }
  };

  const columns: DataTableColumn<CustomerBillingSummary>[] = [
    {
      key: "name",
      header: "Customer",
      render: (c) => <span className="font-medium text-[var(--text-primary)]">{c.name}</span>,
    },
    { key: "status", header: "Status", render: (c) => <StatusBadge label={c.status} /> },
    {
      key: "billed",
      header: "Billed",
      align: "right",
      render: (c) => (
        <span className="font-mono-tabular text-xs font-medium">
          {formatMoneyMinor(c.billedMinor, c.defaultCurrency)}
        </span>
      ),
    },
    {
      key: "paid",
      header: "Paid",
      align: "right",
      render: (c) => (
        <span className="font-mono-tabular text-xs text-[var(--status-healthy)]">
          {formatMoneyMinor(c.paidMinor, c.defaultCurrency)}
        </span>
      ),
    },
    {
      key: "action",
      header: "Action",
      align: "right",
      render: (c) => (
        <Button
          size="sm"
          variant="secondary"
          disabled={reconcilingId === c.id}
          onClick={() => void handleQuickReconcile(c.id, c.name)}
        >
          {reconcilingId === c.id ? "..." : "Reconcile"}
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeading
        title="Billing"
        badge={<StatusBadge label={stripeEnabled ? "STRIPE TEST MODE" : "OFFLINE DEMO MODE"} />}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/invoices">
              <Button size="sm" variant="secondary">Invoices</Button>
            </Link>
            <Link href="/admin/payments">
              <Button size="sm" variant="secondary">Payments</Button>
            </Link>
            <Link href="/admin/usage">
              <Button size="sm" variant="secondary">Reconciliation</Button>
            </Link>
            <Button
              size="sm"
              variant="ghost"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void loadSummary()}
            >
              Refresh
            </Button>
          </div>
        }
      />

      {loading || !data ? (
        <LoadingSkeleton lines={5} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard label="Total Billed" value={formatMoneyMinor(data.metrics.totalBilledMinor)} />
            <MetricCard label="Settled" value={formatMoneyMinor(data.metrics.totalSettledMinor)} />
            <MetricCard label="Outstanding" value={formatMoneyMinor(data.metrics.outstandingMinor)} />
            <MetricCard label="Unbilled Usage" value={formatMoneyMinor(data.metrics.unbilledMinor)} />
          </div>

          <DataTable
            columns={columns}
            rows={data.customers}
            rowKey={(c) => c.id}
            emptyState={
              <Card className="p-6">
                <EmptyState title="No customer accounts" description="Registered studios appear here." />
              </Card>
            }
          />
        </>
      )}
    </div>
  );
}
