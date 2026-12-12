"use client";

import React, { useState } from "react";
import { motion } from "motion/react";
import { Cpu, Thermometer, Zap } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { ProgressBar } from "@/components/ui/MetricCard";
import type { DemoGpuCluster, DemoGpuNode } from "@/types/rendersure";
import { cn } from "@/lib/utils/cn";

export function GPUClusterVisualizer({
  clusters,
  compact = false,
}: {
  clusters: DemoGpuCluster[];
  compact?: boolean;
}) {
  const [selectedNode, setSelectedNode] = useState<{
    clusterName: string;
    node: DemoGpuNode;
  } | null>(null);

  return (
    <div className="space-y-4">
      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-[3px] bg-cyan-400/85 border border-cyan-300/60" />
            Active Render
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-[3px] bg-reserved-hatch border border-violet-400/60" />
            Deadline Reserved
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-[3px] bg-[var(--bg-inset)] border border-[var(--border-default)]" />
            Available Compute
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-[3px] bg-amber-500/80 border border-amber-300/60" />
            Degraded
          </span>
        </div>
        <DemoDataBadge label="Simulated GPU Matrix" />
      </div>

      <div className={cn("grid gap-4", compact ? "grid-cols-1 lg:grid-cols-3" : "grid-cols-1 xl:grid-cols-3")}>
        {clusters.map((cluster) => (
          <Card key={cluster.id} className="p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">{cluster.name}</h3>
                  <p className="text-xs text-[var(--text-tertiary)] mt-0.5">
                    {cluster.region} · {cluster.gpuModel}
                  </p>
                </div>
                <StatusBadge
                  label={cluster.healthStatus}
                  pulse={cluster.healthStatus === "HEALTHY"}
                />
              </div>

              {/* Interactive Node Grid */}
              <div className="mt-4 grid grid-cols-8 gap-1.5">
                {cluster.nodes.map((node) => {
                  const isSelected = selectedNode?.node.id === node.id;
                  return (
                    <motion.button
                      key={node.id}
                      type="button"
                      whileHover={{ scale: 1.15 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() =>
                        setSelectedNode({ clusterName: cluster.name, node })
                      }
                      aria-label={`Inspect ${node.nodeCode}, status ${node.status}`}
                      title={`${node.nodeCode} (${node.status})`}
                      className={cn(
                        "h-5 rounded-[4px] border transition-colors cursor-pointer",
                        node.status === "ACTIVE_RENDER" &&
                          "bg-cyan-400/80 border-cyan-300/60 animate-pulse-node",
                        node.status === "RESERVED" &&
                          "bg-reserved-hatch border-violet-400/60",
                        node.status === "DEGRADED" &&
                          "bg-amber-500/85 border-amber-300/70",
                        node.status === "AVAILABLE" &&
                          "bg-[var(--bg-inset)] border-[var(--border-default)] hover:border-[var(--accent-violet)]",
                        isSelected && "ring-2 ring-[var(--accent-violet)] ring-offset-1 ring-offset-[var(--bg-surface)]"
                      )}
                    />
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-[var(--border-subtle)]">
              <ProgressBar
                value={cluster.utilizationPct}
                label="Cluster Utilization"
                showPercent
                tone={cluster.utilizationPct > 80 ? "violet" : "cyan"}
              />
              <div className="grid grid-cols-3 gap-2 text-xs font-mono-tabular">
                <div className="rounded-lg bg-[var(--bg-inset)] px-2.5 py-1.5 border border-[var(--border-subtle)]">
                  <span className="block text-[10px] text-[var(--text-tertiary)]">ACTIVE</span>
                  <span className="text-cyan-300 font-semibold">{cluster.activeNodes} GPUs</span>
                </div>
                <div className="rounded-lg bg-[var(--bg-inset)] px-2.5 py-1.5 border border-[var(--border-subtle)]">
                  <span className="block text-[10px] text-[var(--text-tertiary)]">RESERVED</span>
                  <span className="text-violet-300 font-semibold">{cluster.reservedNodes} GPUs</span>
                </div>
                <div className="rounded-lg bg-[var(--bg-inset)] px-2.5 py-1.5 border border-[var(--border-subtle)]">
                  <span className="block text-[10px] text-[var(--text-tertiary)]">AVAILABLE</span>
                  <span className="text-emerald-300 font-semibold">{cluster.availableNodes} GPUs</span>
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Selected Node Inspector Strip */}
      {selectedNode && (
        <Card className="p-4 border-violet-400/35 bg-[var(--bg-elevated)]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 border border-violet-400/30 text-violet-300">
                <Cpu className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold font-mono-tabular text-[var(--text-primary)]">
                    {selectedNode.node.nodeCode}
                  </span>
                  <StatusBadge label={selectedNode.node.status} />
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  {selectedNode.clusterName} · {selectedNode.node.gpuModel} ({selectedNode.node.vramGb}GB VRAM)
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs font-mono-tabular">
              <span className="inline-flex items-center gap-1.5 text-cyan-300">
                <Zap className="h-3.5 w-3.5" />
                Load: {selectedNode.node.loadPct}%
              </span>
              <span className="inline-flex items-center gap-1.5 text-amber-300">
                <Thermometer className="h-3.5 w-3.5" />
                Temp: {selectedNode.node.tempC}°C
              </span>
              <span className="text-[var(--text-secondary)]">
                Job: {selectedNode.node.currentJobCode ?? "Idle Pool"}
              </span>
              <button
                type="button"
                onClick={() => setSelectedNode(null)}
                className="text-xs text-[var(--text-tertiary)] hover:text-white underline cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
