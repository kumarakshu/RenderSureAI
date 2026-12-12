import React from "react";
import { Card, PageHeading } from "@/components/ui/Card";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";

const WEBHOOK_LOGS = [
  { id: "evt_demo_001", type: "checkout.session.completed", mode: "OFFLINE_DEMO", sig: "Verified (HMAC)", status: "SUCCEEDED" },
  { id: "evt_test_1Qa2b", type: "checkout.session.completed", mode: "STRIPE_TEST", sig: "Verified (Stripe-Signature)", status: "SUCCEEDED" },
  { id: "evt_demo_002", type: "invoice.paid", mode: "OFFLINE_DEMO", sig: "Verified (HMAC)", status: "SUCCEEDED" },
];

export default function AdminBillingPage() {
  return (
    <div className="space-y-6">
      <PageHeading
        title="Payments & Webhook Inspector"
        description="Monitor Stripe Test Mode and Offline Demo webhook deliveries and idempotency keys."
        badge={<DemoDataBadge />}
      />
      <div className="space-y-3">
        {WEBHOOK_LOGS.map((w) => (
          <Card key={w.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="font-mono-tabular text-xs font-bold text-cyan-300">{w.id}</span>
              <p className="text-sm font-medium text-white mt-0.5">{w.type}</p>
              <span className="text-xs text-[var(--text-tertiary)]">{w.mode} · {w.sig}</span>
            </div>
            <StatusBadge label={w.status} />
          </Card>
        ))}
      </div>
    </div>
  );
}
