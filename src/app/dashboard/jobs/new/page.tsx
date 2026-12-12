"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, FileUp, Lock, ShieldCheck, XCircle } from "lucide-react";
import { Card, PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { Tabs } from "@/components/ui/Tabs";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { calculatePricingPreview } from "@/lib/demo/pricing-preview";
import { evaluateFeasibilityPreview } from "@/lib/demo/feasibility-preview";
import { formatMoneyMinor } from "@/lib/utils/format";
import type { RenderEngine, ServiceLane } from "@/types/rendersure";

export default function NewJobWizardPage() {
  const { pushToast } = useToast();
  const [title, setTitle] = useState("Ep05_Shot114_NeonAlley_Master");
  const [engine, setEngine] = useState<RenderEngine>("CYCLES");
  const [resolution, setResolution] = useState<"1080p" | "4K" | "8K">("4K");
  const [totalFrames, setTotalFrames] = useState(180);
  const [samples, setSamples] = useState(256);
  const [lane, setLane] = useState<ServiceLane>("PRIORITY");
  const [requestedHours, setRequestedHours] = useState(4.0);
  const [assetName, setAssetName] = useState("Ep05_Shot114_v04.blend (Demo Metadata)");
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const dims =
    resolution === "8K"
      ? { w: 7680, h: 4320 }
      : resolution === "4K"
        ? { w: 3840, h: 2160 }
        : { w: 1920, h: 1080 };

  const quote = useMemo(
    () =>
      calculatePricingPreview({
        totalFrames,
        resolutionWidth: dims.w,
        resolutionHeight: dims.h,
        samplesPerFrame: samples,
        engine,
        lane,
        utilizationPct: 75,
        requestedHours,
      }),
    [totalFrames, dims.w, dims.h, samples, engine, lane, requestedHours]
  );

  const feasibility = useMemo(
    () =>
      evaluateFeasibilityPreview({
        estimatedGpuMinutes: quote.estimatedGpuMinutes,
        requestedHours,
        lane,
        availableNodes: 8,
        utilizationPct: 75,
      }),
    [quote.estimatedGpuMinutes, requestedHours, lane]
  );

  const canLock = feasibility.verdict === "FEASIBLE";

  return (
    <div className="space-y-6">
      <PageHeading
        title="New Rendering Job"
        description="Configure scene specs, verify deadline feasibility upfront, and lock a deterministic quote."
        badge={<DemoDataBadge label="Interactive Frontend Preview" />}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Scene & Deadline Form */}
        <Card className="p-6 lg:col-span-7 space-y-5">
          <div className="space-y-4">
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
                  max={600}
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
                  min={1}
                  max={16}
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

            {/* Local Scene Upload Preview */}
            <div className="rounded-[12px] border border-dashed border-[var(--border-default)] bg-[var(--bg-inset)] p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <FileUp className="h-5 w-5 text-violet-300 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-white truncate">{assetName}</p>
                  <p className="text-[11px] text-[var(--text-tertiary)]">
                    Local storage upload & SHA-256 validation enabled in Phase 5
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setAssetName(`${title.slice(0, 18)}.blend (Simulated 18.4 MB)`)}
              >
                Attach Mock Scene
              </Button>
            </div>
          </div>
        </Card>

        {/* Right: Feasibility Gate & Itemized Quote */}
        <div className="lg:col-span-5 space-y-4">
          <Card
            className={
              canLock
                ? "p-5 border-emerald-500/35 bg-emerald-500/8 space-y-3"
                : feasibility.verdict === "FEASIBLE_WITH_PRIORITY"
                  ? "p-5 border-amber-500/35 bg-amber-500/8 space-y-3"
                  : "p-5 border-rose-500/35 bg-rose-500/8 space-y-3"
            }
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {canLock ? (
                  <ShieldCheck className="h-5 w-5 text-emerald-400" />
                ) : feasibility.verdict === "FEASIBLE_WITH_PRIORITY" ? (
                  <AlertTriangle className="h-5 w-5 text-amber-400" />
                ) : (
                  <XCircle className="h-5 w-5 text-rose-400" />
                )}
                <span className="text-sm font-bold text-white">
                  Deadline Engine: {feasibility.verdict.replaceAll("_", " ")}
                </span>
              </div>
              <StatusBadge label={feasibility.verdict} />
            </div>

            <p className="text-xs leading-relaxed text-[var(--text-primary)]">
              {feasibility.explanation}
            </p>

            {!canLock && (
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                <span className="text-[11px] text-[var(--text-secondary)]">
                  {feasibility.alternativeSummary}
                </span>
                {feasibility.verdict === "FEASIBLE_WITH_PRIORITY" && (
                  <Button size="sm" variant="cyan" onClick={() => setLane("RUSH")}>
                    Switch to RUSH
                  </Button>
                )}
              </div>
            )}
          </Card>

          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <div>
                <span className="text-xs text-[var(--text-tertiary)]">Preview Quote</span>
                <p className="text-sm font-semibold text-white font-mono-tabular">
                  {quote.estimatedGpuMinutes.toLocaleString("en-US")} est. GPU-min
                </p>
              </div>
              <DemoDataBadge label="Illustrative" />
            </div>

            <ul className="space-y-2.5 text-xs">
              {quote.lineItems.map((item) => (
                <li key={item.code} className="flex items-center justify-between gap-2">
                  <span className="text-[var(--text-secondary)]">{item.label}</span>
                  <span className="font-mono-tabular text-white font-medium">
                    {formatMoneyMinor(item.amountMinor)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="flex items-center justify-between rounded-[10px] bg-[var(--bg-elevated)] border border-[var(--border-default)] px-4 py-3">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Total Preview Quote
              </span>
              <span className="text-xl font-bold font-mono-tabular text-white">
                {formatMoneyMinor(quote.totalMinor)}
              </span>
            </div>

            <Button
              type="button"
              className="w-full"
              disabled={!canLock}
              leftIcon={<Lock className="h-4 w-4" />}
              onClick={() => setCheckoutOpen(true)}
            >
              {canLock ? "Preview Checkout Lock" : "Impossible Deadline Blocked"}
            </Button>
          </Card>
        </div>
      </div>

      <Modal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        title="Checkout & Reservation Preview"
        description="Real Stripe Test Mode & Offline Demo Checkout execution arrives in Phase 6."
        footer={
          <>
            <Button variant="secondary" onClick={() => setCheckoutOpen(false)}>
              Close
            </Button>
            <Button
              onClick={() => {
                setCheckoutOpen(false);
                pushToast({
                  tone: "success",
                  title: "Preview Quote Validated",
                  description: `${title} verified at ${formatMoneyMinor(quote.totalMinor)} (Demo Preview).`,
                });
              }}
            >
              Confirm Preview Simulation
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm">
          <p className="text-[var(--text-secondary)]">
            Job <strong className="text-white">{title}</strong> passed the Deadline Guarantee Engine
            in <strong className="text-cyan-300">{lane}</strong> lane ({feasibility.parallelNodes} GPU nodes).
          </p>
          <div className="rounded-xl bg-[var(--bg-inset)] border border-[var(--border-subtle)] p-4 space-y-1.5 font-mono-tabular text-xs">
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Estimated Compute:</span>
              <span className="text-white">{quote.estimatedGpuMinutes} GPU-min</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Projected Delivery:</span>
              <span className="text-emerald-300">{feasibility.earliestHours}h (Guaranteed)</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-[var(--border-subtle)] text-sm font-bold">
              <span>Preview Total:</span>
              <span>{formatMoneyMinor(quote.totalMinor)} USD</span>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
