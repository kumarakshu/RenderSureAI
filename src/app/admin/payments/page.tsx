"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw, ShieldAlert, ShieldCheck } from "lucide-react";
import { Card, PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { MetricCard } from "@/components/ui/MetricCard";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState, LoadingSkeleton } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { formatMoneyMinor, type SupportedCurrency } from "@/lib/utils/format";

interface AdminPaymentRow {
  id: string;
  amountMinor: number;
  currency: SupportedCurrency;
  status: string;
  mode: string;
  paymentProvider: string;
  providerSessionId: string;
  providerPaymentIntentId?: string | null;
  providerStatus?: string | null;
  idempotencyKey: string;
  failureReason?: string | null;
  notes?: string | null;
  createdAt: string;
  company: { id: string; name: string };
  invoice?: {
    id: string;
    invoiceNumber: string;
    status: string;
    totalMinor: number;
    amountPaidMinor: number;
  } | null;
}

interface SafeWebhookEventRow {
  id: string;
  eventId: string;
  eventType: string;
  mode: string;
  signatureVerified: boolean;
  processingStatus: string;
  relatedInvoiceId?: string | null;
  relatedPaymentId?: string | null;
  errorMessage?: string | null;
  processedAt?: string | null;
  createdAt: string;
}

interface ReconciliationOverview {
  totalPayments: number;
  stripeTestSucceededCount: number;
  stripeTestPendingCount: number;
  stripeTestFailedOrExpiredCount: number;
  offlineDemoSucceededCount: number;
  webhookEventsProcessed: number;
  webhookEventsFailed: number;
  webhookEventsTotal: number;
}

interface PaymentCapability {
  mode: "STRIPE_TEST_MODE" | "OFFLINE_DEMO_MODE";
  configurationState: string;
  stripeCheckoutEnabled: boolean;
  banner: string;
}

export default function AdminPaymentsPage() {
  const [payments, setPayments] = useState<AdminPaymentRow[]>([]);
  const [events, setEvents] = useState<SafeWebhookEventRow[]>([]);
  const [overview, setOverview] = useState<ReconciliationOverview | null>(null);
  const [capability, setCapability] = useState<PaymentCapability | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [modeFilter, setModeFilter] = useState<string>("ALL");
  const [detail, setDetail] = useState<{
    payment: AdminPaymentRow;
    events: SafeWebhookEventRow[];
  } | null>(null);
  const [loading, setLoading] = useState(true);

  const loadPaymentsAndEvents = useCallback(
    async (nextStatus = statusFilter, nextMode = modeFilter) => {
      const qs = new URLSearchParams();
      if (nextStatus !== "ALL") qs.set("status", nextStatus);
      if (nextMode !== "ALL") qs.set("mode", nextMode);
      const qStr = qs.toString() ? `?${qs.toString()}` : "";

      const [payRes, evtRes] = await Promise.all([
        fetch(`/api/admin/payments${qStr}`, { cache: "no-store" }),
        fetch("/api/admin/webhooks/stripe", { cache: "no-store" }),
      ]);
      if (payRes.ok) {
        const payJson = await payRes.json();
        setPayments(payJson.payments ?? []);
        setOverview(payJson.reconciliation ?? null);
        setCapability(payJson.capability ?? null);
      }
      if (evtRes.ok) {
        const evtJson = await evtRes.json();
        setEvents(evtJson.events ?? []);
      }
      setLoading(false);
    },
    [statusFilter, modeFilter]
  );

  useEffect(() => {
    Promise.all([
      fetch("/api/admin/payments", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/admin/webhooks/stripe", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([payJson, evtJson]) => {
        if (payJson) {
          setPayments(payJson.payments ?? []);
          setOverview(payJson.reconciliation ?? null);
          setCapability(payJson.capability ?? null);
        }
        if (evtJson) {
          setEvents(evtJson.events ?? []);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const inspectPayment = async (paymentId: string) => {
    const res = await fetch(`/api/admin/payments/${paymentId}`, { cache: "no-store" });
    if (res.ok) {
      setDetail(await res.json());
    }
  };

  const columns: DataTableColumn<AdminPaymentRow>[] = [
    {
      key: "id",
      header: "Payment / Created",
      render: (p) => (
        <div>
          <span className="font-mono-tabular text-[11px] text-cyan-300 block">{p.id}</span>
          <span className="text-[11px] text-[var(--text-muted)]">
            {new Date(p.createdAt).toLocaleString()}
          </span>
        </div>
      ),
    },
    {
      key: "company",
      header: "Customer & Invoice",
      render: (p) => (
        <div>
          <span className="text-xs font-medium text-white block">{p.company.name}</span>
          <span className="font-mono-tabular text-[11px] text-[var(--text-secondary)]">
            {p.invoice?.invoiceNumber ?? p.invoice?.id ?? "—"}
          </span>
        </div>
      ),
    },
    {
      key: "provider",
      header: "Provider & Mode",
      render: (p) => (
        <div className="flex items-center gap-1.5 flex-wrap">
          <StatusBadge label={p.paymentProvider || p.mode} />
          <StatusBadge label={p.mode} />
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (p) => <StatusBadge label={p.status} />,
    },
    {
      key: "refs",
      header: "Session / PaymentIntent",
      render: (p) => (
        <div className="font-mono-tabular text-[11px] text-[var(--text-secondary)] max-w-[200px] truncate">
          <span title={p.providerSessionId} className="block truncate">
            {p.providerSessionId}
          </span>
          {p.providerPaymentIntentId && (
            <span title={p.providerPaymentIntentId} className="block truncate text-[var(--text-muted)]">
              {p.providerPaymentIntentId}
            </span>
          )}
        </div>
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
    {
      key: "action",
      header: "",
      align: "right",
      render: (p) => (
        <Button size="sm" variant="ghost" onClick={() => void inspectPayment(p.id)}>
          Inspect
        </Button>
      ),
    },
  ];

  const eventColumns: DataTableColumn<SafeWebhookEventRow>[] = [
    {
      key: "evt",
      header: "Event ID / Type",
      render: (e) => (
        <div>
          <span className="font-mono-tabular text-xs text-cyan-300 block">{e.eventType}</span>
          <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">{e.eventId}</span>
        </div>
      ),
    },
    { key: "status", header: "Processing", render: (e) => <StatusBadge label={e.processingStatus} /> },
    {
      key: "sig",
      header: "Signature",
      render: (e) => (
        <span className="text-xs text-emerald-300">
          {e.signatureVerified ? "Verified" : "Unverified"}
        </span>
      ),
    },
    {
      key: "err",
      header: "Invoice / Diagnostic",
      render: (e) => (
        <span className="text-xs text-[var(--text-secondary)]">
          {e.errorMessage ?? e.relatedInvoiceId ?? "—"}
        </span>
      ),
    },
  ];

  const isStripeReady = Boolean(capability?.stripeCheckoutEnabled);

  return (
    <div className="space-y-6">
      <PageHeading
        title="Payments & Webhook Reconciliation"
        description="Unified audit view across Stripe Test Mode checkouts, verified webhooks, and Offline Demo Mode settlements."
        badge={
          <DemoDataBadge
            label={isStripeReady ? "STRIPE TEST MODE · DB LIVE" : "OFFLINE DEMO MODE · DB LIVE"}
          />
        }
      />

      <Card
        className={`p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs ${
          isStripeReady
            ? "border-cyan-500/35 bg-cyan-500/10 text-cyan-100"
            : "border-amber-500/30 bg-amber-500/10 text-amber-200"
        }`}
      >
        <div className="flex items-center gap-2">
          {isStripeReady ? (
            <ShieldCheck className="h-4 w-4 text-cyan-300 shrink-0" />
          ) : (
            <ShieldAlert className="h-4 w-4 text-amber-300 shrink-0" />
          )}
          <span>
            <strong>
              {isStripeReady
                ? "STRIPE TEST MODE — NO REAL MONEY WILL BE CHARGED."
                : "OFFLINE DEMO MODE — NO REAL PAYMENT PROCESSED."}
            </strong>{" "}
            State: {capability?.configurationState ?? "OFFLINE_FALLBACK"}. Live Stripe keys are blocked automatically.
          </span>
        </div>
        <Button
          size="sm"
          variant="ghost"
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          onClick={() => void loadPaymentsAndEvents()}
        >
          Refresh
        </Button>
      </Card>

      {overview && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard
            label="Stripe Test Succeeded"
            numericValue={overview.stripeTestSucceededCount}
            subtitle={`${overview.stripeTestPendingCount} pending`}
          />
          <MetricCard
            label="Stripe Failed / Expired"
            numericValue={overview.stripeTestFailedOrExpiredCount}
            subtitle="Did not settle invoices"
          />
          <MetricCard
            label="Offline Demo Settled"
            numericValue={overview.offlineDemoSucceededCount}
            subtitle={`${overview.totalPayments} total payment records`}
          />
          <MetricCard
            label="Webhook Events Processed"
            numericValue={overview.webhookEventsProcessed}
            subtitle={`${overview.webhookEventsFailed} failed / ${overview.webhookEventsTotal} total`}
          />
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {["ALL", "SUCCEEDED", "PENDING", "FAILED", "EXPIRED"].map((st) => (
            <Button
              key={st}
              size="sm"
              variant={statusFilter === st ? "primary" : "secondary"}
              onClick={() => {
                setStatusFilter(st);
                void loadPaymentsAndEvents(st, modeFilter);
              }}
            >
              {st}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { key: "ALL", label: "All Modes" },
            { key: "STRIPE_TEST", label: "Stripe Test Mode" },
            { key: "OFFLINE_DEMO", label: "Offline Demo Mode" },
          ].map((m) => (
            <Button
              key={m.key}
              size="sm"
              variant={modeFilter === m.key ? "primary" : "ghost"}
              onClick={() => {
                setModeFilter(m.key);
                void loadPaymentsAndEvents(statusFilter, m.key);
              }}
            >
              {m.label}
            </Button>
          ))}
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton lines={5} />
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={payments}
            rowKey={(p) => p.id}
            emptyState={
              <EmptyState
                title="No payment records match filter"
                description="Create a Stripe Test Checkout or offline demo settlement to see payment ledger entries."
              />
            }
          />

          <div className="space-y-3 pt-2">
            <h2 className="type-section-title text-white">Verified Stripe Webhook Event Log</h2>
            <DataTable
              columns={eventColumns}
              rows={events}
              rowKey={(e) => e.id}
              emptyState={
                <EmptyState
                  title="No Stripe webhook events received yet"
                  description="Signed webhook deliveries to /api/webhooks/stripe appear here with idempotency tracking."
                />
              }
            />
          </div>
        </>
      )}

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={`Payment Record · ${detail?.payment.id ?? ""}`}
        description="Safe inspection view — secrets and cardholder PAN data are never stored or displayed."
        maxWidth="max-w-2xl"
        footer={
          <Button variant="secondary" onClick={() => setDetail(null)}>
            Close
          </Button>
        }
      >
        {detail && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-4">
              <div>
                <p className="text-[var(--text-muted)]">Customer / Invoice</p>
                <p className="mt-0.5 text-white font-semibold">{detail.payment.company.name}</p>
                <p className="font-mono text-[var(--text-secondary)]">
                  {detail.payment.invoice?.invoiceNumber ?? "—"}
                </p>
              </div>
              <div>
                <p className="text-[var(--text-muted)]">Amount / Status</p>
                <p className="mt-0.5 font-mono text-white font-semibold">
                  {formatMoneyMinor(detail.payment.amountMinor, detail.payment.currency)}
                </p>
                <div className="mt-1 flex gap-1.5">
                  <StatusBadge label={detail.payment.status} />
                  <StatusBadge label={detail.payment.mode} />
                </div>
              </div>
              <div className="col-span-2 font-mono text-[11px] text-[var(--text-muted)] break-all space-y-1">
                <p>Checkout Session ID: {detail.payment.providerSessionId}</p>
                <p>PaymentIntent ID: {detail.payment.providerPaymentIntentId ?? "—"}</p>
                <p>Idempotency Key: {detail.payment.idempotencyKey}</p>
              </div>
            </div>

            <div>
              <h3 className="font-semibold text-white mb-2">Related Webhook Events</h3>
              {detail.events.length === 0 ? (
                <p className="text-[var(--text-muted)]">No webhook events linked to this payment yet.</p>
              ) : (
                <div className="space-y-2">
                  {detail.events.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] px-3 py-2"
                    >
                      <div>
                        <span className="font-mono text-cyan-300">{ev.eventType}</span>
                        <span className="block font-mono text-[11px] text-[var(--text-muted)]">
                          {ev.eventId}
                        </span>
                      </div>
                      <StatusBadge label={ev.processingStatus} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
