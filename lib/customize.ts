// The Customization library's logic, shared by the admin (previews, the price breakdown, the rule
// tester) and the shop (which options show, which may go together). Pure: nothing here touches the
// database, so the browser can use it too.

export type OptionTypeId = "FABRIC" | "COLOR" | "PRINT" | "FIT" | "NECKLINE" | "SLEEVE" | "EMBROIDERY" | "MONOGRAM" | "ADDON";

export const TYPE_LABEL: Record<OptionTypeId, string> = {
  FABRIC: "Fabric",
  COLOR: "Colour",
  PRINT: "Print",
  FIT: "Fit",
  NECKLINE: "Neckline",
  SLEEVE: "Sleeve",
  EMBROIDERY: "Embroidery",
  MONOGRAM: "Monogram",
  ADDON: "Add-on",
};
export const TYPE_ORDER = Object.keys(TYPE_LABEL) as OptionTypeId[];

export type LibMaterial = { id: string; name: string; unit: string; stock: number; lowAt: number };
export type LibOption = {
  id: string;
  type: OptionTypeId;
  name: string;
  image: string | null;
  price: number;
  cost: number;
  available: boolean;
  productIds: string[];
  materialId: string | null;
  usesQty: number | null;
  material: LibMaterial | null;
};

const qty = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, ""));

/** Why an option is not offered right now (switched off, or its fabric has run short), or null. */
export function hiddenReason(o: Pick<LibOption, "available" | "material" | "usesQty">): string | null {
  if (!o.available) return "Switched off";
  if (o.material) {
    const need = o.usesQty && o.usesQty > 0 ? o.usesQty : 0.01;
    if (o.material.stock < need) return `Hidden: only ${qty(o.material.stock)} ${o.material.unit} left${o.usesQty ? ` (needs ${qty(o.usesQty)} ${o.material.unit})` : ""}`;
  }
  return null;
}
/** Low, but still offered: worth restocking. */
export const runningLow = (o: Pick<LibOption, "material">) => !!o.material && o.material.lowAt > 0 && o.material.stock <= o.material.lowAt;

// ── Price and margin ────────────────────────────────────────────────────────

export type Breakdown = { total: number; cost: number; margin: number | null; low: boolean; lines: { name: string; price: number }[] };

/** A piece's price with its options, what it costs, and the margin (null when the cost is not known). */
export function breakdown(base: { name: string; price: number; cost: number | null }, options: { name: string; price: number; cost: number }[], minMargin: number): Breakdown {
  const total = base.price + options.reduce((n, o) => n + o.price, 0);
  const known = base.cost !== null;
  const cost = (base.cost ?? 0) + options.reduce((n, o) => n + o.cost, 0);
  const margin = known && total > 0 ? (total - cost) / total : null;
  return { total, cost, margin, low: margin !== null && margin * 100 < minMargin, lines: [{ name: "Base", price: base.price }, ...options.map((o) => ({ name: o.name, price: o.price }))] };
}

// ── Rules ───────────────────────────────────────────────────────────────────

export type RuleEffect = "BLOCK" | "REQUIRE";
export type LibRule = { id: string; ifOptionId: string; effect: RuleEffect; thenOptionId: string; enabled: boolean };
export const EFFECT_LABEL: Record<RuleEffect, string> = { BLOCK: "don't allow", REQUIRE: "require" };

export function ruleText(r: Pick<LibRule, "ifOptionId" | "effect" | "thenOptionId">, byId: Map<string, Pick<LibOption, "type" | "name">>) {
  const a = byId.get(r.ifOptionId);
  const b = byId.get(r.thenOptionId);
  if (!a || !b) return "A rule about an option that has been removed.";
  return `If ${TYPE_LABEL[a.type]} is ${a.name}, then ${EFFECT_LABEL[r.effect]} ${b.type === a.type ? "" : `${TYPE_LABEL[b.type]}: `}${b.name}.`;
}

/**
 * Whether a combination may be made, and which rule decided it. BLOCK: both chosen is refused.
 * REQUIRE: the first chosen without the second is refused.
 */
export function testRules(rules: LibRule[], chosen: string[]): { allowed: boolean; broken: LibRule[]; applied: LibRule[] } {
  const has = new Set(chosen);
  const live = rules.filter((r) => r.enabled);
  const applied = live.filter((r) => has.has(r.ifOptionId) || (r.effect === "BLOCK" && has.has(r.thenOptionId)));
  const broken = live.filter((r) => (r.effect === "BLOCK" ? has.has(r.ifOptionId) && has.has(r.thenOptionId) : has.has(r.ifOptionId) && !has.has(r.thenOptionId)));
  return { allowed: broken.length === 0, broken, applied };
}
