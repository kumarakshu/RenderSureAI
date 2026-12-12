"use client";

import React from "react";
import { PageHeading } from "@/components/ui/Card";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";

interface DemoCustomerRow {
  id: string;
  studio: string;
  type: string;
  currency: string;
  activeJobs: number;
  mtdSpend: string;
  slaRate: string;
  status: string;
}

const DEMO_CUSTOMERS: DemoCustomerRow[] = [
  { id: "c1", studio: "Nebula VFX Studio", type: "VFX", currency: "USD", activeJobs: 3, mtdSpend: "$3,142.80", slaRate: "100%", status: "HEALTHY" },
  { id: "c2", studio: "Krono ArchViz", type: "ARCHVIZ", currency: "EUR", activeJobs: 1, mtdSpend: "€1,890.00", slaRate: "100%", status: "HEALTHY" },
  { id: "c3", studio: "Atelier Motion Lab", type: "ANIMATION", currency: "USD", activeJobs: 0, mtdSpend: "$2,410.50", slaRate: "96.8%", status: "HEALTHY" },
];

export default function AdminCustomersPage() {
  const columns: DataTableColumn<DemoCustomerRow>[] = [
    { key: "studio", header: "Studio Company", render: (r) => <span className="font-semibold text-white">{r.studio}</span> },
    { key: "type", header: "Vertical", render: (r) => <span className="font-mono-tabular text-xs text-cyan-300">{r.type}</span> },
    { key: "curr", header: "Currency", render: (r) => <span className="font-mono-tabular text-xs">{r.currency}</span> },
    { key: "jobs", header: "Active Jobs", render: (r) => <span className="font-mono-tabular text-xs">{r.activeJobs}</span> },
    { key: "spend", header: "MTD Spend", align: "right", render: (r) => <span className="font-mono-tabular font-semibold">{r.mtdSpend}</span> },
    { key: "sla", header: "SLA", align: "right", render: (r) => <span className="font-mono-tabular text-emerald-300">{r.slaRate}</span> },
    { key: "status", header: "Account", render: (r) => <StatusBadge label={r.status} /> },
  ];

  return (
    <div className="space-y-6">
      <PageHeading
        title="Studio Customers"
        description="Tenant-isolated customer accounts, billing currencies, and SLA standing."
        badge={<DemoDataBadge />}
      />
      <DataTable columns={columns} rows={DEMO_CUSTOMERS} rowKey={(r) => r.id} />
    </div>
  );
}
