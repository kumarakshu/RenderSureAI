"use client";

import React, { useEffect, useState } from "react";
import { Card, PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { LoadingSkeleton } from "@/components/ui/EmptyState";
import { useSessionUser } from "@/components/auth/SessionProvider";
import { useToast } from "@/components/ui/Toast";

interface SystemSettingRow {
  id: string;
  key: string;
  valueJson: string;
  category: string;
  description: string;
}

export default function AdminSettingsPage() {
  const sessionUser = useSessionUser();
  const { pushToast } = useToast();
  const [settings, setSettings] = useState<SystemSettingRow[]>([]);
  const [draftValues, setDraftValues] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const isSuperAdmin = sessionUser?.role === "SUPER_ADMIN";

  useEffect(() => {
    fetch("/api/admin/settings", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.settings) {
          setSettings(data.settings);
          const initDrafts: Record<string, string> = {};
          for (const s of data.settings as SystemSettingRow[]) {
            initDrafts[s.key] = s.valueJson;
          }
          setDraftValues(initDrafts);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (key: string) => {
    setSavingKey(key);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key,
          valueJson: draftValues[key],
          reason: "Admin console update",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast({
          tone: "error",
          title: "Setting Update Failed",
          description: data?.error?.message ?? "Forbidden or invalid value.",
        });
        return;
      }
      pushToast({
        tone: "success",
        title: `Updated ${key}`,
        description: "Persisted to SQLite & recorded in AuditLog.",
      });
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeading
        title="System Settings"
        description="Global platform settings backed by SQLite. Mutations require SUPER_ADMIN role and generate an immutable audit event."
        badge={<DemoDataBadge label="SQLite + RBAC Enforced" />}
      />

      {!isSuperAdmin && (
        <Card className="p-4 border-amber-400/35 bg-amber-500/10 text-xs text-amber-200">
          Read-only view: signed in as <strong>{sessionUser?.role}</strong>. Only <strong>SUPER_ADMIN</strong> may persist system setting changes.
        </Card>
      )}

      {loading ? (
        <LoadingSkeleton lines={5} />
      ) : (
        <div className="space-y-3">
          {settings.map((s) => (
            <Card key={s.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono-tabular text-xs font-bold text-cyan-300">{s.key}</span>
                  <StatusBadge label={s.category} />
                </div>
                <p className="text-xs text-[var(--text-secondary)]">{s.description}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <input
                  aria-label={`Value for ${s.key}`}
                  disabled={!isSuperAdmin}
                  value={draftValues[s.key] ?? ""}
                  onChange={(e) =>
                    setDraftValues((prev) => ({ ...prev, [s.key]: e.target.value }))
                  }
                  className="h-9 w-44 rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-inset)] px-3 font-mono-tabular text-xs text-white disabled:opacity-60"
                />
                {isSuperAdmin && (
                  <Button
                    size="sm"
                    disabled={savingKey === s.key}
                    onClick={() => handleSave(s.key)}
                  >
                    {savingKey === s.key ? "Saving..." : "Save"}
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
