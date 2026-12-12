# RenderSure AI — Advanced Motion Design System

## 1. Motion Philosophy

Motion in RenderSure AI communicates **infrastructure state, determinism, and computational flow** — never gratuitous visual noise. Every transition reinforces spatial hierarchy, confirms user intent, or visualizes real-time GPU scheduling.

### Core Rules
1. **GPU-Composited Properties Only**: Animate `transform` (`translate`, `scale`) and `opacity`. Never animate `width`, `height`, `top`, `left`, or expensive CSS `filter: blur()` continuously (use `scaleX` for progress bars!).
2. **Reduced Motion Compliance**: Wrap root layout in `<MotionConfig reducedMotion="user">` from `motion/react` and pair CSS animations with `@media (prefers-reduced-motion: reduce)` fallbacks that snap opacity cleanly with zero spatial displacement.
3. **Budgeted Continuous Animations**: Only live telemetry indicators (active GPU node pulse, simulator progress tick) may run continuously, using lightweight CSS keyframe opacity/transform loops.
4. **Orchestrated Stagger**: Containers stagger child cards by `45ms–60ms` so complex dashboards settle in under `450ms` total.

---

## 2. Timing & Easing Curves

| Curve Name | Definition | Use Case |
| :--- | :--- | :--- |
| `EASE_PRECISION` | `[0.22, 1, 0.36, 1]` | Page reveals, hero typography, card entrances, drawer slides (fast start, silky deceleration). |
| `EASE_UI_SNAPPY` | `[0.16, 1, 0.3, 1]` | Modals, dropdowns, tabs, tooltip popovers. |
| `EASE_LINEAR_FLOW` | `[0, 0, 1, 1]` | Progress bars, frame scrubbers, streaming telemetry tickers. |
| `SPRING_TACTILE` | `{ type: "spring", stiffness: 420, damping: 32, mass: 0.8 }` | Interactive buttons, toggle switches, shared `layoutId` active tab/nav indicator. |
| `SPRING_NUMBER` | `{ type: "spring", stiffness: 120, damping: 20 }` | Animated KPI numeric counters (`numberTransition`). |

### Standard Durations
- **Micro-interaction** (hover, press, focus): `120ms – 180ms`
- **Component transition** (modal, tab, dropdown): `220ms – 280ms`
- **Page / Section reveal**: `360ms – 520ms`
- **KPI / Chart data morph**: `450ms – 650ms`

---

## 3. Canonical Reusable Motion Presets (`src/components/motion/presets.ts`)

All application components import from a single preset library to guarantee uniform physics across every route.

```typescript
import type { Variants, Transition } from "motion/react";

export const EASE_PRECISION = [0.22, 1, 0.36, 1] as const;
export const EASE_UI_SNAPPY = [0.16, 1, 0.3, 1] as const;

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: 0.28, ease: EASE_PRECISION },
  },
  exit: { opacity: 0, transition: { duration: 0.16 } },
};

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.42, ease: EASE_PRECISION },
  },
  exit: { opacity: 0, y: -8, transition: { duration: 0.18 } },
};

export const staggerContainer: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.055,
      delayChildren: 0.04,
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
```

---

## 4. Domain-Specific Motion Choreographies

### 4.1 Landing Page Choreography
1. **Hero Entrance (`0ms – 650ms`)**:
   - Badge & eyebrow pill fades in (`0ms`).
   - Staggered headline lines reveal via `fadeUp` with subtle `clip-path` / `y: 16 -> 0` (`80ms`, `150ms`).
   - Supporting paragraph (`220ms`) and dual CTAs (`290ms`) enter smoothly.
   - Hero GPU Infrastructure Rig scales in (`320ms`) and initiates steady data-packet SVG path flow.
2. **Subtle Background Particles**:
   - Lightweight `<canvas>` starfield/compute-mesh grid (`<= 40` low-opacity points, `requestAnimationFrame` throttled or paused when off-viewport via `IntersectionObserver`). Zero heavy WebGL shaders so standard laptops maintain 60fps.
3. **Scroll Section Reveals**:
   - Triggered via `viewport={{ once: true, amount: 0.2 }}` using `staggerContainer` + `fadeUp` so sections never re-flash when scrolling back up.
4. **Interactive Feature Cards**:
   - Pointer-tracked subtle border spotlight (`radial-gradient` following mouse coordinates via CSS variables `--mouse-x`, `--mouse-y` without React re-renders).

### 4.2 Dashboard Choreography
- **Page Transitions**: Lightweight `pageTransition` wrapper around main route outlets.
- **Sidebar Active Indicator**: Shared `layoutId="sidebar-active-pill"` gliding smoothly between navigation routes.
- **Animated KPI Numbers**: `<AnimatedCounter value={...} />` using Motion `useSpring` + `useTransform` formatted in `JetBrains Mono` (`tabular-nums`).
- **Animated Tabs**: Shared `layoutId` underline pill for lane selectors (`STANDARD` / `PRIORITY` / `RUSH`) and billing periods.
- **Skeleton Loaders**: Shimmer gradient translated horizontally via `transform: translateX(...)` matching exact card/table row dimensions to eliminate layout shift (CLS = 0).
- **Toast Notifications**: Slide in from bottom-right with `slideIn("right")`, auto-dismiss progress bar via `scaleX: 1 -> 0`.

### 4.3 GPU Infrastructure Visualization Specification
The signature visual component (`<GPUClusterVisualizer />`) renders across the Landing Page, Customer Capacity view, and Admin Infrastructure Console:

1. **Cluster Cards & Capacity Blocks**:
   - Each `GPUCluster` renders a matrix of `GPUResource` cells (e.g., 8–32 nodes per cluster).
   - Each node displays a crisp `2px` border-radius micro-tile colored strictly by health & allocation state:
     - `AVAILABLE`: Slate graphite (`#1E293B`), subtle border.
     - `ACTIVE_RENDER`: Bright Cyan (`#06B6D4`) with CSS `@keyframes` soft inner pulse (`opacity: 0.7 -> 1.0`, `2.2s ease-in-out infinite`).
     - `RESERVED`: Electric Violet (`#7C3AED`) with crisp diagonal hatch SVG pattern.
     - `DEGRADED`: Amber (`#F59E0B`).
     - `OFFLINE / MAINTENANCE`: Rose/Muted (`#F43F5E` at 35% opacity).
2. **Utilization Bars**:
   - Stacked horizontal bar using GPU-accelerated `scaleX` transforms showing `[Active % | Reserved % | Headroom %]`.
3. **Workload Transitions**:
   - When a job is quoted/reserved in real time or triggered in Demo Center, affected capacity blocks smoothly transition color and highlight a glowing `1px` reservation bracket over the time-slot timeline.
4. **Interactive Inspection**:
   - Hovering or clicking any node opens a snappy popover (`scaleIn`) displaying `Node ID`, `GPU Model (e.g., RTX 6000 Ada / H100)`, `VRAM Usage`, `Assigned Job`, and `Node Health`.
