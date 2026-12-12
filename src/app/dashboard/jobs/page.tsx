"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { ProgressBar } from "@/components/ui/MetricCard";
import { Tabs } from "@/components/ui/Tabs";
import { SearchInput } from "@/components/ui/SearchInput";
import { EmptyState } from "@/components/ui/EmptyState";
import { DEMO_JOBS } from "@/lib/demo/mock-data";
import { formatMoneyMinor } from "@/lib/utils/format";
import type { DemoJob } from "@/types/rendersure";

export default function DashboardJobsPage() {
  const [tab, setTab] = useState("ALL");
  const [lane, setLane] = useState("ALL");
  const [query, setQuery] = useState("");

  const rows = useMemo(() => {
    return DEMO_JOBS.filter((j) => {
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
  }, [tab, lane, query]);

  const columns: DataTableColumn<DemoJob>[] = [
    {
      key: "code",
      header: "Job",
      render: (r) => (
        <div>
          <Link href={`/dashboard/jobs/${r.id}`} className="font-semibold text-white hover:text-cyan-300">
            {r.title}
          </Link>
          <span className="block text-xs font-mono-tabular text-[var(--text-tertiary)]">
            {r.jobCode} · {r.engine} · {r.resolution} · {r.samplesPerFrame} spp
          </span>
        </div>
      ),
    },
    { key: "lane", header: "Lane", render: (r) => <StatusBadge label={r.lane} /> },
    {
      key: "cluster",
      header: "Cluster",
      render: (r) => <span className="font-mono-tabular text-xs text-cyan-300">{r.clusterCode}</span>,
    },
    {
      key: "progress",
      header: "Frames",
      render: (r) => {
        const pct = Math.round((r.completedFrames / r.totalFrames) * 100);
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
    { key: "status", header: "Status", render: (r) => <StatusBadge label={r.status} pulse={r.status === "RENDERING"} /> },
    {
      key: "quote",
      header: "Quote",
      align: "right",
      render: (r) => <span className="font-mono-tabular font-semibold">{formatMoneyMinor(r.quotedMinor)}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeading
        title="Rendering Jobs"
        description="Track active frames, cluster reservations, and SLA progress across all studio submissions."
        badge={<DemoDataBadge />}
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
              { id: "ALL", label: "All", badge: DEMO_JOBS.length },
              { id: "ACTIVE", label: "Active", badge: 4 },
              { id: "COMPLETED", label: "Completed", badge: 2 },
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

      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        emptyState={
          <EmptyState
            title="No matching rendering jobs"
            description="Adjust your search query or status filter to inspect other studio jobs."
            action={
              <Button variant="secondary" onClick={() => { setTab("ALL"); setLane("ALL"); setQuery(""); }}>
                Reset Filters
              </Button>
            }
          />
        }
      />
    </div>
  );
}
