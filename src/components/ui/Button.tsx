"use client";

import React from "react";
import { motion, type HTMLMotionProps } from "motion/react";
import { cn } from "@/lib/utils/cn";
import { SPRING_TACTILE } from "@/lib/animations/presets";

export interface ButtonProps
  extends Omit<HTMLMotionProps<"button">, "children"> {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "cyan";
  size?: "sm" | "md" | "lg";
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  children?: React.ReactNode;
}

const VARIANT_CLASSES: Record<NonNullable<ButtonProps["variant"]>, string> = {
  primary:
    "bg-cta-gradient text-white hover:brightness-110 border border-violet-400/25 shadow-[0_8px_24px_-6px_rgba(124,58,237,0.55)]",
  secondary:
    "bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-default)] hover:bg-[var(--bg-interactive)] hover:border-slate-400/35",
  ghost:
    "bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/5 border border-transparent",
  danger:
    "bg-rose-500/15 text-rose-300 border border-rose-500/30 hover:bg-rose-500/25",
  cyan:
    "bg-cyan-500/15 text-cyan-200 border border-cyan-400/30 hover:bg-cyan-500/25",
};

const SIZE_CLASSES: Record<NonNullable<ButtonProps["size"]>, string> = {
  sm: "h-8 px-3 text-xs gap-1.5 rounded-[8px]",
  md: "h-10 px-4 text-sm gap-2 rounded-[10px]",
  lg: "h-11 px-5 text-sm gap-2.5 rounded-[10px]",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      leftIcon,
      rightIcon,
      children,
      disabled,
      ...props
    },
    ref
  ) => {
    return (
      <motion.button
        ref={ref}
        whileHover={disabled ? undefined : { y: -1 }}
        whileTap={disabled ? undefined : { scale: 0.98 }}
        transition={SPRING_TACTILE}
        disabled={disabled}
        className={cn(
          "inline-flex items-center justify-center font-medium transition-colors cursor-pointer select-none whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed",
          VARIANT_CLASSES[variant],
          SIZE_CLASSES[size],
          className
        )}
        {...props}
      >
        {leftIcon && <span className="shrink-0">{leftIcon}</span>}
        <span>{children}</span>
        {rightIcon && <span className="shrink-0">{rightIcon}</span>}
      </motion.button>
    );
  }
);
Button.displayName = "Button";

export interface IconButtonProps
  extends Omit<HTMLMotionProps<"button">, "children"> {
  label: string;
  variant?: "ghost" | "secondary";
  size?: "sm" | "md";
  children?: React.ReactNode;
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ className, label, variant = "ghost", size = "md", children, ...props }, ref) => {
    return (
      <motion.button
        ref={ref}
        aria-label={label}
        title={label}
        whileTap={{ scale: 0.94 }}
        transition={SPRING_TACTILE}
        className={cn(
          "inline-flex items-center justify-center rounded-[10px] transition-colors cursor-pointer shrink-0",
          variant === "secondary"
            ? "bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-interactive)]"
            : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/5",
          size === "sm" ? "h-8 w-8" : "h-9 w-9",
          className
        )}
        {...props}
      >
        {children}
      </motion.button>
    );
  }
);
IconButton.displayName = "IconButton";
