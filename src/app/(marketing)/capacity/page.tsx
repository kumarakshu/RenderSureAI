"use client";

import React, { useState } from "react";
import { SectionHeading } from "@/components/ui/Card";
import { Tabs } from "@/components/ui/Tabs";
import { MetricCard } from "@/components/ui/MetricCard";
import { GPUClusterVisualizer } from "@/components/gpu/GPUClusterVisualizer";
import { ClusterUtilizationChart } from "@/components/charts/RenderCharts";
import { DEMO_CLUSTERS } from "@/lib/demo/mock-data";
import { Activity, Cpu, Layers, ShieldCheck } from "lucide-react";

export default function CapacityPage() {
  const [regionFilter, setRegionFilter] = useState<string>("ALL");

  const filteredClusters =
    regionFilter === "ALL"
      ? DEMO_CLUSTERS
      : DEMO_CLUSTERS.filter((c) => c.region.toLowerCase().includes(regionFilter.toLowerCase()));

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 space-y-10">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <SectionHeading
          eyebrow="Simulated Global Infrastructure"
          title="Live GPU Capacity Explorer"
          description="Inspect node-level occupancy, reserved deadline windows, and available compute across simulated clusters."
        />
        <Tabs
          layoutId="capacity-region-tabs"
          value={regionFilter}
          onChange={setRegionFilter}
          options={[
            { id: "ALL", label: "All Regions" },
            { id: "us-east", label: "US-East" },
            { id: "eu-central", label: "EU-Central" },
            { id: "us-west", label: "US-West" },
          ]}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Total Simulated GPUs"
          numericValue={64}
          suffix=" GPUs"
          subtitle="Across 3 regional clusters (Demo)"
          icon={<Cpu className="h-4 w-4" />}
        />
        <MetricCard
          label="Active Render Nodes"
          numericValue={32}
          delta="50% Active"
          deltaTone="neutral"
          subtitle="Executing frame batches"
          icon={<Activity className="h-4 w-4" />}
        />
        <MetricCard
          label="Deadline Reserved"
          numericValue={13}
          delta="Locked"
          deltaTone="positive"
          subtitle="Zero overlap guaranteed"
          icon={<Layers className="h-4 w-4" />}
        />
        <MetricCard
          label="Available Headroom"
          numericValue={18}
          delta="Ready"
          deltaTone="positive"
          subtitle="Instant scheduling capacity"
          icon={<ShieldCheck className="h-4 w-4" />}
        />
      </div>

      <GPUClusterVisualizer clusters={filteredClusters} />

      <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="type-section-title text-white">Cluster Allocation Breakdown (Demo)</h3>
          <span className="text-xs text-[var(--text-tertiary)]">Simulated node distribution</span>
        </div>
        <ClusterUtilizationChart height={260} />
      </div>
    </div>
  );
}
