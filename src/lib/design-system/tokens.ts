export const LIGHT_THEME_TOKENS = {
  background: "#F7F8FA",
  surface: "rgba(255,255,255,0.82)",
  solidSurface: "#FFFFFF",
  secondarySurface: "#F1F3F7",
  primaryText: "#172033",
  secondaryText: "#7A8495",
  mutedText: "#98A1B0",
  border: "rgba(23,32,51,0.08)",
  primaryAccent: "#6D5CE8",
  accentSoft: "#F0EDFF",
  secondaryAccent: "#0EA5B7",
  success: "#16A37A",
  warning: "#D99A32",
  danger: "#D95364",
} as const;

export const DARK_THEME_TOKENS = {
  background: "#111318",
  surface: "rgba(25,29,37,0.82)",
  solidSurface: "#191D25",
  secondarySurface: "#202631",
  primaryText: "#F1F3F7",
  secondaryText: "#A1A9B7",
  border: "rgba(255,255,255,0.08)",
  primaryAccent: "#9A8AFF",
  accentSoft: "rgba(154,138,255,0.12)",
} as const;

export const DESIGN_TOKENS = {
  light: LIGHT_THEME_TOKENS,
  dark: DARK_THEME_TOKENS,
  radii: {
    sm: "6px",
    md: "10px",
    lg: "14px",
    xl: "18px",
  },
  timing: {
    microMs: 150,
    cardMs: 220,
    sectionMs: 420,
  },
} as const;
