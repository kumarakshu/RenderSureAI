"use client";

import React from "react";
import { PageHeading } from "@/components/ui/Card";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { DEMO_JOBS } from "@/lib/demo/mock-data";
import { formatMoneyMinor } from "@/lib/utils/format";
import type { DemoJob } from "@/types/rendersure";

export default function AdminJobsPage() {
  const columns: DataTableColumn<DemoJob>[] = [
    { key: "code", header: "Job Code", render: (r) => <span className="font-mono-tabular text-xs font-bold text-cyan-300">{r.jobCode}</span> },
    { key: "title", header: "Title", render: (r) => <span className="text-xs text-white">{r.title}</span> },
    { key: "studio", header: "Studio", render: (r) => <span className="text-xs text-[var(--text-secondary)]">{r.studioName}</span> },
    { key: "lane", header: "Lane", render: (r) => <StatusBadge label={r.lane} /> },
    { key: "status", header: "Status", render: (r) => <StatusBadge label={r.status} pulse={r.status === "RENDERING"} /> },
    { key: "sla", header: "SLA", render: (r) => <StatusBadge label={r.slaStatus} /> },
    { key: "quote", header: "Quoted", align: "right", render: (r) => <span className="font-mono-tabular text-xs">{formatMoneyMinor(r.quotedMinor)}</span> },
  ];

  return (
    <div className="space-y-6">
      <PageHeading
        title="All Tenant Jobs"
        description="Cross-studio rendering job explorer for operations troubleshooting."
        badge={<DemoDataBadge />}
      />
      <DataTable columns={columns} rows={DEMO_JOBS} rowKey={(r) => r.id} />
    </div>
  );
}
