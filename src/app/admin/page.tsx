"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Activity, Cpu, FlaskConical, ListChecks, Receipt, Zap } from "lucide-react";
import { Card, PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { MetricCard, ProgressBar } from "@/components/ui/MetricCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { LoadingSkeleton } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import { formatMoneyMinor } from "@/lib/utils/format";

interface AdminCapacityResponse {
  totalNodes: number;
  availableNodes: number;
  utilizationPct: number;
  queueDepthJobs: number;
  activeJobsCount: number;
  clusters: Array<{
    id: string;
    code: string;
    name: string;
    totalNodes: number;
    availableNodes: number;
    utilizationPct: number;
    healthStatus: string;
  }>;
}

interface AdminQueueJob {
  id: string;
  jobCode: string;
  title: string;
  lane: string;
  status: string;
  assignedClusterCode: string | null;
  company: { name: string };
}

interface RecentAlertRow {
  id: string;
  action: string;
  entityType: string;
  createdAt: string;
}

export function AdminOverviewView() {
  const { pushToast } = useToast();
  const [capacity, setCapacity] = useState<AdminCapacityResponse | null>(null);
  const [queue, setQueue] = useState<AdminQueueJob[]>([]);
  const [outstandingMinor, setOutstandingMinor] = useState(0);
  const [alerts, setAlerts] = useState<RecentAlertRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [ticking, setTicking] = useState(false);

  const loadData = async () => {
    const [capRes, qRes, billRes, logRes] = await Promise.all([
      fetch("/api/admin/infrastructure/capacity", { cache: "no-store" }),
      fetch("/api/admin/rendering/queue", { cache: "no-store" }),
      fetch("/api/admin/billing/summary", { cache: "no-store" }),
      fetch("/api/admin/audit-logs", { cache: "no-store" }),
    ]);
    if (capRes.ok) setCapacity(await capRes.json());
    if (qRes.ok) {
      const qData = await qRes.json();
      setQueue(qData.queue ?? []);
    }
    if (billRes.ok) {
      const bData = await billRes.json();
      setOutstandingMinor(bData.metrics?.outstandingMinor ?? 0);
    }
    if (logRes.ok) {
      const lData = await logRes.json();
      setAlerts((lData.logs ?? []).slice(0, 5));
    }
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/admin/infrastructure/capacity", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
      fetch("/api/admin/rendering/queue", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
      fetch("/api/admin/billing/summary", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
      fetch("/api/admin/audit-logs", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
    ])
      .then(([capData, qData, billData, logData]) => {
        if (!active) return;
        if (capData) setCapacity(capData);
        if (qData?.queue) setQueue(qData.queue);
        if (billData?.metrics) setOutstandingMinor(billData.metrics.outstandingMinor ?? 0);
        if (logData?.logs) setAlerts(logData.logs.slice(0, 5));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleGlobalTick = async () => {
    setTicking(true);
    try {
      const res = await fetch("/api/admin/rendering/tick", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (res.ok) {
        pushToast({
          tone: "success",
          title: `Processed ${data.processedCount} job(s)`,
        });
        await loadData();
      }
    } finally {
      setTicking(false);
    }
  };

  const queueColumns: DataTableColumn<AdminQueueJob>[] = [
    {
      key: "job",
      header: "Job",
      render: (r) => (
        <div>
          <span className="font-medium text-[var(--text-primary)] block">{r.title}</span>
          <span className="font-mono-tabular text-[11px] text-[var(--text-tertiary)]">
            {r.jobCode} · {r.company.name}
          </span>
        </div>
      ),
    },
    { key: "lane", header: "Lane", render: (r) => <StatusBadge label={r.lane} /> },
    {
      key: "cluster",
      header: "Cluster",
      render: (r) => (
        <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
          {r.assignedClusterCode ?? "Pending"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      align: "right",
      render: (r) => <StatusBadge label={r.status} pulse={r.status === "RENDERING"} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeading
        title="Overview"
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={ticking}
              leftIcon={<Zap className="h-3.5 w-3.5" />}
              onClick={handleGlobalTick}
            >
              {ticking ? "Simulating..." : "Run Tick"}
            </Button>
            <Link href="/admin/demo-center">
              <Button size="sm" variant="primary" leftIcon={<FlaskConical className="h-3.5 w-3.5" />}>
                Demo Center
              </Button>
            </Link>
          </div>
        }
      />

      {loading || !capacity ? (
        <LoadingSkeleton lines={5} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard
              label="Active Jobs"
              numericValue={capacity.activeJobsCount}
              icon={<Zap className="h-4 w-4" />}
            />
            <MetricCard
              label="Queue"
              numericValue={capacity.queueDepthJobs}
              icon={<ListChecks className="h-4 w-4" />}
            />
            <MetricCard
              label="GPU Utilization"
              numericValue={capacity.utilizationPct}
              suffix="%"
              subtitle="Simulated"
              icon={<Cpu className="h-4 w-4" />}
            />
            <MetricCard
              label="Outstanding Invoices"
              value={formatMoneyMinor(outstandingMinor)}
              icon={<Receipt className="h-4 w-4" />}
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-8 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="type-section-title text-[var(--text-primary)]">
                  Live Jobs ({queue.length})
                </h2>
                <Link href="/admin/jobs" className="text-xs text-[var(--accent-violet)] hover:underline">
                  All jobs
                </Link>
              </div>
              <DataTable columns={queueColumns} rows={queue.slice(0, 6)} rowKey={(r) => r.id} />
            </div>

            <div className="lg:col-span-4 space-y-5">
              <Card className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="type-section-title text-[var(--text-primary)]">GPU Clusters</h2>
                  <Link href="/admin/clusters" className="text-xs text-[var(--accent-violet)] hover:underline">
                    Manage
                  </Link>
                </div>
                <div className="space-y-2.5">
                  {capacity.clusters.map((c) => (
                    <div key={c.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[var(--text-primary)]">{c.code}</span>
                        <StatusBadge label={c.healthStatus} />
                      </div>
                      <ProgressBar value={c.utilizationPct} tone="violet" />
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="type-section-title text-[var(--text-primary)]">Recent Alerts</h2>
                  <Link href="/admin/audit-logs" className="text-xs text-[var(--accent-violet)] hover:underline">
                    Logs
                  </Link>
                </div>
                <div className="space-y-2">
                  {alerts.length === 0 ? (
                    <p className="text-xs text-[var(--text-tertiary)]">No recent events.</p>
                  ) : (
                    alerts.map((a) => (
                      <div
                        key={a.id}
                        className="flex items-center justify-between gap-2 text-xs py-1 border-b last:border-b-0 border-[var(--border-subtle)]"
                      >
                        <span className="inline-flex items-center gap-1.5 text-[var(--text-primary)] truncate">
                          <Activity className="h-3 w-3 text-[var(--accent-violet)] shrink-0" />
                          <span className="truncate">{a.action}</span>
                        </span>
                        <span className="font-mono-tabular text-[11px] text-[var(--text-tertiary)] shrink-0">
                          {new Date(a.createdAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default function AdminRootPage() {
  return <AdminOverviewView />;
}
