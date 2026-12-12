"use client";

import React, { useState } from "react";
import { CreditCard, ShieldCheck } from "lucide-react";
import { Card, PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";

export default function DashboardBillingPage() {
  const { pushToast } = useToast();
  const [mode, setMode] = useState<"OFFLINE_DEMO" | "STRIPE_TEST">("OFFLINE_DEMO");
  const [simModalOpen, setSimModalOpen] = useState(false);

  return (
    <div className="space-y-6">
      <PageHeading
        title="Billing & Checkout Modes"
        description="Switch cleanly between Official Stripe Test Mode and zero-credential Offline Demo Mode."
        badge={<DemoDataBadge label={mode === "OFFLINE_DEMO" ? "Offline Demo Mode" : "Stripe Test Mode"} />}
      />

      <Card className="p-6 border-violet-400/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-cyan-300" />
            <h2 className="text-base font-semibold text-white">Active Payment Mode Preview</h2>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {mode === "OFFLINE_DEMO"
              ? "Offline Demo Mode simulates Stripe Checkout & HMAC-signed webhooks locally with zero API keys."
              : "Stripe Test Mode connects via official stripe SDK using test-only keys (live keys blocked)."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant={mode === "OFFLINE_DEMO" ? "primary" : "secondary"}
            onClick={() => setMode("OFFLINE_DEMO")}
          >
            Offline Demo Mode
          </Button>
          <Button
            size="sm"
            variant={mode === "STRIPE_TEST" ? "primary" : "secondary"}
            onClick={() => setMode("STRIPE_TEST")}
          >
            Stripe Test Preview
          </Button>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card className="p-6 space-y-3">
          <span className="text-xs uppercase tracking-wider text-[var(--text-tertiary)]">
            Customer Mapping
          </span>
          <p className="text-sm font-mono-tabular text-white">
            {mode === "OFFLINE_DEMO" ? "demo_cus_nebula_vfx_01" : "cus_test_99xNebulaVFX"}
          </p>
          <StatusBadge label="SYNCED" tone="healthy" />
        </Card>

        <Card className="p-6 space-y-3">
          <span className="text-xs uppercase tracking-wider text-[var(--text-tertiary)]">
            Interactive Demo Checkout
          </span>
          <p className="text-xs text-[var(--text-secondary)]">
            Preview pending Quote QT-2051 ($169.40) checkout simulation.
          </p>
          <Button size="sm" onClick={() => setSimModalOpen(true)}>
            Open Demo Checkout Preview
          </Button>
        </Card>
      </div>

      <Modal
        open={simModalOpen}
        onClose={() => setSimModalOpen(false)}
        title="Offline Demo Checkout Simulator"
        description="Simulates Stripe Checkout Session & signed webhook reconciliation."
        footer={
          <>
            <Button variant="secondary" onClick={() => setSimModalOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                setSimModalOpen(false);
                pushToast({
                  tone: "success",
                  title: "Simulated Payment Succeeded",
                  description: "Phase 6 wires this directly to /api/webhooks/demo.",
                });
              }}
            >
              Simulate Payment Success
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div className="flex items-center gap-2 rounded-lg bg-emerald-500/10 border border-emerald-500/25 p-3 text-emerald-200">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>Zero real currency charged. Full idempotency pipeline executes locally in Phase 6.</span>
          </div>
          <div className="rounded-lg bg-[var(--bg-inset)] p-3 font-mono-tabular space-y-1">
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Quote:</span>
              <span>QT-2051</span>
            </div>
            <div className="flex justify-between font-bold text-white">
              <span>Amount:</span>
              <span>$169.40 USD</span>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
