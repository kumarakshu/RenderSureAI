"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Activity, Cpu, FlaskConical, Layers, ListChecks, ShieldCheck, Zap } from "lucide-react";
import { Card, PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { MetricCard, ProgressBar } from "@/components/ui/MetricCard";
import { DemoDataBadge, OpsConsoleBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { LoadingSkeleton } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";

interface AdminCapacityResponse {
  totalNodes: number;
  availableNodes: number;
  activeNodes: number;
  reservedNodes: number;
  utilizationPct: number;
  queueDepthJobs: number;
  activeJobsCount: number;
  clusters: Array<{
    id: string;
    code: string;
    name: string;
    gpuModel: string;
    totalNodes: number;
    availableNodes: number;
    activeNodes: number;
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
  queuePosition: number | null;
  priorityScore: number;
  promisedDeliveryAt: string | null;
  company: { name: string };
}

export function AdminOverviewView() {
  const { pushToast } = useToast();
  const [capacity, setCapacity] = useState<AdminCapacityResponse | null>(null);
  const [queue, setQueue] = useState<AdminQueueJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [ticking, setTicking] = useState(false);

  const loadData = async () => {
    const [capRes, qRes] = await Promise.all([
      fetch("/api/admin/infrastructure/capacity", { cache: "no-store" }),
      fetch("/api/admin/rendering/queue", { cache: "no-store" }),
    ]);
    if (capRes.ok) setCapacity(await capRes.json());
    if (qRes.ok) {
      const qData = await qRes.json();
      setQueue(qData.queue ?? []);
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
    ])
      .then(([capData, qData]) => {
        if (!active) return;
        if (capData) setCapacity(capData);
        if (qData?.queue) setQueue(qData.queue);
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
          title: `Simulator Tick Processed (${data.processedCount} job(s))`,
          description: "Simulated GPU execution & reservations updated in SQLite.",
        });
        await loadData();
      }
    } finally {
      setTicking(false);
    }
  };

  const queueColumns: DataTableColumn<AdminQueueJob>[] = [
    {
      key: "pos",
      header: "Pos",
      render: (r) => (
        <span className="font-mono-tabular text-xs font-bold text-cyan-300">
          #{r.queuePosition ?? "—"}
        </span>
      ),
    },
    {
      key: "code",
      header: "Job / Studio",
      render: (r) => (
        <div>
          <span className="font-mono-tabular text-xs font-semibold text-white block">
            {r.jobCode} · {r.title}
          </span>
          <span className="text-[11px] text-[var(--text-tertiary)]">{r.company.name}</span>
        </div>
      ),
    },
    { key: "lane", header: "Lane", render: (r) => <StatusBadge label={r.lane} /> },
    {
      key: "cluster",
      header: "Cluster",
      render: (r) => (
        <span className="font-mono-tabular text-xs text-cyan-300">
          {r.assignedClusterCode ?? "Pending"}
        </span>
      ),
    },
    {
      key: "score",
      header: "Priority Score",
      align: "right",
      render: (r) => <span className="font-mono-tabular text-xs">{r.priorityScore}</span>,
    },
    {
      key: "status",
      header: "State",
      render: (r) => <StatusBadge label={r.status} pulse={r.status === "RENDERING"} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeading
        title="Enterprise Infrastructure Overview"
        description="Live SQLite GPU capacity simulation, priority queue scheduling, and cluster telemetry."
        badge={
          <div className="flex items-center gap-2">
            <OpsConsoleBadge />
            <DemoDataBadge label="SIMULATED GPU · DB LIVE" />
          </div>
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="cyan"
              disabled={ticking}
              leftIcon={<Zap className="h-4 w-4" />}
              onClick={handleGlobalTick}
            >
              {ticking ? "Simulating..." : "Run Simulator Tick"}
            </Button>
            <Link href="/admin/demo-center">
              <Button variant="secondary" leftIcon={<FlaskConical className="h-4 w-4" />}>
                Demo Center
              </Button>
            </Link>
          </div>
        }
      />

      {loading || !capacity ? (
        <LoadingSkeleton lines={6} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <MetricCard
              label="Total GPU Capacity"
              numericValue={capacity.totalNodes}
              suffix=" GPUs"
              subtitle="SIMULATED HARDWARE"
              icon={<Cpu className="h-4 w-4" />}
            />
            <MetricCard
              label="Available Capacity"
              numericValue={capacity.availableNodes}
              suffix=" GPUs"
              delta={`${100 - capacity.utilizationPct}% free`}
              deltaTone="positive"
              subtitle="Instant scheduling pool"
              icon={<Activity className="h-4 w-4" />}
            />
            <MetricCard
              label="Reserved Capacity"
              numericValue={capacity.reservedNodes}
              suffix=" GPUs"
              subtitle="Atomic slot locks"
              icon={<Layers className="h-4 w-4" />}
            />
            <MetricCard
              label="Active Jobs"
              numericValue={capacity.activeJobsCount}
              delta={`${capacity.activeNodes} GPUs busy`}
              deltaTone="neutral"
              subtitle="Currently rendering"
              icon={<Zap className="h-4 w-4" />}
            />
            <MetricCard
              label="Queue Length"
              numericValue={capacity.queueDepthJobs}
              subtitle="Scheduled & queued"
              icon={<ListChecks className="h-4 w-4" />}
            />
            <MetricCard
              label="Utilization"
              numericValue={capacity.utilizationPct}
              suffix="%"
              subtitle="Weighted cluster load"
              icon={<ShieldCheck className="h-4 w-4" />}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {capacity.clusters.map((c) => (
              <Card key={c.id} className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-white">{c.name}</h3>
                    <p className="text-xs text-[var(--text-tertiary)]">
                      {c.gpuModel} · {c.totalNodes} Simulated GPUs
                    </p>
                  </div>
                  <StatusBadge label={c.healthStatus} pulse={c.healthStatus === "HEALTHY"} />
                </div>
                <ProgressBar
                  value={c.utilizationPct}
                  label="Simulated Utilization"
                  showPercent
                  tone={c.healthStatus === "DEGRADED" ? "warning" : "cyan"}
                />
                <div className="grid grid-cols-3 gap-2 text-xs font-mono-tabular">
                  <div className="rounded-lg bg-[var(--bg-inset)] p-2 border border-[var(--border-subtle)]">
                    <span className="block text-[10px] text-[var(--text-tertiary)]">TOTAL</span>
                    <span className="text-white font-semibold">{c.totalNodes}</span>
                  </div>
                  <div className="rounded-lg bg-[var(--bg-inset)] p-2 border border-[var(--border-subtle)]">
                    <span className="block text-[10px] text-[var(--text-tertiary)]">FREE</span>
                    <span className="text-emerald-300 font-semibold">{c.availableNodes}</span>
                  </div>
                  <div className="rounded-lg bg-[var(--bg-inset)] p-2 border border-[var(--border-subtle)]">
                    <span className="block text-[10px] text-[var(--text-tertiary)]">ACTIVE</span>
                    <span className="text-cyan-300 font-semibold">{c.activeNodes}</span>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="type-section-title text-white">Priority Queue ({queue.length})</h2>
              <Link href="/admin/queue" className="text-xs text-cyan-300 hover:underline">
                Full Queue Controls →
              </Link>
            </div>
            <DataTable columns={queueColumns} rows={queue} rowKey={(r) => r.id} />
          </div>
        </>
      )}
    </div>
  );
}

export default function AdminRootPage() {
  return <AdminOverviewView />;
}
