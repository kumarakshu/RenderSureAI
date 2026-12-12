# RenderSure AI — Phase 7 UI/UX & Theme Design Guide

## 1. Design Principles
- **Default Light Mode**: Crisp `#F7F8FA` canvas, `#FFFFFF` cards, `#F1F3F7` secondary surfaces, `#172033` primary ink, `#667085` secondary copy, `#E6E9EF` structural borders, `#6D5CE8` violet accent, `#0EA5B7` cyan accent.
- **Minimal Precision Dark Mode**: `#111318` canvas, `#191D25` cards, `#202631` elevated surfaces, `#F1F3F7` ink, `#A1A9B7` muted copy, `#303744` borders, `#9A8AFF` violet, `#48C8D8` cyan.
- **Zero Hydration Flash & Accessibility**: Inline synchronous head script reads `localStorage("rendersure-theme")` (default `"light"`, supports `"light" | "dark" | "system"`), toggles `html.dark` before first paint, and pairs with `<MotionConfig reducedMotion="user">`.
- **Theme Switcher Locations**: Compact toggle in `MarketingNavbar` (desktop & mobile) and `WorkspaceShell` topbar, plus full 3-way segmented control (`Light`, `Dark`, `System`) inside `/dashboard/settings`.

## 2. Offline Typography & Visual Polish
- Local `@fontsource-variable/plus-jakarta-sans` for UI copy and `@fontsource-variable/jetbrains-mono` with `tabular-nums` for currency, GPU minutes, timestamps, and cluster IDs.
- Honest simulation labelling (`SIMULATED GPU`, `LOCAL SIMULATION`, `OFFLINE DEMO MODE — NO REAL PAYMENT PROCESSED`, `STRIPE TEST MODE — NO REAL MONEY WILL BE CHARGED`).
