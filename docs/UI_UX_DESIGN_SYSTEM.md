# RenderSure AI — UI/UX Design System & Experience Blueprint

## 1. Brand Identity & Aesthetic Direction

**RenderSure AI** is designed as an **elite, venture-backed GPU infrastructure & financial clarity platform**. Its visual signature sits at the intersection of precision engineering (Linear, Vercel, Raycast) and institutional financial trust (Stripe) — without copying any of them.

### Brand Personality
- **Intelligent & Deterministic**: Every visualization conveys real compute capacity, clear math, and predictable timing.
- **Calm Authority**: Deep midnight surfaces, generous negative space, crisp 1px structural hairlines, and razor-sharp typography.
- **Restrained Luminance**: Electric violet and bright cyan signal active compute, reservations, and guarantees — never decorative neon clutter.

### Strict Aesthetic Anti-Patterns (Prohibited)
- ❌ Excessive frosted-glass / heavy backdrop-blur stacks on every card.
- ❌ Over-saturated neon glows or multi-color rainbow gradients.
- ❌ Cramped 12-widget admin templates with noisy borders.
- ❌ Random decorative floating shapes or unmotivated looping animations.

---

## 2. Design Tokens (Colors, Typography, Spacing, Elevation)

### 2.1 Color System (CSS Custom Properties)

```css
:root {
  /* Core Surfaces */
  --bg-canvas: #060913;          /* Deep Midnight Black / Navy */
  --bg-surface: #0D1323;         /* Primary Card / Panel Surface */
  --bg-elevated: #141C32;        /* Dark Graphite Elevated Panels / Popovers */
  --bg-interactive: #1A2440;     /* Hover / Selected Table Row */
  --bg-inset: #04060D;           /* Code, terminal, inner telemetry wells */

  /* Structural Borders */
  --border-subtle: rgba(148, 163, 184, 0.12);
  --border-default: rgba(148, 163, 184, 0.20);
  --border-focus: rgba(139, 92, 246, 0.65);

  /* Brand & Accent Spectrum */
  --accent-violet: #7C3AED;      /* Primary Action / Brand Signature */
  --accent-violet-bright: #8B5CF6;
  --accent-violet-soft: rgba(124, 58, 237, 0.14);
  --accent-cyan: #06B6D4;        /* Live Telemetry / Active Compute */
  --accent-cyan-bright: #22D3EE;
  --accent-cyan-soft: rgba(6, 182, 212, 0.14);
  --accent-blue: #60A5FA;        /* Highlight / Links / Info */

  /* Typography Colors */
  --text-primary: #F8FAFC;       /* Crisp White */
  --text-secondary: #94A3B8;     /* Muted Slate */
  --text-tertiary: #64748B;      /* Metadata / Captions */
  --text-disabled: #475569;

  /* Semantic Status Tokens */
  --status-healthy: #10B981;     /* Guaranteed / On-Time / Paid */
  --status-healthy-bg: rgba(16, 185, 129, 0.12);
  --status-warning: #F59E0B;     /* High Load / Expiring Quote */
  --status-warning-bg: rgba(245, 158, 11, 0.12);
  --status-critical: #F43F5E;    /* Infeasible / SLA Breach / Offline */
  --status-critical-bg: rgba(244, 63, 94, 0.12);
  --status-reserved: #8B5CF6;    /* Reserved Capacity Block */
}
```

### 2.2 Typography Scale

- **Primary Sans**: `Plus Jakarta Sans` (loaded via `next/font/google`, fallback `system-ui, sans-serif`).
- **Monospace / Numerical**: `JetBrains Mono` with `font-variant-numeric: tabular-nums` for all prices, GPU minutes, frame counts, percentages, and countdowns.

| Token | Role | Desktop Size / Line Height | Weight | Tracking |
| :--- | :--- | :--- | :--- | :--- |
| `type-display-xl` | Hero Headline | `64px / 1.05` (`4rem`) | `700` | `-0.035em` |
| `type-display-md` | Section Headlines | `40px / 1.15` (`2.5rem`) | `700` | `-0.025em` |
| `type-page-title` | Dashboard Page Title | `28px / 1.25` (`1.75rem`) | `600` | `-0.02em` |
| `type-section-title` | Card / Panel Heading | `18px / 1.35` (`1.125rem`) | `600` | `-0.01em` |
| `type-body` | Standard Body Copy | `15px / 1.6` (`0.9375rem`) | `400` | `0em` |
| `type-label` | Form Labels / Table Headers | `12px / 1.4` (`0.75rem`) | `600` | `+0.04em` (uppercase optional) |
| `type-meta` | Timestamps / Sub-captions | `12px / 1.4` (`0.75rem`) | `400` | `+0.01em` |
| `type-mono-kpi` | Hero / KPI Numerals | `32px / 1.1` (`2rem`) | `600` | `-0.02em` (`tabular-nums`) |
| `type-mono-sm` | Prices, IDs, Frame Counters | `13px / 1.4` (`0.8125rem`) | `500` | `0em` (`tabular-nums`) |

### 2.3 Spacing, Radii, Shadows & Elevation

- **Spacing Scale (4px base)**: `4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 96, 128` px.
- **Border Radii**:
  - `radius-sm`: `6px` (badges, chips, inline code)
  - `radius-md`: `10px` (buttons, inputs, tooltips)
  - `radius-lg`: `14px` (standard dashboard cards, tables)
  - `radius-xl`: `20px` (hero visual frame, modal dialogs, feature spotlights)
- **Elevation Tokens**:
  - `elevation-flat`: `0 0 0 1px var(--border-subtle)`
  - `elevation-card`: `0 1px 2px rgba(0, 0, 0, 0.45), 0 0 0 1px var(--border-subtle)`
  - `elevation-hover`: `0 12px 32px -8px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(139, 92, 246, 0.35)`
  - `elevation-modal`: `0 24px 64px -12px rgba(0, 0, 0, 0.85), 0 0 0 1px var(--border-default)`
- **Subtle Gradients (Max 2 approved surface treatments)**:
  - **Hero Radial Ambient**: `radial-gradient(60% 50% at 50% 0%, rgba(124, 58, 237, 0.16) 0%, rgba(6, 182, 212, 0.06) 45%, transparent 100%)`
  - **Primary CTA Gradient**: `linear-gradient(135deg, #7C3AED 0%, #5B21B6 100%)` with subtle top inner highlight `inset 0 1px 0 rgba(255,255,255,0.18)`.

---

## 3. Core Component Craft Standards

- **KPI Stat Cards**: Label (`type-label`), animated monospace metric (`type-mono-kpi`), delta badge (`+12.4%` or `99.4% SLA`), optional 28px micro-sparkline (Recharts).
- **Data Tables**: Sticky header, row height `52px`, hover highlight `--bg-interactive`, aligned tabular numerals, status pills with `6px` pulsing/solid dot indicator, zero horizontal overflow on desktop, card-stack adaptation on mobile.
- **Status Indicators**:
  - `RENDERING`: Cyan dot with subtle pulse + live `%` progress bar.
  - `SCHEDULED` / `RESERVED`: Electric violet pill.
  - `COMPLETED` / `SLA_MET`: Emerald check pill.
  - `REJECTED_INFEASIBLE` / `SLA_BREACH`: Rose alert pill with clear reason tooltip.
- **Empty States**: Custom crisp vector illustration (subtle wireframe GPU node), clear 1-sentence guidance, and 1 primary CTA (e.g., *"Submit First Render Job"*).
- **Modals & Drawers**: Centered `540px–680px` dialog with smooth backdrop dim (`rgba(4,6,13,0.78)`), keyboard `Esc` close, focus trap, and explicit destructive confirmations.

---

## 4. Landing Page Design Blueprint (`/`)

### 4.1 Hero Section
- **Layout**: Asymmetric or centered high-impact editorial composition (`max-w-7xl`), generous vertical breathing room (`pt-28 pb-20`).
- **Headline (`type-display-xl`)**:
  > *"Your Rendering Deadlines Deserve More Than Guesswork."*
- **Supporting Copy**:
  > *"Intelligent GPU scheduling, deadline-aware pricing, and transparent usage billing — all in one rendering platform."*
- **CTAs**:
  - Primary Button: **Start Rendering** → routes to `/register` (or `/dashboard/jobs/new` if authenticated).
  - Secondary Button: **Explore Live Demo** → routes to `/capacity` or opens interactive Demo Preview.
- **Hero Visual (Original Animated Rendering Infrastructure Visualization)**:
  - Interactive multi-cluster canvas/SVG rig displaying 4 simulated GPU clusters (`US-EAST-VFX`, `EU-CENTRAL-ARCH`, `APAC-STUDIO-01`, `RUSH-DEDICATED`) with live capacity blocks:
    - **Available** (muted slate), **Active Render** (bright cyan animated flow), **Deadline-Reserved** (electric violet locked segments).
  - Live interactive **Deadline Simulator Pill** embedded right beside the cluster rig: toggle `STANDARD (12h)` vs `RUSH (2h)` to watch capacity blocks reserve and ETA lock in real time.

### 4.2 Below-Hero Narrative Sections (11 Structured Sections)

| # | Section | Visual & Content Purpose |
| :--- | :--- | :--- |
| **1** | **Trusted Infrastructure Concept** | Monochrome partner studio archetypes (*VFX Houses, ArchViz Agencies, 3D Animation Teams*) + live telemetry strip (`99.4% SLA Met`, `0 Double Bookings`, `<250ms Quote Latency`). |
| **2** | **Problem & Solution** | Split comparison: *Legacy Render Farms (Opaque Queue & Surprise Bills)* vs. *RenderSure AI (Pre-Verified Feasibility & Locked Quotes)*. |
| **3** | **How the Platform Works** | 4-step interactive horizontal stepper: `1. Configure Scene & Deadline` → `2. Feasibility & Locked Quote` → `3. Reserve & Pay` → `4. Guaranteed Render & Usage Reconciliation`. |
| **4** | **Dynamic Pricing Explanation** | Interactive visual breakdown showing a real quote split into Base Compute, Complexity, Utilization Load, and Lane Multiplier (`STANDARD` / `PRIORITY` / `RUSH`). |
| **5** | **GPU Capacity Visualization** | Live cluster utilization matrix showing real-time node health, VRAM headroom, and lane allocation across simulated global regions. |
| **6** | **Deadline Guarantee Engine** | Spotlight centerpiece illustrating two side-by-side outcomes: **Accepted (Feasible)** with reserved slot timeline vs. **Rejected (Infeasible)** with exact math & earliest alternative slot. |
| **7** | **Usage Billing Transparency** | Visual ledger comparing `Quoted Reservation` vs. `Actual Metered GPU Minutes` → `Final Reconciled Invoice` (highlighting Stripe Test Mode & Offline Demo parity). |
| **8** | **RenderSure Copilot** | Interactive preview of the deterministic AI assistant answering *"Why did this rush quote increase by \$42?"* with clickable database citations. |
| **9** | **Customer Use Cases** | 3 tailored studio cards: *Episodic VFX Delivery*, *8K ArchViz Pitch Deadlines*, and *Commercial 3D Motion Sprints*. |
| **10** | **FAQ** | Clean expandable accordion addressing zero-guesswork feasibility, SLA credits, Stripe vs. Demo mode, and security. |
| **11** | **Footer CTA** | High-contrast midnight gradient panel: *"Ready to lock your next delivery deadline?"* with **Start Rendering** & **View Live Capacity** CTAs + clean multi-column footer. |

---

## 5. Customer Dashboard Design Blueprint (`/dashboard`)

### 5.1 Shell Architecture
- **Left Sidebar (`248px` fixed desktop, collapsible to `72px` or slide-over drawer on mobile)**:
  - Top: RenderSure AI SVG mark + Studio Workspace badge (e.g., `Nebula VFX Studio`).
  - Primary Nav: `Overview`, `Jobs`, `Quotes`, `Usage`, `Billing`, `Invoices`, `SLA Protection`, `RenderSure Copilot`.
  - Utility Nav: `Notifications` (unread count badge), `Settings`, `Profile`.
- **Top Bar (`64px`)**:
  - Left: Dynamic Breadcrumb (`Dashboard / Jobs / Shot_042`).
  - Center/Right: Global Quick Search (`⌘K` shortcut modal), Payment Mode pill (`Stripe Test` or `Offline Demo`), Notification Bell popover, User Avatar menu.

### 5.2 Main Overview Layout (`/dashboard`)
- **Row 1 — 5 KPI Cards**:
  1. `Active Rendering Jobs` (e.g., `4 running · 1 queued`)
  2. `GPU Minutes Consumed (MTD)` (tabular mono + trend delta)
  3. `Monthly Expenditure` (minor units formatted in company currency + forecast)
  4. `Upcoming Deadlines` (nearest `promisedDeliveryAt` countdown timer)
  5. `SLA Performance` (e.g., `100% On-Time` with emerald indicator)
- **Row 2 — Primary Operational Split (8 / 4 Columns)**:
  - **Left (8 cols)**: *Rendering Job Queue & Active Progress Table* (Job Name, Lane, Progress Bar, Assigned Cluster, Delivery ETA vs. Deadline, Status, Quick Actions).
  - **Right (4 cols)**: *GPU Capacity Overview & Upcoming Deliveries* (compact cluster load bars + chronological deadline timeline).
- **Row 3 — Analytics & Financial Clarity (6 / 6 Columns)**:
  - **Left (6 cols)**: *Usage Analytics Chart* (Recharts area/bar chart of daily GPU-minutes by lane).
  - **Right (6 cols)**: *Billing Overview & Recent Activity* (last invoice status, payment mode indicator, recent `JobEvent` feed).

---

## 6. Enterprise Admin Dashboard Design Blueprint (`/admin`)

### 6.1 Shell Architecture
- Distinct **Operations Header Badge** (`OPS CONSOLE` in subtle amber/violet border) so internal operators never confuse customer vs. admin contexts.
- **Left Sidebar Navigation (13 Items)**:
  1. `Overview` (`/admin/overview`)
  2. `GPU Infrastructure` (`/admin/infrastructure`)
  3. `Clusters` (`/admin/gpu-clusters`)
  4. `Job Queue` (`/admin/queue`)
  5. `All Jobs` (`/admin/jobs`)
  6. `Customers` (`/admin/customers`)
  7. `Pricing Rules` (`/admin/pricing`)
  8. `Payments` (`/admin/billing`)
  9. `Usage Billing` (`/admin/usage`)
  10. `Invoices` (`/admin/invoices`)
  11. `SLA Monitoring` (`/admin/sla`)
  12. `Audit Logs` (`/admin/audit-logs`)
  13. `Demo Center` (`/admin/demo-center`) & `System Settings` (`/admin/settings`)

### 6.2 Admin Overview (`/admin/overview`)
- **Top 8-Metric Telemetry Strip (2 rows of 4 KPIs)**:
  1. `Total GPU Capacity` (e.g., `128 GPUs / 61,440 min/hr capacity`)
  2. `Available Capacity` (live unallocated GPU count & %)
  3. `Reserved Capacity` (committed future slot blocks)
  4. `Live GPU Utilization` (weighted utilization %)
  5. `Active Jobs` (currently executing across clusters)
  6. `Queue Length` (pending jobs + average wait minutes)
  7. `Gross Revenue (MTD)` (settled minor units)
  8. `Global SLA Success Rate` (e.g., `99.4%` with active breach counter)
- **Enterprise Infrastructure Canvas**:
  - Interactive **Cluster Grid Heatmap**: Each `GPUCluster` renders individual `GPUResource` node blocks colored by state (`Healthy Idle`, `Active Render`, `Reserved`, `Degraded`, `Offline`), clickable to inspect active job, temperature/load simulation, and maintenance toggles.
  - **Queue Pressure & SLA Risk Radar**: Highlights any job whose projected ETA is within 15 minutes of `promisedDeliveryAt` so operators can re-balance or monitor automatically.
