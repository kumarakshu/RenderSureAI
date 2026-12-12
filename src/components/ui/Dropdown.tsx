"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown } from "lucide-react";
import { scaleIn } from "@/lib/animations/presets";
import { cn } from "@/lib/utils/cn";

export interface DropdownItem {
  id: string;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  danger?: boolean;
  onSelect: () => void;
}

export function Dropdown({
  trigger,
  items,
  align = "right",
  label,
}: {
  trigger?: React.ReactNode;
  items: DropdownItem[];
  align?: "left" | "right";
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-2 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-elevated)] px-3 py-1.5 text-sm text-[var(--text-primary)] hover:bg-[var(--bg-interactive)] transition-colors cursor-pointer"
      >
        {trigger ?? (
          <>
            <span>{label ?? "Options"}</span>
            <ChevronDown
              className={cn("h-4 w-4 text-[var(--text-secondary)] transition-transform", open && "rotate-180")}
            />
          </>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            variants={scaleIn}
            initial="hidden"
            animate="visible"
            exit="exit"
            className={cn(
              "absolute z-50 mt-2 min-w-[220px] rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-elevated)] p-1.5 shadow-[var(--elevation-modal)]",
              align === "right" ? "right-0" : "left-0"
            )}
          >
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                onClick={() => {
                  item.onSelect();
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full items-start gap-2.5 rounded-[8px] px-3 py-2 text-left text-sm transition-colors cursor-pointer",
                  item.danger
                    ? "text-rose-300 hover:bg-rose-500/15"
                    : "text-[var(--text-primary)] hover:bg-white/5"
                )}
              >
                {item.icon && (
                  <span className="mt-0.5 shrink-0 text-[var(--text-secondary)]">
                    {item.icon}
                  </span>
                )}
                <span>
                  <span className="block font-medium">{item.label}</span>
                  {item.description && (
                    <span className="block text-xs text-[var(--text-tertiary)]">
                      {item.description}
                    </span>
                  )}
                </span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
