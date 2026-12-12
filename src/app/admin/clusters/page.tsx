"use client";

import React, { useEffect, useState } from "react";
import { Card, PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { ProgressBar } from "@/components/ui/MetricCard";
import { LoadingSkeleton } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import type { ClusterHealth } from "@/types/rendersure";

interface AdminClusterRow {
  id: string;
  code: string;
  name: string;
  region: string;
  gpuModel: string;
  speedMultiplier: number;
  supportedLanesList: string[];
  utilizationPct: number;
  healthStatus: ClusterHealth;
}

export default function AdminClustersPage() {
  const { pushToast } = useToast();
  const [clusters, setClusters] = useState<AdminClusterRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/infrastructure/clusters", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.clusters) setClusters(data.clusters);
      })
      .finally(() => setLoading(false));
  }, []);

  const toggleHealth = async (cluster: AdminClusterRow) => {
    const next: ClusterHealth =
      cluster.healthStatus === "HEALTHY" ? "DEGRADED" : "HEALTHY";
    const res = await fetch("/api/admin/infrastructure/clusters", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clusterId: cluster.id, healthStatus: next }),
    });
    if (res.ok) {
      setClusters((prev) =>
        prev.map((c) => (c.id === cluster.id ? { ...c, healthStatus: next } : c))
      );
      pushToast({
        tone: next === "HEALTHY" ? "success" : "warning",
        title: `${cluster.code} updated to ${next}`,
        description: "Persisted to SQLite & recorded in AuditLog.",
      });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeading
        title="GPU Clusters"
        description="Manage simulated cluster health states, speed profiles, and lane assignments."
        badge={<DemoDataBadge label="SIMULATED GPU · DB LIVE" />}
      />

      {loading ? (
        <LoadingSkeleton lines={5} />
      ) : (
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

              <ProgressBar value={c.utilizationPct} label="Simulated Utilization" showPercent />

              <div className="text-xs font-mono-tabular space-y-1 text-[var(--text-secondary)]">
                <div className="flex justify-between">
                  <span>Speed Multiplier</span>
                  <span className="text-white">{c.speedMultiplier}x</span>
                </div>
                <div className="flex justify-between">
                  <span>Supported Lanes</span>
                  <span className="text-cyan-300">{c.supportedLanesList.join(", ")}</span>
                </div>
              </div>

              <Button
                size="sm"
                variant="secondary"
                className="w-full"
                onClick={() => toggleHealth(c)}
              >
                Toggle HEALTHY / DEGRADED
              </Button>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
