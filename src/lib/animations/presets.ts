import type { Variants, Transition } from "motion/react";

export const EASE_PRECISION = [0.22, 1, 0.36, 1] as const;
export const EASE_UI_SNAPPY = [0.16, 1, 0.3, 1] as const;
export const EASE_LINEAR_FLOW = [0, 0, 1, 1] as const;

export const SPRING_TACTILE: Transition = {
  type: "spring",
  stiffness: 420,
  damping: 32,
  mass: 0.8,
};

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: 0.28, ease: EASE_PRECISION },
  },
  exit: { opacity: 0, transition: { duration: 0.16 } },
};

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.46, ease: EASE_PRECISION },
  },
  exit: { opacity: 0, y: -8, transition: { duration: 0.18 } },
};

export const staggerContainer: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.06,
      delayChildren: 0.04,
    },
  },
};

export const staggerGrid: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.045,
      delayChildren: 0.02,
    },
  },
};

export const scaleIn: Variants = {
  hidden: { opacity: 0, scale: 0.96 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: { duration: 0.26, ease: EASE_UI_SNAPPY },
  },
  exit: {
    opacity: 0,
    scale: 0.97,
    transition: { duration: 0.16, ease: EASE_UI_SNAPPY },
  },
};

export const slideIn = (direction: "left" | "right" = "right"): Variants => ({
  hidden: { opacity: 0, x: direction === "right" ? 24 : -24 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.3, ease: EASE_PRECISION },
  },
  exit: {
    opacity: 0,
    x: direction === "right" ? 16 : -16,
    transition: { duration: 0.18 },
  },
});

export const pageTransition: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.32, ease: EASE_PRECISION },
  },
  exit: { opacity: 0, y: -6, transition: { duration: 0.16 } },
};

export const modalTransition: Variants = {
  hidden: { opacity: 0, scale: 0.95, y: 10 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: 0.24, ease: EASE_UI_SNAPPY },
  },
  exit: {
    opacity: 0,
    scale: 0.96,
    y: 6,
    transition: { duration: 0.16, ease: EASE_UI_SNAPPY },
  },
};

export const cardHover = {
  rest: { y: 0, scale: 1 },
  hover: {
    y: -2,
    transition: { duration: 0.18, ease: EASE_UI_SNAPPY },
  },
  tap: {
    scale: 0.99,
    transition: { duration: 0.1 },
  },
};

export const numberTransition: Transition = {
  type: "spring",
  stiffness: 120,
  damping: 20,
  mass: 0.7,
};

export const revealOnScroll: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.52, ease: EASE_PRECISION },
  },
};

export const textReveal: Variants = {
  hidden: { opacity: 0, y: 18 },
  visible: (delay = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.62, delay, ease: EASE_PRECISION },
  }),
};

export const gradientShift: Variants = {
  initial: { backgroundPosition: "0% 50%" },
  animate: {
    backgroundPosition: ["0% 50%", "100% 50%", "0% 50%"],
    transition: { duration: 8, repeat: Infinity, ease: "linear" },
  },
};

export const floatingElement: Variants = {
  initial: { y: 0 },
  animate: {
    y: [-3, 3, -3],
    transition: { duration: 5.5, repeat: Infinity, ease: "easeInOut" },
  },
};

export const glowPulse: Variants = {
  initial: { opacity: 0.65 },
  animate: {
    opacity: [0.65, 1, 0.65],
    transition: { duration: 2.4, repeat: Infinity, ease: "easeInOut" },
  },
};

export const progressFill = (ratio: number): Variants => ({
  hidden: { scaleX: 0, originX: 0 },
  visible: {
    scaleX: Math.max(0, Math.min(1, ratio)),
    originX: 0,
    transition: { duration: 0.65, ease: EASE_PRECISION },
  },
});
