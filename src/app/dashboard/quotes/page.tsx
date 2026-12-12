"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { Tabs } from "@/components/ui/Tabs";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, LoadingSkeleton } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import { formatMoneyMinor, type SupportedCurrency } from "@/lib/utils/format";

interface QuoteRecord {
  id: string;
  jobId: string;
  quoteCode: string;
  lane: string;
  status: string;
  isFeasible: boolean;
  rejectionReason: string | null;
  estimatedGpuMinutes: number;
  totalMinor: number;
  currency: SupportedCurrency;
  expiresAt: string;
  job: { id: string; jobCode: string; title: string; status: string };
  lineItems: Array<{
    id: string;
    code: string;
    label: string;
    description: string;
    amountMinor: number;
  }>;
}

export default function DashboardQuotesPage() {
  const router = useRouter();
  const { pushToast } = useToast();
  const [quotes, setQuotes] = useState<QuoteRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("ALL");
  const [selectedQuote, setSelectedQuote] = useState<QuoteRecord | null>(null);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);

  const loadQuotes = async () => {
    const res = await fetch("/api/rendering/quotes", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setQuotes(data.quotes ?? []);
    }
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    fetch("/api/rendering/quotes", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.quotes) setQuotes(data.quotes);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleAccept = async (q: QuoteRecord) => {
    setAcceptingId(q.id);
    try {
      const res = await fetch(`/api/rendering/jobs/${q.jobId}/accept-quote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quoteId: q.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast({
          tone: "error",
          title: "Cannot Accept Quote",
          description: data?.error?.message ?? "Quote acceptance failed.",
        });
        await loadQuotes();
        return;
      }
      pushToast({
        tone: "success",
        title: `Quote ${q.quoteCode} Accepted`,
        description: `Job scheduled on simulated GPUs (Queue #${data.queuePosition}).`,
      });
      router.push(`/dashboard/jobs/${q.jobId}`);
    } finally {
      setAcceptingId(null);
    }
  };

  const filtered =
    filter === "ALL" ? quotes : quotes.filter((q) => q.status === filter);

  return (
    <div className="space-y-6">
      <PageHeading
        title="Quotes"
        description="Immutable pricing snapshots, TTL expirations, and infeasible deadline rejections."
        badge={<DemoDataBadge label="DB LIVE · DETERMINISTIC PRICING" />}
      />

      <Tabs
        layoutId="quote-filter-tabs"
        value={filter}
        onChange={setFilter}
        options={[
          { id: "ALL", label: "All Quotes", badge: quotes.length },
          { id: "PENDING", label: "Pending", badge: quotes.filter((q) => q.status === "PENDING").length },
          { id: "ACCEPTED", label: "Accepted", badge: quotes.filter((q) => q.status === "ACCEPTED").length },
          {
            id: "REJECTED_INFEASIBLE",
            label: "Infeasible",
            badge: quotes.filter((q) => q.status === "REJECTED_INFEASIBLE").length,
          },
        ]}
      />

      {loading ? (
        <LoadingSkeleton lines={5} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No quotes in this filter"
          description="Create a rendering job to generate a locked deterministic quote."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((q) => (
            <Card key={q.id} interactive className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tabular text-xs font-bold text-cyan-300">
                    {q.quoteCode}
                  </span>
                  <StatusBadge label={q.status} />
                </div>
                <h3 className="text-sm font-semibold text-white">{q.job.title}</h3>
                <p className="text-xs font-mono-tabular text-[var(--text-tertiary)]">
                  {q.job.jobCode} · {q.lane} · {q.estimatedGpuMinutes} GPU-min
                </p>
                {q.rejectionReason && (
                  <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-lg p-2.5">
                    {q.rejectionReason}
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
                <div>
                  <span className="block text-[11px] text-[var(--text-tertiary)]">
                    Expires {new Date(q.expiresAt).toLocaleTimeString()}
                  </span>
                  <span className="text-lg font-bold font-mono-tabular text-white">
                    {q.isFeasible ? formatMoneyMinor(q.totalMinor, q.currency) : "Rejected"}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {q.lineItems.length > 0 && (
                    <Button size="sm" variant="secondary" onClick={() => setSelectedQuote(q)}>
                      Math
                    </Button>
                  )}
                  {q.status === "PENDING" && q.isFeasible && (
                    <Button
                      size="sm"
                      disabled={acceptingId === q.id}
                      onClick={() => handleAccept(q)}
                    >
                      {acceptingId === q.id ? "..." : "Accept"}
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(selectedQuote)}
        onClose={() => setSelectedQuote(null)}
        title={`Quote Breakdown · ${selectedQuote?.quoteCode ?? ""}`}
        description={selectedQuote?.job.title}
        footer={
          <Button variant="secondary" onClick={() => setSelectedQuote(null)}>
            Close
          </Button>
        }
      >
        {selectedQuote && (
          <div className="space-y-3">
            <ul className="divide-y divide-[var(--border-subtle)]">
              {selectedQuote.lineItems.map((item) => (
                <li key={item.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <span className="block font-medium text-white">{item.label}</span>
                    <span className="text-[var(--text-tertiary)]">{item.description}</span>
                  </div>
                  <span className="font-mono-tabular font-semibold text-white">
                    {formatMoneyMinor(item.amountMinor, selectedQuote.currency)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="flex justify-between rounded-lg bg-[var(--bg-elevated)] p-3 font-mono-tabular text-sm font-bold">
              <span>Total Snapshot</span>
              <span>
                {formatMoneyMinor(selectedQuote.totalMinor, selectedQuote.currency)} {selectedQuote.currency}
              </span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
