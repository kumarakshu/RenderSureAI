"use client";

import React from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  Clock,
  Cpu,
  FlaskConical,
  Layers,
  ListChecks,
  ShieldCheck,
} from "lucide-react";
import { Card, PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { MetricCard, ProgressBar } from "@/components/ui/MetricCard";
import { DemoDataBadge, OpsConsoleBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { ClusterUtilizationChart, UsageAreaChart } from "@/components/charts/RenderCharts";
import {
  DEMO_AUDIT_LOGS,
  DEMO_CLUSTERS,
  DEMO_JOBS,
  DEMO_SLA_CASES,
} from "@/lib/demo/mock-data";
import type { DemoJob } from "@/types/rendersure";

export function AdminOverviewView() {
  const queueColumns: DataTableColumn<DemoJob>[] = [
    {
      key: "code",
      header: "Job / Studio",
      render: (r) => (
        <div>
          <span className="font-mono-tabular text-xs font-semibold text-white block">
            {r.jobCode} · {r.title}
          </span>
          <span className="text-[11px] text-[var(--text-tertiary)]">{r.studioName}</span>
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
      key: "deadline",
      header: "Deadline / ETA",
      render: (r) => (
        <div className="text-xs font-mono-tabular">
          <span className="block text-white">{r.promisedDeliveryAt}</span>
          <span className="block text-[var(--text-tertiary)]">{r.projectedEtaLabel}</span>
        </div>
      ),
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
        description="Global GPU cluster health, queue scheduling pressure, and SLA compliance telemetry."
        badge={
          <div className="flex items-center gap-2">
            <OpsConsoleBadge />
            <DemoDataBadge label="Demonstration Data" />
          </div>
        }
        actions={
          <Link href="/admin/demo-center">
            <Button variant="cyan" leftIcon={<FlaskConical className="h-4 w-4" />}>
              Open Demo Center
            </Button>
          </Link>
        }
      />

      {/* 6 Core Admin KPIs (Part 7) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <MetricCard
          label="Total GPU Capacity"
          numericValue={64}
          suffix=" GPUs"
          subtitle="3 regional clusters (Demo)"
          icon={<Cpu className="h-4 w-4" />}
        />
        <MetricCard
          label="Available Capacity"
          numericValue={18}
          suffix=" GPUs"
          delta="28.1%"
          deltaTone="positive"
          subtitle="Immediate allocation pool"
          icon={<Activity className="h-4 w-4" />}
        />
        <MetricCard
          label="Reserved Capacity"
          numericValue={13}
          suffix=" GPUs"
          delta="Locked"
          deltaTone="neutral"
          subtitle="Zero overlap verified"
          icon={<Layers className="h-4 w-4" />}
        />
        <MetricCard
          label="Active Jobs"
          numericValue={2}
          delta="32 GPUs busy"
          deltaTone="neutral"
          subtitle="Executing frame batches"
          icon={<Clock className="h-4 w-4" />}
        />
        <MetricCard
          label="Queue Length"
          numericValue={2}
          delta="~14m wait"
          deltaTone="warning"
          subtitle="Scheduled & queued jobs"
          icon={<ListChecks className="h-4 w-4" />}
        />
        <MetricCard
          label="SLA Success Rate"
          numericValue={99.4}
          decimals={1}
          suffix="%"
          delta="1 Breach (Demo)"
          deltaTone="positive"
          subtitle="Policy-monitored globally"
          icon={<ShieldCheck className="h-4 w-4" />}
        />
      </div>

      {/* Three Demo Clusters Monitoring Panel */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="type-section-title text-white">GPU Cluster Monitoring (Demonstration Data)</h2>
          <Link href="/admin/clusters" className="text-xs text-cyan-300 hover:underline">
            Manage Clusters →
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {DEMO_CLUSTERS.map((c) => (
            <Card key={c.id} className="p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-white">{c.name}</h3>
                  <p className="text-xs text-[var(--text-tertiary)]">
                    {c.gpuModel} · {c.totalNodes} GPUs
                  </p>
                </div>
                <StatusBadge label={c.healthStatus} pulse={c.healthStatus === "HEALTHY"} />
              </div>

              <ProgressBar
                value={c.utilizationPct}
                label="Current Utilization"
                showPercent
                tone={c.healthStatus === "DEGRADED" ? "warning" : "cyan"}
              />

              <div className="grid grid-cols-3 gap-2 text-xs font-mono-tabular">
                <div className="rounded-lg bg-[var(--bg-inset)] p-2 border border-[var(--border-subtle)]">
                  <span className="block text-[10px] text-[var(--text-tertiary)]">CAPACITY</span>
                  <span className="text-white font-semibold">{c.totalNodes} GPUs</span>
                </div>
                <div className="rounded-lg bg-[var(--bg-inset)] p-2 border border-[var(--border-subtle)]">
                  <span className="block text-[10px] text-[var(--text-tertiary)]">AVAILABLE</span>
                  <span className="text-emerald-300 font-semibold">{c.availableNodes} GPUs</span>
                </div>
                <div className="rounded-lg bg-[var(--bg-inset)] p-2 border border-[var(--border-subtle)]">
                  <span className="block text-[10px] text-[var(--text-tertiary)]">WORKLOADS</span>
                  <span className="text-cyan-300 font-semibold">{c.activeNodes} active</span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>

      {/* Utilization Graph + SLA Alerts + Recent System Events */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="type-section-title text-white">Cluster GPU Allocation</h2>
            <DemoDataBadge label="Simulated" />
          </div>
          <ClusterUtilizationChart height={240} />
        </Card>

        <Card className="p-5 lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="type-section-title text-white">Platform Compute Throughput (7d)</h2>
            <DemoDataBadge label="Simulated" />
          </div>
          <UsageAreaChart height={240} />
        </Card>
      </div>

      {/* Rendering Queue + Deadline/SLA Alerts + System Events */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="type-section-title text-white">Active Rendering Queue</h2>
            <Link href="/admin/queue" className="text-xs text-cyan-300 hover:underline">
              Full Queue →
            </Link>
          </div>
          <DataTable columns={queueColumns} rows={DEMO_JOBS.slice(0, 4)} rowKey={(r) => r.id} />
        </div>

        <div className="xl:col-span-5 space-y-4">
          <Card className="p-5 space-y-3 border-amber-400/25">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-400" />
                <h2 className="text-sm font-semibold text-white">Deadline & SLA Alerts</h2>
              </div>
              <DemoDataBadge />
            </div>
            <div className="space-y-2.5">
              {DEMO_SLA_CASES.map((s) => (
                <div
                  key={s.id}
                  className="rounded-lg bg-[var(--bg-inset)] border border-[var(--border-subtle)] p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular font-semibold text-white">
                      {s.jobCode} · {s.studioName}
                    </span>
                    <StatusBadge label={s.status} />
                  </div>
                  <p className="mt-1 text-[var(--text-secondary)]">{s.rootCause}</p>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-semibold text-white">Recent System Events</h2>
            <ul className="space-y-2.5">
              {DEMO_AUDIT_LOGS.map((log) => (
                <li key={log.id} className="text-xs border-l-2 border-cyan-400/50 pl-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular font-semibold text-white">{log.action}</span>
                    <span className="text-[10px] text-[var(--text-tertiary)]">{log.timestampLabel}</span>
                  </div>
                  <p className="text-[var(--text-secondary)] mt-0.5">{log.summary}</p>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function AdminRootPage() {
  return <AdminOverviewView />;
}
