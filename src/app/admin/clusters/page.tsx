"use client";

import React, { useState } from "react";
import { Card, PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { ProgressBar } from "@/components/ui/MetricCard";
import { useToast } from "@/components/ui/Toast";
import { DEMO_CLUSTERS } from "@/lib/demo/mock-data";
import type { ClusterHealth } from "@/types/rendersure";

export default function AdminClustersPage() {
  const { pushToast } = useToast();
  const [clusters, setClusters] = useState(DEMO_CLUSTERS);

  const toggleHealth = (id: string) => {
    setClusters((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const next: ClusterHealth = c.healthStatus === "HEALTHY" ? "DEGRADED" : "HEALTHY";
        pushToast({
          tone: next === "HEALTHY" ? "success" : "warning",
          title: `${c.code} set to ${next} (Preview)`,
          description: "Live cluster state mutations connect to Prisma in Phase 4.",
        });
        return { ...c, healthStatus: next };
      })
    );
  };

  return (
    <div className="space-y-6">
      <PageHeading
        title="GPU Clusters"
        description="Simulate cluster health transitions, speed multipliers, and lane assignments."
        badge={<DemoDataBadge label="Interactive Preview" />}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {clusters.map((c) => (
          <Card key={c.id} className="p-6 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-white">{c.name}</h3>
                <p className="text-xs text-[var(--text-tertiary)]">
                  {c.region} · {c.gpuModel}
                </p>
              </div>
              <StatusBadge label={c.healthStatus} pulse={c.healthStatus === "HEALTHY"} />
            </div>

            <ProgressBar value={c.utilizationPct} label="Utilization" showPercent />

            <div className="text-xs font-mono-tabular space-y-1 text-[var(--text-secondary)]">
              <div className="flex justify-between">
                <span>Speed Multiplier</span>
                <span className="text-white">{c.speedMultiplier}x</span>
              </div>
              <div className="flex justify-between">
                <span>Supported Lanes</span>
                <span className="text-cyan-300">{c.supportedLanes.join(", ")}</span>
              </div>
            </div>

            <Button size="sm" variant="secondary" className="w-full" onClick={() => toggleHealth(c.id)}>
              Toggle Health State (Preview)
            </Button>
          </Card>
        ))}
      </div>
    </div>
  );
}
