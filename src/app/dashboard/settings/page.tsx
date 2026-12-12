"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { LoadingSkeleton } from "@/components/ui/EmptyState";
import { useSessionUser } from "@/components/auth/SessionProvider";
import { useToast } from "@/components/ui/Toast";

export default function DashboardSettingsPage() {
  const router = useRouter();
  const sessionUser = useSessionUser();
  const { pushToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [companyName, setCompanyName] = useState("");
  const [billingEmail, setBillingEmail] = useState("");
  const [currency, setCurrency] = useState<"USD" | "EUR" | "GBP">("USD");

  const canEdit = sessionUser?.role === "CUSTOMER_OWNER" || sessionUser?.role === "SUPER_ADMIN";

  useEffect(() => {
    fetch("/api/companies/current", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.company) {
          setCompanyName(data.company.name);
          setBillingEmail(data.company.billingEmail);
          setCurrency(data.company.defaultCurrency);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/companies/current", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: companyName,
          billingEmail,
          defaultCurrency: currency,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast({
          tone: "error",
          title: "Settings Update Blocked",
          description: data?.error?.message ?? "Insufficient permissions.",
        });
        return;
      }
      pushToast({
        tone: "success",
        title: "Studio Settings Saved",
        description: "Persisted to Company table & audited.",
      });
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 max-w-3xl">
        <PageHeading title="Studio Settings" />
        <LoadingSkeleton lines={5} />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeading
        title="Studio Settings"
        description="Configure studio profile and billing currency. Only CUSTOMER_OWNER may modify company settings."
        badge={<DemoDataBadge label="SQLite Persisted" />}
      />

      <Card className="p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
          <span className="text-xs text-[var(--text-secondary)]">Your Workspace Role</span>
          <StatusBadge label={sessionUser?.role ?? "CUSTOMER"} />
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label htmlFor="set-company" className="block text-xs text-[var(--text-secondary)] mb-1.5">
              Company Name
            </label>
            <input
              id="set-company"
              disabled={!canEdit}
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="h-10 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-inset)] px-3 text-sm text-white disabled:opacity-60"
            />
          </div>

          <div>
            <label htmlFor="set-billing-email" className="block text-xs text-[var(--text-secondary)] mb-1.5">
              Billing Email
            </label>
            <input
              id="set-billing-email"
              type="email"
              disabled={!canEdit}
              value={billingEmail}
              onChange={(e) => setBillingEmail(e.target.value)}
              className="h-10 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-inset)] px-3 text-sm text-white disabled:opacity-60"
            />
          </div>

          <div>
            <label htmlFor="set-curr" className="block text-xs text-[var(--text-secondary)] mb-1.5">
              Default Currency
            </label>
            <select
              id="set-curr"
              disabled={!canEdit}
              value={currency}
              onChange={(e) => setCurrency(e.target.value as "USD" | "EUR" | "GBP")}
              className="h-10 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-inset)] px-3 text-sm text-white disabled:opacity-60"
            >
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>

          {canEdit ? (
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Studio Preferences"}
            </Button>
          ) : (
            <p className="text-xs text-amber-300">
              Read-only access: contact your studio owner (`CUSTOMER_OWNER`) to update company settings.
            </p>
          )}
        </form>
      </Card>
    </div>
  );
}
