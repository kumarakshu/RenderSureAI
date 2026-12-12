"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Activity, Clock, Cpu, DollarSign, Plus, ShieldCheck } from "lucide-react";
import { Card, PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { MetricCard, ProgressBar } from "@/components/ui/MetricCard";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { Tabs } from "@/components/ui/Tabs";
import { SearchInput } from "@/components/ui/SearchInput";
import { EmptyState, LoadingSkeleton } from "@/components/ui/EmptyState";
import { UsageAreaChart } from "@/components/charts/RenderCharts";
import { useSessionUser } from "@/components/auth/SessionProvider";
import { formatMoneyMinor, type SupportedCurrency } from "@/lib/utils/format";

interface ApiJob {
  id: string;
  jobCode: string;
  title: string;
  engine: string;
  resolutionWidth: number;
  resolutionHeight: number;
  totalFrames: number;
  completedFrames: number;
  lane: string;
  status: string;
  assignedClusterCode: string | null;
  queuePosition: number | null;
  promisedDeliveryAt: string | null;
  estimatedGpuMinutes: number;
  actualGpuMinutes: number;
  quotes: Array<{
    totalMinor: number;
    currency: string;
    status: string;
  }>;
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

export default function CustomerDashboardPage() {
  const sessionUser = useSessionUser();
  const [jobs, setJobs] = useState<ApiJob[]>([]);
  const [capacity, setCapacity] = useState<CapacitySummary | null>(null);
  const [totalActualMin, setTotalActualMin] = useState(0);
  const [totalCostMinor, setTotalCostMinor] = useState(0);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/rendering/jobs", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/rendering/usage", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/infrastructure/capacity", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([jobsData, usageData, capData]) => {
        if (!active) return;
        if (jobsData?.jobs) setJobs(jobsData.jobs);
        if (usageData) {
          setTotalActualMin(usageData.totalActualSimulatedMinutes ?? 0);
          setTotalCostMinor(usageData.totalSimulatedCostMinor ?? 0);
        }
        if (capData) setCapacity(capData);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredJobs = useMemo(() => {
    return jobs.filter((job) => {
      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "ACTIVE" &&
          ["RENDERING", "SCHEDULED", "QUEUED"].includes(job.status)) ||
        job.status === statusFilter;
      const matchesSearch =
        !search.trim() ||
        job.title.toLowerCase().includes(search.toLowerCase()) ||
        job.jobCode.toLowerCase().includes(search.toLowerCase());
      return matchesStatus && matchesSearch;
    });
  }, [jobs, statusFilter, search]);

  const activeJobsCount = jobs.filter((j) =>
    ["RENDERING", "SCHEDULED", "QUEUED"].includes(j.status)
  ).length;

  const nearestDeadline = jobs.find(
    (j) =>
      j.promisedDeliveryAt &&
      ["RENDERING", "SCHEDULED", "QUEUED"].includes(j.status)
  );

  const currency = (sessionUser?.companyCurrency as SupportedCurrency) ?? "USD";

  const jobColumns: DataTableColumn<ApiJob>[] = [
    {
      key: "job",
      header: "Render Job",
      render: (row) => (
        <div>
          <Link
            href={`/dashboard/jobs/${row.id}`}
            className="font-medium text-white hover:text-cyan-300 transition-colors block"
          >
            {row.title}
          </Link>
          <span className="text-xs font-mono-tabular text-[var(--text-tertiary)]">
            {row.jobCode} · {row.engine} · {row.resolutionWidth}×{row.resolutionHeight}
          </span>
        </div>
      ),
    },
    {
      key: "lane",
      header: "Lane",
      render: (row) => <StatusBadge label={row.lane} />,
    },
    {
      key: "progress",
      header: "Progress (Simulated)",
      render: (row) => {
        const pct = Math.round((row.completedFrames / Math.max(1, row.totalFrames)) * 100);
        return (
          <div className="w-32 space-y-1">
            <ProgressBar value={pct} tone={row.status === "COMPLETED" ? "healthy" : "cyan"} />
            <span className="block text-[11px] font-mono-tabular text-[var(--text-secondary)]">
              {row.completedFrames}/{row.totalFrames} ({pct}%)
              {row.queuePosition ? ` · Q#${row.queuePosition}` : ""}
            </span>
          </div>
        );
      },
    },
    {
      key: "eta",
      header: "Promised Deadline",
      render: (row) => (
        <span className="text-xs font-mono-tabular text-white">
          {row.promisedDeliveryAt
            ? new Date(row.promisedDeliveryAt).toLocaleString()
            : "Pending Quote"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge label={row.status} pulse={row.status === "RENDERING"} />,
    },
    {
      key: "quote",
      header: "Quote",
      align: "right",
      render: (row) => {
        const q = row.quotes[0];
        return (
          <span className="font-mono-tabular font-semibold text-white">
            {q ? formatMoneyMinor(q.totalMinor, q.currency as SupportedCurrency) : "—"}
          </span>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeading
        title="Studio Overview"
        description={`Signed in as ${sessionUser?.fullName ?? "Studio Member"} (${sessionUser?.role ?? "CUSTOMER"}) · ${sessionUser?.companyName ?? "RenderSure Workspace"}.`}
        badge={<DemoDataBadge label="SIMULATED GPU · DB LIVE" />}
        actions={
          <Link href="/dashboard/jobs/new">
            <Button leftIcon={<Plus className="h-4 w-4" />}>New Rendering Job</Button>
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <MetricCard
          label="Active Jobs"
          numericValue={activeJobsCount}
          delta={`${jobs.length} Total`}
          deltaTone="positive"
          subtitle="Running, scheduled & queued"
          icon={<Cpu className="h-4 w-4" />}
        />
        <MetricCard
          label="Simulated GPU-Min"
          numericValue={totalActualMin}
          subtitle="Metered from local simulator"
          icon={<Activity className="h-4 w-4" />}
        />
        <MetricCard
          label="Metered Cost"
          value={formatMoneyMinor(totalCostMinor, currency)}
          subtitle="Integer minor-unit ledger"
          icon={<DollarSign className="h-4 w-4" />}
        />
        <MetricCard
          label="Next Deadline"
          value={
            nearestDeadline?.promisedDeliveryAt
              ? new Date(nearestDeadline.promisedDeliveryAt).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : "None Active"
          }
          subtitle={nearestDeadline?.jobCode ?? "Submit a job to schedule"}
          icon={<Clock className="h-4 w-4" />}
        />
        <MetricCard
          label="Available Pool"
          numericValue={capacity?.availableNodes ?? 0}
          suffix=" GPUs"
          delta={`${capacity?.utilizationPct ?? 0}% load`}
          deltaTone="neutral"
          subtitle="LOCAL SIMULATION"
          icon={<ShieldCheck className="h-4 w-4" />}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-8 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Tabs
              layoutId="cust-job-tabs"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { id: "ALL", label: "All Jobs", badge: jobs.length },
                { id: "ACTIVE", label: "Active", badge: activeJobsCount },
                {
                  id: "COMPLETED",
                  label: "Completed",
                  badge: jobs.filter((j) => j.status === "COMPLETED").length,
                },
              ]}
            />
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search jobs..."
              className="w-full sm:w-56"
            />
          </div>

          {loading ? (
            <LoadingSkeleton lines={5} />
          ) : (
            <DataTable
              columns={jobColumns}
              rows={filteredJobs}
              rowKey={(r) => r.id}
              emptyState={
                <EmptyState
                  title="No rendering jobs match"
                  description="Submit your first job to verify deadlines and lock simulated GPU capacity."
                  action={
                    <Link href="/dashboard/jobs/new">
                      <Button>Create Rendering Job</Button>
                    </Link>
                  }
                />
              }
            />
          )}
        </div>

        <div className="xl:col-span-4 space-y-4">
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="type-section-title text-white">Simulated Cluster Pool</h2>
              <DemoDataBadge label="LOCAL SIMULATION" />
            </div>
            <div className="space-y-3">
              {(capacity?.clusters ?? []).map((c) => (
                <div key={c.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-secondary)]">{c.code}</span>
                    <span className="font-mono-tabular text-white">
                      {c.availableNodes}/{c.totalNodes} GPUs free
                    </span>
                  </div>
                  <ProgressBar
                    value={c.utilizationPct}
                    tone={c.utilizationPct > 80 ? "warning" : "cyan"}
                  />
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="type-section-title text-white">Usage Trend (Preview)</h2>
              <DemoDataBadge label="Chart Preview" />
            </div>
            <UsageAreaChart height={200} />
          </Card>
        </div>
      </div>
    </div>
  );
}
