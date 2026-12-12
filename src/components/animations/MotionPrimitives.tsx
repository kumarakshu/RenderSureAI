"use client";

import React, { useEffect, useState } from "react";
import { MotionConfig, motion, useReducedMotion, useSpring } from "motion/react";
import { fadeUp, pageTransition, revealOnScroll } from "@/lib/animations/presets";
import { cn } from "@/lib/utils/cn";

export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

export function PageMotionWrapper({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      variants={pageTransition}
      initial="hidden"
      animate="visible"
      exit="exit"
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function RevealOnScroll({
  children,
  className,
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <motion.div
      variants={revealOnScroll}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.16 }}
      transition={{ delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function MotionStaggerItem({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div variants={fadeUp} className={className}>
      {children}
    </motion.div>
  );
}

export function AnimatedCounter({
  value,
  prefix = "",
  suffix = "",
  decimals = 0,
  className,
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  const spring = useSpring(value, { stiffness: 120, damping: 20, mass: 0.7 });
  const [displayValue, setDisplayValue] = useState(value);

  useEffect(() => {
    if (!prefersReduced) {
      spring.set(value);
    }
  }, [value, spring, prefersReduced]);

  useEffect(() => {
    const unsubscribe = spring.on("change", (latest) => {
      setDisplayValue(latest);
    });
    return () => unsubscribe();
  }, [spring]);

  const activeValue = prefersReduced ? value : displayValue;
  const formatted =
    decimals > 0
      ? activeValue.toFixed(decimals)
      : Math.round(activeValue).toLocaleString("en-US");

  return (
    <span className={cn("font-mono-tabular", className)}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}
