"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Award, Cpu, CreditCard, FileText, Receipt, ShieldAlert, ShieldCheck } from "lucide-react";
import { Card, PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { MetricCard } from "@/components/ui/MetricCard";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState, LoadingSkeleton } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import {
  PrintableInvoiceModal,
  type PrintableInvoiceData,
} from "@/components/billing/PrintableInvoiceModal";
import { formatMoneyMinor, type SupportedCurrency } from "@/lib/utils/format";

interface PaymentCapability {
  mode: "STRIPE_TEST_MODE" | "OFFLINE_DEMO_MODE";
  configurationState: string;
  stripeCheckoutEnabled: boolean;
  offlineDemoFallbackActive: boolean;
  banner: string;
}

interface BillingSummaryResponse {
  demoBanner: string;
  paymentCapability?: PaymentCapability;
  period: { key: string };
  company: {
    id: string;
    name: string;
    defaultCurrency: SupportedCurrency;
    billingEmail?: string | null;
  } | null;
  metrics: {
    periodEstimatedGpuMinutes: number;
    periodActualGpuMinutes: number;
    unbilledUsageMinor: number;
    outstandingMinor: number;
    paidMinor: number;
    overdueCount: number;
    totalCreditsMinor: number;
    invoiceCount: number;
    paymentCount: number;
  };
  recentInvoices: PrintableInvoiceData[];
  recentPayments: Array<{
    id: string;
    invoiceId?: string | null;
    amountMinor: number;
    currency: string;
    status: string;
    mode: string;
    paymentProvider?: string;
    providerSessionId?: string;
    notes?: string | null;
    createdAt: string;
  }>;
}

export default function DashboardBillingPage() {
  const { pushToast } = useToast();
  const [summary, setSummary] = useState<BillingSummaryResponse | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<PrintableInvoiceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [payingId, setPayingId] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/billing/summary", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err?.error?.message ?? "Failed to load billing summary.");
        }
        return res.json();
      })
      .then((json) => {
        setSummary(json);
      })
      .catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : "Failed to load billing.");
      })
      .finally(() => setLoading(false));
  }, []);

  const inspectInvoice = async (invoiceId: string) => {
    const res = await fetch(`/api/billing/invoices/${invoiceId}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setSelectedInvoice(data.invoice);
    }
  };

  const handlePayNow = async (invoiceId: string) => {
    setPayingId(invoiceId);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoiceId }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast({
          tone: "error",
          title: "Checkout failed",
          description: json?.error?.message ?? "Unable to create Stripe Test Checkout session.",
        });
        return;
      }
      if (json.checkoutUrl) {
        window.location.assign(json.checkoutUrl);
      }
    } finally {
      setPayingId(null);
    }
  };

  const currency: SupportedCurrency = summary?.company?.defaultCurrency ?? "USD";
  const capability = summary?.paymentCapability;
  const stripeReady = Boolean(capability?.stripeCheckoutEnabled);

  const paymentColumns: DataTableColumn<BillingSummaryResponse["recentPayments"][number]>[] = [
    {
      key: "date",
      header: "Recorded",
      render: (p) => (
        <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
          {new Date(p.createdAt).toLocaleString()}
        </span>
      ),
    },
    {
      key: "mode",
      header: "Mode / Provider",
      render: (p) => (
        <div className="flex items-center gap-1.5">
          <StatusBadge label={p.mode} />
          {p.paymentProvider && <StatusBadge label={p.paymentProvider} />}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (p) => <StatusBadge label={p.status} />,
    },
    {
      key: "notes",
      header: "Notes",
      render: (p) => (
        <span className="text-xs text-[var(--text-secondary)] line-clamp-1">
          {p.notes ?? "Local transaction record"}
        </span>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      render: (p) => (
        <span className="font-mono-tabular font-semibold text-white">
          {formatMoneyMinor(p.amountMinor, (p.currency || "USD") as SupportedCurrency)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeading
        title="Billing & Payment Modes"
        description="Local SQLite usage charges, issued invoices, Stripe Test Mode checkout status, and offline demo settlements."
        badge={
          <DemoDataBadge
            label={stripeReady ? "STRIPE TEST MODE · DB LIVE" : "OFFLINE DEMO MODE · DB LIVE"}
          />
        }
      />

      {stripeReady ? (
        <Card className="p-4 border-cyan-500/35 bg-cyan-500/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <ShieldCheck className="h-5 w-5 text-cyan-300 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold tracking-wide text-cyan-200 uppercase">
                STRIPE TEST MODE — NO REAL MONEY WILL BE CHARGED.
              </p>
              <p className="text-xs text-cyan-100/80 mt-0.5">
                Sandboxed Stripe Checkout is active (`{capability?.configurationState}`). Settlements update strictly after verified Stripe webhook confirmation.
              </p>
            </div>
          </div>
          <Link href="/dashboard/invoices">
            <Button size="sm" variant="secondary" leftIcon={<FileText className="h-3.5 w-3.5" />}>
              Pay or View Invoices
            </Button>
          </Link>
        </Card>
      ) : (
        <Card className="p-4 border-amber-500/35 bg-amber-500/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <ShieldAlert className="h-5 w-5 text-amber-300 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold tracking-wide text-amber-200 uppercase">
                OFFLINE DEMO MODE — NO REAL PAYMENT PROCESSED
              </p>
              <p className="text-xs text-amber-100/80 mt-0.5">
                {capability?.banner ??
                  "Stripe Test Mode credentials are not active; local SQLite offline demo billing remains fully functional."}
              </p>
            </div>
          </div>
          <Link href="/dashboard/invoices">
            <Button size="sm" variant="secondary" leftIcon={<FileText className="h-3.5 w-3.5" />}>
              View All Invoices
            </Button>
          </Link>
        </Card>
      )}

      {errorMsg && (
        <Card className="p-4 border-rose-500/35 bg-rose-500/10 text-xs text-rose-200">
          {errorMsg}
        </Card>
      )}

      {loading || !summary ? (
        <LoadingSkeleton lines={6} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard
              label="Outstanding Balance"
              value={formatMoneyMinor(summary.metrics.outstandingMinor, currency)}
              delta={
                summary.metrics.overdueCount > 0
                  ? `${summary.metrics.overdueCount} overdue`
                  : "No overdue"
              }
              deltaTone={summary.metrics.overdueCount > 0 ? "negative" : "positive"}
              subtitle={`Period ${summary.period.key}`}
              icon={<CreditCard className="h-4 w-4" />}
            />
            <MetricCard
              label="Unbilled Simulated Usage"
              value={formatMoneyMinor(summary.metrics.unbilledUsageMinor, currency)}
              subtitle={`${summary.metrics.periodActualGpuMinutes} GPU-min simulated`}
              icon={<Cpu className="h-4 w-4" />}
            />
            <MetricCard
              label="Settled Payments"
              value={formatMoneyMinor(summary.metrics.paidMinor, currency)}
              subtitle={`${summary.metrics.paymentCount} transaction records`}
              icon={<Receipt className="h-4 w-4" />}
            />
            <MetricCard
              label="Approved / Applied Credits"
              value={formatMoneyMinor(summary.metrics.totalCreditsMinor, currency)}
              subtitle="OFFLINE DEMO CREDIT"
              icon={<Award className="h-4 w-4" />}
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="type-section-title text-white">Recent Invoices</h2>
                <Link href="/dashboard/invoices" className="text-xs text-cyan-300 hover:underline">
                  All Invoices →
                </Link>
              </div>
              {summary.recentInvoices.length === 0 ? (
                <EmptyState
                  title="No invoices issued yet"
                  description="Invoices appear here once unbilled rendering usage is reconciled."
                />
              ) : (
                <div className="space-y-2.5">
                  {summary.recentInvoices.map((inv) => {
                    const remaining = Math.max(0, inv.totalMinor - (inv.amountPaidMinor ?? 0));
                    const canPay = stripeReady && ["OPEN", "OVERDUE"].includes(inv.status) && remaining > 0;
                    return (
                      <div
                        key={inv.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 px-4 py-3"
                      >
                        <div>
                          <p className="font-mono-tabular text-xs font-semibold text-white">
                            {inv.invoiceNumber}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            Issued {new Date(inv.issuedAt).toLocaleDateString()}
                          </p>
                        </div>
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <StatusBadge label={inv.status} />
                          <span className="font-mono-tabular text-xs font-semibold text-white">
                            {formatMoneyMinor(inv.totalMinor, (inv.currency || "USD") as SupportedCurrency)}
                          </span>
                          <Button size="sm" variant="ghost" onClick={() => void inspectInvoice(inv.id)}>
                            Print / View
                          </Button>
                          {canPay && (
                            <Button
                              size="sm"
                              variant="primary"
                              disabled={payingId === inv.id}
                              onClick={() => void handlePayNow(inv.id)}
                            >
                              {payingId === inv.id ? "Starting..." : "Pay Now (Test)"}
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            <Card className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="type-section-title text-white">Dual-Mode Payment Safeguards</h2>
                <DemoDataBadge label={capability?.configurationState ?? "OFFLINE_FALLBACK"} />
              </div>
              <ul className="space-y-2.5 text-xs text-[var(--text-secondary)]">
                <li className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-3">
                  <span className="font-semibold text-white block">1. Server-Derived Checkout Amounts</span>
                  Checkout Sessions pull remaining invoice balance and currency strictly from SQLite; browser-supplied prices are rejected.
                </li>
                <li className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-3">
                  <span className="font-semibold text-white block">2. Verified Webhook Confirmation</span>
                  Returning from Stripe Checkout never settles an invoice by itself—only HMAC-verified webhook events processed idempotently update balances.
                </li>
                <li className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-3">
                  <span className="font-semibold text-white block">3. Zero-Budget Fallback & Live Key Guard</span>
                  Live keys (<code className="text-rose-300">sk_live_</code> / <code className="text-rose-300">pk_live_</code>) are rejected immediately, and Offline Demo Mode remains active whenever test keys are omitted.
                </li>
              </ul>
            </Card>
          </div>

          <div className="space-y-3">
            <h2 className="type-section-title text-white">Transaction & Settlement History</h2>
            <DataTable
              columns={paymentColumns}
              rows={summary.recentPayments}
              rowKey={(p) => p.id}
              emptyState={
                <EmptyState
                  title="No transactions recorded"
                  description="Stripe Test Checkout attempts and offline demo settlements appear here."
                />
              }
            />
          </div>
        </>
      )}

      <PrintableInvoiceModal
        invoice={selectedInvoice}
        open={Boolean(selectedInvoice)}
        onClose={() => setSelectedInvoice(null)}
      />
    </div>
  );
}
