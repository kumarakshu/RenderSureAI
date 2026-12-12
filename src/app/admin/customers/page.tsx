"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState, LoadingSkeleton } from "@/components/ui/EmptyState";
import { formatMoneyMinor, type SupportedCurrency } from "@/lib/utils/format";

interface CustomerDirectoryRow {
  id: string;
  name: string;
  studioType: string;
  defaultCurrency: SupportedCurrency;
  status: string;
  jobsCount: number;
  invoicesCount: number;
  billedMinor: number;
  paidMinor: number;
  slaRatePct: number;
}

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<CustomerDirectoryRow[]>([]);
  const [loading, setLoading] = useState(true);

  const loadCustomers = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/billing/summary", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setCustomers(json.customers ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetch("/api/admin/billing/summary", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json) setCustomers(json.customers ?? []);
      })
      .finally(() => setLoading(false));
  }, []);

  const columns: DataTableColumn<CustomerDirectoryRow>[] = [
    {
      key: "name",
      header: "Studio Account",
      render: (c) => (
        <div>
          <span className="font-semibold text-white block">{c.name}</span>
          <span className="text-[11px] text-[var(--text-muted)]">{c.studioType}</span>
        </div>
      ),
    },
    { key: "currency", header: "Currency", render: (c) => <span className="font-mono-tabular text-xs">{c.defaultCurrency}</span> },
    { key: "status", header: "Status", render: (c) => <StatusBadge label={c.status} /> },
    {
      key: "jobs",
      header: "Jobs",
      align: "right",
      render: (c) => <span className="font-mono-tabular text-xs">{c.jobsCount}</span>,
    },
    {
      key: "billed",
      header: "Billed (Demo)",
      align: "right",
      render: (c) => (
        <span className="font-mono-tabular text-xs font-semibold text-white">
          {formatMoneyMinor(c.billedMinor, c.defaultCurrency)}
        </span>
      ),
    },
    {
      key: "paid",
      header: "Settled (Demo)",
      align: "right",
      render: (c) => (
        <span className="font-mono-tabular text-xs text-emerald-300">
          {formatMoneyMinor(c.paidMinor, c.defaultCurrency)}
        </span>
      ),
    },
    {
      key: "sla",
      header: "SLA Rate",
      align: "right",
      render: (c) => <span className="font-mono-tabular text-xs text-cyan-300">{c.slaRatePct}%</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeading
          title="Studio Customers Directory"
          description="SQLite tenant directory with live billing totals, job counts, and SLA compliance rates."
          badge={<DemoDataBadge label="OFFLINE DEMO MODE · DB LIVE" />}
        />
        <Button
          size="sm"
          variant="ghost"
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          onClick={() => void loadCustomers()}
        >
          Refresh
        </Button>
      </div>

      {loading ? (
        <LoadingSkeleton lines={5} />
      ) : (
        <DataTable
          columns={columns}
          rows={customers}
          rowKey={(c) => c.id}
          emptyState={
            <EmptyState
              title="No customer accounts found"
              description="Registered customer organizations appear here automatically."
            />
          }
        />
      )}
    </div>
  );
}
