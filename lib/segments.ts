// Segments: rules about customers, read as sentences ("Customers who bought custom pieces more than 2
// times in the last 6 months"). Pure, so the admin's builder can count matches as the rule is written.

const DAY = 86_400_000;

/** What a rule can be about, as the sentence reads: "Customers who [bought anything] [more than] [2] times [in the last 6 months]". */
export const RULE_FIELDS = {
  orders: { label: "bought anything", unit: "times", kind: "count", periodic: true },
  custom: { label: "bought custom pieces", unit: "times", kind: "count", periodic: true },
  spent: { label: "spent", unit: "₹", kind: "money", periodic: true },
  returns: { label: "returned pieces", unit: "times", kind: "count", periodic: true },
  inactive: { label: "have not ordered for", unit: "days", kind: "days", periodic: false },
  joined: { label: "became customers within", unit: "days", kind: "days", periodic: false },
  unpaid: { label: "left an order unpaid", unit: "times", kind: "count", periodic: false },
  city: { label: "live in", unit: "", kind: "text", periodic: false },
  tag: { label: "are tagged", unit: "", kind: "text", periodic: false },
  consent: { label: "agreed to marketing", unit: "", kind: "bool", periodic: false },
} as const;
export type RuleField = keyof typeof RULE_FIELDS;
export const RULE_OPS = { gt: "more than", gte: "at least", lt: "fewer than", eq: "exactly" } as const;
export const RULE_PERIODS = { all: "ever", "30": "in the last 30 days", "90": "in the last 3 months", "180": "in the last 6 months", "365": "in the last year" } as const;
export type Rule = { field: RuleField; op: keyof typeof RULE_OPS; value: string; period: keyof typeof RULE_PERIODS };

const compare = (a: number, op: Rule["op"], b: number) => (op === "gt" ? a > b : op === "gte" ? a >= b : op === "lt" ? a < b : a === b);

/** What the rules need to know about a customer (dates as milliseconds, so the browser can count too). */
export type SegCustomer = { id: string; createdAt: number; lastOrder: number | null; unpaid: number; city: string | null; tags: string[]; consent: boolean; history: { at: number; total: number; custom: number }[]; returnDates: number[] };

export function matches(c: SegCustomer, rules: Rule[], now = Date.now()): boolean {
  return rules.every((r) => {
    const since = r.period === "all" ? 0 : now - Number(r.period) * DAY;
    const inPeriod = c.history.filter((h) => h.at >= since);
    const n = Number(String(r.value).replace(/[^\d.]/g, "")) || 0;
    switch (r.field) {
      case "orders":
        return compare(inPeriod.length, r.op, n);
      case "custom":
        return compare(inPeriod.filter((h) => h.custom > 0).length, r.op, n);
      case "spent":
        return compare(inPeriod.reduce((s, h) => s + h.total, 0), r.op, n);
      case "returns":
        return compare(c.returnDates.filter((d) => d >= since).length, r.op, n);
      case "inactive":
        return c.lastOrder !== null && (now - c.lastOrder) / DAY > n;
      case "joined":
        return (now - c.createdAt) / DAY <= n;
      case "unpaid":
        return compare(c.unpaid, r.op, n);
      case "city":
        return (c.city ?? "").toLowerCase() === String(r.value).trim().toLowerCase();
      case "tag":
        return c.tags.some((t) => t.toLowerCase() === String(r.value).trim().toLowerCase());
      case "consent":
        return c.consent === (r.value !== "no");
    }
  });
}

/** A rule in words: "bought custom pieces more than 2 times in the last 6 months". */
export function ruleWords(r: Rule): string {
  const f = RULE_FIELDS[r.field];
  if (f.kind === "text") return `${f.label} ${r.value || "…"}`;
  if (f.kind === "bool") return r.value === "no" ? "have not agreed to marketing" : "agreed to marketing";
  if (f.kind === "days") return `${f.label} ${r.value || "…"} days`;
  const v = f.kind === "money" ? `₹ ${Number(r.value || 0).toLocaleString("en-IN")}` : `${r.value || "…"} ${Number(r.value) === 1 ? "time" : "times"}`;
  return `${f.label} ${RULE_OPS[r.op]} ${v}${f.periodic ? ` ${RULE_PERIODS[r.period]}` : ""}`;
}

