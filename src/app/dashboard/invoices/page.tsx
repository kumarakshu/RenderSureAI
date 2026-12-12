"use client";

import React, { useEffect, useState } from "react";
import { CreditCard, ExternalLink, RefreshCw } from "lucide-react";
import { Card, PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState, LoadingSkeleton } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import {
  PrintableInvoiceModal,
  type PrintableInvoiceData,
} from "@/components/billing/PrintableInvoiceModal";
import { formatMoneyMinor, type SupportedCurrency } from "@/lib/utils/format";

interface PaymentCapability {
  mode: "STRIPE_TEST_MODE" | "OFFLINE_DEMO_MODE";
  stripeCheckoutEnabled: boolean;
  banner: string;
}

interface InvoicePaymentRow {
  id: string;
  mode: string;
  providerSessionId: string;
  checkoutUrl?: string | null;
  status: string;
  amountMinor: number;
  currency: SupportedCurrency;
  failureReason?: string | null;
  createdAt: string;
}

interface CustomerInvoiceRow extends PrintableInvoiceData {
  payments?: InvoicePaymentRow[];
}

export default function DashboardInvoicesPage() {
  const { pushToast } = useToast();
  const [invoices, setInvoices] = useState<CustomerInvoiceRow[]>([]);
  const [capability, setCapability] = useState<PaymentCapability | null>(null);
  const [selected, setSelected] = useState<PrintableInvoiceData | null>(null);
  const [paymentModalData, setPaymentModalData] = useState<{
    invoice: {
      id: string;
      invoiceNumber: string;
      status: string;
      currency: SupportedCurrency;
      totalMinor: number;
      amountPaidMinor: number;
      remainingMinor: number;
    };
    payments: InvoicePaymentRow[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkoutBusyId, setCheckoutBusyId] = useState<string | null>(null);
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);

  const refreshData = async () => {
    const [invRes, modeRes] = await Promise.all([
      fetch("/api/billing/invoices", { cache: "no-store" }),
      fetch("/api/billing/mode", { cache: "no-store" }),
    ]);
    if (invRes.ok) {
      const d = await invRes.json();
      setInvoices(d.invoices ?? []);
    }
    if (modeRes.ok) {
      const m = await modeRes.json();
      setCapability(m.capability ?? null);
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const checkoutParam = params.get("checkout");

    Promise.all([
      fetch("/api/billing/invoices", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/billing/mode", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([invJson, modeJson]) => {
        if (invJson) setInvoices(invJson.invoices ?? []);
        if (modeJson) setCapability(modeJson.capability ?? null);
        if (checkoutParam === "success") {
          setCheckoutNotice("Checkout submitted — awaiting verified webhook confirmation.");
        } else if (checkoutParam === "cancelled") {
          setCheckoutNotice("Checkout cancelled — balance unchanged.");
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const inspectInvoice = async (id: string) => {
    const res = await fetch(`/api/billing/invoices/${id}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setSelected(data.invoice);
    }
  };

  const inspectInvoicePayments = async (id: string) => {
    const res = await fetch(`/api/billing/invoices/${id}/payments`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setPaymentModalData({ invoice: data.invoice, payments: data.payments ?? [] });
    }
  };

  const handlePayNow = async (inv: CustomerInvoiceRow) => {
    if (!capability?.stripeCheckoutEnabled) return;
    setCheckoutBusyId(inv.id);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoiceId: inv.id }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast({
          tone: "error",
          title: "Checkout failed",
          description: json?.error?.message,
        });
        return;
      }
      if (json.checkoutUrl) {
        window.location.assign(json.checkoutUrl);
      }
    } finally {
      setCheckoutBusyId(null);
    }
  };

  const outstandingMinor = invoices
    .filter((i) => ["OPEN", "OVERDUE"].includes(i.status))
    .reduce((s, i) => s + Math.max(0, i.totalMinor - (i.amountPaidMinor ?? 0)), 0);

  const isStripeReady = Boolean(capability?.stripeCheckoutEnabled);

  const columns: DataTableColumn<CustomerInvoiceRow>[] = [
    {
      key: "num",
      header: "Invoice",
      render: (r) => (
        <span className="font-mono-tabular font-medium text-[var(--text-primary)]">
          {r.invoiceNumber}
        </span>
      ),
    },
    {
      key: "due",
      header: "Due Date",
      render: (r) => (
        <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
          {r.dueAt ? new Date(r.dueAt).toLocaleDateString() : "—"}
        </span>
      ),
    },
    {
      key: "total",
      header: "Amount",
      align: "right",
      render: (r) => (
        <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
          {formatMoneyMinor(r.totalMinor, (r.currency || "USD") as SupportedCurrency)}
        </span>
      ),
    },
    { key: "status", header: "Status", render: (r) => <StatusBadge label={r.status} /> },
    {
      key: "action",
      header: "Action",
      align: "right",
      render: (r) => {
        const remaining = Math.max(0, r.totalMinor - (r.amountPaidMinor ?? 0));
        const eligible = ["OPEN", "OVERDUE"].includes(r.status) && remaining > 0;
        return (
          <div className="flex items-center justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => void inspectInvoice(r.id)}>
              View invoice
            </Button>
            <Button size="sm" variant="secondary" onClick={() => void inspectInvoicePayments(r.id)}>
              Status
            </Button>
            {eligible && isStripeReady && (
              <Button
                size="sm"
                variant="primary"
                leftIcon={<CreditCard className="h-3.5 w-3.5" />}
                disabled={checkoutBusyId === r.id}
                onClick={() => void handlePayNow(r)}
              >
                {checkoutBusyId === r.id ? "..." : "Pay Now"}
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeading
        title="Invoices"
        badge={
          <StatusBadge
            label={isStripeReady ? "STRIPE TEST MODE" : "OFFLINE DEMO MODE"}
          />
        }
        actions={
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono-tabular text-[var(--text-secondary)]">
              Outstanding: <strong className="text-[var(--text-primary)]">{formatMoneyMinor(outstandingMinor)}</strong>
            </span>
            <Button
              size="sm"
              variant="ghost"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void refreshData()}
            >
              Refresh
            </Button>
          </div>
        }
      />

      {checkoutNotice && (
        <Card className="px-4 py-3 text-xs text-[var(--text-primary)]">{checkoutNotice}</Card>
      )}

      {loading ? (
        <LoadingSkeleton lines={5} />
      ) : (
        <DataTable
          columns={columns}
          rows={invoices}
          rowKey={(r) => r.id}
          emptyState={
            <EmptyState
              title="No invoices issued"
              description="Reconciled statements appear here."
            />
          }
        />
      )}

      <PrintableInvoiceModal
        invoice={selected}
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
      />

      <Modal
        open={Boolean(paymentModalData)}
        onClose={() => setPaymentModalData(null)}
        title={`Invoice ${paymentModalData?.invoice.invoiceNumber ?? ""}`}
        description={
          isStripeReady
            ? "STRIPE TEST MODE — NO REAL MONEY WILL BE CHARGED."
            : "OFFLINE DEMO MODE — NO REAL PAYMENT PROCESSED."
        }
        maxWidth="max-w-xl"
        footer={
          <Button variant="secondary" onClick={() => setPaymentModalData(null)}>
            Close
          </Button>
        }
      >
        {paymentModalData && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <StatusBadge label={paymentModalData.invoice.status} />
              <span className="font-mono-tabular text-[var(--text-primary)] font-semibold">
                Remaining:{" "}
                {formatMoneyMinor(
                  paymentModalData.invoice.remainingMinor,
                  paymentModalData.invoice.currency
                )}
              </span>
            </div>
            {paymentModalData.payments.length === 0 ? (
              <p className="text-[var(--text-secondary)]">No payment attempts yet.</p>
            ) : (
              <div className="space-y-2">
                {paymentModalData.payments.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-[10px] border border-[var(--border-subtle)] px-3 py-2.5"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <StatusBadge label={p.status} />
                        <StatusBadge label={p.mode} />
                      </div>
                      {p.failureReason && <p className="text-[var(--status-critical)]">{p.failureReason}</p>}
                      {p.status === "PENDING" && p.checkoutUrl && isStripeReady && (
                        <a
                          href={p.checkoutUrl}
                          className="inline-flex items-center gap-1 text-[var(--accent-violet)] hover:underline"
                        >
                          Resume Checkout <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                    <span className="font-mono-tabular font-semibold">
                      {formatMoneyMinor(p.amountMinor, p.currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
