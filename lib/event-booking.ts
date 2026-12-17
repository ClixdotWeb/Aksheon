// Booking a stylist or a makeup artist for an event (CLAUDE.md §6.2, §6.4): what can be asked,
// and where a booking stands. Plain data and functions, read by the booking pages and checked again
// by the server. The price is never worked out here: the house sends a quotation (§6.2, §11.6).
import type { Professional } from "@/lib/types";

/** Who is booked: a stylist, a makeup artist, or both for the one occasion (§6.4's combined package). */
export const EVENT_KINDS = {
  STYLIST: { label: "Stylist", noun: "stylist" },
  MAKEUP: { label: "Makeup artist", noun: "makeup artist" },
  BOTH: { label: "Stylist and makeup", noun: "stylist and makeup artist" },
} as const;
export type EventKind = keyof typeof EVENT_KINDS;

export const EVENTS = ["Wedding", "Engagement", "Cocktail", "Party", "Photoshoot", "Personal wardrobe"] as const;

/** Cities offered first; any other city can be written in. */
export const CITIES = ["Mumbai", "Delhi NCR", "Bengaluru", "Hyderabad", "Chennai", "Kochi", "Kolkata", "Pune", "Jaipur", "Bhubaneswar"] as const;

export const LOCATIONS = [
  { id: "HOME", label: "At home", line: "Your stylist comes to you." },
  { id: "VENUE", label: "At the venue", line: "Dressed where the occasion is held." },
  { id: "HOTEL", label: "At a hotel", line: "In your suite before the event." },
  { id: "STUDIO", label: "At a studio", line: "For shoots and fittings." },
] as const;
export type EventLocation = (typeof LOCATIONS)[number]["id"];

export const EVENT_BUDGETS = ["Under ₹ 25,000", "₹ 25,000 – 75,000", "₹ 75,000 – 1,50,000", "Above ₹ 1,50,000", "Not sure yet"] as const;

/** How many days ahead a booking can be made: from a few days (time to plan), to a year. */
export const EARLIEST_DAYS = 3;
export const LATEST_DAYS = 365;

/** Where a booking stands, in order. */
export const EVENT_STATUS = {
  REQUESTED: { label: "Requested", tone: "gold" },
  QUOTED: { label: "Quotation sent", tone: "gold" },
  ACCEPTED: { label: "Quotation accepted", tone: "ink" },
  CONFIRMED: { label: "Confirmed", tone: "good" },
  COMPLETED: { label: "Completed", tone: "ink" },
  CANCELLED: { label: "Cancelled", tone: "bad" },
} as const;
export type EventStatus = keyof typeof EVENT_STATUS;

const IST_OFFSET_MIN = 330;
/** A date (YYYY-MM-DD) this many days from today, in India. */
export function istDate(daysAhead: number, now = new Date()) {
  const ist = new Date(now.getTime() + IST_OFFSET_MIN * 60_000);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() + daysAhead)).toISOString().slice(0, 10);
}

/** Whether an event date can be booked: a real date, from EARLIEST_DAYS ahead to LATEST_DAYS ahead. */
export function isBookableDate(d: string, now = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(Date.parse(`${d}T00:00:00Z`))) return false;
  if (new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) !== d) return false; // 2026-02-31 and the like
  return d >= istDate(EARLIEST_DAYS, now) && d <= istDate(LATEST_DAYS, now);
}

/** "Saturday 14 February 2027" */
export const writeDate = (d: string) => new Date(`${d}T12:00:00+05:30`).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long", year: "numeric" });

/** Who can be chosen for each kind of booking, from what they do. */
export const doesStyling = (p: Professional) => p.specialisations.some((s) => /styl|coordination/i.test(s) && !/hair/i.test(s));
export const doesMakeup = (p: Professional) => p.type === "makeup_artist" || p.specialisations.some((s) => /makeup/i.test(s));
