"use client";

import React from "react";
import { Printer, ShieldAlert } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatMoneyMinor, type SupportedCurrency } from "@/lib/utils/format";

export interface PrintableInvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  unitMinor: number;
  amountMinor: number;
}

export interface PrintableInvoiceData {
  id: string;
  invoiceNumber: string;
  status: string;
  currency: string;
  subtotalMinor: number;
  taxMinor: number;
  slaCreditMinor: number;
  amountPaidMinor: number;
  totalMinor: number;
  billingPeriodStart?: string | null;
  billingPeriodEnd?: string | null;
  issuedAt: string;
  dueAt?: string | null;
  paidAt?: string | null;
  voidedAt?: string | null;
  voidReason?: string | null;
  isDemo?: boolean;
  company?: {
    name: string;
    billingEmail?: string | null;
    countryCode?: string | null;
  } | null;
  job?: {
    jobCode: string;
    title: string;
  } | null;
  lineItems?: PrintableInvoiceLineItem[];
}

export function PrintableInvoiceModal({
  invoice,
  open,
  onClose,
}: {
  invoice: PrintableInvoiceData | null;
  open: boolean;
  onClose: () => void;
}) {
  if (!invoice) return null;

  const currency = (invoice.currency || "USD") as SupportedCurrency;
  const remainingMinor = Math.max(
    0,
    invoice.totalMinor - (invoice.amountPaidMinor ?? 0)
  );

  const handlePrint = () => {
    if (typeof window !== "undefined") {
      window.print();
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Invoice ${invoice.invoiceNumber}`}
      description="Local SQLite billing record · Printable HTML invoice view"
      maxWidth="max-w-3xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          <Button
            variant="primary"
            leftIcon={<Printer className="h-4 w-4" />}
            onClick={handlePrint}
          >
            Print / Save PDF
          </Button>
        </>
      }
    >
      <div className="space-y-5 print:text-black print:bg-white">
        {/* Mandatory Offline Demo Mode Banner */}
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs text-amber-200 print:border-amber-600 print:text-amber-900">
          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
          <div>
            <p className="font-semibold tracking-wide uppercase">
              OFFLINE DEMO MODE — NO REAL PAYMENT PROCESSED
            </p>
            <p className="mt-0.5 opacity-90">
              Generated locally from simulated GPU rendering usage. Not settled through Stripe or any live payment gateway.
            </p>
          </div>
        </div>

        {/* Invoice Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <p className="text-base font-bold tracking-tight text-[var(--text-primary)]">
              RenderSure AI
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              Render Smarter. Price Fairer. Deliver On Time.
            </p>
            <p className="mt-2 text-xs text-[var(--text-muted)]">
              Billed To:{" "}
              <span className="font-medium text-[var(--text-primary)]">
                {invoice.company?.name ?? "Customer Studio"}
              </span>
              {invoice.company?.billingEmail ? ` · ${invoice.company.billingEmail}` : ""}
            </p>
          </div>

          <div className="text-right space-y-1">
            <div className="flex items-center justify-end gap-2">
              <span className="font-mono text-sm font-semibold text-[var(--text-primary)]">
                {invoice.invoiceNumber}
              </span>
              <StatusBadge label={invoice.status} />
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Issued: {new Date(invoice.issuedAt).toLocaleDateString()}
            </p>
            {invoice.dueAt && (
              <p className="text-xs text-[var(--text-secondary)]">
                Due: {new Date(invoice.dueAt).toLocaleDateString()}
              </p>
            )}
            <p className="text-xs text-[var(--text-muted)] font-mono">
              Currency: {currency}
            </p>
          </div>
        </div>

        {/* Billing Period & Job Context */}
        {(invoice.billingPeriodStart || invoice.job) && (
          <div className="grid gap-3 sm:grid-cols-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 p-3.5 text-xs">
            <div>
              <p className="text-[var(--text-muted)]">Usage Period</p>
              <p className="mt-0.5 font-mono text-[var(--text-primary)]">
                {invoice.billingPeriodStart && invoice.billingPeriodEnd
                  ? `${new Date(invoice.billingPeriodStart).toLocaleDateString()} – ${new Date(
                      invoice.billingPeriodEnd
                    ).toLocaleDateString()}`
                  : "Consolidated usage period"}
              </p>
            </div>
            <div>
              <p className="text-[var(--text-muted)]">Reference Job</p>
              <p className="mt-0.5 text-[var(--text-primary)]">
                {invoice.job
                  ? `${invoice.job.jobCode} · ${invoice.job.title}`
                  : "Multi-job usage reconciliation"}
              </p>
            </div>
          </div>
        )}

        {/* Line Items Table */}
        <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/80 text-[var(--text-muted)]">
              <tr>
                <th className="px-3.5 py-2.5 font-medium">Description</th>
                <th className="px-3.5 py-2.5 text-right font-medium">Qty (min)</th>
                <th className="px-3.5 py-2.5 text-right font-medium">Unit Rate</th>
                <th className="px-3.5 py-2.5 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {invoice.lineItems && invoice.lineItems.length > 0 ? (
                invoice.lineItems.map((item) => (
                  <tr key={item.id}>
                    <td className="px-3.5 py-2.5 text-[var(--text-primary)]">
                      {item.description}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono text-[var(--text-secondary)]">
                      {item.quantity}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono text-[var(--text-secondary)]">
                      {formatMoneyMinor(item.unitMinor, currency)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono font-medium text-[var(--text-primary)]">
                      {formatMoneyMinor(item.amountMinor, currency)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="px-3.5 py-4 text-center text-[var(--text-muted)]">
                    Compute usage & reservation line item summary ({formatMoneyMinor(invoice.totalMinor, currency)}).
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Financial Summary */}
        <div className="flex flex-col items-end space-y-1.5 border-t border-[var(--border-subtle)] pt-4 text-xs">
          <div className="flex w-full max-w-xs justify-between text-[var(--text-secondary)]">
            <span>Subtotal</span>
            <span className="font-mono">
              {formatMoneyMinor(invoice.subtotalMinor || invoice.totalMinor, currency)}
            </span>
          </div>
          <div className="flex w-full max-w-xs justify-between text-[var(--text-secondary)]">
            <span>Tax (0% Local Demo)</span>
            <span className="font-mono">{formatMoneyMinor(invoice.taxMinor ?? 0, currency)}</span>
          </div>
          {invoice.slaCreditMinor > 0 && (
            <div className="flex w-full max-w-xs justify-between text-emerald-400">
              <span>SLA Demo Credit Applied</span>
              <span className="font-mono">
                -{formatMoneyMinor(invoice.slaCreditMinor, currency)}
              </span>
            </div>
          )}
          <div className="flex w-full max-w-xs justify-between text-[var(--text-secondary)]">
            <span>Offline Demo Payments</span>
            <span className="font-mono">
              -{formatMoneyMinor(invoice.amountPaidMinor ?? 0, currency)}
            </span>
          </div>
          <div className="flex w-full max-w-xs justify-between border-t border-[var(--border-subtle)] pt-2 text-sm font-semibold text-[var(--text-primary)]">
            <span>Invoice Total</span>
            <span className="font-mono">{formatMoneyMinor(invoice.totalMinor, currency)}</span>
          </div>
          <div className="flex w-full max-w-xs justify-between text-xs text-cyan-300">
            <span>Remaining Demo Balance</span>
            <span className="font-mono font-semibold">
              {formatMoneyMinor(remainingMinor, currency)}
            </span>
          </div>
        </div>

        {invoice.voidReason && (
          <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            Void Reason: {invoice.voidReason}
          </p>
        )}
      </div>
    </Modal>
  );
}
