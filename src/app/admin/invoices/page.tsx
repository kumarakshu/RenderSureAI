"use client";

import React from "react";
import { PageHeading } from "@/components/ui/Card";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { DEMO_INVOICES } from "@/lib/demo/mock-data";
import { formatMoneyMinor } from "@/lib/utils/format";
import type { DemoInvoiceRecord } from "@/types/rendersure";

export default function AdminInvoicesPage() {
  const columns: DataTableColumn<DemoInvoiceRecord>[] = [
    { key: "num", header: "Invoice #", render: (r) => <span className="font-mono-tabular font-semibold text-white">{r.invoiceNumber}</span> },
    { key: "studio", header: "Studio", render: (r) => <span className="text-xs">{r.studioName}</span> },
    { key: "job", header: "Job", render: (r) => <span className="font-mono-tabular text-xs text-cyan-300">{r.jobCode}</span> },
    { key: "mode", header: "Mode", render: (r) => <span className="font-mono-tabular text-xs">{r.mode}</span> },
    { key: "total", header: "Settled", align: "right", render: (r) => <span className="font-mono-tabular font-bold">{formatMoneyMinor(r.totalMinor)}</span> },
    { key: "status", header: "Status", render: (r) => <StatusBadge label={r.status} /> },
  ];

  return (
    <div className="space-y-6">
      <PageHeading
        title="Platform Invoices"
        description="Global reconciled invoice ledger across all studios."
        badge={<DemoDataBadge />}
      />
      <DataTable columns={columns} rows={DEMO_INVOICES} rowKey={(r) => r.id} />
    </div>
  );
}
