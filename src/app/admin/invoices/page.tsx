"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus, RefreshCw, ShieldAlert } from "lucide-react";
import { Card, PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState, LoadingSkeleton } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import {
  PrintableInvoiceModal,
  type PrintableInvoiceData,
} from "@/components/billing/PrintableInvoiceModal";
import { formatMoneyMinor, type SupportedCurrency } from "@/lib/utils/format";

interface AdminInvoiceRow extends PrintableInvoiceData {
  company: { id: string; name: string; defaultCurrency: SupportedCurrency };
}

export default function AdminInvoicesPage() {
  const { pushToast } = useToast();
  const [invoices, setInvoices] = useState<AdminInvoiceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [inspecting, setInspecting] = useState<PrintableInvoiceData | null>(null);
  const [settleTarget, setSettleTarget] = useState<AdminInvoiceRow | null>(null);
  const [settleAmountMinor, setSettleAmountMinor] = useState("");
  const [settleNotes, setSettleNotes] = useState("Offline demo bank/manual settlement");
  const [voidTarget, setVoidTarget] = useState<AdminInvoiceRow | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadInvoices = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/invoices", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setInvoices(json.invoices ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetch("/api/admin/invoices", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json) setInvoices(json.invoices ?? []);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleInspect = async (id: string) => {
    const res = await fetch(`/api/admin/invoices/${id}`, { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      setInspecting(json.invoice);
    }
  };

  const handleIssue = async (inv: AdminInvoiceRow) => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/invoices/${inv.id}/issue`, { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        pushToast({ tone: "error", title: "Failed to issue invoice", description: json?.error?.message });
      } else {
        pushToast({ tone: "success", title: `Issued ${inv.invoiceNumber}` });
        await loadInvoices();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const openSettleModal = (inv: AdminInvoiceRow) => {
    const remaining = Math.max(0, inv.totalMinor - (inv.amountPaidMinor ?? 0));
    setSettleTarget(inv);
    setSettleAmountMinor(String(remaining > 0 ? remaining : inv.totalMinor));
  };

  const handleSettle = async () => {
    if (!settleTarget) return;
    const parsedMinor = Number.parseInt(settleAmountMinor, 10);
    if (!Number.isFinite(parsedMinor) || parsedMinor <= 0) {
      pushToast({ tone: "error", title: "Enter a positive integer amount in minor units." });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/invoices/${settleTarget.id}/settle`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amountMinor: parsedMinor,
          currency: settleTarget.currency,
          notes: settleNotes,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast({ tone: "error", title: "Settlement rejected", description: json?.error?.message });
      } else {
        pushToast({
          tone: "success",
          title: `Offline settlement recorded for ${settleTarget.invoiceNumber}`,
          description: "OFFLINE DEMO MODE — NO REAL PAYMENT PROCESSED",
        });
        setSettleTarget(null);
        await loadInvoices();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleVoid = async () => {
    if (!voidTarget) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/invoices/${voidTarget.id}/void`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: voidReason }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast({ tone: "error", title: "Cannot void invoice", description: json?.error?.message });
      } else {
        pushToast({ tone: "warning", title: `Voided ${voidTarget.invoiceNumber}` });
        setVoidTarget(null);
        setVoidReason("");
        await loadInvoices();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const columns: DataTableColumn<AdminInvoiceRow>[] = [
    {
      key: "num",
      header: "Invoice #",
      render: (r) => (
        <span className="font-mono-tabular font-semibold text-white">{r.invoiceNumber}</span>
      ),
    },
    {
      key: "company",
      header: "Customer",
      render: (r) => <span className="text-xs text-[var(--text-primary)]">{r.company.name}</span>,
    },
    { key: "status", header: "Status", render: (r) => <StatusBadge label={r.status} /> },
    {
      key: "total",
      header: "Total",
      align: "right",
      render: (r) => (
        <span className="font-mono-tabular text-xs font-semibold text-white">
          {formatMoneyMinor(r.totalMinor, (r.currency || "USD") as SupportedCurrency)}
        </span>
      ),
    },
    {
      key: "paid",
      header: "Paid / Credit",
      align: "right",
      render: (r) => (
        <span className="font-mono-tabular text-xs text-emerald-300">
          {formatMoneyMinor(
            (r.amountPaidMinor ?? 0) + (r.slaCreditMinor ?? 0),
            (r.currency || "USD") as SupportedCurrency
          )}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Operations",
      align: "right",
      render: (r) => (
        <div className="flex items-center justify-end gap-1.5 flex-wrap">
          <Button size="sm" variant="ghost" onClick={() => void handleInspect(r.id)}>
            Print / View
          </Button>
          {r.status === "DRAFT" && (
            <Button
              size="sm"
              variant="secondary"
              disabled={submitting}
              onClick={() => void handleIssue(r)}
            >
              Issue
            </Button>
          )}
          {["OPEN", "OVERDUE"].includes(r.status) && (
            <>
              <Button size="sm" variant="primary" onClick={() => openSettleModal(r)}>
                Demo Settle
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  setVoidTarget(r);
                  setVoidReason("");
                }}
              >
                Void
              </Button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeading
        title="Admin Invoice Management"
        description="Issue draft invoices, record offline demo settlements, void unpaid drafts/open bills, and print statements."
        badge={<DemoDataBadge label="OFFLINE DEMO MODE · DB LIVE" />}
      />

      <Card className="p-3.5 border-amber-500/30 bg-amber-500/10 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-200">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-amber-300 shrink-0" />
          <span>
            <strong>OFFLINE DEMO MODE — NO REAL PAYMENT PROCESSED.</strong> Issued invoices become immutable once finalized.
          </span>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="ghost"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void loadInvoices()}
          >
            Refresh
          </Button>
        </div>
      </Card>

      {loading ? (
        <LoadingSkeleton lines={5} />
      ) : (
        <DataTable
          columns={columns}
          rows={invoices}
          rowKey={(r) => r.id}
          emptyState={
            <EmptyState
              title="No invoices recorded"
              description="Reconcile unbilled usage from Admin Usage Reconciliation to generate invoices."
              action={
                <Link href="/admin/usage">
                  <Button size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />}>
                    Go to Usage Reconciliation
                  </Button>
                </Link>
              }
            />
          }
        />
      )}

      <PrintableInvoiceModal
        invoice={inspecting}
        open={Boolean(inspecting)}
        onClose={() => setInspecting(null)}
      />

      {/* Offline Demo Settlement Modal */}
      <Modal
        open={Boolean(settleTarget)}
        onClose={() => setSettleTarget(null)}
        title={`Record Offline Demo Settlement · ${settleTarget?.invoiceNumber ?? ""}`}
        description="OFFLINE DEMO MODE — NO REAL PAYMENT PROCESSED"
        footer={
          <>
            <Button variant="secondary" onClick={() => setSettleTarget(null)}>
              Cancel
            </Button>
            <Button variant="primary" disabled={submitting} onClick={() => void handleSettle()}>
              {submitting ? "Recording..." : "Confirm Demo Settlement"}
            </Button>
          </>
        }
      >
        {settleTarget && (
          <div className="space-y-4 text-xs">
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-amber-200">
              Recording a local SQLite demo settlement for <strong>{settleTarget.company.name}</strong> in <strong>{settleTarget.currency}</strong>. Overpayments and currency mismatches are rejected server-side.
            </div>
            <div>
              <label className="block font-medium text-[var(--text-secondary)] mb-1">
                Settlement Amount (integer minor units, e.g. cents)
              </label>
              <input
                type="number"
                min={1}
                value={settleAmountMinor}
                onChange={(e) => setSettleAmountMinor(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)] px-3 py-2 font-mono text-sm text-white"
              />
            </div>
            <div>
              <label className="block font-medium text-[var(--text-secondary)] mb-1">
                Settlement Notes
              </label>
              <input
                type="text"
                value={settleNotes}
                onChange={(e) => setSettleNotes(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-white"
              />
            </div>
          </div>
        )}
      </Modal>

      {/* Void Invoice Modal */}
      <Modal
        open={Boolean(voidTarget)}
        onClose={() => setVoidTarget(null)}
        title={`Void Invoice · ${voidTarget?.invoiceNumber ?? ""}`}
        description="Provide an auditable operator reason to void this unpaid invoice."
        footer={
          <>
            <Button variant="secondary" onClick={() => setVoidTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={submitting || voidReason.trim().length < 3}
              onClick={() => void handleVoid()}
            >
              Void Invoice
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <label className="block font-medium text-[var(--text-secondary)]">Void Reason</label>
          <textarea
            rows={3}
            value={voidReason}
            onChange={(e) => setVoidReason(e.target.value)}
            placeholder="e.g., Duplicate reconciliation or studio requested correction..."
            className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)] p-3 text-sm text-white"
          />
        </div>
      </Modal>
    </div>
  );
}
