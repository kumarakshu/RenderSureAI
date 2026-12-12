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
        "rounded-[14px] glass-surface border border-[var(--border-subtle)] shadow-[var(--elevation-card)]",
        interactive &&
          "transition-all duration-200 hover:border-[var(--border-default)] hover:shadow-[var(--elevation-hover)]",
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
        "rounded-[16px] glass-surface border border-[var(--border-subtle)] shadow-[var(--elevation-card)]",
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
        "max-w-2xl",
        align === "center" && "mx-auto text-center",
        className
      )}
    >
      {eyebrow && (
        <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--accent-violet)] mb-2.5">
          {eyebrow}
        </p>
      )}
      <h2 className="type-display-md text-[var(--text-primary)]">{title}</h2>
      {description && (
        <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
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
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="type-page-title text-[var(--text-primary)]">{title}</h1>
          {badge}
        </div>
        {description && (
          <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">{description}</p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
    </div>
  );
}
