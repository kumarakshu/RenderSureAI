import React from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  PauseCircle,
  ShieldAlert,
  Sparkles,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";

export type BadgeTone =
  | "healthy"
  | "active"
  | "reserved"
  | "warning"
  | "critical"
  | "neutral";

const TONE_CLASSES: Record<BadgeTone, string> = {
  healthy: "bg-emerald-500/12 text-emerald-300 border-emerald-500/25",
  active: "bg-cyan-500/12 text-cyan-300 border-cyan-500/25",
  reserved: "bg-violet-500/15 text-violet-300 border-violet-500/30",
  warning: "bg-amber-500/12 text-amber-300 border-amber-500/25",
  critical: "bg-rose-500/12 text-rose-300 border-rose-500/25",
  neutral: "bg-slate-500/12 text-slate-300 border-slate-500/25",
};

const TONE_ICONS: Record<BadgeTone, React.ReactNode> = {
  healthy: <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />,
  active: <Activity className="h-3 w-3 shrink-0" aria-hidden="true" />,
  reserved: <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />,
  warning: <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />,
  critical: <XCircle className="h-3 w-3 shrink-0" aria-hidden="true" />,
  neutral: <PauseCircle className="h-3 w-3 shrink-0" aria-hidden="true" />,
};

export function inferStatusTone(status: string): BadgeTone {
  const s = status.toUpperCase();
  if (
    ["COMPLETED", "HEALTHY", "MET", "PAID", "FEASIBLE", "SUCCEEDED", "ACCEPTED"].includes(s)
  ) {
    return "healthy";
  }
  if (["RENDERING", "ACTIVE_RENDER", "MONITORING", "RUSH"].includes(s)) {
    return "active";
  }
  if (["SCHEDULED", "RESERVED", "PRIORITY", "COMPENSATED"].includes(s)) {
    return "reserved";
  }
  if (
    ["QUEUED", "PENDING", "DEGRADED", "AT_RISK", "FEASIBLE_WITH_PRIORITY", "OPEN", "MAINTENANCE"].includes(s)
  ) {
    return "warning";
  }
  if (
    ["FAILED", "REJECTED_INFEASIBLE", "NOT_FEASIBLE", "BREACH_DETECTED", "OFFLINE", "CANCELLED"].includes(s)
  ) {
    return "critical";
  }
  return "neutral";
}

export function StatusBadge({
  label,
  tone,
  pulse = false,
  icon,
  className,
}: {
  label: string;
  tone?: BadgeTone;
  pulse?: boolean;
  icon?: React.ReactNode;
  className?: string;
}) {
  const resolvedTone = tone ?? inferStatusTone(label);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide whitespace-nowrap",
        TONE_CLASSES[resolvedTone],
        className
      )}
    >
      {pulse ? (
        <span className="relative flex h-2 w-2" aria-hidden="true">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-current opacity-60" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-current" />
        </span>
      ) : (
        icon ?? TONE_ICONS[resolvedTone]
      )}
      <span>{label}</span>
    </span>
  );
}

export function DemoDataBadge({
  label = "Demo Data",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border border-cyan-400/25 bg-cyan-500/10 px-2 py-0.5 text-[11px] font-medium text-cyan-300",
        className
      )}
    >
      <Sparkles className="h-3 w-3" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function OpsConsoleBadge() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold tracking-wider text-amber-300">
      <ShieldAlert className="h-3 w-3" aria-hidden="true" />
      <span>OPS CONSOLE</span>
    </span>
  );
}
