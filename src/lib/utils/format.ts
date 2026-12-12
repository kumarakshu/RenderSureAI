export type SupportedCurrency = "USD" | "EUR" | "GBP";

const CURRENCY_SYMBOLS: Record<SupportedCurrency, string> = {
  USD: "$",
  EUR: "€",
  GBP: "£",
};

/**
 * Formats integer minor units (e.g. cents) deterministically without floating-point drift.
 */
export function formatMoneyMinor(
  amountMinor: number,
  currency: SupportedCurrency = "USD",
  showSign = false
): string {
  const isNegative = amountMinor < 0;
  const abs = Math.abs(Math.round(amountMinor));
  const major = Math.floor(abs / 100);
  const minor = abs % 100;
  const formattedMajor = major.toLocaleString("en-US");
  const symbol = CURRENCY_SYMBOLS[currency] ?? "$";
  const sign = isNegative ? "-" : showSign && amountMinor > 0 ? "+" : "";
  return `${sign}${symbol}${formattedMajor}.${minor.toString().padStart(2, "0")}`;
}

export function formatGpuMinutes(minutes: number): string {
  return `${Math.round(minutes).toLocaleString("en-US")} GPU-min`;
}

export function formatDurationMinutes(minutes: number): string {
  if (minutes < 60) {
    return `${Math.round(minutes)}m`;
  }
  const hrs = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  return mins === 0 ? `${hrs}h` : `${hrs}h ${mins}m`;
}

export function formatCompactNumber(value: number): string {
  return value.toLocaleString("en-US");
}
