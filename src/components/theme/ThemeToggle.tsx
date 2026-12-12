"use client";

import React from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme, type ThemePreference } from "@/components/theme/ThemeProvider";
import { cn } from "@/lib/utils/cn";

export function ThemeToggle({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  const { preference, resolvedTheme, setTheme } = useTheme();

  if (compact) {
    const nextTheme: ThemePreference =
      preference === "light" ? "dark" : preference === "dark" ? "system" : "light";
    const label =
      preference === "system"
        ? `Theme: System (${resolvedTheme})`
        : preference === "dark"
          ? "Theme: Dark (switch to System)"
          : "Theme: Light (switch to Dark)";

    return (
      <button
        type="button"
        onClick={() => setTheme(nextTheme)}
        aria-label={label}
        title={label}
        className={cn(
          "inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer",
          className
        )}
      >
        {preference === "system" ? (
          <Monitor className="h-3.5 w-3.5 text-[var(--accent-cyan)]" />
        ) : resolvedTheme === "dark" ? (
          <Moon className="h-3.5 w-3.5 text-[var(--accent-violet)]" />
        ) : (
          <Sun className="h-3.5 w-3.5 text-amber-500" />
        )}
        <span className="hidden sm:inline capitalize">{preference}</span>
      </button>
    );
  }

  const options: Array<{ id: ThemePreference; label: string; icon: React.ReactNode }> = [
    { id: "light", label: "Light", icon: <Sun className="h-3.5 w-3.5" /> },
    { id: "dark", label: "Dark", icon: <Moon className="h-3.5 w-3.5" /> },
    { id: "system", label: "System", icon: <Monitor className="h-3.5 w-3.5" /> },
  ];

  return (
    <div
      role="group"
      aria-label="Color theme preference"
      className={cn(
        "inline-flex items-center rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-elevated)] p-0.5",
        className
      )}
    >
      {options.map((opt) => {
        const active = preference === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => setTheme(opt.id)}
            aria-pressed={active}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
              active
                ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            )}
          >
            {opt.icon}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
