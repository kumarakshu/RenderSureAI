"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, Trash2 } from "lucide-react";
import { Card, PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { LoadingSkeleton } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";

interface UserProfileResponse {
  id: string;
  email: string;
  fullName: string;
  role: string;
  company: { id: string; name: string; defaultCurrency: string } | null;
  sessions: Array<{
    id: string;
    userAgent: string | null;
    ipAddress: string | null;
    createdAt: string;
    expiresAt: string;
  }>;
}

export default function DashboardProfilePage() {
  const router = useRouter();
  const { pushToast } = useToast();
  const [profile, setProfile] = useState<UserProfileResponse | null>(null);
  const [fullName, setFullName] = useState("");
  const [saving, setSaving] = useState(false);

  const loadProfile = async () => {
    const res = await fetch("/api/users/me", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setProfile(data.user);
      setFullName(data.user.fullName);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/users/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.user) {
          setProfile(data.user);
          setFullName(data.user.fullName);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/users/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast({
          tone: "error",
          title: "Profile Update Failed",
          description: data?.error?.message ?? "Invalid input.",
        });
        return;
      }
      setProfile((p) => (p ? { ...p, fullName: data.user.fullName } : p));
      pushToast({
        tone: "success",
        title: "Profile Saved",
        description: "Updated in SQLite and logged to AuditLog.",
      });
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    const res = await fetch(`/api/users/sessions/${sessionId}/revoke`, {
      method: "POST",
    });
    if (res.ok) {
      pushToast({ tone: "info", title: "Session Revoked" });
      await loadProfile();
    }
  };

  if (!profile) {
    return (
      <div className="space-y-6 max-w-3xl">
        <PageHeading title="User Profile & Sessions" />
        <LoadingSkeleton lines={5} />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeading
        title="User Profile & Sessions"
        description="Manage your personal account identity and active HttpOnly sessions."
        badge={<DemoDataBadge label="SQLite Persisted" />}
      />

      <Card className="p-6 space-y-5">
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label htmlFor="prof-name" className="block text-xs text-[var(--text-secondary)] mb-1.5">
              Full Name
            </label>
            <input
              id="prof-name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="h-10 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-inset)] px-3 text-sm text-white focus:border-violet-400 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs pt-2 border-t border-[var(--border-subtle)]">
            <div>
              <span className="block text-[var(--text-tertiary)]">Email</span>
              <span className="font-mono-tabular text-white">{profile.email}</span>
            </div>
            <div>
              <span className="block text-[var(--text-tertiary)]">Studio Company</span>
              <span className="text-white font-medium">{profile.company?.name ?? "Platform Ops"}</span>
            </div>
            <div>
              <span className="block text-[var(--text-tertiary)]">Assigned Role</span>
              <StatusBadge label={profile.role} tone="reserved" />
            </div>
          </div>

          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save Profile"}
          </Button>
        </form>
      </Card>

      <Card className="p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-cyan-300" />
          <h2 className="type-section-title text-white">Active Sessions ({profile.sessions.length})</h2>
        </div>

        <div className="space-y-2.5">
          {profile.sessions.map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between gap-4 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3 text-xs"
            >
              <div className="min-w-0">
                <p className="font-mono-tabular text-white truncate">
                  {s.ipAddress ?? "127.0.0.1"} · {s.userAgent ?? "Local Browser"}
                </p>
                <span className="text-[11px] text-[var(--text-tertiary)]">
                  Expires {new Date(s.expiresAt).toLocaleDateString()}
                </span>
              </div>
              <Button
                size="sm"
                variant="danger"
                leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                onClick={() => handleRevokeSession(s.id)}
              >
                Revoke
              </Button>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
