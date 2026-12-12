"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, Play } from "lucide-react";
import { PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { Tabs } from "@/components/ui/Tabs";
import { EmptyState, LoadingSkeleton } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";

interface QueueRow {
  id: string;
  jobCode: string;
  title: string;
  lane: string;
  status: string;
  assignedClusterCode: string | null;
  queuePosition: number | null;
  priorityScore: number;
  promisedDeliveryAt: string | null;
  company: { name: string };
}

export default function AdminQueuePage() {
  const { pushToast } = useToast();
  const [queue, setQueue] = useState<QueueRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [lane, setLane] = useState("ALL");

  const loadQueue = async () => {
    const res = await fetch("/api/admin/rendering/queue", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setQueue(data.queue ?? []);
    }
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    fetch("/api/admin/rendering/queue", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.queue) setQueue(data.queue);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const triggerTick = async (jobId?: string, simulateFailure = false) => {
    const res = await fetch("/api/admin/rendering/tick", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobId, simulateFailure }),
    });
    const data = await res.json();
    if (res.ok) {
      pushToast({
        tone: simulateFailure ? "warning" : "success",
        title: simulateFailure ? "Simulated Fault Injected" : "Simulator Tick Executed",
        description: data.tick?.message ?? `Processed ${data.processedCount} job(s).`,
      });
      await loadQueue();
    }
  };

  const rows = queue.filter((j) => lane === "ALL" || j.lane === lane);

  const columns: DataTableColumn<QueueRow>[] = [
    {
      key: "pos",
      header: "#",
      render: (r) => (
        <span className="font-mono-tabular text-xs font-bold text-cyan-300">
          {r.queuePosition ?? "RUN"}
        </span>
      ),
    },
    {
      key: "code",
      header: "Job",
      render: (r) => (
        <div>
          <span className="font-mono-tabular text-xs font-bold text-white block">{r.jobCode}</span>
          <span className="text-xs text-[var(--text-secondary)]">
            {r.title} · {r.company.name}
          </span>
        </div>
      ),
    },
    { key: "lane", header: "Lane", render: (r) => <StatusBadge label={r.lane} /> },
    {
      key: "cluster",
      header: "Cluster",
      render: (r) => (
        <span className="font-mono-tabular text-xs text-cyan-300">
          {r.assignedClusterCode ?? "Pending"}
        </span>
      ),
    },
    {
      key: "score",
      header: "Priority",
      align: "right",
      render: (r) => <span className="font-mono-tabular text-xs">{r.priorityScore}</span>,
    },
    { key: "status", header: "State", render: (r) => <StatusBadge label={r.status} pulse={r.status === "RENDERING"} /> },
    {
      key: "actions",
      header: "Simulator",
      align: "right",
      render: (r) => (
        <div className="flex justify-end gap-1.5">
          <Button size="sm" variant="secondary" onClick={() => triggerTick(r.id, false)}>
            Tick
          </Button>
          <Button
            size="sm"
            variant="danger"
            leftIcon={<AlertTriangle className="h-3 w-3" />}
            onClick={() => triggerTick(r.id, true)}
          >
            Fail
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeading
        title="Global Job Queue"
        description="Anti-starvation priority scheduling across RUSH, PRIORITY, and STANDARD lanes."
        badge={<DemoDataBadge label="LOCAL SIMULATION · DB LIVE" />}
        actions={
          <Button size="sm" leftIcon={<Play className="h-3.5 w-3.5" />} onClick={() => triggerTick()}>
            Run Queue Tick
          </Button>
        }
      />

      <Tabs
        layoutId="admin-queue-lane"
        value={lane}
        onChange={setLane}
        options={[
          { id: "ALL", label: "All Active/Queued" },
          { id: "RUSH", label: "RUSH" },
          { id: "PRIORITY", label: "PRIORITY" },
          { id: "STANDARD", label: "STANDARD" },
        ]}
      />

      {loading ? (
        <LoadingSkeleton lines={5} />
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(r) => r.id}
          emptyState={
            <EmptyState
              title="Queue is empty"
              description="No rendering jobs are currently queued or executing in the local simulator."
            />
          }
        />
      )}
    </div>
  );
}
