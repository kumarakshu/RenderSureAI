"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { SearchInput } from "@/components/ui/SearchInput";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, LoadingSkeleton } from "@/components/ui/EmptyState";

interface AdminAuditLogRow {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  metadataJson: string;
  createdAt: string;
  actor?: {
    fullName: string;
    role: string;
  } | null;
}

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<AdminAuditLogRow[]>([]);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<AdminAuditLogRow | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshLogs = useCallback(async (q = query) => {
    const qs = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : "";
    const res = await fetch(`/api/admin/audit-logs${qs}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setLogs(data.logs ?? []);
    }
    setLoading(false);
  }, [query]);

  useEffect(() => {
    fetch("/api/admin/audit-logs", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.logs) setLogs(data.logs);
      })
      .finally(() => setLoading(false));
  }, []);

  const columns: DataTableColumn<AdminAuditLogRow>[] = [
    {
      key: "action",
      header: "Event",
      render: (r) => <StatusBadge label={r.action} tone="reserved" />,
    },
    {
      key: "actor",
      header: "Actor",
      render: (r) => (
        <span className="text-xs text-[var(--text-primary)]">
          {r.actor ? `${r.actor.fullName} · ${r.actor.role}` : "System"}
        </span>
      ),
    },
    {
      key: "entity",
      header: "Target",
      render: (r) => (
        <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
          {r.entityType} ({r.entityId.slice(0, 12)})
        </span>
      ),
    },
    {
      key: "time",
      header: "Time",
      render: (r) => (
        <span className="font-mono-tabular text-xs text-[var(--text-tertiary)]">
          {new Date(r.createdAt).toLocaleString()}
        </span>
      ),
    },
    {
      key: "detail",
      header: "Details",
      align: "right",
      render: (r) => (
        <Button size="sm" variant="ghost" onClick={() => setSelected(r)}>
          Inspect
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeading
        title="Audit Logs"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={query}
              onChange={(val) => {
                setQuery(val);
                void refreshLogs(val);
              }}
              placeholder="Search events..."
              className="w-56"
            />
            <Button
              size="sm"
              variant="ghost"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void refreshLogs(query)}
            >
              Refresh
            </Button>
          </div>
        }
      />

      {loading ? (
        <LoadingSkeleton lines={6} />
      ) : (
        <DataTable
          columns={columns}
          rows={logs}
          rowKey={(r) => r.id}
          emptyState={<EmptyState title="No events found" description="Clear search query." />}
        />
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.action ?? "Audit Detail"}
        footer={
          <Button variant="secondary" onClick={() => setSelected(null)}>
            Close
          </Button>
        }
      >
        {selected && (
          <div className="space-y-3 text-xs">
            <div className="flex justify-between text-[var(--text-secondary)]">
              <span>Entity</span>
              <span className="font-mono-tabular text-[var(--text-primary)]">
                {selected.entityType} · {selected.entityId}
              </span>
            </div>
            <pre className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 font-mono-tabular text-[11px] overflow-x-auto text-[var(--text-primary)]">
              {(() => {
                try {
                  return JSON.stringify(JSON.parse(selected.metadataJson), null, 2);
                } catch {
                  return selected.metadataJson;
                }
              })()}
            </pre>
          </div>
        )}
      </Modal>
    </div>
  );
}
