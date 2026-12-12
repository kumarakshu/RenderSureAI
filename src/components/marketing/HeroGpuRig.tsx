"use client";

import React, { useState } from "react";
import { motion } from "motion/react";
import { Clock, Cpu, ShieldCheck } from "lucide-react";
import { DEMO_CLUSTERS } from "@/lib/demo/mock-data";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ProgressBar } from "@/components/ui/MetricCard";
import { scaleIn } from "@/lib/animations/presets";
import type { ServiceLane } from "@/types/rendersure";
import { cn } from "@/lib/utils/cn";

const LANE_SIMULATIONS: Record<
  ServiceLane,
  {
    label: string;
    cluster: string;
    etaText: string;
    bufferText: string;
    progressPct: number;
    quotePreview: string;
  }
> = {
  STANDARD: {
    label: "Standard",
    cluster: "Cluster B · EU-Central",
    etaText: "09h 45m",
    bufferText: "+2h 15m buffer",
    progressPct: 48,
    quotePreview: "$118.40",
  },
  PRIORITY: {
    label: "Priority",
    cluster: "Cluster A · US-East",
    etaText: "03h 18m",
    bufferText: "+42m buffer",
    progressPct: 74,
    quotePreview: "$162.80",
  },
  RUSH: {
    label: "Rush",
    cluster: "Cluster C · H100 Rush",
    etaText: "01h 42m",
    bufferText: "+18m buffer",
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
      className="mx-auto max-w-4xl rounded-[18px] glass-surface border border-[var(--border-subtle)] p-5 sm:p-7 shadow-[var(--elevation-modal)]"
    >
      {/* Clean Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-5 border-b border-[var(--border-subtle)]">
        <div className="flex items-center gap-2.5">
          <Cpu className="h-4 w-4 text-[var(--accent-violet)]" />
          <span className="text-sm font-semibold text-[var(--text-primary)]">
            Deadline Scheduler Preview
          </span>
          <span className="text-[11px] font-mono-tabular text-[var(--text-tertiary)]">
            · Simulated
          </span>
        </div>

        <div
          role="group"
          aria-label="Preview scheduling lane"
          className="inline-flex rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5"
        >
          {(["STANDARD", "PRIORITY", "RUSH"] as ServiceLane[]).map((lane) => (
            <button
              key={lane}
              type="button"
              onClick={() => setSelectedLane(lane)}
              className={cn(
                "rounded-[8px] px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                selectedLane === lane
                  ? "bg-[var(--bg-solid)] text-[var(--text-primary)] shadow-xs"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              )}
            >
              {LANE_SIMULATIONS[lane].label}
            </button>
          ))}
        </div>
      </div>

      {/* Key Preview Values */}
      <div className="grid grid-cols-1 gap-4 py-5 sm:grid-cols-3 border-b border-[var(--border-subtle)]">
        <div>
          <span className="text-xs text-[var(--text-secondary)]">Assigned Pool</span>
          <p className="mt-1 text-sm font-semibold text-[var(--text-primary)]">{sim.cluster}</p>
        </div>
        <div>
          <span className="text-xs text-[var(--text-secondary)] flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-[var(--accent-cyan)]" />
            Estimated Delivery
          </span>
          <p className="mt-1 text-sm font-mono-tabular font-semibold text-[var(--text-primary)]">
            {sim.etaText}{" "}
            <span className="text-xs font-normal text-[var(--status-healthy)]">
              ({sim.bufferText})
            </span>
          </p>
        </div>
        <div>
          <span className="text-xs text-[var(--text-secondary)] flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-violet)]" />
            Locked Estimate
          </span>
          <p className="mt-1 text-sm font-mono-tabular font-semibold text-[var(--text-primary)]">
            {sim.quotePreview}
          </p>
        </div>
      </div>

      {/* Execution & Cluster Pool Summary */}
      <div className="pt-5 space-y-4">
        <ProgressBar
          value={sim.progressPct}
          label="Shot_042_4K · Simulated Frame Progress"
          showPercent
          tone="violet"
        />

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {DEMO_CLUSTERS.map((cluster) => (
            <div
              key={cluster.id}
              className="flex items-center justify-between rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-3.5 py-2.5"
            >
              <div>
                <p className="text-xs font-medium text-[var(--text-primary)]">{cluster.code}</p>
                <p className="text-[11px] font-mono-tabular text-[var(--text-secondary)]">
                  {cluster.availableNodes}/{cluster.totalNodes} free
                </p>
              </div>
              <StatusBadge label={cluster.healthStatus} />
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}
