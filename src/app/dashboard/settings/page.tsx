"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card, PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { LoadingSkeleton } from "@/components/ui/EmptyState";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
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
          title: "Save failed",
          description: data?.error?.message,
        });
        return;
      }
      pushToast({ tone: "success", title: "Settings saved" });
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 max-w-2xl">
        <PageHeading title="Settings" />
        <LoadingSkeleton lines={5} />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <PageHeading title="Settings" />

      {/* 1. Appearance */}
      <Card className="p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="type-section-title text-[var(--text-primary)]">Appearance</h2>
          <p className="text-xs text-[var(--text-secondary)]">Theme preference</p>
        </div>
        <ThemeToggle />
      </Card>

      {/* 2. Account */}
      <Card className="p-5 space-y-4">
        <h2 className="type-section-title text-[var(--text-primary)]">Account</h2>
        <form onSubmit={handleSave} className="space-y-3.5">
          <div>
            <label htmlFor="set-company" className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Studio Name
            </label>
            <input
              id="set-company"
              disabled={!canEdit}
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="h-9 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-solid)] px-3 text-sm text-[var(--text-primary)] disabled:opacity-60"
            />
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label htmlFor="set-billing-email" className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Billing Email
              </label>
              <input
                id="set-billing-email"
                type="email"
                disabled={!canEdit}
                value={billingEmail}
                onChange={(e) => setBillingEmail(e.target.value)}
                className="h-9 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-solid)] px-3 text-sm text-[var(--text-primary)] disabled:opacity-60"
              />
            </div>

            <div>
              <label htmlFor="set-curr" className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Currency
              </label>
              <select
                id="set-curr"
                disabled={!canEdit}
                value={currency}
                onChange={(e) => setCurrency(e.target.value as "USD" | "EUR" | "GBP")}
                className="h-9 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-solid)] px-3 text-sm text-[var(--text-primary)] disabled:opacity-60"
              >
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
              </select>
            </div>
          </div>

          {canEdit && (
            <div className="pt-1">
              <Button type="submit" size="sm" disabled={saving}>
                {saving ? "Saving..." : "Save changes"}
              </Button>
            </div>
          )}
        </form>
      </Card>

      {/* 3. Security */}
      <Card className="p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h2 className="type-section-title text-[var(--text-primary)]">Security</h2>
          <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <span>Role:</span>
            <StatusBadge label={sessionUser?.role ?? "CUSTOMER"} />
          </div>
        </div>
        <Link href="/dashboard/profile">
          <Button size="sm" variant="secondary">
            Manage Profile & Sessions
          </Button>
        </Link>
      </Card>
    </div>
  );
}
