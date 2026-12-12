"use client";

import React, { useState } from "react";
import { Cpu, FlaskConical, RefreshCw, ShieldAlert, Zap } from "lucide-react";
import { Card, PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";

type ScenarioCode =
  | "PEAK_SURGE_TEST"
  | "GPU_FAILURE_RECOVERY"
  | "SLA_BREACH_CREDIT"
  | "RESET_DEMO_STATE";

const SCENARIOS: Array<{
  code: ScenarioCode;
  title: string;
  desc: string;
  icon: React.ReactNode;
}> = [
  {
    code: "PEAK_SURGE_TEST",
    title: "Peak Surge Test",
    desc: "Raise simulated CLUSTER-A utilization.",
    icon: <Zap className="h-4 w-4 text-[var(--status-warning)]" />,
  },
  {
    code: "GPU_FAILURE_RECOVERY",
    title: "GPU Failure Recovery",
    desc: "Mark one simulated node DEGRADED.",
    icon: <Cpu className="h-4 w-4 text-[var(--status-critical)]" />,
  },
  {
    code: "SLA_BREACH_CREDIT",
    title: "SLA Breach Credit",
    desc: "Create a simulated breach & pending credit.",
    icon: <ShieldAlert className="h-4 w-4 text-[var(--accent-violet)]" />,
  },
  {
    code: "RESET_DEMO_STATE",
    title: "Reset Demo State",
    desc: "Restore clusters to HEALTHY / AVAILABLE.",
    icon: <RefreshCw className="h-4 w-4 text-[var(--accent-cyan)]" />,
  },
];

export default function AdminDemoCenterPage() {
  const { pushToast } = useToast();
  const [confirmScenario, setConfirmScenario] = useState<(typeof SCENARIOS)[number] | null>(null);
  const [busyCode, setBusyCode] = useState<ScenarioCode | null>(null);
  const [lastResult, setLastResult] = useState<string | null>(null);

  const runConfirmedScenario = async () => {
    if (!confirmScenario) return;
    const { code, title } = confirmScenario;
    setBusyCode(code);
    try {
      const res = await fetch("/api/admin/demo-center", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenarioCode: code }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast({
          tone: "error",
          title: `Failed: ${title}`,
          description: json?.error?.message,
        });
        return;
      }
      setLastResult(json.summary);
      pushToast({ tone: "success", title, description: json.summary });
      setConfirmScenario(null);
    } finally {
      setBusyCode(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeading title="Demo Center" />

      {lastResult && (
        <Card className="px-4 py-3 text-xs text-[var(--status-healthy)]">
          {lastResult}
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {SCENARIOS.map((s) => (
          <Card key={s.code} className="p-5 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--bg-elevated)]">
                {s.icon}
              </span>
              <div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">{s.title}</h3>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">{s.desc}</p>
              </div>
            </div>
            <Button
              size="sm"
              variant="secondary"
              disabled={busyCode !== null}
              leftIcon={<FlaskConical className="h-3.5 w-3.5" />}
              onClick={() => setConfirmScenario(s)}
            >
              Run
            </Button>
          </Card>
        ))}
      </div>

      <Modal
        open={Boolean(confirmScenario)}
        onClose={() => setConfirmScenario(null)}
        title={`Confirm ${confirmScenario?.title ?? "Action"}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmScenario(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={busyCode !== null}
              onClick={() => void runConfirmedScenario()}
            >
              {busyCode ? "Running..." : "Confirm & Run"}
            </Button>
          </>
        }
      >
        <p className="text-xs text-[var(--text-secondary)]">
          {confirmScenario?.desc} This executes locally against SQLite and records an audit event.
        </p>
      </Modal>
    </div>
  );
}
