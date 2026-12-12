"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Activity, Cpu, Plus, Receipt } from "lucide-react";
import { Card, PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { MetricCard, ProgressBar } from "@/components/ui/MetricCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { EmptyState, LoadingSkeleton } from "@/components/ui/EmptyState";
import { useSessionUser } from "@/components/auth/SessionProvider";
import { formatMoneyMinor, type SupportedCurrency } from "@/lib/utils/format";

interface ApiJob {
  id: string;
  jobCode: string;
  title: string;
  engine: string;
  totalFrames: number;
  completedFrames: number;
  status: string;
  promisedDeliveryAt: string | null;
}

interface CapacitySummary {
  totalNodes: number;
  availableNodes: number;
  utilizationPct: number;
  clusters: Array<{
    id: string;
    code: string;
    availableNodes: number;
    totalNodes: number;
    utilizationPct: number;
  }>;
}

interface RecentInvoiceItem {
  id: string;
  invoiceNumber: string;
  status: string;
  totalMinor: number;
  currency: SupportedCurrency;
  dueAt?: string | null;
}

export default function CustomerDashboardPage() {
  const sessionUser = useSessionUser();
  const [jobs, setJobs] = useState<ApiJob[]>([]);
  const [capacity, setCapacity] = useState<CapacitySummary | null>(null);
  const [recentInvoices, setRecentInvoices] = useState<RecentInvoiceItem[]>([]);
  const [totalActualMin, setTotalActualMin] = useState(0);
  const [outstandingMinor, setOutstandingMinor] = useState(0);
  const [pendingInvoiceCount, setPendingInvoiceCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/rendering/jobs", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/rendering/usage", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/infrastructure/capacity", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/billing/summary", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([jobsData, usageData, capData, billData]) => {
        if (!active) return;
        if (jobsData?.jobs) setJobs(jobsData.jobs);
        if (usageData) setTotalActualMin(usageData.totalActualSimulatedMinutes ?? 0);
        if (capData) setCapacity(capData);
        if (billData) {
          setOutstandingMinor(billData.metrics?.outstandingMinor ?? 0);
          const invs: RecentInvoiceItem[] = billData.recentInvoices ?? [];
          setRecentInvoices(invs.slice(0, 4));
          setPendingInvoiceCount(
            invs.filter((inv) => ["OPEN", "OVERDUE"].includes(inv.status)).length
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const activeJobs = jobs.filter((j) =>
    ["RENDERING", "SCHEDULED", "QUEUED"].includes(j.status)
  );
  const upcomingDeadlines = activeJobs.filter((j) => j.promisedDeliveryAt).slice(0, 4);
  const currency = (sessionUser?.companyCurrency as SupportedCurrency) ?? "USD";

  const jobColumns: DataTableColumn<ApiJob>[] = [
    {
      key: "job",
      header: "Job",
      render: (row) => (
        <Link
          href={`/dashboard/jobs/${row.id}`}
          className="font-medium text-[var(--text-primary)] hover:text-[var(--accent-violet)] transition-colors"
        >
          {row.title}
        </Link>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge label={row.status} pulse={row.status === "RENDERING"} />,
    },
    {
      key: "progress",
      header: "Progress",
      render: (row) => {
        const pct = Math.round((row.completedFrames / Math.max(1, row.totalFrames)) * 100);
        return (
          <div className="w-24 flex items-center gap-2">
            <ProgressBar value={pct} tone={row.status === "COMPLETED" ? "healthy" : "cyan"} />
            <span className="text-[11px] font-mono-tabular text-[var(--text-secondary)]">{pct}%</span>
          </div>
        );
      },
    },
    {
      key: "deadline",
      header: "Deadline",
      render: (row) => (
        <span className="text-xs font-mono-tabular text-[var(--text-secondary)]">
          {row.promisedDeliveryAt
            ? new Date(row.promisedDeliveryAt).toLocaleDateString()
            : "—"}
        </span>
      ),
    },
    {
      key: "action",
      header: "",
      align: "right",
      render: (row) => (
        <Link
          href={`/dashboard/jobs/${row.id}`}
          className="text-xs font-medium text-[var(--accent-violet)] hover:underline"
        >
          View
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeading
        title="Overview"
        actions={
          <Link href="/dashboard/jobs/new">
            <Button size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />}>
              New Job
            </Button>
          </Link>
        }
      />

      {/* Compact 3-Metric Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricCard
          label="Active Jobs"
          numericValue={activeJobs.length}
          subtitle={`${jobs.length} total jobs`}
          icon={<Cpu className="h-4 w-4" />}
        />
        <MetricCard
          label="Pending Invoices"
          value={formatMoneyMinor(outstandingMinor, currency)}
          delta={pendingInvoiceCount > 0 ? `${pendingInvoiceCount} due` : undefined}
          deltaTone="warning"
          subtitle="Open balance"
          icon={<Receipt className="h-4 w-4" />}
        />
        <MetricCard
          label="Current Usage"
          numericValue={totalActualMin}
          suffix=" GPU-min"
          subtitle="Simulated compute"
          icon={<Activity className="h-4 w-4" />}
        />
      </div>

      {/* Main Content Area */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="type-section-title text-[var(--text-primary)]">Recent Jobs</h2>
            <Link href="/dashboard/jobs" className="text-xs text-[var(--accent-violet)] hover:underline">
              All jobs
            </Link>
          </div>
          {loading ? (
            <LoadingSkeleton lines={4} />
          ) : (
            <DataTable
              columns={jobColumns}
              rows={jobs.slice(0, 6)}
              rowKey={(r) => r.id}
              emptyState={
                <EmptyState
                  title="No rendering jobs yet"
                  description="Create your first job to verify deadline feasibility."
                />
              }
            />
          )}
        </div>

        <div className="lg:col-span-4 space-y-5">
          <Card className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="type-section-title text-[var(--text-primary)]">GPU Capacity</h2>
              <span className="text-[11px] font-mono-tabular text-[var(--text-tertiary)]">
                Simulated
              </span>
            </div>
            <div className="space-y-2.5">
              {(capacity?.clusters ?? []).map((c) => (
                <div key={c.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-secondary)]">{c.code}</span>
                    <span className="font-mono-tabular text-[var(--text-primary)]">
                      {c.availableNodes}/{c.totalNodes} free
                    </span>
                  </div>
                  <ProgressBar value={c.utilizationPct} tone="violet" />
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-4 space-y-3">
            <h2 className="type-section-title text-[var(--text-primary)]">Upcoming Deadlines</h2>
            {upcomingDeadlines.length === 0 ? (
              <p className="text-xs text-[var(--text-tertiary)]">No active scheduled deadlines.</p>
            ) : (
              <div className="space-y-2">
                {upcomingDeadlines.map((j) => (
                  <Link
                    key={j.id}
                    href={`/dashboard/jobs/${j.id}`}
                    className="flex items-center justify-between rounded-[10px] px-2.5 py-2 hover:bg-[var(--bg-interactive)] transition-colors text-xs"
                  >
                    <span className="font-medium text-[var(--text-primary)] truncate pr-2">
                      {j.jobCode}
                    </span>
                    <span className="font-mono-tabular text-[var(--text-secondary)] shrink-0">
                      {j.promisedDeliveryAt
                        ? new Date(j.promisedDeliveryAt).toLocaleString([], {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "—"}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Recent Invoices */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="type-section-title text-[var(--text-primary)]">Recent Invoices</h2>
          <Link href="/dashboard/invoices" className="text-xs text-[var(--accent-violet)] hover:underline">
            All invoices
          </Link>
        </div>
        {recentInvoices.length === 0 ? (
          <Card className="p-5 text-xs text-[var(--text-secondary)]">No issued invoices yet.</Card>
        ) : (
          <Card className="divide-y divide-[var(--border-subtle)] overflow-hidden">
            {recentInvoices.map((inv) => (
              <div
                key={inv.id}
                className="flex items-center justify-between gap-3 px-4 py-3 text-xs"
              >
                <span className="font-mono-tabular font-medium text-[var(--text-primary)]">
                  {inv.invoiceNumber}
                </span>
                <div className="flex items-center gap-3">
                  <StatusBadge label={inv.status} />
                  <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                    {formatMoneyMinor(inv.totalMinor, (inv.currency || "USD") as SupportedCurrency)}
                  </span>
                  <Link
                    href="/dashboard/invoices"
                    className="text-[var(--accent-violet)] hover:underline"
                  >
                    View
                  </Link>
                </div>
              </div>
            ))}
          </Card>
        )}
      </div>
    </div>
  );
}
