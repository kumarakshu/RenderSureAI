"use client";

import React, { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Pause, Play, RotateCcw, ShieldCheck } from "lucide-react";
import { Card, PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { ProgressBar } from "@/components/ui/MetricCard";
import { Tabs } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { DEMO_JOBS } from "@/lib/demo/mock-data";
import { formatMoneyMinor } from "@/lib/utils/format";

export default function JobDetailPage() {
  const params = useParams<{ id: string }>();
  const { pushToast } = useToast();
  const job = DEMO_JOBS.find((j) => j.id === params.id) ?? DEMO_JOBS[0];
  const [tab, setTab] = useState("telemetry");
  const [paused, setPaused] = useState(job.status === "PAUSED");

  const pct = Math.round((job.completedFrames / job.totalFrames) * 100);

  return (
    <div className="space-y-6">
      <Link
        href="/dashboard/jobs"
        className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-white"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Rendering Jobs
      </Link>

      <PageHeading
        title={job.title}
        description={`${job.jobCode} · ${job.engine} · ${job.resolution} · ${job.samplesPerFrame} samples`}
        badge={
          <div className="flex items-center gap-2">
            <StatusBadge label={paused ? "PAUSED" : job.status} pulse={!paused && job.status === "RENDERING"} />
            <StatusBadge label={job.lane} />
            <DemoDataBadge />
          </div>
        }
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              onClick={() => {
                setPaused((p) => !p);
                pushToast({
                  tone: "info",
                  title: paused ? "Job Resumed (Preview)" : "Job Paused (Preview)",
                  description: "Live simulator pause/resume connects in Phase 4.",
                });
              }}
            >
              {paused ? "Resume" : "Pause"}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={() =>
                pushToast({
                  tone: "info",
                  title: "Retry Queued (Preview)",
                  description: "Transient node recovery preview triggered.",
                })
              }
            >
              Retry Frame Batch
            </Button>
          </div>
        }
      />

      <Card className="p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular">
          <span className="text-[var(--text-secondary)]">
            Cluster: <strong className="text-cyan-300">{job.clusterCode}</strong>
          </span>
          <span className="text-white">
            {job.completedFrames} / {job.totalFrames} frames completed ({pct}%)
          </span>
          <span className="text-emerald-300 flex items-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5" /> {job.projectedEtaLabel}
          </span>
        </div>
        <ProgressBar value={pct} tone={job.status === "COMPLETED" ? "healthy" : "cyan"} />
      </Card>

      <Tabs
        layoutId="job-detail-tabs"
        value={tab}
        onChange={setTab}
        options={[
          { id: "telemetry", label: "Telemetry & Frames" },
          { id: "billing", label: "Quote & Usage" },
          { id: "events", label: "Event Audit" },
        ]}
      />

      {tab === "telemetry" && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card className="p-5 space-y-1">
            <span className="text-xs text-[var(--text-tertiary)]">Promised SLA Deadline</span>
            <p className="text-base font-semibold font-mono-tabular text-white">{job.promisedDeliveryAt}</p>
            <StatusBadge label={job.slaStatus} />
          </Card>
          <Card className="p-5 space-y-1">
            <span className="text-xs text-[var(--text-tertiary)]">Compute Metered (Demo)</span>
            <p className="text-base font-semibold font-mono-tabular text-cyan-300">
              {job.actualGpuMinutes} / {job.estimatedGpuMinutes} GPU-min
            </p>
            <span className="text-xs text-[var(--text-secondary)]">Real-time frame batches</span>
          </Card>
          <Card className="p-5 space-y-1">
            <span className="text-xs text-[var(--text-tertiary)]">Locked Quote</span>
            <p className="text-base font-semibold font-mono-tabular text-white">
              {formatMoneyMinor(job.quotedMinor)}
            </p>
            <span className="text-xs text-[var(--text-secondary)]">Protected against congestion spikes</span>
          </Card>
        </div>
      )}

      {tab === "billing" && (
        <Card className="p-5 space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-[var(--text-secondary)]">Estimated GPU Minutes</span>
            <span className="font-mono-tabular text-white">{job.estimatedGpuMinutes} GPU-min</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--text-secondary)]">Actual Metered GPU Minutes</span>
            <span className="font-mono-tabular text-cyan-300">{job.actualGpuMinutes} GPU-min</span>
          </div>
          <div className="flex justify-between pt-3 border-t border-[var(--border-subtle)] font-semibold">
            <span>Locked Quote Total (Demo USD)</span>
            <span className="font-mono-tabular text-white">{formatMoneyMinor(job.quotedMinor)}</span>
          </div>
        </Card>
      )}

      {tab === "events" && (
        <Card className="p-5 space-y-3">
          {[
            { evt: "PROGRESS", msg: `Completed frame batch (${job.completedFrames}/${job.totalFrames}) on ${job.clusterCode}.`, time: "2 mins ago" },
            { evt: "STARTED", msg: "CapacityReservation promoted to ACTIVE; assigned simulated GPU nodes.", time: "38 mins ago" },
            { evt: "PAYMENT_CONFIRMED", msg: "Offline Demo checkout confirmed; SLACase monitoring opened.", time: "42 mins ago" },
            { evt: "QUOTED", msg: `Feasibility verified in ${job.lane} lane.`, time: "45 mins ago" },
          ].map((e) => (
            <div key={e.evt} className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-3 last:border-none last:pb-0">
              <div>
                <StatusBadge label={e.evt} />
                <p className="mt-1 text-xs text-[var(--text-primary)]">{e.msg}</p>
              </div>
              <span className="text-[11px] font-mono-tabular text-[var(--text-tertiary)] shrink-0">
                {e.time}
              </span>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
