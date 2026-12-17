// The online style consultation (CLAUDE.md §6.1): when it can be held, and what the brief asks.
// Plain data and functions, read by the booking page and checked again by the server.

/** A consultation lasts this long, in minutes. */
export const SESSION_MINUTES = 45;
/** It can be booked from tomorrow, this many days ahead. */
export const BOOKING_DAYS = 14;
/** The hours a session may start, in India (IST); 1 pm is lunch. Sundays the house rests. */
export const IST_HOURS = [11, 12, 14, 15, 16, 17, 18];
const IST_OFFSET_MIN = 330; // UTC+5:30, no daylight saving

/** Every bookable start, as ISO strings (UTC), from tomorrow (India time) for BOOKING_DAYS days. */
export function consultationSlots(now = new Date()): string[] {
  // Today's date in India
  const ist = new Date(now.getTime() + IST_OFFSET_MIN * 60_000);
  const y = ist.getUTCFullYear();
  const m = ist.getUTCMonth();
  const d = ist.getUTCDate();
  const out: string[] = [];
  for (let i = 1; i <= BOOKING_DAYS; i++) {
    const day = new Date(Date.UTC(y, m, d + i));
    if (day.getUTCDay() === 0) continue; // Sunday
    for (const h of IST_HOURS) out.push(new Date(Date.UTC(y, m, d + i, h, 0) - IST_OFFSET_MIN * 60_000).toISOString());
  }
  return out;
}

export const CONSULTATION_MODES = [
  { id: "VIDEO", label: "Video call", line: "Face to face, wherever you are. Your stylist sends the link before the session." },
  { id: "PHONE", label: "Phone call", line: "A conversation, nothing to set up. Your stylist calls you at the time you chose." },
] as const;
export type ConsultationMode = (typeof CONSULTATION_MODES)[number]["id"];

export const OCCASIONS = ["Wedding", "Engagement", "Cocktail", "Party", "Photoshoot", "Personal wardrobe", "Something else"] as const;

export const BUDGETS = ["Under ₹ 50,000", "₹ 50,000 – 1,50,000", "₹ 1,50,000 – 3,00,000", "Above ₹ 3,00,000", "Not sure yet"] as const;

export const SIZES = ["XS", "S", "M", "L", "XL", "Made to measure"] as const;

export const CONSULTATION_STATUS = {
  REQUESTED: { label: "Requested", tone: "gold" },
  CONFIRMED: { label: "Confirmed", tone: "good" },
  COMPLETED: { label: "Completed", tone: "ink" },
  CANCELLED: { label: "Cancelled", tone: "bad" },
} as const;
export type ConsultationStatus = keyof typeof CONSULTATION_STATUS;

/** Time zones offered beside the visitor's own; India first, as the house keeps its hours there. */
export const TIME_ZONES = [
  { id: "Asia/Kolkata", label: "India (IST)" },
  { id: "Asia/Dubai", label: "Dubai" },
  { id: "Asia/Singapore", label: "Singapore" },
  { id: "Europe/London", label: "London" },
  { id: "Europe/Paris", label: "Paris" },
  { id: "America/New_York", label: "New York" },
  { id: "America/Los_Angeles", label: "Los Angeles" },
  { id: "Australia/Sydney", label: "Sydney" },
] as const;

/** India's time zone, under its old name too ("Asia/Calcutta", which some browsers still report). */
export const indiaZone = (tz: string) => (tz === "Asia/Calcutta" ? "Asia/Kolkata" : tz);

/** Whether a string names a time zone this browser or server knows. */
export function isTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-IN", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** A start time, written in a time zone: "Tuesday 16 December", "4:00 pm". */
export function writeSlot(iso: string, timeZone: string) {
  const at = new Date(iso);
  return {
    day: new Intl.DateTimeFormat("en-IN", { timeZone, weekday: "long", day: "numeric", month: "long" }).format(at),
    time: new Intl.DateTimeFormat("en-IN", { timeZone, hour: "numeric", minute: "2-digit", hour12: true }).format(at).replace(/\s?([ap])m/i, " $1m").toLowerCase(),
    /** For grouping by day */
    key: new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at),
  };
}

// ── The calendar invitation ─────────────────────────────────────────────────

type ForCalendar = { code: string; mode: string; startsAt: Date; minutes: number; meetingUrl?: string | null; phone?: string | null };

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const SUMMARY = "Akshéon: your style consultation";
function details(c: ForCalendar, page: string) {
  const how = c.mode === "VIDEO" ? (c.meetingUrl ? `Join the video call: ${c.meetingUrl}` : "Video call: your stylist sends the link before the session.") : `Phone call: your stylist calls you${c.phone ? ` on ${c.phone}` : ""}.`;
  return `${how}\nYour consultation: ${page}`;
}

/** "Add to Google Calendar", filled in. */
export function googleCalendarUrl(c: ForCalendar, page: string) {
  const end = new Date(c.startsAt.getTime() + c.minutes * 60_000);
  const q = new URLSearchParams({ action: "TEMPLATE", text: SUMMARY, dates: `${stamp(c.startsAt)}/${stamp(end)}`, details: details(c, page), location: c.mode === "VIDEO" ? (c.meetingUrl ?? "Video call") : "Phone call" });
  return `https://calendar.google.com/calendar/render?${q}`;
}

/** The invitation as an .ics file, for any calendar. */
export function icsFor(c: ForCalendar, page: string) {
  const end = new Date(c.startsAt.getTime() + c.minutes * 60_000);
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Akshéon//Style consultation//EN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:consultation-${c.code}@aksheon`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(c.startsAt)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${esc(SUMMARY)}`,
    `DESCRIPTION:${esc(details(c, page))}`,
    `LOCATION:${esc(c.mode === "VIDEO" ? (c.meetingUrl ?? "Video call") : "Phone call")}`,
    `URL:${page}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT30M",
    "ACTION:DISPLAY",
    `DESCRIPTION:${esc(SUMMARY)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

/** A consultation counts as upcoming until an hour after it began. */
export const upcomingSince = (now = Date.now()) => new Date(now - 60 * 60_000);
