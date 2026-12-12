"use client";

import React, { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import { PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { LoadingSkeleton } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import { formatMoneyMinor, type SupportedCurrency } from "@/lib/utils/format";

interface AdminJobRow {
  id: string;
  jobCode: string;
  title: string;
  lane: string;
  status: string;
  completedFrames: number;
  totalFrames: number;
  retryCount: number;
  maxRetries: number;
  company: { name: string };
  quotes: Array<{ totalMinor: number; currency: string }>;
}

export default function AdminJobsPage() {
  const { pushToast } = useToast();
  const [jobs, setJobs] = useState<AdminJobRow[]>([]);
  const [loading, setLoading] = useState(true);

  const loadJobs = async () => {
    const res = await fetch("/api/admin/rendering/jobs", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setJobs(data.jobs ?? []);
    }
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    fetch("/api/admin/rendering/jobs", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.jobs) setJobs(data.jobs);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleRetry = async (jobId: string) => {
    const res = await fetch(`/api/admin/rendering/jobs/${jobId}/retry`, {
      method: "POST",
    });
    const data = await res.json();
    if (!res.ok) {
      pushToast({
        tone: "error",
        title: "Retry Blocked",
        description: data?.error?.message ?? "Unable to retry job.",
      });
      return;
    }
    pushToast({ tone: "success", title: "Job Retry Queued" });
    await loadJobs();
  };

  const columns: DataTableColumn<AdminJobRow>[] = [
    {
      key: "code",
      header: "Job Code",
      render: (r) => <span className="font-mono-tabular text-xs font-bold text-cyan-300">{r.jobCode}</span>,
    },
    { key: "title", header: "Title", render: (r) => <span className="text-xs text-white">{r.title}</span> },
    { key: "studio", header: "Studio", render: (r) => <span className="text-xs text-[var(--text-secondary)]">{r.company.name}</span> },
    { key: "lane", header: "Lane", render: (r) => <StatusBadge label={r.lane} /> },
    {
      key: "frames",
      header: "Frames",
      render: (r) => (
        <span className="font-mono-tabular text-xs">
          {r.completedFrames}/{r.totalFrames}
        </span>
      ),
    },
    { key: "status", header: "Status", render: (r) => <StatusBadge label={r.status} pulse={r.status === "RENDERING"} /> },
    {
      key: "quote",
      header: "Quoted",
      align: "right",
      render: (r) => {
        const q = r.quotes[0];
        return (
          <span className="font-mono-tabular text-xs">
            {q ? formatMoneyMinor(q.totalMinor, q.currency as SupportedCurrency) : "—"}
          </span>
        );
      },
    },
    {
      key: "action",
      header: "",
      align: "right",
      render: (r) =>
        r.status === "FAILED" && r.retryCount < r.maxRetries ? (
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<RotateCcw className="h-3 w-3" />}
            onClick={() => handleRetry(r.id)}
          >
            Retry
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeading
        title="All Tenant Jobs"
        description="Cross-studio job explorer with administrator retry controls for failed simulated jobs."
        badge={<DemoDataBadge label="SIMULATED GPU · DB LIVE" />}
      />
      {loading ? <LoadingSkeleton lines={5} /> : <DataTable columns={columns} rows={jobs} rowKey={(r) => r.id} />}
    </div>
  );
}
