"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Clock,
  Cpu,
  DollarSign,
  Plus,
  Receipt,
  ShieldCheck,
} from "lucide-react";
import { Card, PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { MetricCard, ProgressBar } from "@/components/ui/MetricCard";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { useSessionUser } from "@/components/auth/SessionProvider";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { Tabs } from "@/components/ui/Tabs";
import { SearchInput } from "@/components/ui/SearchInput";
import { SpendByLaneChart, UsageAreaChart } from "@/components/charts/RenderCharts";
import {
  DEMO_AUDIT_LOGS,
  DEMO_CLUSTERS,
  DEMO_INVOICES,
  DEMO_JOBS,
} from "@/lib/demo/mock-data";
import { formatMoneyMinor } from "@/lib/utils/format";
import type { DemoJob } from "@/types/rendersure";

export default function CustomerDashboardPage() {
  const sessionUser = useSessionUser();
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");

  const filteredJobs = useMemo(() => {
    return DEMO_JOBS.filter((job) => {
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
  }, [statusFilter, search]);

  const jobColumns: DataTableColumn<DemoJob>[] = [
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
            {row.jobCode} · {row.engine} · {row.resolution}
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
      header: "Progress",
      render: (row) => {
        const pct = Math.round((row.completedFrames / row.totalFrames) * 100);
        return (
          <div className="w-32 space-y-1">
            <ProgressBar
              value={pct}
              tone={row.status === "COMPLETED" ? "healthy" : "cyan"}
            />
            <span className="block text-[11px] font-mono-tabular text-[var(--text-secondary)]">
              {row.completedFrames}/{row.totalFrames} frames ({pct}%)
            </span>
          </div>
        );
      },
    },
    {
      key: "eta",
      header: "Deadline / ETA",
      render: (row) => (
        <div className="text-xs font-mono-tabular">
          <span className="block text-white">{row.promisedDeliveryAt}</span>
          <span className="block text-[var(--text-tertiary)]">{row.projectedEtaLabel}</span>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <StatusBadge label={row.status} pulse={row.status === "RENDERING"} />
      ),
    },
    {
      key: "quote",
      header: "Locked Quote",
      align: "right",
      render: (row) => (
        <span className="font-mono-tabular font-semibold text-white">
          {formatMoneyMinor(row.quotedMinor)}
        </span>
      ),
    },
  ];

  const latestInvoice = DEMO_INVOICES[0];

  return (
    <div className="space-y-6">
      <PageHeading
        title="Studio Overview"
        description={`Signed in as ${sessionUser?.fullName ?? "Studio Member"} (${sessionUser?.role ?? "CUSTOMER"}) · ${sessionUser?.companyName ?? "RenderSure Workspace"}. Metrics below remain demo telemetry until Phase 4–5.`}
        badge={<DemoDataBadge label="Auth Live · Demo Telemetry" />}
        actions={
          <Link href="/dashboard/jobs/new">
            <Button leftIcon={<Plus className="h-4 w-4" />}>New Rendering Job</Button>
          </Link>
        }
      />

      {/* 5 KPI Cards (Part 6) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <MetricCard
          label="Active Jobs"
          numericValue={4}
          delta="2 Running"
          deltaTone="positive"
          subtitle="2 active · 1 scheduled · 1 queued"
          icon={<Cpu className="h-4 w-4" />}
        />
        <MetricCard
          label="GPU Minutes Used"
          numericValue={14820}
          delta="+14.2%"
          deltaTone="neutral"
          subtitle="Month-to-date simulated compute"
          icon={<Activity className="h-4 w-4" />}
        />
        <MetricCard
          label="Monthly Spend"
          numericValue={3142.8}
          prefix="$"
          decimals={2}
          delta="Demo USD"
          deltaTone="neutral"
          subtitle="Reconciled across 11 invoices"
          icon={<DollarSign className="h-4 w-4" />}
        />
        <MetricCard
          label="Upcoming Deadlines"
          value="16:30 UTC"
          delta="18m Buffer"
          deltaTone="positive"
          subtitle="Nearest: RS-2026-0412 (Rush)"
          icon={<Clock className="h-4 w-4" />}
        />
        <MetricCard
          label="SLA Success Rate"
          numericValue={100}
          suffix="%"
          delta="Protected"
          deltaTone="positive"
          subtitle="All active jobs within SLA window"
          icon={<ShieldCheck className="h-4 w-4" />}
        />
      </div>

      {/* Primary Operational Split: Jobs Table + Upcoming Deadlines & Cluster Overview */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-8 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Tabs
              layoutId="cust-job-tabs"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { id: "ALL", label: "All Jobs", badge: DEMO_JOBS.length },
                { id: "ACTIVE", label: "Active", badge: 4 },
                { id: "COMPLETED", label: "Completed", badge: 2 },
              ]}
            />
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search jobs..."
              className="w-full sm:w-56"
            />
          </div>

          <DataTable
            columns={jobColumns}
            rows={filteredJobs}
            rowKey={(r) => r.id}
          />
        </div>

        {/* Upcoming Deadlines & Cluster Availability */}
        <div className="xl:col-span-4 space-y-4">
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="type-section-title text-white">Upcoming Deadlines</h2>
              <DemoDataBadge />
            </div>
            <div className="space-y-3">
              {DEMO_JOBS.slice(0, 3).map((job) => (
                <Link
                  key={job.id}
                  href={`/dashboard/jobs/${job.id}`}
                  className="block rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3 hover:border-violet-400/40 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white truncate">{job.title}</span>
                    <StatusBadge label={job.lane} />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] font-mono-tabular text-[var(--text-secondary)]">
                    <span>Promised: {job.promisedDeliveryAt}</span>
                    <span className="text-emerald-300">{job.projectedEtaLabel}</span>
                  </div>
                </Link>
              ))}
            </div>
          </Card>

          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="type-section-title text-white">Cluster Availability</h2>
              <Link href="/capacity" className="text-xs text-cyan-300 hover:underline">
                Explorer
              </Link>
            </div>
            <div className="space-y-3">
              {DEMO_CLUSTERS.map((c) => (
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
        </div>
      </div>

      {/* Analytics + Usage Breakdown + Invoice Preview + Recent Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="type-section-title text-white">GPU Usage by Lane (7 Days)</h2>
              <p className="text-xs text-[var(--text-tertiary)]">
                Simulated GPU-minutes consumed across Standard, Priority, and Rush
              </p>
            </div>
            <DemoDataBadge />
          </div>
          <UsageAreaChart height={250} />
        </Card>

        <Card className="p-5 lg:col-span-3 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="type-section-title text-white">Usage Breakdown</h2>
            <DemoDataBadge label="Demo" />
          </div>
          <SpendByLaneChart height={190} />
          <div className="space-y-1 text-xs font-mono-tabular">
            <div className="flex justify-between text-[var(--text-secondary)]">
              <span>Standard</span>
              <span className="text-blue-300">44%</span>
            </div>
            <div className="flex justify-between text-[var(--text-secondary)]">
              <span>Priority</span>
              <span className="text-violet-300">36%</span>
            </div>
            <div className="flex justify-between text-[var(--text-secondary)]">
              <span>Rush</span>
              <span className="text-cyan-300">20%</span>
            </div>
          </div>
        </Card>

        <div className="lg:col-span-3 space-y-4">
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Receipt className="h-4 w-4 text-cyan-300" />
                <h2 className="text-sm font-semibold text-white">Latest Invoice Preview</h2>
              </div>
              <StatusBadge label={latestInvoice.status} />
            </div>
            <div className="space-y-1 text-xs font-mono-tabular">
              <div className="flex justify-between text-[var(--text-secondary)]">
                <span>Invoice</span>
                <span className="text-white">{latestInvoice.invoiceNumber}</span>
              </div>
              <div className="flex justify-between text-[var(--text-secondary)]">
                <span>Quoted</span>
                <span>{formatMoneyMinor(latestInvoice.quotedMinor)}</span>
              </div>
              <div className="flex justify-between text-emerald-300">
                <span>Usage Credit</span>
                <span>{formatMoneyMinor(latestInvoice.adjustmentMinor, "USD", true)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[var(--border-subtle)] text-sm font-bold text-white">
                <span>Settled</span>
                <span>{formatMoneyMinor(latestInvoice.totalMinor)}</span>
              </div>
            </div>
            <Link href="/dashboard/invoices" className="block">
              <Button variant="secondary" size="sm" className="w-full">
                View Reconciled Invoices
              </Button>
            </Link>
          </Card>

          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-semibold text-white">Recent Activity</h2>
            <ul className="space-y-2.5">
              {DEMO_AUDIT_LOGS.slice(0, 3).map((evt) => (
                <li key={evt.id} className="text-xs border-l-2 border-violet-400/50 pl-2.5">
                  <span className="block font-medium text-white">{evt.action}</span>
                  <span className="block text-[var(--text-secondary)] line-clamp-2">
                    {evt.summary}
                  </span>
                  <span className="text-[10px] text-[var(--text-tertiary)]">
                    {evt.timestampLabel}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
