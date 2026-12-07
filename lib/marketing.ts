// Marketing, shared by the admin and the shop: what a coupon gives and to whom (in plain words, and
// as a discount the server works out), the festival calendar, and the ready-made automations.
// Pure: nothing here touches the database.

export type CouponType = "PERCENT" | "FLAT" | "FREE_ADDON";
export type CouponLike = {
  code: string;
  type: CouponType;
  value: number;
  addon?: string | null;
  appliesTo: "ALL" | "CATEGORY" | "CUSTOM";
  categoryName?: string | null;
  minOrder?: number | null;
  usageLimit?: number | null;
  perCustomer?: number | null;
  startsAt?: Date | string | null;
  endsAt?: Date | string | null;
  combinable?: boolean;
};

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const day = (d: Date | string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

/** "Gives 20% off custom pieces above ₹2,000, once per customer, until 31 Dec 2026." */
export function couponSummary(c: CouponLike): string {
  const what = c.type === "PERCENT" ? `${c.value || "…"}% off` : c.type === "FLAT" ? `${c.value ? inr(c.value) : "₹…"} off` : `a free ${(c.addon || "add-on").toLowerCase()}`;
  const on = c.appliesTo === "CUSTOM" ? "custom pieces" : c.appliesTo === "CATEGORY" ? (c.categoryName ? c.categoryName.toLowerCase() : "one category") : "everything";
  const parts = [`Gives ${what} on ${on}`];
  if (c.minOrder) parts[0] += ` above ${inr(c.minOrder)}`;
  if (c.perCustomer === 1) parts.push("once per customer");
  else if (c.perCustomer) parts.push(`${c.perCustomer} times per customer`);
  if (c.usageLimit) parts.push(`for the first ${c.usageLimit} ${c.usageLimit === 1 ? "order" : "orders"}`);
  if (c.startsAt && new Date(c.startsAt).getTime() > Date.now()) parts.push(`from ${day(c.startsAt)}`);
  parts.push(c.endsAt ? `until ${day(c.endsAt)}` : "with no end date");
  if (c.combinable) parts.push("and can be used with other coupons");
  return `${parts.join(", ")}.`;
}

/** The discount on a set of lines (whole rupees), for the lines the coupon applies to. */
export function couponDiscount(c: Pick<CouponLike, "type" | "value" | "appliesTo" | "minOrder">, lines: { unit: number; qty: number; custom: boolean; category?: string | null }[], categoryName?: string | null): { discount: number; eligible: number } {
  const eligibleLines = lines.filter((l) => (c.appliesTo === "CUSTOM" ? l.custom : c.appliesTo === "CATEGORY" ? !!categoryName && l.category === categoryName : true));
  const eligible = eligibleLines.reduce((n, l) => n + l.unit * l.qty, 0);
  if (!eligible || (c.minOrder && eligible < c.minOrder)) return { discount: 0, eligible };
  if (c.type === "PERCENT") return { discount: Math.round((eligible * Math.min(90, c.value)) / 100), eligible };
  if (c.type === "FLAT") return { discount: Math.min(eligible, c.value), eligible };
  return { discount: 0, eligible }; // a free add-on: the atelier adds it, the price stays
}

/** Whether two coupons could both be live at once for the same pieces. */
export function overlaps(a: CouponLike, b: CouponLike): boolean {
  const start = (c: CouponLike) => (c.startsAt ? new Date(c.startsAt).getTime() : 0);
  const end = (c: CouponLike) => (c.endsAt ? new Date(c.endsAt).getTime() : Infinity);
  const timeOverlap = start(a) <= end(b) && start(b) <= end(a);
  const scope = a.appliesTo === "ALL" || b.appliesTo === "ALL" || (a.appliesTo === b.appliesTo && (a.appliesTo === "CUSTOM" || a.categoryName === b.categoryName));
  return timeOverlap && scope;
}

// ── The calendar: festivals and seasons that matter to an Indian fashion house ─

export type CalendarMark = { date: string; end?: string; name: string; kind: "festival" | "season" | "sale"; idea: string };

/**
 * Festivals by date (lunar festivals can move by a day with the moon: confirm close to the time).
 * Seasons span weeks. Each carries an idea for the campaign.
 */
export const CALENDAR: CalendarMark[] = [
  { date: "2026-01-01", end: "2026-01-20", name: "End of Season Sale", kind: "sale", idea: "A private preview for VIPs first" },
  { date: "2026-01-14", name: "Makar Sankranti & Pongal", kind: "festival", idea: "Handloom and kasavu for the harvest" },
  { date: "2026-02-14", name: "Valentine's Day", kind: "festival", idea: "Coordinated looks for two" },
  { date: "2026-03-04", name: "Holi", kind: "festival", idea: "Ivory whites and pastel kurtas" },
  { date: "2026-03-20", name: "Eid al-Fitr", kind: "festival", idea: "Festive sharara and sherwani edits" },
  { date: "2026-04-15", end: "2026-06-15", name: "Summer wedding season", kind: "season", idea: "Light silks and linen for day weddings" },
  { date: "2026-05-27", name: "Eid al-Adha", kind: "festival", idea: "Ceremonial menswear" },
  { date: "2026-07-01", end: "2026-07-20", name: "End of Season Sale", kind: "sale", idea: "Archive pieces, quietly" },
  { date: "2026-08-26", name: "Onam", kind: "festival", idea: "Kasavu sarees and mundu for Thiruvonam" },
  { date: "2026-08-28", name: "Raksha Bandhan", kind: "festival", idea: "Gifts for siblings: cuffs, stoles" },
  { date: "2026-09-14", name: "Ganesh Chaturthi", kind: "festival", idea: "Festive yellows and greens" },
  { date: "2026-10-11", end: "2026-10-19", name: "Navratri", kind: "festival", idea: "Nine colours, nine nights" },
  { date: "2026-10-20", name: "Dussehra", kind: "festival", idea: "The festive collection opens" },
  { date: "2026-10-29", name: "Karwa Chauth", kind: "festival", idea: "Reds and golds for the evening" },
  { date: "2026-11-08", name: "Diwali", kind: "festival", idea: "The house's biggest week: book fittings early" },
  { date: "2026-11-15", end: "2027-02-28", name: "Wedding season", kind: "season", idea: "Bridal appointments and the couple's looks" },
  { date: "2026-12-25", name: "Christmas", kind: "festival", idea: "Velvet and evening wear" },
  { date: "2027-01-01", end: "2027-01-20", name: "End of Season Sale", kind: "sale", idea: "A private preview for VIPs first" },
  { date: "2027-01-14", name: "Makar Sankranti & Pongal", kind: "festival", idea: "Handloom and kasavu for the harvest" },
  { date: "2027-02-14", name: "Valentine's Day", kind: "festival", idea: "Coordinated looks for two" },
  { date: "2027-03-10", name: "Eid al-Fitr", kind: "festival", idea: "Festive sharara and sherwani edits" },
  { date: "2027-03-22", name: "Holi", kind: "festival", idea: "Ivory whites and pastel kurtas" },
];

/** Festivals 3 weeks away or nearer (and not past): time to plan their campaign. */
export function festivalsToPlan(today: string, weeks = 3): CalendarMark[] {
  const t = Date.parse(`${today}T00:00:00Z`);
  return CALENDAR.filter((m) => m.kind === "festival").filter((m) => {
    const d = Date.parse(`${m.date}T00:00:00Z`);
    return d >= t && d - t <= weeks * 7 * 86_400_000;
  });
}

// ── Automations ─────────────────────────────────────────────────────────────

export type AutomationDef = { key: string; name: string; trigger: string; wait: string; sends: string; defaultDelay: number; subject: string; body: string; goal: string };

/** The ready-made automations, each: what starts it, how long it waits, what it sends. */
export const AUTOMATIONS: AutomationDef[] = [
  { key: "ABANDONED_CART", name: "Abandoned cart", trigger: "A piece is left in the bag", wait: "after", sends: "A reminder with the piece", defaultDelay: 6, subject: "Your piece is waiting", body: "Dear {first}, the {piece} you chose is still in your bag. Shall we keep it for you? {link}", goal: "Brings back clients who stopped before checkout." },
  { key: "ABANDONED_DESIGN", name: "Abandoned design", trigger: "A custom design is started and not ordered", wait: "after", sends: "A link back to their saved design", defaultDelay: 24, subject: "Your design, unfinished", body: "Dear {first}, you left your custom {piece} unfinished. Your choices are saved: {link}", goal: "Custom pieces take thought: a gentle nudge completes many." },
  { key: "WELCOME", name: "Welcome series", trigger: "Someone joins the house", wait: "straight away, then", sends: "Three letters over two weeks: the house, the atelier, the stylists", defaultDelay: 0, subject: "Welcome to the house", body: "Dear {first}, welcome to the House of Akshat Nair. Here is how our atelier makes each piece for you. {link}", goal: "Introduces the house to new clients." },
  { key: "BIRTHDAY", name: "Birthday offer", trigger: "A client's birthday is near", wait: "7 days before", sends: "Wishes and a personal coupon", defaultDelay: 168, subject: "A gift for your birthday", body: "Dear {first}, happy birthday from the house. A little gift for you: {code}", goal: "A personal touch that is often redeemed." },
  { key: "WIN_BACK", name: "Win back", trigger: "No order in 90 days", wait: "on day 90", sends: "What is new, and an invitation", defaultDelay: 2160, subject: "We have missed you", body: "Dear {first}, the atelier has new pieces we think you would love. {link}", goal: "Wakes clients who drifted away." },
  { key: "REVIEW_REQUEST", name: "Review request", trigger: "A piece is delivered", wait: "7 days after", sends: "A request for their thoughts and a photograph", defaultDelay: 168, subject: "How does it feel?", body: "Dear {first}, we hope your {piece} feels wonderful. Would you share a few words and a photograph? {link}", goal: "Reviews with photographs sell custom work best." },
  { key: "ORDER_PROGRESS", name: "Order progress updates", trigger: "A custom piece moves to a new stage", wait: "straight away", sends: "Where their piece is (now in stitching …)", defaultDelay: 0, subject: "Your piece is now in {stage}", body: "Dear {first}, your {piece} is now in {stage} at the atelier. {link}", goal: "Clients love to follow their piece being made." },
];

export const CHANNELS = { WHATSAPP: "WhatsApp", EMAIL: "Email", SMS: "SMS", PUSH: "Push notification" } as const;
export type Channel = keyof typeof CHANNELS;
export const GOALS = { SALES: "Sell a collection", NEW_COLLECTION: "Announce something new", FESTIVAL: "A festival", WIN_BACK: "Bring clients back", APPOINTMENTS: "Fill appointments" } as const;
