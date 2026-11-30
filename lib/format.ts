// Prices shown plainly, with Indian digit grouping: ₹ 1,85,000 (CLAUDE.md §2.3, §10).

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

export function formatINR(amount: number | null): string {
  if (amount === null) return "Price to be confirmed";
  return `₹ ${inr.format(amount)}`;
}

export const DEFAULT_TIME_ZONE = "Asia/Kolkata";

export function formatDateIST(iso: string, options: Intl.DateTimeFormatOptions = {}): string {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "long",
    timeZone: DEFAULT_TIME_ZONE,
    ...options,
  }).format(new Date(iso));
}
