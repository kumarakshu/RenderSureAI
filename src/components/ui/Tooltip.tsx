"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { scaleIn } from "@/lib/animations/presets";
import { cn } from "@/lib/utils/cn";

export function Tooltip({
  content,
  children,
  className,
}: {
  content: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <span
      className={cn("relative inline-flex items-center", className)}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children}
      <AnimatePresence>
        {open && (
          <motion.div
            role="tooltip"
            variants={scaleIn}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-default)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] shadow-[var(--elevation-modal)]"
          >
            {content}
          </motion.div>
        )}
      </AnimatePresence>
    </span>
  );
}
