import React from "react";
import { Cpu } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-[14px] border border-dashed border-[var(--border-default)] bg-[var(--bg-surface)]/60 px-6 py-12 text-center",
        className
      )}
    >
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-violet-400/25 bg-violet-500/10 text-violet-300">
        {icon ?? <Cpu className="h-6 w-6" />}
      </div>
      <h3 className="text-base font-semibold text-[var(--text-primary)]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[var(--text-secondary)]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function LoadingSkeleton({
  className,
  lines = 3,
}: {
  className?: string;
  lines?: number;
}) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading content"
      className={cn(
        "rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3",
        className
      )}
    >
      {Array.from({ length: lines }).map((_, idx) => (
        <div
          key={idx}
          className={cn(
            "relative h-4 overflow-hidden rounded-md bg-[var(--bg-elevated)]",
            idx === 0 ? "w-1/3" : idx === lines - 1 ? "w-2/3" : "w-full"
          )}
        >
          <div className="animate-skeleton absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
        </div>
      ))}
    </div>
  );
}
