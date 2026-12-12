"use client";

import React, { useEffect, useState } from "react";
import { Card, PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DemoDataBadge } from "@/components/ui/StatusBadge";
import { LoadingSkeleton } from "@/components/ui/EmptyState";
import { useSessionUser } from "@/components/auth/SessionProvider";
import { useToast } from "@/components/ui/Toast";
import { InteractivePricingDemo } from "@/components/marketing/InteractiveDemos";

export default function AdminPricingPage() {
  const sessionUser = useSessionUser();
  const { pushToast } = useToast();
  const [baseRateCents, setBaseRateCents] = useState(18);
  const [minMarginPct, setMinMarginPct] = useState(18);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const isSuperAdmin = sessionUser?.role === "SUPER_ADMIN";

  useEffect(() => {
    fetch("/api/admin/settings", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.settings) {
          for (const s of data.settings as Array<{ key: string; valueJson: string }>) {
            try {
              if (s.key === "pricing.base_rate_minor") setBaseRateCents(Number(JSON.parse(s.valueJson)));
              if (s.key === "pricing.min_margin_pct") setMinMarginPct(Number(JSON.parse(s.valueJson)));
            } catch {
              // ignore
            }
          }
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const r1 = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: "pricing.base_rate_minor",
          valueJson: JSON.stringify(baseRateCents),
          reason: "Admin pricing governance update",
        }),
      });
      const r2 = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: "pricing.min_margin_pct",
          valueJson: JSON.stringify(minMarginPct),
          reason: "Admin margin floor update",
        }),
      });

      if (!r1.ok || !r2.ok) {
        const err = !r1.ok ? await r1.json() : await r2.json();
        pushToast({
          tone: "error",
          title: "Pricing Rule Update Rejected",
          description: err?.error?.message ?? "SUPER_ADMIN role required.",
        });
        return;
      }

      pushToast({
        tone: "success",
        title: "Pricing Rules Persisted",
        description: `Base ${baseRateCents}¢/min & ${minMarginPct}% margin saved. Historical quotes remain untouched.`,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeading
        title="Deterministic Pricing Rules"
        description="Govern base GPU-minute rates and 18%+ gross margin guardrails in SQLite. Existing quote snapshots stay immutable."
        badge={<DemoDataBadge label="DB GOVERNED · SUPER_ADMIN WRITE" />}
      />

      {loading ? (
        <LoadingSkeleton lines={3} />
      ) : (
        <Card className="p-6 grid grid-cols-1 gap-4 sm:grid-cols-3 items-end">
          <div>
            <label htmlFor="adm-base" className="block text-xs text-[var(--text-secondary)] mb-1.5">
              Base Rate (Minor Units / GPU-min)
            </label>
            <input
              id="adm-base"
              type="number"
              disabled={!isSuperAdmin}
              value={baseRateCents}
              onChange={(e) => setBaseRateCents(Number(e.target.value))}
              className="h-10 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-inset)] px-3 font-mono-tabular text-sm text-white disabled:opacity-60"
            />
          </div>
          <div>
            <label htmlFor="adm-margin" className="block text-xs text-[var(--text-secondary)] mb-1.5">
              Minimum Margin Floor (%)
            </label>
            <input
              id="adm-margin"
              type="number"
              disabled={!isSuperAdmin}
              value={minMarginPct}
              onChange={(e) => setMinMarginPct(Number(e.target.value))}
              className="h-10 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-inset)] px-3 font-mono-tabular text-sm text-white disabled:opacity-60"
            />
          </div>
          <Button disabled={!isSuperAdmin || saving} onClick={handleSave}>
            {!isSuperAdmin
              ? "Read-Only (SUPER_ADMIN Only)"
              : saving
                ? "Saving..."
                : "Save Pricing Policy"}
          </Button>
        </Card>
      )}

      <InteractivePricingDemo />
    </div>
  );
}
