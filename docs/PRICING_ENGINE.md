# RenderSure AI — Deterministic Pricing Engine Blueprint

## 1. Core Principles

1. **100% Deterministic & Auditable**: Given identical job parameters, cluster utilization snapshot, and `SystemSetting` pricing config, `PricingService.calculateQuote()` always outputs the exact same integer `totalMinor`.
2. **Never AI-Priced**: RenderSure Copilot can *explain* every line item, but **never** computes, alters, or negotiates prices.
3. **Integer Minor Units Only**: All intermediate monetary computations round deterministically (`Math.round`) to integer minor units (e.g., US cents) at the line-item level so `totalMinor === sum(lineItems.amountMinor)` with zero floating-point penny drift.
4. **Explainable Transparency**: Every quote generates structured `QuoteLineItem` records visible to the studio before payment.

---

## 2. Service Lanes

| Lane | Target Use Case | Base Multiplier ($M_{\text{lane}}$) | SLA Grace Buffer | Queue Priority |
| :--- | :--- | :---: | :---: | :---: |
| **`STANDARD`** | Overnight batch renders, lookdev, flexible timelines | `1.00x` | `30 min` | `3` (Normal) |
| **`PRIORITY`** | Episodic milestones, client review dailies | `1.35x` | `15 min` | `2` (High) |
| **`RUSH`** | Critical final delivery, emergency pitch revisions | `1.85x` | `5 min` | `1` (Preemptive) |

---

## 3. Deterministic Pricing Formula

### Step 1: Compute Estimation (`estimatedGpuMinutes`)
Let:
- $F$ = `totalFrames`
- $P$ = pixel ratio relative to 1080p baseline:
  $$P = \frac{\text{resolutionWidth} \times \text{resolutionHeight}}{1920 \times 1080}$$
- $S$ = sample ratio relative to 128 samples baseline:
  $$S = \left(\frac{\text{samplesPerFrame}}{128}\right)^{0.85}$$
- $E$ = engine multiplier (`CYCLES = 1.00`, `ARNOLD = 1.15`, `REDSHIFT = 0.90`, `UNREAL = 0.65`)
- $C_{\text{scene}}$ = complexity factor derived from scene metadata (`1.00` standard, up to `1.40` heavy volumetric/hair)

Then deterministic estimated GPU-minutes:
$$\text{estimatedGpuMinutes} = \lceil F \times 0.45 \times P \times S \times E \times C_{\text{scene}} \rceil$$
*(Minimum billable floor: `10` GPU-minutes per job.)*

### Step 2: Line-Item Monetary Breakdown (`amountMinor`)
Base rate per GPU-minute (configurable in `SystemSetting`, default `BASE_RATE_MINOR = 18` cents = `\$0.18/GPU-min`):

1. **Line Item 1 — `BASE_COMPUTE`**:
   $$\text{baseComputeMinor} = \text{estimatedGpuMinutes} \times \text{BASE\_RATE\_MINOR}$$

2. **Line Item 2 — `COMPLEXITY_SURCHARGE`** *(high-res / high-sample / high-VRAM allocation)*:
   - Complexity excess ratio $R_c = \max(0, (P \times S) - 1.0)$ capped at `0.50` weight:
   $$\text{complexityMinor} = \text{round}(\text{baseComputeMinor} \times \min(0.35, R_c \times 0.12))$$

3. **Line Item 3 — `UTILIZATION_SURGE`** *(cluster congestion signal at quote time $U \in [0, 1]$)*:
   - Smooth piecewise curve:
     - $U \le 0.60 \implies S_u = 0.00$ (No surge)
     - $0.60 < U \le 0.85 \implies S_u = (U - 0.60) \times 0.80$ (up to `+20%`)
     - $U > 0.85 \implies S_u = 0.20 + (U - 0.85) \times 2.00$ (up to `+50%` at `100%`)
   $$\text{utilizationSurgeMinor} = \text{round}(\text{baseComputeMinor} \times S_u)$$

4. **Line Item 4 — `LANE_URGENCY`** *(lane speed + deadline urgency)*:
   - Base lane delta: $(M_{\text{lane}} - 1.00)$ (`0.00` for `STANDARD`, `0.35` for `PRIORITY`, `0.85` for `RUSH`).
   - Tight-deadline factor $D_u$: if requested turnaround slack ratio $\frac{\text{availableWindow}}{\text{estimatedDuration}} < 1.5$, add up to `+0.15` urgency premium.
   $$\text{laneUrgencyMinor} = \text{round}(\text{baseComputeMinor} \times ((M_{\text{lane}} - 1.00) + D_u))$$

5. **Line Item 5 — `CAPACITY_RESERVATION`** *(guaranteed non-preemptible GPU slot lock fee)*:
   - Fixed infrastructure guarantee rate: `3%` for `STANDARD`, `5%` for `PRIORITY`, `7%` for `RUSH` on `(baseComputeMinor + complexityMinor)`.
   $$\text{reservationMinor} = \text{round}((\text{baseComputeMinor} + \text{complexityMinor}) \times R_{\text{res}})$$

### Step 3: Margin & Floor Guardrail
- Estimated infrastructure cost floor (`INFRA_COST_MINOR_PER_MIN = 11` cents):
  $$\text{infraCostMinor} = \text{estimatedGpuMinutes} \times 11$$
- Sum of line items:
  $$\text{totalMinor} = \sum_{i=1}^{5} \text{lineItem}_i.\text{amountMinor}$$
- **Minimum Margin Check** (`MIN_MARGIN_PCT = 18%`):
  If $\text{totalMinor} < \lceil \text{infraCostMinor} / (1 - 0.18) \rceil$, the difference is added transparently to `CAPACITY_RESERVATION` (or `LANE_URGENCY`) so no quote is ever issued below sustainable unit economics.

---

## 4. Worked Deterministic Example

**Scenario**: ArchViz Studio submits a 4K (`3840x2160`) sequence, `120` frames, `256` samples, `CYCLES`, `PRIORITY` lane, `75%` live cluster utilization (`U = 0.75`), comfortable slack (`D_u = 0`).
- $P = \frac{3840 \times 2160}{1920 \times 1080} = 4.0$
- $S = (256 / 128)^{0.85} = 1.8025$
- $\text{estimatedGpuMinutes} = \lceil 120 \times 0.45 \times 4.0 \times 1.8025 \times 1.0 \times 1.0 \rceil = \lceil 389.34 \rceil = 390\text{ GPU-min}$
- `BASE_COMPUTE`: `390 × 18 = 7,020` cents (**\$70.20**)
- `COMPLEXITY_SURCHARGE`: $R_c = 6.21$, capped at `35%` -> `round(7020 × 0.35) = 2,457` cents (**\$24.57**)
- `UTILIZATION_SURGE`: $U = 0.75 \implies S_u = (0.75 - 0.60) \times 0.80 = 0.12$ -> `round(7020 × 0.12) = 842` cents (**\$8.42**)
- `LANE_URGENCY`: `PRIORITY` (`0.35`) -> `round(7020 × 0.35) = 2,457` cents (**\$24.57**)
- `CAPACITY_RESERVATION`: `5%` of `(7020 + 2457)` -> `round(9477 × 0.05) = 474` cents (**\$4.74**)
- **Total Locked Quote**: `7020 + 2457 + 842 + 2457 + 474 = 13,250` cents (**\$132.50 USD**).
- **Margin Check**: Infra cost = `390 × 11 = 4,290` cents. Margin = `(13250 - 4290) / 13250 = 67.6% ≥ 18%` ✅.

---

## 5. Assumptions & Transparency Rules
- Quote validity is locked for **15 minutes** (`expiresAt`) and displays a real-time countdown in UI.
- Multi-currency conversion (if studio uses `EUR` or `GBP`) uses deterministic rate tables stored in `SystemSetting` (updated manually in Zero-Budget mode, never live paid FX APIs) and rounded to integer minor units.
- Customers see a plain-English explanation badge next to every line item plus a **"Ask Copilot to Explain This Quote"** button.
