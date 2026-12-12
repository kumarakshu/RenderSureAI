"use client";

import React, { useState } from "react";
import { Card, PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { Tabs } from "@/components/ui/Tabs";
import { Modal } from "@/components/ui/Modal";
import { DEMO_QUOTES } from "@/lib/demo/mock-data";
import { formatMoneyMinor } from "@/lib/utils/format";
import type { DemoQuoteRecord } from "@/types/rendersure";

export default function DashboardQuotesPage() {
  const [filter, setFilter] = useState("ALL");
  const [selectedQuote, setSelectedQuote] = useState<DemoQuoteRecord | null>(null);

  const quotes =
    filter === "ALL" ? DEMO_QUOTES : DEMO_QUOTES.filter((q) => q.status === filter);

  return (
    <div className="space-y-6">
      <PageHeading
        title="Quotes"
        description="Inspect locked line-item pricing, active countdowns, and infeasible deadline rejections."
        badge={<DemoDataBadge />}
      />

      <Tabs
        layoutId="quote-filter-tabs"
        value={filter}
        onChange={setFilter}
        options={[
          { id: "ALL", label: "All Quotes", badge: DEMO_QUOTES.length },
          { id: "PENDING", label: "Pending", badge: 1 },
          { id: "ACCEPTED", label: "Accepted", badge: 1 },
          { id: "REJECTED_INFEASIBLE", label: "Infeasible", badge: 1 },
        ]}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {quotes.map((q) => (
          <Card key={q.id} interactive className="p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-tabular text-xs font-bold text-cyan-300">{q.quoteCode}</span>
                <StatusBadge label={q.status} />
              </div>
              <h3 className="text-sm font-semibold text-white">{q.jobTitle}</h3>
              <p className="text-xs font-mono-tabular text-[var(--text-tertiary)]">
                {q.jobCode} · {q.lane} · {q.estimatedGpuMinutes} GPU-min
              </p>
              {q.reason && (
                <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-lg p-2.5">
                  {q.reason}
                </p>
              )}
            </div>

            <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between">
              <div>
                <span className="block text-[11px] text-[var(--text-tertiary)]">{q.expiresInLabel}</span>
                <span className="text-lg font-bold font-mono-tabular text-white">
                  {q.totalMinor > 0 ? formatMoneyMinor(q.totalMinor) : "Rejected"}
                </span>
              </div>
              {q.lineItems.length > 0 && (
                <Button size="sm" variant="secondary" onClick={() => setSelectedQuote(q)}>
                  Inspect Math
                </Button>
              )}
            </div>
          </Card>
        ))}
      </div>

      <Modal
        open={Boolean(selectedQuote)}
        onClose={() => setSelectedQuote(null)}
        title={`Quote Breakdown · ${selectedQuote?.quoteCode ?? ""}`}
        description={selectedQuote?.jobTitle}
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
                <li key={item.code} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <span className="block font-medium text-white">{item.label}</span>
                    <span className="text-[var(--text-tertiary)]">{item.description}</span>
                  </div>
                  <span className="font-mono-tabular font-semibold text-white">
                    {formatMoneyMinor(item.amountMinor)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="flex justify-between rounded-lg bg-[var(--bg-elevated)] p-3 font-mono-tabular text-sm font-bold">
              <span>Total</span>
              <span>{formatMoneyMinor(selectedQuote.totalMinor)} USD</span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
