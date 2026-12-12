"use client";

import React, { useEffect, useState } from "react";
import { Camera } from "lucide-react";
import { PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DemoDataBadge } from "@/components/ui/StatusBadge";
import { GPUClusterVisualizer } from "@/components/gpu/GPUClusterVisualizer";
import { LoadingSkeleton } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import type { DemoGpuCluster } from "@/types/rendersure";

export default function AdminInfrastructurePage() {
  const { pushToast } = useToast();
  const [clusters, setClusters] = useState<DemoGpuCluster[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/infrastructure/clusters", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.clusters) {
          setClusters(
            data.clusters.map((c: Record<string, unknown>) => ({
              id: String(c.id),
              code: String(c.code),
              name: String(c.name),
              region: String(c.region),
              gpuModel: String(c.gpuModel),
              vramGbPerNode: Number(c.vramGbPerNode),
              totalNodes: Number(c.totalNodes),
              availableNodes: Number(c.availableNodes),
              activeNodes: Number(c.activeNodes),
              reservedNodes: Number(c.reservedNodes),
              utilizationPct: Number(c.utilizationPct),
              speedMultiplier: Number(c.speedMultiplier),
              healthStatus: c.healthStatus as DemoGpuCluster["healthStatus"],
              supportedLanes: (c.supportedLanesList as DemoGpuCluster["supportedLanes"]) ?? ["STANDARD"],
              nodes: ((c.resources as Array<Record<string, unknown>>) ?? []).map((r) => ({
                id: String(r.id),
                nodeCode: String(r.nodeCode),
                gpuModel: String(c.gpuModel),
                vramGb: Number(r.vramGb),
                status: r.status as DemoGpuCluster["nodes"][number]["status"],
                loadPct: Number(r.simulatedLoadPct ?? 0),
                tempC: Number(r.simulatedTempC ?? 38),
                currentJobCode: r.currentJobId ? String(r.currentJobId) : undefined,
              })),
            }))
          );
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const captureSnapshot = async () => {
    const res = await fetch("/api/admin/infrastructure/capacity", { method: "POST" });
    if (res.ok) {
      pushToast({
        tone: "success",
        title: "Capacity Snapshot Recorded",
        description: "Saved GPUCapacitySnapshot rows to SQLite.",
      });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeading
        title="GPU Infrastructure Telemetry"
        description="Live simulated cluster nodes, active reservations, and hardware health states from SQLite."
        badge={<DemoDataBadge label="SIMULATED GPU · DB LIVE" />}
        actions={
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<Camera className="h-4 w-4" />}
            onClick={captureSnapshot}
          >
            Capture Snapshot
          </Button>
        }
      />
      {loading ? <LoadingSkeleton lines={6} /> : <GPUClusterVisualizer clusters={clusters} />}
    </div>
  );
}
