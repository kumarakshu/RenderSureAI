"use client";

import React from "react";
import { motion } from "motion/react";
import { SPRING_TACTILE } from "@/lib/animations/presets";
import { cn } from "@/lib/utils/cn";

export interface TabOption {
  id: string;
  label: string;
  badge?: string | number;
}

export function Tabs({
  options,
  value,
  onChange,
  layoutId = "rendersure-tabs",
  className,
}: {
  options: TabOption[];
  value: string;
  onChange: (id: string) => void;
  layoutId?: string;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={cn(
        "inline-flex items-center gap-1 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-1 overflow-x-auto max-w-full",
        className
      )}
    >
      {options.map((tab) => {
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={cn(
              "relative flex items-center gap-2 rounded-[9px] px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer",
              active
                ? "text-[var(--text-primary)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={SPRING_TACTILE}
                className="absolute inset-0 rounded-[9px] bg-[var(--bg-elevated)] border border-[var(--border-default)] shadow-sm"
              />
            )}
            <span className="relative z-10">{tab.label}</span>
            {tab.badge !== undefined && (
              <span className="relative z-10 rounded-full bg-white/10 px-1.5 py-0.2 text-[10px] font-mono-tabular">
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
