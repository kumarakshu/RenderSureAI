"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Pause, Play, ShieldCheck, XCircle, Zap } from "lucide-react";
import { Card, PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { ProgressBar } from "@/components/ui/MetricCard";
import { Tabs } from "@/components/ui/Tabs";
import { LoadingSkeleton } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import { formatMoneyMinor, type SupportedCurrency } from "@/lib/utils/format";

interface JobDetailPayload {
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
  failureReason: string | null;
  retryCount: number;
  maxRetries: number;
  estimatedGpuMinutes: number;
  actualGpuMinutes: number;
  promisedDeliveryAt: string | null;
  requestedDeadlineAt: string;
  quotes: Array<{
    id: string;
    quoteCode: string;
    status: string;
    totalMinor: number;
    currency: string;
    lineItems: Array<{ id: string; label: string; amountMinor: number }>;
  }>;
  reservations: Array<{
    id: string;
    status: string;
    gpuResource: { nodeCode: string; vramGb: number; status: string };
  }>;
  events: Array<{
    id: string;
    eventType: string;
    message: string;
    createdAt: string;
  }>;
  usages: Array<{
    id: string;
    usageType: string;
    framesRendered: number;
    billableMinutes: number;
    computedCostMinor: number;
    currency: string;
    recordedAt: string;
  }>;
}

export default function JobDetailPage() {
  const params = useParams<{ id: string }>();
  const { pushToast } = useToast();
  const [job, setJob] = useState<JobDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState("telemetry");

  const fetchJob = useCallback(async () => {
    const res = await fetch(`/api/rendering/jobs/${params.id}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setJob(data.job);
    }
    setLoading(false);
  }, [params.id]);

  useEffect(() => {
    let active = true;
    fetch(`/api/rendering/jobs/${params.id}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.job) setJob(data.job);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params.id]);

  const runAction = async (endpoint: string, successTitle: string) => {
    setBusy(true);
    try {
      const res = await fetch(endpoint, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        pushToast({
          tone: "error",
          title: "Action Rejected",
          description: data?.error?.message ?? "Operation failed.",
        });
        return;
      }
      pushToast({ tone: "success", title: successTitle });
      await fetchJob();
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton lines={6} />
      </div>
    );
  }

  if (!job) {
    return (
      <div className="space-y-4">
        <Link href="/dashboard/jobs" className="text-xs text-cyan-300 hover:underline">
          ← Back to Rendering Jobs
        </Link>
        <Card className="p-6 text-sm text-[var(--text-secondary)]">
          Rendering job not found or inaccessible.
        </Card>
      </div>
    );
  }

  const pct = Math.round((job.completedFrames / Math.max(1, job.totalFrames)) * 100);
  const latestQuote = job.quotes[0];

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
        description={`${job.jobCode} · ${job.engine} · ${job.resolutionWidth}×${job.resolutionHeight} · ${job.samplesPerFrame} spp`}
        badge={
          <div className="flex items-center gap-2 flex-wrap">
            <StatusBadge label={job.status} pulse={job.status === "RENDERING"} />
            <StatusBadge label={job.lane} />
            <DemoDataBadge label="LOCAL SIMULATION" />
          </div>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {["SCHEDULED", "QUEUED", "RENDERING"].includes(job.status) && (
              <>
                <Button
                  variant="cyan"
                  size="sm"
                  disabled={busy}
                  leftIcon={<Zap className="h-3.5 w-3.5" />}
                  onClick={() =>
                    runAction(`/api/rendering/jobs/${job.id}/tick`, "Simulated Batch Advanced")
                  }
                >
                  Advance Simulation Tick
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={busy}
                  leftIcon={<Pause className="h-3.5 w-3.5" />}
                  onClick={() =>
                    runAction(`/api/rendering/jobs/${job.id}/pause`, "Job Paused & GPUs Released")
                  }
                >
                  Pause
                </Button>
              </>
            )}
            {job.status === "PAUSED" && (
              <Button
                variant="secondary"
                size="sm"
                disabled={busy}
                leftIcon={<Play className="h-3.5 w-3.5" />}
                onClick={() =>
                  runAction(`/api/rendering/jobs/${job.id}/resume`, "Job Re-Queued")
                }
              >
                Resume
              </Button>
            )}
            {!["COMPLETED", "CANCELLED"].includes(job.status) && (
              <Button
                variant="danger"
                size="sm"
                disabled={busy}
                leftIcon={<XCircle className="h-3.5 w-3.5" />}
                onClick={() =>
                  runAction(`/api/rendering/jobs/${job.id}/cancel`, "Job Cancelled")
                }
              >
                Cancel Job
              </Button>
            )}
          </div>
        }
      />

      <Card className="p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular">
          <span className="text-[var(--text-secondary)]">
            Cluster: <strong className="text-cyan-300">{job.assignedClusterCode ?? "Pending"}</strong>
            {job.queuePosition ? ` · Queue #${job.queuePosition}` : ""}
          </span>
          <span className="text-white">
            {job.completedFrames} / {job.totalFrames} simulated frames ({pct}%)
          </span>
          <span className="text-emerald-300 flex items-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5" />
            {job.promisedDeliveryAt
              ? `Promised: ${new Date(job.promisedDeliveryAt).toLocaleString()}`
              : `Target: ${new Date(job.requestedDeadlineAt).toLocaleString()}`}
          </span>
        </div>
        <ProgressBar value={pct} tone={job.status === "COMPLETED" ? "healthy" : "cyan"} />
        {job.failureReason && (
          <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-lg p-2.5">
            {job.failureReason} (Retries used: {job.retryCount}/{job.maxRetries})
          </p>
        )}
      </Card>

      <Tabs
        layoutId="job-detail-tabs"
        value={tab}
        onChange={setTab}
        options={[
          { id: "telemetry", label: "Simulated Telemetry & Nodes" },
          { id: "billing", label: "Quote & Usage Metering" },
          { id: "events", label: `Event Audit (${job.events.length})` },
        ]}
      />

      {tab === "telemetry" && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card className="p-5 space-y-2">
            <span className="text-xs text-[var(--text-tertiary)]">Reserved Simulated GPUs</span>
            {job.reservations.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">No active reservations.</p>
            ) : (
              <ul className="space-y-1.5 text-xs font-mono-tabular">
                {job.reservations.map((r) => (
                  <li key={r.id} className="flex justify-between">
                    <span className="text-cyan-300">{r.gpuResource.nodeCode}</span>
                    <StatusBadge label={r.status} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card className="p-5 space-y-1">
            <span className="text-xs text-[var(--text-tertiary)]">Compute Metered (Simulated)</span>
            <p className="text-base font-semibold font-mono-tabular text-cyan-300">
              {job.actualGpuMinutes} / {job.estimatedGpuMinutes} GPU-min
            </p>
            <span className="text-xs text-[var(--text-secondary)]">
              Retries: {job.retryCount}/{job.maxRetries}
            </span>
          </Card>
          <Card className="p-5 space-y-1">
            <span className="text-xs text-[var(--text-tertiary)]">Locked Quote</span>
            <p className="text-base font-semibold font-mono-tabular text-white">
              {latestQuote
                ? formatMoneyMinor(
                    latestQuote.totalMinor,
                    latestQuote.currency as SupportedCurrency
                  )
                : "Not Quoted"}
            </p>
            <span className="text-xs text-[var(--text-secondary)]">
              {latestQuote?.quoteCode ?? "—"}
            </span>
          </Card>
        </div>
      )}

      {tab === "billing" && (
        <Card className="p-5 space-y-4">
          {latestQuote && (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-white">
                Quote Snapshot ({latestQuote.quoteCode})
              </h3>
              {latestQuote.lineItems.map((li) => (
                <div key={li.id} className="flex justify-between text-xs">
                  <span className="text-[var(--text-secondary)]">{li.label}</span>
                  <span className="font-mono-tabular text-white">
                    {formatMoneyMinor(li.amountMinor, latestQuote.currency as SupportedCurrency)}
                  </span>
                </div>
              ))}
            </div>
          )}
          <div className="border-t border-[var(--border-subtle)] pt-3 space-y-2">
            <h3 className="text-sm font-semibold text-white">
              Simulated Usage Batches ({job.usages.length})
            </h3>
            {job.usages.length === 0 ? (
              <p className="text-xs text-[var(--text-tertiary)]">No simulated compute metered yet.</p>
            ) : (
              job.usages.map((u) => (
                <div key={u.id} className="flex justify-between text-xs font-mono-tabular">
                  <span className="text-[var(--text-secondary)]">
                    {u.usageType} · {u.framesRendered} frames ({u.billableMinutes} min)
                  </span>
                  <span className="text-cyan-300">
                    {formatMoneyMinor(u.computedCostMinor, u.currency as SupportedCurrency)}
                  </span>
                </div>
              ))
            )}
          </div>
        </Card>
      )}

      {tab === "events" && (
        <Card className="p-5 space-y-3">
          {job.events.map((e) => (
            <div
              key={e.id}
              className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-3 last:border-none last:pb-0"
            >
              <div>
                <StatusBadge label={e.eventType} />
                <p className="mt-1 text-xs text-[var(--text-primary)]">{e.message}</p>
              </div>
              <span className="text-[11px] font-mono-tabular text-[var(--text-tertiary)] shrink-0">
                {new Date(e.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
