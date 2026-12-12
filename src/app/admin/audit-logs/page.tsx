"use client";

import React, { useState } from "react";
import { PageHeading } from "@/components/ui/Card";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { SearchInput } from "@/components/ui/SearchInput";
import { DEMO_AUDIT_LOGS } from "@/lib/demo/mock-data";
import type { DemoAuditLog } from "@/types/rendersure";

export default function AdminAuditLogsPage() {
  const [query, setQuery] = useState("");
  const rows = DEMO_AUDIT_LOGS.filter(
    (l) =>
      !query.trim() ||
      l.action.toLowerCase().includes(query.toLowerCase()) ||
      l.summary.toLowerCase().includes(query.toLowerCase())
  );

  const columns: DataTableColumn<DemoAuditLog>[] = [
    { key: "action", header: "Action", render: (r) => <StatusBadge label={r.action} tone="reserved" /> },
    { key: "actor", header: "Actor", render: (r) => <span className="text-xs text-white">{r.actor} ({r.role})</span> },
    { key: "entity", header: "Entity", render: (r) => <span className="font-mono-tabular text-xs text-cyan-300">{r.entity}</span> },
    { key: "summary", header: "Details", render: (r) => <span className="text-xs text-[var(--text-secondary)]">{r.summary}</span> },
    { key: "time", header: "Time", align: "right", render: (r) => <span className="font-mono-tabular text-xs text-[var(--text-tertiary)]">{r.timestampLabel}</span> },
  ];

  return (
    <div className="space-y-6">
      <PageHeading
        title="Immutable Audit Logs"
        description="Security, financial, scheduling, and SLA verification event trail."
        badge={<DemoDataBadge />}
        actions={
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Filter audit actions..."
            className="w-64"
          />
        }
      />
      <DataTable columns={columns} rows={rows} rowKey={(r) => r.id} />
    </div>
  );
}
