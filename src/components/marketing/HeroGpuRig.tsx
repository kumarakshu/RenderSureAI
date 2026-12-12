"use client";

import React, { useState } from "react";
import { motion } from "motion/react";
import { Activity, CheckCircle2, Clock, Cpu, Lock, ShieldCheck } from "lucide-react";
import { DEMO_CLUSTERS } from "@/lib/demo/mock-data";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { ProgressBar } from "@/components/ui/MetricCard";
import { EASE_PRECISION, scaleIn } from "@/lib/animations/presets";
import type { ServiceLane } from "@/types/rendersure";
import { cn } from "@/lib/utils/cn";

const LANE_SIMULATIONS: Record<
  ServiceLane,
  {
    label: string;
    targetHours: string;
    allocatedCluster: string;
    reservedNodes: number;
    etaText: string;
    bufferText: string;
    progressPct: number;
    quotePreview: string;
  }
> = {
  STANDARD: {
    label: "Standard (12h)",
    targetHours: "12.0h Window",
    allocatedCluster: "GPU Cluster B · EU-Central",
    reservedNodes: 4,
    etaText: "09h 45m",
    bufferText: "+2h 15m SLA buffer",
    progressPct: 48,
    quotePreview: "$118.40",
  },
  PRIORITY: {
    label: "Priority (4h)",
    targetHours: "4.0h Window",
    allocatedCluster: "GPU Cluster A · US-East",
    reservedNodes: 8,
    etaText: "03h 18m",
    bufferText: "+42m SLA buffer",
    progressPct: 74,
    quotePreview: "$162.80",
  },
  RUSH: {
    label: "Rush (2h)",
    targetHours: "2.0h Window",
    allocatedCluster: "GPU Cluster C · H100 Rush",
    reservedNodes: 14,
    etaText: "01h 42m",
    bufferText: "+18m SLA buffer",
    progressPct: 88,
    quotePreview: "$224.90",
  },
};

export function HeroGpuRig() {
  const [selectedLane, setSelectedLane] = useState<ServiceLane>("PRIORITY");
  const sim = LANE_SIMULATIONS[selectedLane];

  return (
    <motion.div
      variants={scaleIn}
      initial="hidden"
      animate="visible"
      className="relative rounded-[20px] border border-[var(--border-default)] bg-[#0A1020]/95 p-4 sm:p-6 shadow-[0_32px_80px_-20px_rgba(0,0,0,0.85),0_0_80px_-30px_rgba(124,58,237,0.4)]"
    >
      {/* Restrained top inner hairline glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-10 -top-px h-px bg-gradient-to-r from-transparent via-cyan-400/70 to-transparent"
      />

      {/* Panel Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-[var(--border-subtle)]">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="inline-flex h-2.5 w-2.5 rounded-full bg-cyan-400 animate-pulse-node" />
          <span className="text-xs font-semibold tracking-wider uppercase text-[var(--text-primary)]">
            Deadline Guarantee Scheduler
          </span>
          <DemoDataBadge label="Simulated Telemetry" />
        </div>

        {/* Interactive Lane Selector */}
        <div
          role="group"
          aria-label="Preview scheduling lane"
          className="inline-flex rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-1"
        >
          {(["STANDARD", "PRIORITY", "RUSH"] as ServiceLane[]).map((lane) => (
            <button
              key={lane}
              type="button"
              onClick={() => setSelectedLane(lane)}
              className={cn(
                "rounded-[7px] px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer",
                selectedLane === lane
                  ? "bg-violet-600/35 text-white border border-violet-400/40"
                  : "text-[var(--text-secondary)] hover:text-white border border-transparent"
              )}
            >
              {LANE_SIMULATIONS[lane].label}
            </button>
          ))}
        </div>
      </div>

      {/* Animated SVG Routing Topology */}
      <div className="relative my-4 overflow-hidden rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-4 py-3">
        <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[var(--text-secondary)] mb-2">
          <span className="flex items-center gap-1.5 text-cyan-300">
            <Activity className="h-3.5 w-3.5" />
            Dispatching: Shot_042_4K (240 frames)
          </span>
          <span className="text-violet-300">Target: {sim.targetHours}</span>
        </div>

        <svg
          viewBox="0 0 640 54"
          className="w-full h-11 overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="pipe-cyan" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#7C3AED" stopOpacity="0.4" />
              <stop offset="50%" stopColor="#22D3EE" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#10B981" stopOpacity="0.8" />
            </linearGradient>
          </defs>
          {/* Base rail */}
          <path
            d="M 16 27 L 200 27 C 245 27, 250 10, 305 10 L 624 10"
            stroke="rgba(148,163,184,0.16)"
            strokeWidth="1.5"
            fill="none"
          />
          <path
            d="M 16 27 L 624 27"
            stroke="rgba(148,163,184,0.16)"
            strokeWidth="1.5"
            fill="none"
          />
          <path
            d="M 16 27 L 200 27 C 245 27, 250 44, 305 44 L 624 44"
            stroke="rgba(148,163,184,0.16)"
            strokeWidth="1.5"
            fill="none"
          />

          {/* Active Animated Signal Path */}
          <motion.path
            key={selectedLane}
            d={
              selectedLane === "STANDARD"
                ? "M 16 27 L 624 27"
                : selectedLane === "PRIORITY"
                  ? "M 16 27 L 200 27 C 245 27, 250 10, 305 10 L 624 10"
                  : "M 16 27 L 200 27 C 245 27, 250 44, 305 44 L 624 44"
            }
            stroke="url(#pipe-cyan)"
            strokeWidth="2.5"
            fill="none"
            initial={{ pathLength: 0, opacity: 0.4 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.85, ease: EASE_PRECISION }}
          />
          <circle cx="16" cy="27" r="4" fill="#8B5CF6" />
          <circle
            cx="624"
            cy={selectedLane === "STANDARD" ? 27 : selectedLane === "PRIORITY" ? 10 : 44}
            r="4.5"
            fill="#22D3EE"
          />
        </svg>
      </div>

      {/* Three Clusters Grid */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {DEMO_CLUSTERS.map((cluster, idx) => {
          const isTarget =
            (selectedLane === "PRIORITY" && idx === 0) ||
            (selectedLane === "STANDARD" && idx === 1) ||
            (selectedLane === "RUSH" && idx === 2);

          return (
            <div
              key={cluster.id}
              className={cn(
                "rounded-[12px] border p-3.5 transition-all duration-300",
                isTarget
                  ? "border-cyan-400/50 bg-[#111B33] shadow-[0_0_24px_-8px_rgba(6,182,212,0.4)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  GPU Cluster {["A", "B", "C"][idx]}
                </span>
                <StatusBadge
                  label={cluster.healthStatus}
                  pulse={cluster.healthStatus === "HEALTHY"}
                />
              </div>
              <p className="mt-1 text-[11px] text-[var(--text-tertiary)] truncate">
                {cluster.gpuModel}
              </p>

              {/* Micro Node Tiles */}
              <div className="mt-3 grid grid-cols-8 gap-1">
                {cluster.nodes.slice(0, 16).map((node) => (
                  <span
                    key={node.id}
                    title={`${node.nodeCode}: ${node.status}`}
                    className={cn(
                      "h-2.5 rounded-[2px] border",
                      node.status === "ACTIVE_RENDER" &&
                        "bg-cyan-400/80 border-cyan-300/60 animate-pulse-node",
                      node.status === "RESERVED" &&
                        "bg-reserved-hatch border-violet-400/60",
                      node.status === "DEGRADED" &&
                        "bg-amber-500/80 border-amber-300/50",
                      node.status === "AVAILABLE" &&
                        "bg-slate-800/80 border-slate-700/60"
                    )}
                  />
                ))}
              </div>

              <div className="mt-3 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-mono-tabular">
                  <span className="text-[var(--text-secondary)]">Utilization</span>
                  <span className="text-[var(--text-primary)]">{cluster.utilizationPct}%</span>
                </div>
                <ProgressBar
                  value={cluster.utilizationPct}
                  tone={cluster.utilizationPct > 80 ? "violet" : "cyan"}
                />
                <div className="flex items-center justify-between pt-1 text-[11px] text-[var(--text-tertiary)] font-mono-tabular">
                  <span>{cluster.activeNodes} active</span>
                  <span>{cluster.reservedNodes} rsvd</span>
                  <span className="text-emerald-300">{cluster.availableNodes} free</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom Reservation & Delivery Lock Strip */}
      <div className="mt-4 grid grid-cols-1 gap-3 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/80 p-3.5 sm:grid-cols-4">
        <div>
          <span className="text-[10px] uppercase tracking-wider text-[var(--text-tertiary)] flex items-center gap-1">
            <Cpu className="h-3 w-3 text-cyan-400" /> Allocated Pool
          </span>
          <p className="mt-0.5 text-xs font-semibold text-[var(--text-primary)] truncate">
            {sim.allocatedCluster}
          </p>
          <p className="text-[11px] font-mono-tabular text-cyan-300">
            {sim.reservedNodes} GPU nodes locked
          </p>
        </div>

        <div>
          <span className="text-[10px] uppercase tracking-wider text-[var(--text-tertiary)] flex items-center gap-1">
            <Activity className="h-3 w-3 text-violet-400" /> Active Job Progress
          </span>
          <div className="mt-1.5">
            <ProgressBar value={sim.progressPct} tone="cyan" showPercent />
          </div>
        </div>

        <div>
          <span className="text-[10px] uppercase tracking-wider text-[var(--text-tertiary)] flex items-center gap-1">
            <Clock className="h-3 w-3 text-emerald-400" /> Estimated Delivery
          </span>
          <p className="mt-0.5 text-xs font-semibold font-mono-tabular text-[var(--text-primary)]">
            {sim.etaText}
          </p>
          <p className="text-[11px] text-emerald-300 flex items-center gap-1">
            <CheckCircle2 className="h-3 w-3" /> {sim.bufferText}
          </p>
        </div>

        <div>
          <span className="text-[10px] uppercase tracking-wider text-[var(--text-tertiary)] flex items-center gap-1">
            <Lock className="h-3 w-3 text-violet-400" /> Locked Preview Quote
          </span>
          <p className="mt-0.5 text-sm font-bold font-mono-tabular text-[var(--text-primary)]">
            {sim.quotePreview}{" "}
            <span className="text-[10px] font-normal text-[var(--text-tertiary)]">USD (Demo)</span>
          </p>
          <p className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1">
            <ShieldCheck className="h-3 w-3 text-emerald-400" /> Zero double-booking
          </p>
        </div>
      </div>
    </motion.div>
  );
}
