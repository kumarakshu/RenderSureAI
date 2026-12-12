"use client";

import React, { useState } from "react";
import { PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { Modal } from "@/components/ui/Modal";
import { DEMO_INVOICES } from "@/lib/demo/mock-data";
import { formatMoneyMinor } from "@/lib/utils/format";
import type { DemoInvoiceRecord } from "@/types/rendersure";

export default function DashboardInvoicesPage() {
  const [selected, setSelected] = useState<DemoInvoiceRecord | null>(null);

  const columns: DataTableColumn<DemoInvoiceRecord>[] = [
    {
      key: "num",
      header: "Invoice #",
      render: (r) => <span className="font-mono-tabular font-semibold text-white">{r.invoiceNumber}</span>,
    },
    {
      key: "job",
      header: "Job Code",
      render: (r) => <span className="font-mono-tabular text-xs text-cyan-300">{r.jobCode}</span>,
    },
    {
      key: "quoted",
      header: "Quoted",
      align: "right",
      render: (r) => <span className="font-mono-tabular text-xs">{formatMoneyMinor(r.quotedMinor)}</span>,
    },
    {
      key: "adj",
      header: "Usage / SLA Adj.",
      align: "right",
      render: (r) => {
        const netAdj = r.adjustmentMinor - r.slaCreditMinor;
        return (
          <span className="font-mono-tabular text-xs text-emerald-300">
            {formatMoneyMinor(netAdj, "USD", true)}
          </span>
        );
      },
    },
    {
      key: "total",
      header: "Final Total",
      align: "right",
      render: (r) => <span className="font-mono-tabular font-bold text-white">{formatMoneyMinor(r.totalMinor)}</span>,
    },
    { key: "status", header: "Status", render: (r) => <StatusBadge label={r.status} /> },
    {
      key: "action",
      header: "",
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
        title="Invoices & Reconciliation"
        description="Itemized invoices reconciling quoted capacity locks against metered GPU-minutes and SLA credits."
        badge={<DemoDataBadge />}
      />

      <DataTable columns={columns} rows={DEMO_INVOICES} rowKey={(r) => r.id} />

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={`Invoice ${selected?.invoiceNumber ?? ""}`}
        description={`Job ${selected?.jobCode ?? ""} · Mode: ${selected?.mode ?? ""}`}
        footer={
          <Button variant="secondary" onClick={() => setSelected(null)}>
            Close
          </Button>
        }
      >
        {selected && (
          <div className="space-y-2.5 text-sm font-mono-tabular">
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Quoted Reservation</span>
              <span>{formatMoneyMinor(selected.quotedMinor)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Metered Usage</span>
              <span>{formatMoneyMinor(selected.actualUsageMinor)}</span>
            </div>
            <div className="flex justify-between text-emerald-300">
              <span>Usage Adjustment</span>
              <span>{formatMoneyMinor(selected.adjustmentMinor, "USD", true)}</span>
            </div>
            <div className="flex justify-between text-violet-300">
              <span>SLA Credit Applied</span>
              <span>{formatMoneyMinor(-selected.slaCreditMinor, "USD", true)}</span>
            </div>
            <div className="flex justify-between pt-3 border-t border-[var(--border-subtle)] text-base font-bold text-white">
              <span>Reconciled Total</span>
              <span>{formatMoneyMinor(selected.totalMinor)}</span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
