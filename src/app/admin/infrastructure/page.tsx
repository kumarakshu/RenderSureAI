import React from "react";
import { PageHeading } from "@/components/ui/Card";
import { DemoDataBadge } from "@/components/ui/StatusBadge";
import { GPUClusterVisualizer } from "@/components/gpu/GPUClusterVisualizer";
import { ClusterUtilizationChart } from "@/components/charts/RenderCharts";
import { DEMO_CLUSTERS } from "@/lib/demo/mock-data";

export default function AdminInfrastructurePage() {
  return (
    <div className="space-y-6">
      <PageHeading
        title="GPU Infrastructure Telemetry"
        description="Inspect node-level occupancy, reserved capacity brackets, and cluster health."
        badge={<DemoDataBadge label="Simulated Hardware Matrix" />}
      />
      <GPUClusterVisualizer clusters={DEMO_CLUSTERS} />
      <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
        <h2 className="type-section-title text-white mb-4">Capacity Distribution</h2>
        <ClusterUtilizationChart height={280} />
      </div>
    </div>
  );
}
