"use client";

import React from "react";
import { motion } from "motion/react";
import { Card } from "@/components/ui/Card";
import { AnimatedCounter } from "@/components/animations/MotionPrimitives";
import { cn } from "@/lib/utils/cn";
import { EASE_PRECISION } from "@/lib/animations/presets";

export function MetricCard({
  label,
  value,
  numericValue,
  prefix,
  suffix,
  decimals = 0,
  delta,
  deltaTone = "neutral",
  subtitle,
  icon,
  className,
}: {
  label: string;
  value?: string;
  numericValue?: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  delta?: string;
  deltaTone?: "positive" | "negative" | "neutral" | "warning";
  subtitle?: string;
  icon?: React.ReactNode;
  className?: string;
}) {
  const deltaClasses: Record<typeof deltaTone, string> = {
    positive: "text-emerald-300 bg-emerald-500/12 border-emerald-500/25",
    negative: "text-rose-300 bg-rose-500/12 border-rose-500/25",
    warning: "text-amber-300 bg-amber-500/12 border-amber-500/25",
    neutral: "text-slate-300 bg-slate-500/12 border-slate-500/25",
  };

  return (
    <Card interactive className={cn("p-5 flex flex-col justify-between gap-3", className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="type-label uppercase text-[var(--text-secondary)]">{label}</span>
        {icon && (
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-violet-300">
            {icon}
          </span>
        )}
      </div>
      <div className="flex items-baseline justify-between gap-2 flex-wrap">
        <div className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[var(--text-primary)] font-mono-tabular">
          {typeof numericValue === "number" ? (
            <AnimatedCounter
              value={numericValue}
              prefix={prefix}
              suffix={suffix}
              decimals={decimals}
            />
          ) : (
            value
          )}
        </div>
        {delta && (
          <span
            className={cn(
              "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium font-mono-tabular",
              deltaClasses[deltaTone]
            )}
          >
            {delta}
          </span>
        )}
      </div>
      {subtitle && <p className="type-meta text-[var(--text-tertiary)]">{subtitle}</p>}
    </Card>
  );
}

export function ProgressBar({
  value,
  max = 100,
  tone = "cyan",
  label,
  showPercent = false,
  className,
}: {
  value: number;
  max?: number;
  tone?: "cyan" | "violet" | "healthy" | "warning" | "critical";
  label?: string;
  showPercent?: boolean;
  className?: string;
}) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  const ratio = pct / 100;

  const barColors: Record<typeof tone, string> = {
    cyan: "from-cyan-400 to-blue-400",
    violet: "from-violet-500 to-purple-400",
    healthy: "from-emerald-500 to-teal-400",
    warning: "from-amber-500 to-yellow-400",
    critical: "from-rose-500 to-pink-500",
  };

  return (
    <div className={cn("w-full", className)}>
      {(label || showPercent) && (
        <div className="mb-1.5 flex items-center justify-between text-xs">
          {label && <span className="text-[var(--text-secondary)]">{label}</span>}
          {showPercent && (
            <span className="font-mono-tabular text-[var(--text-primary)]">
              {Math.round(pct)}%
            </span>
          )}
        </div>
      )}
      <div
        role="progressbar"
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ?? "Progress"}
        className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-inset)] border border-[var(--border-subtle)]"
      >
        <motion.div
          initial={{ scaleX: 0 }}
          animate={{ scaleX: ratio }}
          transition={{ duration: 0.6, ease: EASE_PRECISION }}
          style={{ originX: 0 }}
          className={cn("h-full w-full rounded-full bg-gradient-to-r", barColors[tone])}
        />
      </div>
    </div>
  );
}
