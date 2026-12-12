"use client";

import React, { useState } from "react";
import { Card, PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/Toast";
import { DEMO_SLA_CASES } from "@/lib/demo/mock-data";
import { formatMoneyMinor } from "@/lib/utils/format";

export default function AdminSlaPage() {
  const { pushToast } = useToast();
  const [cases, setCases] = useState(DEMO_SLA_CASES);

  return (
    <div className="space-y-6">
      <PageHeading
        title="SLA Monitoring & Compensation"
        description="Verify breach root causes and approve policy-governed customer invoice credits."
        badge={<DemoDataBadge />}
      />

      <div className="space-y-3">
        {cases.map((c) => (
          <Card key={c.id} className="p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono-tabular text-xs font-bold text-cyan-300">{c.jobCode}</span>
                <span className="text-sm font-semibold text-white">{c.studioName}</span>
                <StatusBadge label={c.lane} />
                <StatusBadge label={c.status} />
              </div>
              <p className="text-xs text-[var(--text-secondary)]">{c.rootCause}</p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {c.compensationMinor > 0 && (
                <span className="font-mono-tabular text-xs font-semibold text-emerald-300">
                  {formatMoneyMinor(c.compensationMinor)} ({c.creditPct}%)
                </span>
              )}
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setCases((prev) =>
                    prev.map((item) =>
                      item.id === c.id ? { ...item, status: "COMPENSATED" } : item
                    )
                  );
                  pushToast({
                    tone: "success",
                    title: "SLA Case Verified (Preview)",
                    description: `Audit record simulated for ${c.jobCode}.`,
                  });
                }}
              >
                Verify Case
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
