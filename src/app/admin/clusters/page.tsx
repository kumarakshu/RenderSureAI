"use client";

import React, { useEffect, useState } from "react";
import { PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ProgressBar } from "@/components/ui/MetricCard";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, LoadingSkeleton } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import type { ClusterHealth } from "@/types/rendersure";

interface AdminClusterRow {
  id: string;
  code: string;
  name: string;
  region: string;
  gpuModel: string;
  totalNodes?: number;
  availableNodes?: number;
  speedMultiplier: number;
  supportedLanesList: string[];
  utilizationPct: number;
  healthStatus: ClusterHealth;
}

export default function AdminClustersPage() {
  const { pushToast } = useToast();
  const [clusters, setClusters] = useState<AdminClusterRow[]>([]);
  const [inspecting, setInspecting] = useState<AdminClusterRow | null>(null);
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
      if (inspecting?.id === cluster.id) {
        setInspecting({ ...inspecting, healthStatus: next });
      }
      pushToast({
        tone: next === "HEALTHY" ? "success" : "warning",
        title: `${cluster.code}: ${next}`,
      });
    }
  };

  const columns: DataTableColumn<AdminClusterRow>[] = [
    {
      key: "name",
      header: "Cluster",
      render: (c) => (
        <div>
          <span className="font-medium text-[var(--text-primary)] block">{c.name}</span>
          <span className="font-mono-tabular text-[11px] text-[var(--text-tertiary)]">
            {c.code}
          </span>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (c) => <StatusBadge label={c.healthStatus} pulse={c.healthStatus === "HEALTHY"} />,
    },
    {
      key: "capacity",
      header: "Capacity",
      render: (c) => (
        <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
          {c.availableNodes ?? "—"}/{c.totalNodes ?? "—"} GPUs
        </span>
      ),
    },
    {
      key: "util",
      header: "Utilization",
      render: (c) => (
        <div className="w-28 flex items-center gap-2">
          <ProgressBar value={c.utilizationPct} tone="violet" />
          <span className="font-mono-tabular text-xs">{c.utilizationPct}%</span>
        </div>
      ),
    },
    {
      key: "action",
      header: "Action",
      align: "right",
      render: (c) => (
        <div className="flex items-center justify-end gap-2">
          <Button size="sm" variant="ghost" onClick={() => setInspecting(c)}>
            Details
          </Button>
          <Button size="sm" variant="secondary" onClick={() => void toggleHealth(c)}>
            {c.healthStatus === "HEALTHY" ? "Set Degraded" : "Restore"}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeading title="GPU Clusters" />

      {loading ? (
        <LoadingSkeleton lines={5} />
      ) : (
        <DataTable
          columns={columns}
          rows={clusters}
          rowKey={(c) => c.id}
          emptyState={<EmptyState title="No clusters found" description="Seed simulated clusters." />}
        />
      )}

      <Modal
        open={Boolean(inspecting)}
        onClose={() => setInspecting(null)}
        title={inspecting?.name ?? "Cluster Details"}
        footer={
          <Button variant="secondary" onClick={() => setInspecting(null)}>
            Close
          </Button>
        }
      >
        {inspecting && (
          <div className="space-y-3 text-xs">
            <div className="flex justify-between py-2 border-b border-[var(--border-subtle)]">
              <span className="text-[var(--text-secondary)]">Region</span>
              <span className="font-mono-tabular text-[var(--text-primary)]">{inspecting.region}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-[var(--border-subtle)]">
              <span className="text-[var(--text-secondary)]">GPU Profile (Simulated)</span>
              <span className="font-mono-tabular text-[var(--text-primary)]">{inspecting.gpuModel}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-[var(--border-subtle)]">
              <span className="text-[var(--text-secondary)]">Speed Multiplier</span>
              <span className="font-mono-tabular text-[var(--text-primary)]">{inspecting.speedMultiplier}x</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-[var(--text-secondary)]">Supported Lanes</span>
              <span className="font-mono-tabular text-[var(--accent-violet)]">
                {inspecting.supportedLanesList.join(", ")}
              </span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
