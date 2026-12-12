"use client";

import React, { useState } from "react";
import { Play } from "lucide-react";
import { PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { Tabs } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { DEMO_JOBS } from "@/lib/demo/mock-data";
import type { DemoJob } from "@/types/rendersure";

export default function AdminQueuePage() {
  const { pushToast } = useToast();
  const [lane, setLane] = useState("ALL");

  const rows = DEMO_JOBS.filter(
    (j) =>
      ["RENDERING", "SCHEDULED", "QUEUED"].includes(j.status) &&
      (lane === "ALL" || j.lane === lane)
  );

  const columns: DataTableColumn<DemoJob>[] = [
    {
      key: "code",
      header: "Job",
      render: (r) => (
        <div>
          <span className="font-mono-tabular text-xs font-bold text-white block">{r.jobCode}</span>
          <span className="text-xs text-[var(--text-secondary)]">{r.title}</span>
        </div>
      ),
    },
    { key: "studio", header: "Studio", render: (r) => <span className="text-xs">{r.studioName}</span> },
    { key: "lane", header: "Lane", render: (r) => <StatusBadge label={r.lane} /> },
    { key: "cluster", header: "Cluster", render: (r) => <span className="font-mono-tabular text-xs text-cyan-300">{r.clusterCode}</span> },
    { key: "eta", header: "Promised / ETA", render: (r) => <span className="font-mono-tabular text-xs">{r.projectedEtaLabel}</span> },
    { key: "status", header: "State", render: (r) => <StatusBadge label={r.status} pulse={r.status === "RENDERING"} /> },
  ];

  return (
    <div className="space-y-6">
      <PageHeading
        title="Global Job Queue"
        description="Lane-ordered execution queue across RUSH, PRIORITY, and STANDARD pools."
        badge={<DemoDataBadge />}
        actions={
          <Button
            size="sm"
            leftIcon={<Play className="h-3.5 w-3.5" />}
            onClick={() =>
              pushToast({
                tone: "info",
                title: "Simulator Tick Preview",
                description: "LocalRenderSimulator worker connects in Phase 4.",
              })
            }
          >
            Simulate Tick
          </Button>
        }
      />

      <Tabs
        layoutId="admin-queue-lane"
        value={lane}
        onChange={setLane}
        options={[
          { id: "ALL", label: "All Queued/Active" },
          { id: "RUSH", label: "RUSH" },
          { id: "PRIORITY", label: "PRIORITY" },
          { id: "STANDARD", label: "STANDARD" },
        ]}
      />

      <DataTable columns={columns} rows={rows} rowKey={(r) => r.id} />
    </div>
  );
}
