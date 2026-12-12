"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState, LoadingSkeleton } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { formatMoneyMinor, type SupportedCurrency } from "@/lib/utils/format";

interface AdminCompensationRow {
  id: string;
  status: string;
  creditPctApplied: number;
  amountMinor: number;
  currency: SupportedCurrency;
  rejectionReason?: string | null;
  company: { name: string };
  invoice?: { invoiceNumber: string } | null;
  slaCase?: {
    delayMinutes: number;
    job?: { jobCode: string } | null;
  } | null;
}

export default function AdminCompensationPage() {
  const { pushToast } = useToast();
  const [items, setItems] = useState<AdminCompensationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<AdminCompensationRow | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const loadData = useCallback(async () => {
    const res = await fetch("/api/admin/compensation", { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      setItems(json.compensations ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetch("/api/admin/compensation", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json) setItems(json.compensations ?? []);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleAction = async (id: string, action: "approve" | "apply", successTitle: string) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/compensation/${id}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: action === "approve" ? JSON.stringify({}) : undefined,
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast({ tone: "error", title: json?.error?.message ?? "Action rejected" });
      } else {
        pushToast({ tone: "success", title: successTitle });
        await loadData();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async () => {
    if (!rejectTarget) return;
    setBusyId(rejectTarget.id);
    try {
      const res = await fetch(`/api/admin/compensation/${rejectTarget.id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: rejectReason }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast({ tone: "error", title: json?.error?.message ?? "Rejection failed" });
      } else {
        pushToast({ tone: "warning", title: "Compensation rejected" });
        setRejectTarget(null);
        setRejectReason("");
        await loadData();
      }
    } finally {
      setBusyId(null);
    }
  };

  const columns: DataTableColumn<AdminCompensationRow>[] = [
    {
      key: "job",
      header: "Customer / Job",
      render: (c) => (
        <div>
          <span className="font-medium text-[var(--text-primary)] block">{c.company.name}</span>
          <span className="font-mono-tabular text-[11px] text-[var(--text-tertiary)]">
            {c.slaCase?.job?.jobCode ?? "SLA"} · {c.slaCase?.delayMinutes ?? 0}m delay
          </span>
        </div>
      ),
    },
    { key: "status", header: "Status", render: (c) => <StatusBadge label={c.status} /> },
    {
      key: "amount",
      header: "Demo Credit",
      align: "right",
      render: (c) => (
        <span className="font-mono-tabular font-semibold text-[var(--status-healthy)]">
          {formatMoneyMinor(c.amountMinor, c.currency)} ({c.creditPctApplied}%)
        </span>
      ),
    },
    {
      key: "invoice",
      header: "Invoice",
      render: (c) => (
        <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
          {c.invoice?.invoiceNumber ?? "—"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Action",
      align: "right",
      render: (c) => (
        <div className="flex items-center justify-end gap-1.5">
          {c.status === "PENDING_REVIEW" && (
            <>
              <Button
                size="sm"
                variant="primary"
                disabled={busyId === c.id}
                onClick={() => void handleAction(c.id, "approve", "Approved")}
              >
                Approve
              </Button>
              <Button
                size="sm"
                variant="danger"
                disabled={busyId === c.id}
                onClick={() => {
                  setRejectTarget(c);
                  setRejectReason("");
                }}
              >
                Reject
              </Button>
            </>
          )}
          {c.status === "APPROVED" && (
            <Button
              size="sm"
              variant="primary"
              disabled={busyId === c.id}
              onClick={() => void handleAction(c.id, "apply", "Applied offline demo credit")}
            >
              Apply Credit
            </Button>
          )}
          {["APPLIED", "REJECTED", "CANCELLED"].includes(c.status) && (
            <span className="text-xs text-[var(--text-tertiary)]">Finalized</span>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeading
        title="Compensation"
        actions={
          <Button
            size="sm"
            variant="ghost"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void loadData()}
          >
            Refresh
          </Button>
        }
      />

      {loading ? (
        <LoadingSkeleton lines={5} />
      ) : (
        <DataTable
          columns={columns}
          rows={items}
          rowKey={(c) => c.id}
          emptyState={
            <EmptyState
              title="No compensation requests"
              description="Verified SLA breaches appear here for operator review."
            />
          }
        />
      )}

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Reject Compensation"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejectTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={Boolean(busyId) || rejectReason.trim().length < 3}
              onClick={() => void handleReject()}
            >
              Confirm Reject
            </Button>
          </>
        }
      >
        <textarea
          rows={3}
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          placeholder="Rejection reason..."
          className="w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-solid)] p-3 text-sm text-[var(--text-primary)]"
        />
      </Modal>
    </div>
  );
}
