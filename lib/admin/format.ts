// How the admin writes numbers and dates: rupees with Indian grouping, dates in India's time.
import { DEFAULT_TIME_ZONE } from "@/lib/format";

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const num = new Intl.NumberFormat("en-IN");

export const money = (n: number | null | undefined) => (n === null || n === undefined ? "—" : `₹ ${inr.format(n)}`);
export const count = (n: number) => num.format(n);
/** ₹ 1.2L, ₹ 3.4Cr: short rupees for chart labels and tight tiles. */
export function moneyShort(n: number): string {
  if (n >= 1e7) return `₹ ${(n / 1e7).toFixed(n >= 1e8 ? 0 : 1)}Cr`;
  if (n >= 1e5) return `₹ ${(n / 1e5).toFixed(n >= 1e6 ? 0 : 1)}L`;
  if (n >= 1e3) return `₹ ${(n / 1e3).toFixed(0)}k`;
  return `₹ ${n}`;
}

const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: DEFAULT_TIME_ZONE });
const dateTimeFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: DEFAULT_TIME_ZONE });
const dayFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: DEFAULT_TIME_ZONE });

export const date = (d: Date | null | undefined) => (d ? dateFmt.format(d) : "—");
export const dateTime = (d: Date | null | undefined) => (d ? dateTimeFmt.format(d) : "—");
export const day = (d: Date) => dayFmt.format(d);

/** "3 min ago", "yesterday", "12 Nov" */
export function ago(d: Date, now = Date.now()): string {
  const s = Math.round((now - d.getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86_400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 172_800) return "yesterday";
  if (s < 604_800) return `${Math.floor(s / 86_400)} days ago`;
  return day(d);
}

/** YYYY-MM-DD of a date in India. */
export function isoDay(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: DEFAULT_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** The start of a YYYY-MM-DD day in India, as a Date. */
export const startOfDayIST = (iso: string) => new Date(`${iso}T00:00:00+05:30`);
export const orderNo = (n: number) => `#${n}`;
export const percent = (n: number, digits = 0) => `${(n * 100).toFixed(digits)}%`;

/** The moment some days ago (for "the last 14 days" and the like). */
export const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);
