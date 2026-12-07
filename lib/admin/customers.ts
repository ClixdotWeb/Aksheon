import "server-only";
import { db, readJson } from "@/lib/db";

// Customers as the house sees them: what each has spent and ordered, the segments (rules read as
// sentences), measurement history with sharp changes flagged, and likely duplicates.

import { matches, type Rule, type SegCustomer } from "@/lib/segments";
export { RULE_FIELDS, RULE_OPS, RULE_PERIODS, ruleWords, type Rule, type RuleField } from "@/lib/segments";

const PAID = ["PAID", "PARTIALLY_REFUNDED"];
const DAY = 86_400_000;

export type CustomerStats = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  city: string | null;
  tags: string[];
  consent: boolean;
  status: string;
  createdAt: Date;
  orders: number;
  spent: number;
  refunded: number;
  customPieces: number;
  returns: number;
  lastOrder: Date | null;
  firstOrder: Date | null;
  unpaid: number;
  /** For rules with a period: each paid order's date, total and custom pieces. */
  history: { at: Date; total: number; custom: number }[];
  returnDates: Date[];
};

/** Every customer with their numbers (paid orders only), for the list, the segments and the profile. */
export async function customerStats(where: { id?: { in: string[] } } = {}): Promise<CustomerStats[]> {
  const customers = await db.customer.findMany({
    where,
    include: {
      orders: { select: { createdAt: true, total: true, refunded: true, paymentStatus: true, status: true, items: { select: { qty: true, stage: true } } } },
      returns: { select: { createdAt: true } },
    },
  });
  return customers.map((c) => {
    const paid = c.orders.filter((o) => PAID.includes(o.paymentStatus));
    const history = paid.map((o) => ({ at: o.createdAt, total: o.total - o.refunded, custom: o.items.filter((i) => i.stage).reduce((n, i) => n + i.qty, 0) })).sort((a, b) => a.at.getTime() - b.at.getTime());
    return {
      id: c.id,
      name: c.name,
      email: c.email,
      phone: c.phone,
      city: c.city,
      tags: readJson<string[]>(c.tags, []),
      consent: c.marketingConsent,
      status: c.status,
      createdAt: c.createdAt,
      orders: paid.length,
      spent: history.reduce((n, o) => n + o.total, 0),
      refunded: paid.reduce((n, o) => n + o.refunded, 0),
      customPieces: history.reduce((n, o) => n + o.custom, 0),
      returns: c.returns.length,
      lastOrder: history.at(-1)?.at ?? null,
      firstOrder: history[0]?.at ?? null,
      unpaid: c.orders.filter((o) => o.paymentStatus === "PENDING" && !["CANCELLED", "REFUNDED"].includes(o.status) && Date.now() - o.createdAt.getTime() > DAY).length,
      history,
      returnDates: c.returns.map((r) => r.createdAt),
    };
  });
}

// ── Segments ────────────────────────────────────────────────────────────────

/** The ready-made segments, created once. */
export const BUILT_IN: { name: string; description: string; rules: Rule[] }[] = [
  { name: "VIPs", description: "Spent ₹ 3,00,000 or more with the house.", rules: [{ field: "spent", op: "gte", value: "300000", period: "all" }] },
  { name: "New this month", description: "Became customers in the last 30 days.", rules: [{ field: "joined", op: "lt", value: "30", period: "all" }] },
  { name: "At risk", description: "Have bought before, but not in 90 days.", rules: [{ field: "orders", op: "gte", value: "1", period: "all" }, { field: "inactive", op: "gt", value: "90", period: "all" }] },
  { name: "Cart abandoners", description: "Placed an order and never paid for it.", rules: [{ field: "unpaid", op: "gte", value: "1", period: "all" }] },
  { name: "Frequent returners", description: "Returned two or more pieces in the last year.", rules: [{ field: "returns", op: "gte", value: "2", period: "365" }] },
];

export async function ensureSegments() {
  if ((await db.segment.count({ where: { builtIn: true } })) > 0) return;
  for (const s of BUILT_IN) await db.segment.create({ data: { name: s.name, description: s.description, rules: JSON.stringify(s.rules), builtIn: true } });
}

/** The customers in a segment (by its rules, or chosen by hand). */
export async function segmentMembers(seg: { kind: string; rules: string; members: string }, stats?: CustomerStats[]): Promise<CustomerStats[]> {
  const all = stats ?? (await customerStats());
  if (seg.kind === "MANUAL") {
    const ids = new Set(readJson<string[]>(seg.members, []));
    return all.filter((c) => ids.has(c.id));
  }
  const rules = readJson<Rule[]>(seg.rules, []);
  return rules.length ? all.filter((c) => matches(toSeg(c), rules)) : [];
}

/** A customer as the segment rules read them. */
export const toSeg = (c: CustomerStats): SegCustomer => ({
  id: c.id,
  createdAt: c.createdAt.getTime(),
  lastOrder: c.lastOrder?.getTime() ?? null,
  unpaid: c.unpaid,
  city: c.city,
  tags: c.tags,
  consent: c.consent,
  history: c.history.map((h) => ({ at: h.at.getTime(), total: h.total, custom: h.custom })),
  returnDates: c.returnDates.map((d) => d.getTime()),
});

// ── Measurements ────────────────────────────────────────────────────────────

export type Measure = "bust" | "waist" | "hips" | "shoulder" | "length" | "height";
export type MeasureEntry = { id: string; profile: string; cm: Partial<Record<Measure, number>>; fit: string | null; source: string; at: Date; note: string | null; orderId: string | null };
/** A change this large between two records of the same profile is checked with the client before cutting. */
export const SHARP_CM = 7.5; // about 3 inches

/** Every set of measures for a customer: recorded by the house, and given with their orders. Newest first. */
export async function measurementHistory(customerId: string): Promise<MeasureEntry[]> {
  const [records, items] = await Promise.all([
    db.measurementRecord.findMany({ where: { customerId } }),
    db.orderItem.findMany({ where: { order: { customerId }, custom: { not: null } }, select: { custom: true, name: true, order: { select: { id: true, number: true, createdAt: true } } } }),
  ]);
  const fromOrders: MeasureEntry[] = items.flatMap((it) => {
    const c = readJson<{ by?: string; fit?: string; cm?: Record<string, number>; extra?: Record<string, number> }>(it.custom, {});
    const cm = { ...c.cm, ...c.extra } as Partial<Record<Measure, number>>;
    if (!Object.values(cm).some((v) => typeof v === "number")) return [];
    return [{ id: `order-${it.order.id}-${it.name}`, profile: "Self", cm, fit: c.fit ?? null, source: c.by === "atelier" ? "ATELIER" : "SHOP", at: it.order.createdAt, note: `With order #${it.order.number} (${it.name})`, orderId: it.order.id }];
  });
  const own: MeasureEntry[] = records.map((r) => ({ id: r.id, profile: r.profile, cm: readJson(r.cm, {}), fit: r.fit, source: r.source, at: r.takenAt, note: r.note, orderId: r.orderId }));
  return [...own, ...fromOrders].sort((a, b) => b.at.getTime() - a.at.getTime());
}

/** Sharp changes between a profile's latest record and the one before it. */
export function sharpChanges(history: MeasureEntry[]): { profile: string; measure: Measure; from: number; to: number }[] {
  const out: { profile: string; measure: Measure; from: number; to: number }[] = [];
  for (const profile of new Set(history.map((h) => h.profile))) {
    const [latest, before] = history.filter((h) => h.profile === profile);
    if (!latest || !before) continue;
    for (const k of Object.keys(latest.cm) as Measure[]) {
      const a = before.cm[k];
      const b = latest.cm[k];
      if (typeof a === "number" && typeof b === "number" && Math.abs(b - a) >= SHARP_CM) out.push({ profile, measure: k, from: a, to: b });
    }
  }
  return out;
}

// ── Duplicates ──────────────────────────────────────────────────────────────

const digits = (p: string | null) => (p ?? "").replace(/\D/g, "").slice(-10);
const words = (s: string) => s.toLowerCase().replace(/[^a-z ]/g, "").trim();

/** Likely duplicate accounts: the same phone, or the same name in the same city. */
export async function duplicatePairs(): Promise<{ a: string; b: string; why: string }[]> {
  const all = await db.customer.findMany({ select: { id: true, name: true, phone: true, city: true, createdAt: true }, orderBy: { createdAt: "asc" } });
  const pairs: { a: string; b: string; why: string }[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < all.length; i++)
    for (let j = i + 1; j < all.length; j++) {
      const x = all[i];
      const y = all[j];
      const why = digits(x.phone).length === 10 && digits(x.phone) === digits(y.phone) ? "Same phone number" : words(x.name) && words(x.name) === words(y.name) && (x.city ?? "").toLowerCase() === (y.city ?? "").toLowerCase() ? "Same name and city" : null;
      const key = `${x.id}|${y.id}`;
      if (why && !seen.has(key)) {
        seen.add(key);
        pairs.push({ a: x.id, b: y.id, why });
      }
    }
  return pairs;
}
