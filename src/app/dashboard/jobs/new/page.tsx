"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Lock, ShieldCheck, XCircle } from "lucide-react";
import { Card, PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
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
    recommendedLane: ServiceLane | null;
    explanation: string;
  };
  pricing: {
    estimatedGpuMinutes: number;
    currency: SupportedCurrency;
    totalMinor: number;
    lineItems: Array<{ code: string; label: string; amountMinor: number }>;
  };
}

export default function NewJobWizardPage() {
  const router = useRouter();
  const { pushToast } = useToast();
  const [title, setTitle] = useState("Ep05_Shot114_Master");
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
      if (!createRes.ok || !createData.quote?.isFeasible) {
        pushToast({
          tone: "warning",
          title: createData?.error?.message ?? "Deadline Rejected",
          description: createData.feasibility?.explanation,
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
          description: acceptData?.error?.message ?? "Unable to reserve capacity.",
        });
        return;
      }

      pushToast({
        tone: "success",
        title: `Scheduled ${createData.job.jobCode}`,
        description: `Queue #${acceptData.queuePosition}`,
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
      <PageHeading title="New Job" />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-7 space-y-5">
          <div>
            <label htmlFor="job-title" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Job name
            </label>
            <input
              id="job-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-9 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-solid)] px-3 text-sm text-[var(--text-primary)]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <div>
              <label htmlFor="job-engine" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Rendering profile
              </label>
              <select
                id="job-engine"
                value={engine}
                onChange={(e) => setEngine(e.target.value as RenderEngine)}
                className="h-9 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-solid)] px-2.5 text-sm text-[var(--text-primary)]"
              >
                <option value="CYCLES">Cycles</option>
                <option value="ARNOLD">Arnold</option>
                <option value="REDSHIFT">Redshift</option>
                <option value="UNREAL">Unreal</option>
              </select>
            </div>
            <div>
              <label htmlFor="job-res" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Resolution
              </label>
              <select
                id="job-res"
                value={resolution}
                onChange={(e) => setResolution(e.target.value as "1080p" | "4K" | "8K")}
                className="h-9 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-solid)] px-2.5 text-sm text-[var(--text-primary)]"
              >
                <option value="1080p">1080p</option>
                <option value="4K">4K</option>
                <option value="8K">8K</option>
              </select>
            </div>
            <div>
              <label htmlFor="job-samples" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Samples
              </label>
              <select
                id="job-samples"
                value={samples}
                onChange={(e) => setSamples(Number(e.target.value))}
                className="h-9 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-solid)] px-2.5 text-sm text-[var(--text-primary)]"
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
                <label htmlFor="job-frames" className="font-medium text-[var(--text-secondary)]">
                  Frame count
                </label>
                <span className="font-mono-tabular text-[var(--text-primary)]">{totalFrames}</span>
              </div>
              <input
                id="job-frames"
                type="range"
                min={12}
                max={1200}
                step={12}
                value={totalFrames}
                onChange={(e) => setTotalFrames(Number(e.target.value))}
                className="w-full accent-[var(--accent-violet)] cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <label htmlFor="job-hours" className="font-medium text-[var(--text-secondary)]">
                  Deadline
                </label>
                <span className="font-mono-tabular text-[var(--accent-cyan)]">
                  {requestedHours.toFixed(1)}h
                </span>
              </div>
              <input
                id="job-hours"
                type="range"
                min={0.5}
                max={24}
                step={0.5}
                value={requestedHours}
                onChange={(e) => setRequestedHours(Number(e.target.value))}
                className="w-full accent-[var(--accent-cyan)] cursor-pointer"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-[var(--text-secondary)] mb-2">
              Priority
            </span>
            <Tabs
              layoutId="wizard-lane-tabs"
              value={lane}
              onChange={(v) => setLane(v as ServiceLane)}
              options={[
                { id: "STANDARD", label: "Standard" },
                { id: "PRIORITY", label: "Priority" },
                { id: "RUSH", label: "Rush" },
              ]}
            />
          </div>
        </Card>

        <div className="lg:col-span-5 space-y-4">
          {estimating || !feas || !pricing ? (
            <LoadingSkeleton lines={5} />
          ) : (
            <Card className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {feas.status === "FEASIBLE" ? (
                    <ShieldCheck className="h-4 w-4 text-[var(--status-healthy)]" />
                  ) : feas.status === "AT_RISK" ? (
                    <AlertTriangle className="h-4 w-4 text-[var(--status-warning)]" />
                  ) : (
                    <XCircle className="h-4 w-4 text-[var(--status-critical)]" />
                  )}
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    Feasibility
                  </span>
                </div>
                <StatusBadge label={feas.status} />
              </div>

              <p className="text-xs text-[var(--text-secondary)]">{feas.explanation}</p>

              <div className="grid grid-cols-3 gap-2 text-xs font-mono-tabular py-3 border-y border-[var(--border-subtle)]">
                <div>
                  <span className="block text-[11px] text-[var(--text-tertiary)]">Queue</span>
                  <span>{feas.estimatedQueueWaitMinutes}m</span>
                </div>
                <div>
                  <span className="block text-[11px] text-[var(--text-tertiary)]">Render</span>
                  <span>{feas.estimatedRenderMinutes}m</span>
                </div>
                <div>
                  <span className="block text-[11px] text-[var(--text-tertiary)]">Buffer</span>
                  <span>{feas.safetyBufferMinutes}m</span>
                </div>
              </div>

              {!feas.isFeasible && feas.recommendedLane && (
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--status-warning)]">
                    Switch to {feas.recommendedLane}
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setLane(feas.recommendedLane!)}
                  >
                    Apply
                  </Button>
                </div>
              )}

              <div className="space-y-1.5 text-xs pt-1">
                {pricing.lineItems.map((item) => (
                  <div key={item.code} className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">{item.label}</span>
                    <span className="font-mono-tabular text-[var(--text-primary)]">
                      {formatMoneyMinor(item.amountMinor, pricing.currency)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[var(--border-subtle)]">
                <span className="text-xs font-medium text-[var(--text-secondary)]">Total</span>
                <span className="text-xl font-semibold font-mono-tabular text-[var(--text-primary)]">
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
                  ? "Scheduling..."
                  : canLock
                    ? "Submit & Schedule"
                    : "Deadline Not Feasible"}
              </Button>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
