"use client";

import React from "react";
import { cn } from "@/lib/utils/cn";

export function Card({
  children,
  className,
  interactive = false,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { interactive?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-[14px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-[var(--elevation-card)]",
        interactive &&
          "transition-all duration-200 hover:border-violet-400/35 hover:shadow-[var(--elevation-hover)] hover:-translate-y-0.5",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function GlassPanel({
  children,
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-[18px] bg-[#0D1323]/88 backdrop-blur-md border border-[var(--border-default)] shadow-[var(--elevation-modal)]",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  align?: "left" | "center";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "max-w-3xl",
        align === "center" && "mx-auto text-center",
        className
      )}
    >
      {eyebrow && (
        <div
          className={cn(
            "inline-flex items-center gap-2 rounded-full border border-violet-400/25 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-300 mb-4",
            align === "center" && "mx-auto"
          )}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
          <span>{eyebrow}</span>
        </div>
      )}
      <h2 className="type-display-md text-[var(--text-primary)]">{title}</h2>
      {description && (
        <p className="mt-3 text-[15px] leading-relaxed text-[var(--text-secondary)]">
          {description}
        </p>
      )}
    </div>
  );
}

export function PageHeading({
  title,
  description,
  badge,
  actions,
}: {
  title: string;
  description?: string;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-6 border-b border-[var(--border-subtle)]">
      <div>
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="type-page-title text-[var(--text-primary)]">{title}</h1>
          {badge}
        </div>
        {description && (
          <p className="mt-1 text-sm text-[var(--text-secondary)]">{description}</p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2.5 flex-wrap">{actions}</div>}
    </div>
  );
}
