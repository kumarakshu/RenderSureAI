"use client";

import React, { useEffect, useState } from "react";
import { CheckCheck } from "lucide-react";
import { Card, PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState, LoadingSkeleton } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";

interface DbNotification {
  id: string;
  category: string;
  severity: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export default function DashboardNotificationsPage() {
  const { pushToast } = useToast();
  const [items, setItems] = useState<DbNotification[]>([]);
  const [loading, setLoading] = useState(true);

  const loadNotifications = async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setItems(data.notifications ?? []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadNotifications();
  }, []);

  const markRead = async (id: string) => {
    const res = await fetch(`/api/notifications/${id}/read`, { method: "PATCH" });
    if (res.ok) {
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    }
  };

  const markAllRead = async () => {
    const res = await fetch("/api/notifications", { method: "PATCH" });
    if (res.ok) {
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      pushToast({ tone: "success", title: "All notifications marked as read" });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeading
        title="Notifications"
        description="Tenant-scoped workspace alerts stored in SQLite."
        badge={<DemoDataBadge label="SQLite Persisted" />}
        actions={
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<CheckCheck className="h-4 w-4" />}
            onClick={markAllRead}
          >
            Mark All Read
          </Button>
        }
      />

      {loading ? (
        <LoadingSkeleton lines={4} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No notifications yet"
          description="Workspace notifications for quotes, render milestones, and invoices appear here."
        />
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <Card
              key={n.id}
              className={
                n.isRead
                  ? "p-4 opacity-80"
                  : "p-4 border-cyan-400/35 bg-[#0F172C]"
              }
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <StatusBadge label={n.category} />
                    {!n.isRead && (
                      <span className="h-2 w-2 rounded-full bg-cyan-400" aria-label="Unread" />
                    )}
                  </div>
                  <h3 className="text-sm font-semibold text-white">{n.title}</h3>
                  <p className="text-xs text-[var(--text-secondary)]">{n.message}</p>
                </div>
                <div className="flex flex-col items-end gap-2 shrink-0">
                  <span className="text-[11px] font-mono-tabular text-[var(--text-tertiary)]">
                    {new Date(n.createdAt).toLocaleString()}
                  </span>
                  {!n.isRead && (
                    <Button size="sm" variant="ghost" onClick={() => markRead(n.id)}>
                      Mark read
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
