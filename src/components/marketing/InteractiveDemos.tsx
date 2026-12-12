"use client";

import React, { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  AlertTriangle,
  Bot,
  Cpu,
  FileText,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { ProgressBar } from "@/components/ui/MetricCard";
import { Tabs } from "@/components/ui/Tabs";
import { calculatePricingPreview } from "@/lib/demo/pricing-preview";
import { evaluateFeasibilityPreview } from "@/lib/demo/feasibility-preview";
import { COPILOT_SAMPLE_QA, generateCopilotDemoAnswer } from "@/lib/demo/copilot-preview";
import { formatMoneyMinor } from "@/lib/utils/format";
import type { RenderEngine, ServiceLane } from "@/types/rendersure";
import { cn } from "@/lib/utils/cn";

export function InteractivePricingDemo() {
  const [lane, setLane] = useState<ServiceLane>("PRIORITY");
  const [frames, setFrames] = useState<number>(120);
  const [samples, setSamples] = useState<number>(256);
  const [resolution, setResolution] = useState<"1080p" | "4K" | "8K">("4K");
  const [engine, setEngine] = useState<RenderEngine>("CYCLES");
  const [utilizationPct, setUtilizationPct] = useState<number>(75);

  const dims =
    resolution === "8K"
      ? { w: 7680, h: 4320 }
      : resolution === "4K"
        ? { w: 3840, h: 2160 }
        : { w: 1920, h: 1080 };

  const quote = useMemo(
    () =>
      calculatePricingPreview({
        totalFrames: frames,
        resolutionWidth: dims.w,
        resolutionHeight: dims.h,
        samplesPerFrame: samples,
        engine,
        lane,
        utilizationPct,
      }),
    [frames, dims.w, dims.h, samples, engine, lane, utilizationPct]
  );

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Parameter Controls */}
      <Card className="p-6 lg:col-span-6 space-y-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="type-section-title text-[var(--text-primary)]">
            Configure Illustrative Scene
          </h3>
          <DemoDataBadge label="Illustrative Preview" />
        </div>

        <div>
          <label className="block type-label uppercase text-[var(--text-secondary)] mb-2">
            Service Lane
          </label>
          <Tabs
            layoutId="pricing-lane-tabs"
            value={lane}
            onChange={(v) => setLane(v as ServiceLane)}
            options={[
              { id: "STANDARD", label: "STANDARD (1.0x)" },
              { id: "PRIORITY", label: "PRIORITY (1.35x)" },
              { id: "RUSH", label: "RUSH (1.85x)" },
            ]}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="demo-frames" className="text-[var(--text-secondary)] font-medium">
                Frame Count
              </label>
              <span className="font-mono-tabular text-[var(--text-primary)]">{frames} frames</span>
            </div>
            <input
              id="demo-frames"
              type="range"
              min={24}
              max={600}
              step={12}
              value={frames}
              onChange={(e) => setFrames(Number(e.target.value))}
              className="w-full accent-violet-500 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="demo-util" className="text-[var(--text-secondary)] font-medium">
                Simulated Cluster Load
              </label>
              <span className="font-mono-tabular text-cyan-300">{utilizationPct}%</span>
            </div>
            <input
              id="demo-util"
              type="range"
              min={30}
              max={95}
              step={5}
              value={utilizationPct}
              onChange={(e) => setUtilizationPct(Number(e.target.value))}
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label htmlFor="demo-res" className="block text-xs text-[var(--text-secondary)] mb-1.5">
              Resolution
            </label>
            <select
              id="demo-res"
              value={resolution}
              onChange={(e) => setResolution(e.target.value as "1080p" | "4K" | "8K")}
              className="h-9 w-full rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-inset)] px-2.5 text-xs text-[var(--text-primary)]"
            >
              <option value="1080p">1080p HD</option>
              <option value="4K">4K UHD</option>
              <option value="8K">8K Full</option>
            </select>
          </div>
          <div>
            <label htmlFor="demo-samples" className="block text-xs text-[var(--text-secondary)] mb-1.5">
              Samples
            </label>
            <select
              id="demo-samples"
              value={samples}
              onChange={(e) => setSamples(Number(e.target.value))}
              className="h-9 w-full rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-inset)] px-2.5 text-xs text-[var(--text-primary)]"
            >
              <option value={64}>64 spp</option>
              <option value={128}>128 spp</option>
              <option value={256}>256 spp</option>
              <option value={512}>512 spp</option>
            </select>
          </div>
          <div>
            <label htmlFor="demo-engine" className="block text-xs text-[var(--text-secondary)] mb-1.5">
              Engine
            </label>
            <select
              id="demo-engine"
              value={engine}
              onChange={(e) => setEngine(e.target.value as RenderEngine)}
              className="h-9 w-full rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-inset)] px-2.5 text-xs text-[var(--text-primary)]"
            >
              <option value="CYCLES">Cycles</option>
              <option value="ARNOLD">Arnold</option>
              <option value="REDSHIFT">Redshift</option>
              <option value="UNREAL">Unreal</option>
            </select>
          </div>
        </div>

        <p className="text-xs text-[var(--text-tertiary)] border-t border-[var(--border-subtle)] pt-3">
          Note: Values shown use our deterministic Phase 1 formula on illustrative rates ($0.18/GPU-min
          base). Live studio quotes are locked server-side in Phase 4+.
        </p>
      </Card>

      {/* Right: Explainable Line Item Breakdown */}
      <Card className="p-6 lg:col-span-6 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-[var(--border-subtle)]">
            <div>
              <span className="text-xs uppercase tracking-wider text-[var(--text-tertiary)]">
                Deterministic Quote Breakdown (Preview)
              </span>
              <p className="text-sm font-semibold text-[var(--text-primary)] mt-0.5">
                Est. Compute: <span className="font-mono-tabular text-cyan-300">{quote.estimatedGpuMinutes.toLocaleString("en-US")} GPU-min</span>
              </p>
            </div>
            <StatusBadge label={lane} />
          </div>

          <ul className="divide-y divide-[var(--border-subtle)] mt-2">
            {quote.lineItems.map((item) => (
              <li key={item.code} className="py-3 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-[var(--text-primary)]">{item.label}</p>
                  <p className="text-xs text-[var(--text-tertiary)]">{item.description}</p>
                </div>
                <span className="text-sm font-mono-tabular font-semibold text-[var(--text-primary)]">
                  {formatMoneyMinor(item.amountMinor)}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-4 rounded-[12px] border border-violet-400/30 bg-violet-500/10 p-4 flex items-center justify-between">
          <div>
            <span className="text-xs text-violet-200 block">Illustrative Locked Total</span>
            <span className="text-[11px] text-[var(--text-secondary)]">
              Zero AI pricing · Minor-unit deterministic math
            </span>
          </div>
          <span className="text-2xl font-bold font-mono-tabular text-white">
            {formatMoneyMinor(quote.totalMinor)}
          </span>
        </div>
      </Card>
    </div>
  );
}

export function InteractiveDeadlineEngineDemo() {
  const [requestedHours, setRequestedHours] = useState<number>(3.5);
  const [estimatedGpuMinutes, setEstimatedGpuMinutes] = useState<number>(960);
  const [lane, setLane] = useState<ServiceLane>("STANDARD");
  const [availableNodes, setAvailableNodes] = useState<number>(6);

  const result = useMemo(
    () =>
      evaluateFeasibilityPreview({
        estimatedGpuMinutes,
        requestedHours,
        lane,
        availableNodes,
        utilizationPct: 75,
      }),
    [estimatedGpuMinutes, requestedHours, lane, availableNodes]
  );

  const isFeasible = result.verdict === "FEASIBLE";
  const isPriorityOnly = result.verdict === "FEASIBLE_WITH_PRIORITY";

  return (
    <Card className="p-6 sm:p-8 border-[var(--border-default)] bg-gradient-to-b from-[#0E1528] to-[#0A0F1D]">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-6 border-b border-[var(--border-subtle)]">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h3 className="text-lg font-semibold text-[var(--text-primary)]">
              Interactive Deadline Guarantee Simulator
            </h3>
            <DemoDataBadge label="Local Preview Logic" />
          </div>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Test how impossible deadlines are rejected upfront instead of slipping silently in a FIFO queue.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setEstimatedGpuMinutes(480);
              setRequestedHours(5);
              setLane("PRIORITY");
              setAvailableNodes(8);
            }}
          >
            Preset: Feasible
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setEstimatedGpuMinutes(960);
              setRequestedHours(3);
              setLane("STANDARD");
              setAvailableNodes(6);
            }}
          >
            Preset: Priority Upgrade
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setEstimatedGpuMinutes(2400);
              setRequestedHours(1.5);
              setLane("RUSH");
              setAvailableNodes(8);
            }}
          >
            Preset: Impossible
          </Button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Inputs */}
        <div className="lg:col-span-5 space-y-4">
          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <label htmlFor="dge-hours" className="text-[var(--text-secondary)] font-medium">
                Requested Deadline Window
              </label>
              <span className="font-mono-tabular text-cyan-300 font-semibold">
                {requestedHours.toFixed(1)} hours
              </span>
            </div>
            <input
              id="dge-hours"
              type="range"
              min={1}
              max={12}
              step={0.5}
              value={requestedHours}
              onChange={(e) => setRequestedHours(Number(e.target.value))}
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <label htmlFor="dge-gpu" className="text-[var(--text-secondary)] font-medium">
                Estimated Compute Required
              </label>
              <span className="font-mono-tabular text-[var(--text-primary)] font-semibold">
                {estimatedGpuMinutes.toLocaleString("en-US")} GPU-min
              </span>
            </div>
            <input
              id="dge-gpu"
              type="range"
              min={120}
              max={3000}
              step={60}
              value={estimatedGpuMinutes}
              onChange={(e) => setEstimatedGpuMinutes(Number(e.target.value))}
              className="w-full accent-violet-500 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <label htmlFor="dge-nodes" className="text-[var(--text-secondary)] font-medium">
                Simulated Available GPUs
              </label>
              <span className="font-mono-tabular text-[var(--text-primary)] font-semibold">
                {availableNodes} nodes
              </span>
            </div>
            <input
              id="dge-nodes"
              type="range"
              min={2}
              max={16}
              step={1}
              value={availableNodes}
              onChange={(e) => setAvailableNodes(Number(e.target.value))}
              className="w-full accent-violet-500 cursor-pointer"
            />
          </div>

          <div>
            <span className="block text-xs text-[var(--text-secondary)] font-medium mb-2">
              Requested Lane
            </span>
            <Tabs
              layoutId="dge-lane-tabs"
              value={lane}
              onChange={(v) => setLane(v as ServiceLane)}
              options={[
                { id: "STANDARD", label: "STANDARD" },
                { id: "PRIORITY", label: "PRIORITY" },
                { id: "RUSH", label: "RUSH" },
              ]}
            />
          </div>
        </div>

        {/* Verdict Panel */}
        <motion.div
          key={result.verdict + result.earliestHours}
          initial={{ opacity: 0.7, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className={cn(
            "lg:col-span-7 rounded-[14px] border p-5 flex flex-col justify-between gap-4",
            isFeasible && "border-emerald-500/35 bg-emerald-500/8",
            isPriorityOnly && "border-amber-500/35 bg-amber-500/8",
            !isFeasible && !isPriorityOnly && "border-rose-500/35 bg-rose-500/8"
          )}
        >
          <div>
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5">
                {isFeasible ? (
                  <ShieldCheck className="h-5 w-5 text-emerald-400" />
                ) : isPriorityOnly ? (
                  <AlertTriangle className="h-5 w-5 text-amber-400" />
                ) : (
                  <XCircle className="h-5 w-5 text-rose-400" />
                )}
                <span className="text-base font-bold tracking-tight text-white">
                  {result.verdict.replaceAll("_", " ")}
                </span>
              </div>
              <StatusBadge
                label={result.verdict}
                tone={isFeasible ? "healthy" : isPriorityOnly ? "warning" : "critical"}
              />
            </div>

            <p className="mt-3 text-sm leading-relaxed text-[var(--text-primary)]">
              {result.explanation}
            </p>
            <p className="mt-2 text-xs text-[var(--text-secondary)]">
              <strong className="text-[var(--text-primary)]">Engine Recommendation:</strong>{" "}
              {result.alternativeSummary}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 pt-3 border-t border-white/10 text-xs font-mono-tabular">
            <div>
              <span className="text-[var(--text-tertiary)] block">Parallel GPUs</span>
              <span className="text-[var(--text-primary)] font-semibold">{result.parallelNodes} nodes</span>
            </div>
            <div>
              <span className="text-[var(--text-tertiary)] block">Queue Wait</span>
              <span className="text-[var(--text-primary)] font-semibold">{result.queueWaitMinutes}m</span>
            </div>
            <div>
              <span className="text-[var(--text-tertiary)] block">Render Wall</span>
              <span className="text-[var(--text-primary)] font-semibold">{result.renderWallMinutes}m</span>
            </div>
            <div>
              <span className="text-[var(--text-tertiary)] block">SLA Buffer</span>
              <span className="text-[var(--text-primary)] font-semibold">{result.safetyBufferMinutes}m</span>
            </div>
          </div>

          <p className="text-[11px] text-[var(--text-tertiary)]">
            Preview demonstration only — does not issue a live delivery commitment or reserve hardware.
          </p>
        </motion.div>
      </div>
    </Card>
  );
}

export function TransparentBillingPreviewCard() {
  const rows = [
    { label: "Compute Usage (558 actual vs 620 est. GPU-min)", value: "$100.44", sub: "$0.18 / GPU-min base" },
    { label: "Unit Rate & Complexity (4K @ 128 samples)", value: "$24.10", sub: "High-VRAM node profile" },
    { label: "Priority Charge (PRIORITY 1.35x lane)", value: "$35.15", sub: "Preemptive queue + 15m SLA buffer" },
    { label: "Capacity Reservation Lock (5%)", value: "$6.23", sub: "Guaranteed non-preemptible slots" },
    { label: "Early Completion Usage Credit", value: "-$11.16", sub: "Automatic post-render reconciliation", credit: true },
  ];

  return (
    <Card className="p-6 border-[var(--border-default)]">
      <div className="flex items-center justify-between gap-2 pb-4 border-b border-[var(--border-subtle)]">
        <div className="flex items-center gap-2.5">
          <FileText className="h-5 w-5 text-cyan-400" />
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Illustrative Invoice Preview · INV-2026-0112
            </h3>
            <p className="text-xs text-[var(--text-tertiary)]">
              Solstice_CityFlythrough_Final · Stripe Test / Offline Demo Parity
            </p>
          </div>
        </div>
        <DemoDataBadge label="Illustrative Example" />
      </div>

      <ul className="divide-y divide-[var(--border-subtle)] mt-2">
        {rows.map((r) => (
          <li key={r.label} className="py-3 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm text-[var(--text-primary)]">{r.label}</p>
              <p className="text-xs text-[var(--text-tertiary)]">{r.sub}</p>
            </div>
            <span
              className={cn(
                "font-mono-tabular text-sm font-semibold",
                r.credit ? "text-emerald-300" : "text-[var(--text-primary)]"
              )}
            >
              {r.value}
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-4 flex items-center justify-between rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-elevated)] px-4 py-3">
        <span className="text-sm font-medium text-[var(--text-secondary)]">
          Total Reconciled Amount (Demo USD)
        </span>
        <span className="text-xl font-bold font-mono-tabular text-white">$154.76</span>
      </div>
    </Card>
  );
}

export function CopilotPreviewWidget() {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [customQuery, setCustomQuery] = useState("");
  const [activeResponse, setActiveResponse] = useState(COPILOT_SAMPLE_QA[0]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customQuery.trim()) return;
    setActiveResponse(generateCopilotDemoAnswer(customQuery.trim()));
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="lg:col-span-5 space-y-2.5">
        <span className="type-label uppercase text-[var(--text-secondary)] block mb-2">
          Sample Studio Questions (Zero-API Deterministic)
        </span>
        {COPILOT_SAMPLE_QA.map((qa, idx) => (
          <button
            key={qa.id}
            type="button"
            onClick={() => {
              setSelectedIdx(idx);
              setActiveResponse(qa);
            }}
            className={cn(
              "w-full text-left rounded-[12px] border p-3.5 text-sm transition-all cursor-pointer",
              selectedIdx === idx && activeResponse.id === qa.id
                ? "border-violet-400/50 bg-violet-500/12 text-white"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-default)] hover:text-white"
            )}
          >
            {qa.question}
          </button>
        ))}

        <form onSubmit={handleSubmit} className="pt-2 flex gap-2">
          <input
            type="text"
            value={customQuery}
            onChange={(e) => setCustomQuery(e.target.value)}
            placeholder="Try asking about SLA or quotes..."
            aria-label="Ask RenderSure Copilot preview"
            className="h-10 flex-1 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-inset)] px-3 text-sm text-white placeholder:text-[var(--text-tertiary)] focus:border-violet-400 focus:outline-none"
          />
          <Button type="submit" size="md" aria-label="Send query">
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </div>

      <Card className="lg:col-span-7 p-6 flex flex-col justify-between gap-4 border-cyan-400/25">
        <div>
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/15 border border-cyan-400/30 text-cyan-300">
                <Bot className="h-4 w-4" />
              </span>
              <div>
                <span className="text-sm font-semibold text-white">RenderSure Copilot</span>
                <span className="block text-[11px] text-[var(--text-tertiary)]">
                  Rule-Based Grounded Engine · Intent: {activeResponse.intent}
                </span>
              </div>
            </div>
            <DemoDataBadge label="Local Deterministic AI" />
          </div>

          <p className="mt-4 text-xs font-medium text-[var(--text-tertiary)]">
            Prompt: &ldquo;{activeResponse.question}&rdquo;
          </p>
          <p className="mt-2.5 text-[15px] leading-relaxed text-[var(--text-primary)]">
            {activeResponse.answer}
          </p>
        </div>

        <div className="space-y-3 pt-3 border-t border-[var(--border-subtle)]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-[var(--text-tertiary)]">Grounded Citations:</span>
            {activeResponse.citations.map((c) => (
              <span
                key={c}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--border-default)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] font-mono-tabular text-cyan-300"
              >
                <Sparkles className="h-2.5 w-2.5" />
                {c}
              </span>
            ))}
          </div>
          <p className="text-[11px] text-emerald-300/90 flex items-center gap-1.5">
            <ShieldAlert className="h-3.5 w-3.5" />
            {activeResponse.deterministicNote}
          </p>
        </div>
      </Card>
    </div>
  );
}

export function CapacityAllocationPreviewBar() {
  return (
    <Card className="p-5 mt-6">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-cyan-400" />
          <span className="text-sm font-semibold text-white">
            Global Pool Allocation Snapshot (64 Simulated GPUs)
          </span>
        </div>
        <span className="text-xs font-mono-tabular text-[var(--text-secondary)]">
          32 Active · 13 Reserved · 18 Available · 1 Degraded
        </span>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <ProgressBar value={50} label="Active Compute (50%)" tone="cyan" showPercent />
        <ProgressBar value={20} label="Deadline-Reserved (20%)" tone="violet" showPercent />
        <ProgressBar value={28} label="Instant Headroom (28%)" tone="healthy" showPercent />
      </div>
    </Card>
  );
}
