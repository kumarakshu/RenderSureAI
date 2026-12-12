"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Lock, ShieldCheck, XCircle } from "lucide-react";
import { Card, PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { Tabs } from "@/components/ui/Tabs";
import { LoadingSkeleton } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import { formatMoneyMinor, type SupportedCurrency } from "@/lib/utils/format";
import type { RenderEngine, ServiceLane } from "@/types/rendersure";

interface EstimateResponse {
  feasibility: {
    status: "FEASIBLE" | "AT_RISK" | "INFEASIBLE";
    isFeasible: boolean;
    estimatedQueueWaitMinutes: number;
    estimatedRenderMinutes: number;
    safetyBufferMinutes: number;
    estimatedCompletionAt: string;
    slackMinutes: number;
    selectedClusterCode: string | null;
    selectedGpuResourceIds: string[];
    recommendedLane: ServiceLane | null;
    explanation: string;
  };
  pricing: {
    estimatedGpuMinutes: number;
    currency: SupportedCurrency;
    totalMinor: number;
    marginPct: number;
    laneExplanation: string;
    lineItems: Array<{
      code: string;
      label: string;
      description: string;
      amountMinor: number;
    }>;
  };
}

export default function NewJobWizardPage() {
  const router = useRouter();
  const { pushToast } = useToast();
  const [title, setTitle] = useState("Ep05_Shot114_NeonAlley_Master");
  const [engine, setEngine] = useState<RenderEngine>("CYCLES");
  const [resolution, setResolution] = useState<"1080p" | "4K" | "8K">("4K");
  const [totalFrames, setTotalFrames] = useState(120);
  const [samples, setSamples] = useState(256);
  const [lane, setLane] = useState<ServiceLane>("PRIORITY");
  const [requestedHours, setRequestedHours] = useState(4.0);
  const [estimate, setEstimate] = useState<EstimateResponse | null>(null);
  const [estimating, setEstimating] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const dims =
    resolution === "8K"
      ? { w: 7680, h: 4320 }
      : resolution === "4K"
        ? { w: 3840, h: 2160 }
        : { w: 1920, h: 1080 };

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setEstimating(true);
      const deadlineIso = new Date(
        Date.now() + requestedHours * 60 * 60 * 1000
      ).toISOString();

      fetch("/api/rendering/estimate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          engine,
          resolutionWidth: dims.w,
          resolutionHeight: dims.h,
          totalFrames,
          samplesPerFrame: samples,
          lane,
          requestedDeadlineAt: deadlineIso,
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (active && data?.feasibility && data?.pricing) {
            setEstimate(data);
          }
        })
        .finally(() => {
          if (active) setEstimating(false);
        });
    }, 180);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [engine, dims.w, dims.h, totalFrames, samples, lane, requestedHours]);

  const handleSubmitAndSchedule = async () => {
    if (!estimate?.feasibility.isFeasible) return;
    setSubmitting(true);
    try {
      const deadlineIso = new Date(
        Date.now() + requestedHours * 60 * 60 * 1000
      ).toISOString();

      const createRes = await fetch("/api/rendering/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          engine,
          resolutionWidth: dims.w,
          resolutionHeight: dims.h,
          totalFrames,
          samplesPerFrame: samples,
          lane,
          requestedDeadlineAt: deadlineIso,
          generateQuote: true,
        }),
      });
      const createData = await createRes.json();
      if (!createRes.ok) {
        pushToast({
          tone: "error",
          title: "Job Creation Failed",
          description: createData?.error?.message ?? "Unable to create rendering job.",
        });
        return;
      }

      if (!createData.quote?.isFeasible) {
        pushToast({
          tone: "warning",
          title: "Deadline Rejected",
          description: createData.feasibility?.explanation ?? "Deadline is not feasible.",
        });
        return;
      }

      const acceptRes = await fetch(
        `/api/rendering/jobs/${createData.job.id}/accept-quote`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ quoteId: createData.quote.id }),
        }
      );
      const acceptData = await acceptRes.json();
      if (!acceptRes.ok) {
        pushToast({
          tone: "error",
          title: "Scheduling Conflict",
          description: acceptData?.error?.message ?? "Could not reserve capacity.",
        });
        return;
      }

      pushToast({
        tone: "success",
        title: `Job ${createData.job.jobCode} Scheduled`,
        description: `Reserved simulated GPUs on ${acceptData.feasibility?.selectedClusterCode ?? "cluster"} (Queue #${acceptData.queuePosition}).`,
      });
      router.push(`/dashboard/jobs/${createData.job.id}`);
    } finally {
      setSubmitting(false);
    }
  };

  const feas = estimate?.feasibility;
  const pricing = estimate?.pricing;
  const canLock = Boolean(feas?.isFeasible) && !estimating;

  return (
    <div className="space-y-6">
      <PageHeading
        title="New Rendering Job"
        description="Server-evaluated Deadline Guarantee Engine & Deterministic Pricing Quote (no client price trust)."
        badge={<DemoDataBadge label="LOCAL SIMULATION · SERVER QUOTED" />}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="p-6 lg:col-span-7 space-y-5">
          <div>
            <label htmlFor="job-title" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Job Title / Shot Identifier
            </label>
            <input
              id="job-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-10 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-inset)] px-3 text-sm text-white focus:border-violet-400 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="job-engine" className="block text-xs text-[var(--text-secondary)] mb-1.5">
                Render Engine
              </label>
              <select
                id="job-engine"
                value={engine}
                onChange={(e) => setEngine(e.target.value as RenderEngine)}
                className="h-10 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-inset)] px-3 text-sm text-white"
              >
                <option value="CYCLES">Blender Cycles</option>
                <option value="ARNOLD">Arnold</option>
                <option value="REDSHIFT">Redshift</option>
                <option value="UNREAL">Unreal Movie Queue</option>
              </select>
            </div>
            <div>
              <label htmlFor="job-res" className="block text-xs text-[var(--text-secondary)] mb-1.5">
                Resolution
              </label>
              <select
                id="job-res"
                value={resolution}
                onChange={(e) => setResolution(e.target.value as "1080p" | "4K" | "8K")}
                className="h-10 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-inset)] px-3 text-sm text-white"
              >
                <option value="1080p">1920 × 1080 (HD)</option>
                <option value="4K">3840 × 2160 (4K)</option>
                <option value="8K">7680 × 4320 (8K)</option>
              </select>
            </div>
            <div>
              <label htmlFor="job-samples" className="block text-xs text-[var(--text-secondary)] mb-1.5">
                Samples / Frame
              </label>
              <select
                id="job-samples"
                value={samples}
                onChange={(e) => setSamples(Number(e.target.value))}
                className="h-10 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-inset)] px-3 text-sm text-white"
              >
                <option value={64}>64 spp</option>
                <option value={128}>128 spp</option>
                <option value={256}>256 spp</option>
                <option value={512}>512 spp</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <label htmlFor="job-frames" className="text-[var(--text-secondary)]">
                  Total Frames
                </label>
                <span className="font-mono-tabular text-white">{totalFrames} frames</span>
              </div>
              <input
                id="job-frames"
                type="range"
                min={12}
                max={1200}
                step={12}
                value={totalFrames}
                onChange={(e) => setTotalFrames(Number(e.target.value))}
                className="w-full accent-violet-500 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <label htmlFor="job-hours" className="text-[var(--text-secondary)]">
                  Requested Deadline Window
                </label>
                <span className="font-mono-tabular text-cyan-300">{requestedHours.toFixed(1)}h</span>
              </div>
              <input
                id="job-hours"
                type="range"
                min={0.5}
                max={24}
                step={0.5}
                value={requestedHours}
                onChange={(e) => setRequestedHours(Number(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs text-[var(--text-secondary)] mb-2">Service Lane</span>
            <Tabs
              layoutId="wizard-lane-tabs"
              value={lane}
              onChange={(v) => setLane(v as ServiceLane)}
              options={[
                { id: "STANDARD", label: "STANDARD (1.0x)" },
                { id: "PRIORITY", label: "PRIORITY (1.35x)" },
                { id: "RUSH", label: "RUSH (1.85x)" },
              ]}
            />
          </div>
        </Card>

        <div className="lg:col-span-5 space-y-4">
          {estimating || !feas || !pricing ? (
            <LoadingSkeleton lines={6} />
          ) : (
            <>
              <Card
                className={
                  feas.status === "FEASIBLE"
                    ? "p-5 border-emerald-500/35 bg-emerald-500/8 space-y-3"
                    : feas.status === "AT_RISK"
                      ? "p-5 border-amber-500/35 bg-amber-500/8 space-y-3"
                      : "p-5 border-rose-500/35 bg-rose-500/8 space-y-3"
                }
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {feas.status === "FEASIBLE" ? (
                      <ShieldCheck className="h-5 w-5 text-emerald-400" />
                    ) : feas.status === "AT_RISK" ? (
                      <AlertTriangle className="h-5 w-5 text-amber-400" />
                    ) : (
                      <XCircle className="h-5 w-5 text-rose-400" />
                    )}
                    <span className="text-sm font-bold text-white">
                      Deadline Engine: {feas.status}
                    </span>
                  </div>
                  <StatusBadge label={feas.status} />
                </div>

                <p className="text-xs leading-relaxed text-[var(--text-primary)]">
                  {feas.explanation}
                </p>

                <div className="grid grid-cols-3 gap-2 text-[11px] font-mono-tabular pt-2 border-t border-white/10">
                  <div>
                    <span className="text-[var(--text-tertiary)] block">Queue Wait</span>
                    <span>{feas.estimatedQueueWaitMinutes}m</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-tertiary)] block">Est. Render</span>
                    <span>{feas.estimatedRenderMinutes}m</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-tertiary)] block">SLA Buffer</span>
                    <span>{feas.safetyBufferMinutes}m</span>
                  </div>
                </div>

                {!feas.isFeasible && feas.recommendedLane && (
                  <div className="flex items-center justify-between pt-2 border-t border-white/10">
                    <span className="text-xs text-amber-200">
                      Try {feas.recommendedLane} lane to meet deadline.
                    </span>
                    <Button
                      size="sm"
                      variant="cyan"
                      onClick={() => setLane(feas.recommendedLane!)}
                    >
                      Switch to {feas.recommendedLane}
                    </Button>
                  </div>
                )}
              </Card>

              <Card className="p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
                  <div>
                    <span className="text-xs text-[var(--text-tertiary)]">
                      Server-Computed Quote ({pricing.currency})
                    </span>
                    <p className="text-sm font-semibold text-white font-mono-tabular">
                      {pricing.estimatedGpuMinutes.toLocaleString("en-US")} est. GPU-min
                    </p>
                  </div>
                  <DemoDataBadge label="SIMULATED GPU" />
                </div>

                <ul className="space-y-2 text-xs">
                  {pricing.lineItems.map((item) => (
                    <li key={item.code} className="flex items-center justify-between gap-2">
                      <span className="text-[var(--text-secondary)]">{item.label}</span>
                      <span className="font-mono-tabular text-white font-medium">
                        {formatMoneyMinor(item.amountMinor, pricing.currency)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="flex items-center justify-between rounded-[10px] bg-[var(--bg-elevated)] border border-[var(--border-default)] px-4 py-3">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    Locked Quote Total
                  </span>
                  <span className="text-xl font-bold font-mono-tabular text-white">
                    {formatMoneyMinor(pricing.totalMinor, pricing.currency)}
                  </span>
                </div>

                <Button
                  type="button"
                  className="w-full"
                  disabled={!canLock || submitting}
                  leftIcon={<Lock className="h-4 w-4" />}
                  onClick={handleSubmitAndSchedule}
                >
                  {submitting
                    ? "Locking Quote & Reserving GPUs..."
                    : canLock
                      ? "Accept Quote & Schedule Simulated Render"
                      : "Impossible Deadline Blocked"}
                </Button>
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
