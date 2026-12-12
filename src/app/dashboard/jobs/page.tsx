"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { ProgressBar } from "@/components/ui/MetricCard";
import { Tabs } from "@/components/ui/Tabs";
import { SearchInput } from "@/components/ui/SearchInput";
import { EmptyState, LoadingSkeleton } from "@/components/ui/EmptyState";
import { formatMoneyMinor, type SupportedCurrency } from "@/lib/utils/format";

interface JobRow {
  id: string;
  jobCode: string;
  title: string;
  engine: string;
  resolutionWidth: number;
  resolutionHeight: number;
  samplesPerFrame: number;
  totalFrames: number;
  completedFrames: number;
  lane: string;
  status: string;
  assignedClusterCode: string | null;
  queuePosition: number | null;
  quotes: Array<{
    totalMinor: number;
    currency: string;
  }>;
}

export default function DashboardJobsPage() {
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("ALL");
  const [lane, setLane] = useState("ALL");
  const [query, setQuery] = useState("");

  useEffect(() => {
    fetch("/api/rendering/jobs", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.jobs) setJobs(data.jobs);
      })
      .finally(() => setLoading(false));
  }, []);

  const rows = useMemo(() => {
    return jobs.filter((j) => {
      const okTab =
        tab === "ALL" ||
        (tab === "ACTIVE" && ["RENDERING", "SCHEDULED", "QUEUED"].includes(j.status)) ||
        j.status === tab;
      const okLane = lane === "ALL" || j.lane === lane;
      const okQuery =
        !query.trim() ||
        j.title.toLowerCase().includes(query.toLowerCase()) ||
        j.jobCode.toLowerCase().includes(query.toLowerCase());
      return okTab && okLane && okQuery;
    });
  }, [jobs, tab, lane, query]);

  const columns: DataTableColumn<JobRow>[] = [
    {
      key: "code",
      header: "Job",
      render: (r) => (
        <div>
          <Link href={`/dashboard/jobs/${r.id}`} className="font-semibold text-white hover:text-cyan-300">
            {r.title}
          </Link>
          <span className="block text-xs font-mono-tabular text-[var(--text-tertiary)]">
            {r.jobCode} · {r.engine} · {r.resolutionWidth}×{r.resolutionHeight} · {r.samplesPerFrame} spp
          </span>
        </div>
      ),
    },
    { key: "lane", header: "Lane", render: (r) => <StatusBadge label={r.lane} /> },
    {
      key: "cluster",
      header: "Cluster / Queue",
      render: (r) => (
        <span className="font-mono-tabular text-xs text-cyan-300">
          {r.assignedClusterCode ?? "Unassigned"}
          {r.queuePosition ? ` · #${r.queuePosition}` : ""}
        </span>
      ),
    },
    {
      key: "progress",
      header: "Frames (Simulated)",
      render: (r) => {
        const pct = Math.round((r.completedFrames / Math.max(1, r.totalFrames)) * 100);
        return (
          <div className="w-32 space-y-1">
            <ProgressBar value={pct} tone={r.status === "COMPLETED" ? "healthy" : "cyan"} />
            <span className="text-[11px] font-mono-tabular text-[var(--text-secondary)]">
              {r.completedFrames}/{r.totalFrames} ({pct}%)
            </span>
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      render: (r) => <StatusBadge label={r.status} pulse={r.status === "RENDERING"} />,
    },
    {
      key: "quote",
      header: "Quote",
      align: "right",
      render: (r) => {
        const q = r.quotes[0];
        return (
          <span className="font-mono-tabular font-semibold">
            {q ? formatMoneyMinor(q.totalMinor, q.currency as SupportedCurrency) : "—"}
          </span>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeading
        title="Rendering Jobs"
        description="Tenant-scoped rendering jobs persisted in SQLite with local GPU simulation tracking."
        badge={<DemoDataBadge label="SIMULATED GPU · DB LIVE" />}
        actions={
          <Link href="/dashboard/jobs/new">
            <Button leftIcon={<Plus className="h-4 w-4" />}>New Rendering Job</Button>
          </Link>
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <Tabs
            layoutId="jobs-status-tabs"
            value={tab}
            onChange={setTab}
            options={[
              { id: "ALL", label: "All", badge: jobs.length },
              {
                id: "ACTIVE",
                label: "Active",
                badge: jobs.filter((j) =>
                  ["RENDERING", "SCHEDULED", "QUEUED"].includes(j.status)
                ).length,
              },
              {
                id: "COMPLETED",
                label: "Completed",
                badge: jobs.filter((j) => j.status === "COMPLETED").length,
              },
            ]}
          />
          <select
            aria-label="Filter by service lane"
            value={lane}
            onChange={(e) => setLane(e.target.value)}
            className="h-9 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-xs text-white"
          >
            <option value="ALL">All Lanes</option>
            <option value="STANDARD">STANDARD</option>
            <option value="PRIORITY">PRIORITY</option>
            <option value="RUSH">RUSH</option>
          </select>
        </div>

        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search job title or code..."
          className="w-full lg:w-64"
        />
      </div>

      {loading ? (
        <LoadingSkeleton lines={5} />
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(r) => r.id}
          emptyState={
            <EmptyState
              title="No matching rendering jobs"
              description="Create a new rendering job or reset filters."
              action={
                <Button variant="secondary" onClick={() => { setTab("ALL"); setLane("ALL"); setQuery(""); }}>
                  Reset Filters
                </Button>
              }
            />
          }
        />
      )}
    </div>
  );
}
