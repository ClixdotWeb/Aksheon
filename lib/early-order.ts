// Early orders: a handcrafted-to-order piece wanted sooner than its usual time. The customer asks for a
// date; the atelier says whether it can be done; nothing is charged until it does. The window and its
// rules live here, read by the form (to offer only possible dates) and by the server (which decides).
import type { Product } from "@/lib/types";
import { DEFAULT_TIME_ZONE } from "@/lib/format";

/** Today's date in India (YYYY-MM-DD). */
export function todayIST(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: DEFAULT_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** A YYYY-MM-DD date, some days on. */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/**
 * The dates an early order may ask for: from the soonest the atelier could dispatch, to the day before
 * the usual time (any later is simply an ordinary order). null when the piece takes none.
 */
export function earlyWindow(product: Product, now = new Date()): { from: string; to: string } | null {
  const early = product.earlyOrder;
  if (!early?.open || !product.madeToOrder) return null;
  const usual = Math.min(product.leadTimeDays ?? 21, 14); // "2 to 3 weeks": its earliest is 2
  if (early.soonestDays >= usual) return null;
  const today = todayIST(now);
  return { from: addDays(today, early.soonestDays), to: addDays(today, usual - 1) };
}

export type EarlyOrderRequest = {
  slug: string;
  size: string;
  qty: number;
  neededBy: string; // YYYY-MM-DD, IST
  name: string;
  phone: string;
  email: string;
  note?: string;
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+?[\d\s-]{8,16}$/;

/** What is wrong with a request, field by field (empty: nothing). */
export function checkEarlyOrder(r: Partial<EarlyOrderRequest>, product: Product, now = new Date()): Partial<Record<keyof EarlyOrderRequest, string>> {
  const wrong: Partial<Record<keyof EarlyOrderRequest, string>> = {};
  const window = earlyWindow(product, now);
  if (!r.size) wrong.size = "Please choose a size.";
  if (!r.neededBy || !DATE.test(r.neededBy)) wrong.neededBy = "Please choose the date you need it by.";
  else if (window && (r.neededBy < window.from || r.neededBy > window.to)) wrong.neededBy = "Please choose a date within the window shown.";
  if (!r.name?.trim()) wrong.name = "Please give your name.";
  if (!r.phone || !PHONE.test(r.phone.trim())) wrong.phone = "Please give a phone number we can reach you on.";
  if (!r.email || !EMAIL.test(r.email.trim())) wrong.email = "Please give an email address.";
  if (r.note && r.note.length > 1000) wrong.note = "Please keep the note under 1,000 characters.";
  return wrong;
}
