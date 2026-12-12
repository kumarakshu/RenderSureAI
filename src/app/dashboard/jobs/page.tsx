"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ProgressBar } from "@/components/ui/MetricCard";
import { Tabs } from "@/components/ui/Tabs";
import { SearchInput } from "@/components/ui/SearchInput";
import { EmptyState, LoadingSkeleton } from "@/components/ui/EmptyState";

interface JobRow {
  id: string;
  jobCode: string;
  title: string;
  totalFrames: number;
  completedFrames: number;
  status: string;
  promisedDeliveryAt: string | null;
}

export default function DashboardJobsPage() {
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("ALL");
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
      const okQuery =
        !query.trim() ||
        j.title.toLowerCase().includes(query.toLowerCase()) ||
        j.jobCode.toLowerCase().includes(query.toLowerCase());
      return okTab && okQuery;
    });
  }, [jobs, tab, query]);

  const columns: DataTableColumn<JobRow>[] = [
    {
      key: "job",
      header: "Job",
      render: (r) => (
        <div>
          <Link
            href={`/dashboard/jobs/${r.id}`}
            className="font-medium text-[var(--text-primary)] hover:text-[var(--accent-violet)]"
          >
            {r.title}
          </Link>
          <span className="block text-[11px] font-mono-tabular text-[var(--text-tertiary)]">
            {r.jobCode}
          </span>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => <StatusBadge label={r.status} pulse={r.status === "RENDERING"} />,
    },
    {
      key: "progress",
      header: "Progress",
      render: (r) => {
        const pct = Math.round((r.completedFrames / Math.max(1, r.totalFrames)) * 100);
        return (
          <div className="w-28 flex items-center gap-2">
            <ProgressBar value={pct} tone={r.status === "COMPLETED" ? "healthy" : "cyan"} />
            <span className="text-[11px] font-mono-tabular text-[var(--text-secondary)]">
              {pct}%
            </span>
          </div>
        );
      },
    },
    {
      key: "deadline",
      header: "Deadline",
      render: (r) => (
        <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
          {r.promisedDeliveryAt
            ? new Date(r.promisedDeliveryAt).toLocaleString([], {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })
            : "—"}
        </span>
      ),
    },
    {
      key: "action",
      header: "Action",
      align: "right",
      render: (r) => (
        <Link
          href={`/dashboard/jobs/${r.id}`}
          className="text-xs font-medium text-[var(--accent-violet)] hover:underline"
        >
          View
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeading
        title="Jobs"
        actions={
          <Link href="/dashboard/jobs/new">
            <Button size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />}>
              New Job
            </Button>
          </Link>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search jobs..."
          className="w-full sm:w-56"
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
              title="No jobs found"
              description="Create a job or clear filters."
              action={
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setTab("ALL");
                    setQuery("");
                  }}
                >
                  Reset
                </Button>
              }
            />
          }
        />
      )}
    </div>
  );
}
