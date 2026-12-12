# RenderSure AI — Deterministic Pricing Engine Guide

## 1. Source of Truth & Implementation
Implemented in [pricing.engine.ts](file:///a:/Stripe/src/services/pricing/pricing.engine.ts) following [PRICING_ENGINE.md](file:///a:/Stripe/docs/PRICING_ENGINE.md).

## 2. Deterministic Rules
- **Lanes**:
  - `STANDARD`: `1.00x` multiplier, `3%` reservation fee, up to 4 GPUs, `15m` scheduling buffer.
  - `PRIORITY`: `1.35x` multiplier, `5%` reservation fee, up to 8 GPUs, `10m` scheduling buffer.
  - `RUSH`: `1.85x` multiplier, `7%` reservation fee, up to 16 GPUs, `5m` scheduling buffer.
- **Compute Estimation**:
  - `estimatedGpuMinutes = max(10, ceil(frames * 0.45 * pixelRatio * sampleRatio * engineFactor * complexityScore))`
  - Supported GPU VRAM tiers: `24GB`, `48GB`, `80GB` (invalid tiers rejected with `400`).
- **Minimum Margin Guardrail**:
  - Infrastructure floor = `11` USD minor units/GPU-min (converted via static offline FX table: `USD: 1.0`, `EUR: 0.92`, `GBP: 0.79`).
  - `18%` minimum margin floor enforced automatically (`minTotal = ceil(infraCost / (1 - minMarginPct/100))`).
- **Integer Minor Units & Zero Tax**:
  - All `amountMinor`, `subtotalMinor`, `marginMinor`, and `totalMinor` values are rounded integers (`taxMinor = 0`).
  - `RenderingQuote` stores immutable `QuoteLineItem` rows so future `SystemSetting` changes never alter historical quotes.
- **Anti-Tampering**:
  - Client-supplied `totalMinor`, `companyId`, or GPU availability values are stripped by Zod (`src/validators/phase4.ts`) and ignored server-side.
