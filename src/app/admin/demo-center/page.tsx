"use client";

import React from "react";
import { Cpu, FlaskConical, RefreshCw, ShieldAlert, Zap } from "lucide-react";
import { Card, PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DemoDataBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/Toast";

const SCENARIOS = [
  {
    code: "PEAK_SURGE_TEST",
    title: "Peak Cluster Utilization Surge (92%)",
    desc: "Simulates high queue congestion so dynamic pricing surge multipliers and PRIORITY upgrades trigger visibly.",
    icon: <Zap className="h-5 w-5 text-amber-300" />,
  },
  {
    code: "GPU_FAILURE_RECOVERY",
    title: "Simulated GPU Node Crash & Failover",
    desc: "Marks a rendering node DEGRADED mid-job and demonstrates automatic frame batch retry on healthy capacity.",
    icon: <Cpu className="h-5 w-5 text-rose-300" />,
  },
  {
    code: "SLA_BREACH_CREDIT",
    title: "SLA Breach Detection & Verified Credit",
    desc: "Advances job delay past grace buffer, opens SLACase, and calculates tiered policy compensation.",
    icon: <ShieldAlert className="h-5 w-5 text-violet-300" />,
  },
  {
    code: "RESET_DEMO_STATE",
    title: "Reset Local Demo Seed",
    desc: "Restores default 3 clusters, 64 simulated GPUs, sample studio jobs, and reconciled invoices.",
    icon: <RefreshCw className="h-5 w-5 text-cyan-300" />,
  },
];

export default function AdminDemoCenterPage() {
  const { pushToast } = useToast();

  return (
    <div className="space-y-6">
      <PageHeading
        title="Enterprise Demo Center"
        description="Trigger deterministic offline infrastructure, Stripe webhook, and SLA recovery scenarios."
        badge={<DemoDataBadge label="Zero-Cost Simulation Controls" />}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {SCENARIOS.map((s) => (
          <Card key={s.code} interactive className="p-6 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)]">
                  {s.icon}
                </span>
                <span className="font-mono-tabular text-[11px] text-[var(--text-tertiary)]">
                  {s.code}
                </span>
              </div>
              <h3 className="text-base font-semibold text-white pt-1">{s.title}</h3>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{s.desc}</p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<FlaskConical className="h-3.5 w-3.5" />}
              onClick={() =>
                pushToast({
                  tone: "info",
                  title: `Scenario Triggered (Preview): ${s.title}`,
                  description: "Full database mutation connects via DemoControlService in Phase 7.",
                })
              }
            >
              Run Scenario Preview
            </Button>
          </Card>
        ))}
      </div>
    </div>
  );
}
