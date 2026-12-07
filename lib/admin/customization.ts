import "server-only";
import { db, readJson } from "@/lib/db";
import { getSetting } from "@/lib/admin/log";
import { hiddenReason, TYPE_LABEL, TYPE_ORDER, type LibOption, type LibRule, type OptionTypeId } from "@/lib/customize";
import type { Personalisation, PersonaliseOption } from "@/lib/personalise";

// The Customization library on the server: its starting options and templates, reading it, and the
// options each product offers on the shop (merged into the product's own, lib/commerce/catalogue).

type Seed = { type: OptionTypeId; name: string; price?: number; cost?: number };
const o = (type: OptionTypeId, name: string, price = 0, cost = 0): Seed => ({ type, name, price, cost });

/** The house's starting library: sensible options with prices to adjust (whole rupees). */
const DEFAULT_OPTIONS: Seed[] = [
  o("FABRIC", "Cotton"),
  o("FABRIC", "Pure linen", 2500, 1100),
  o("FABRIC", "Handwoven khadi", 1800, 800),
  o("FABRIC", "Chanderi silk", 4500, 2000),
  o("FABRIC", "Raw silk", 6000, 2800),
  o("FABRIC", "Banarasi brocade", 9000, 4200),
  o("FABRIC", "Velvet", 8000, 3600),
  ...["Ivory", "Black", "Maroon", "Emerald", "Midnight blue", "Mustard"].map((c) => o("COLOR", c)),
  o("PRINT", "Plain"),
  o("PRINT", "Hand block print", 2000, 700),
  o("PRINT", "Ikat", 3500, 1400),
  o("PRINT", "Hand-painted", 5500, 2200),
  ...["Slim", "Regular", "Relaxed"].map((f) => o("FIT", f)),
  ...["Mandarin collar", "Round", "V-neck", "Band collar", "Sweetheart", "Boat"].map((n) => o("NECKLINE", n)),
  ...["Full", "Three-quarter", "Half", "Sleeveless"].map((n) => o("SLEEVE", n)),
  o("SLEEVE", "Bell", 1200, 400),
  o("EMBROIDERY", "None"),
  o("EMBROIDERY", "Light thread work", 4000, 1600),
  o("EMBROIDERY", "Mirror work", 6500, 2600),
  o("EMBROIDERY", "Heavy zardozi", 12000, 5500),
  o("EMBROIDERY", "Golden peacock motif", 9000, 4000),
  o("MONOGRAM", "Hand-embroidered monogram", 1500, 400),
  o("ADDON", "Matching pocket square", 2500, 900),
  o("ADDON", "Dupatta", 9000, 3800),
  o("ADDON", "Safa (turban)", 6500, 2600),
  o("ADDON", "Gift box", 1000, 300),
];

const DEFAULT_TEMPLATES: { name: string; description: string; names: string[] }[] = [
  {
    name: "Kurta",
    description: "Breathable fabrics, everyday necklines, light embroidery.",
    names: ["Cotton", "Pure linen", "Handwoven khadi", "Chanderi silk", "Raw silk", "Ivory", "Black", "Maroon", "Emerald", "Midnight blue", "Mustard", "Plain", "Hand block print", "Ikat", "Slim", "Regular", "Relaxed", "Mandarin collar", "Round", "V-neck", "Band collar", "Full", "Three-quarter", "Half", "None", "Light thread work", "Mirror work", "Hand-embroidered monogram", "Dupatta"],
  },
  {
    name: "Shirt",
    description: "Cottons and linens, a clean collar, a monogram.",
    names: ["Cotton", "Pure linen", "Handwoven khadi", "Ivory", "Black", "Midnight blue", "Plain", "Hand block print", "Slim", "Regular", "Relaxed", "Mandarin collar", "Band collar", "Full", "Half", "None", "Light thread work", "Hand-embroidered monogram", "Matching pocket square"],
  },
  {
    name: "Blazer",
    description: "Structured fabrics, a tailored fit, a pocket square.",
    names: ["Pure linen", "Raw silk", "Velvet", "Banarasi brocade", "Ivory", "Black", "Maroon", "Emerald", "Midnight blue", "Slim", "Regular", "None", "Light thread work", "Heavy zardozi", "Hand-embroidered monogram", "Matching pocket square", "Gift box"],
  },
  {
    name: "Sherwani",
    description: "Ceremonial silks, rich embroidery, the safa and dupatta.",
    names: ["Raw silk", "Banarasi brocade", "Velvet", "Ivory", "Maroon", "Emerald", "Mustard", "Slim", "Regular", "Mandarin collar", "Light thread work", "Heavy zardozi", "Golden peacock motif", "Hand-embroidered monogram", "Safa (turban)", "Dupatta", "Matching pocket square", "Gift box"],
  },
];

/** Fills an empty library with the starting options and templates (once). */
export async function ensureLibrary() {
  if ((await db.customOption.count()) > 0) return;
  const made = new Map<string, string>();
  for (const [i, s] of DEFAULT_OPTIONS.entries()) {
    const row = await db.customOption.create({ data: { type: s.type, name: s.name, price: s.price ?? 0, cost: s.cost ?? 0, sortOrder: i } });
    made.set(s.name, row.id);
  }
  for (const [i, t] of DEFAULT_TEMPLATES.entries()) {
    await db.customTemplate.upsert({
      where: { name: t.name },
      update: {},
      create: { name: t.name, description: t.description, sortOrder: i, optionIds: JSON.stringify(t.names.map((n) => made.get(n)).filter(Boolean)) },
    });
  }
}

export const minMargin = async () => (await getSetting("customization", { minMargin: 30 })).minMargin;

type OptionRow = Awaited<ReturnType<typeof readOptions>>[number];
const readOptions = () => db.customOption.findMany({ orderBy: [{ type: "asc" }, { sortOrder: "asc" }], include: { material: true } });

export const toLibOption = (r: OptionRow): LibOption => ({
  id: r.id,
  type: r.type as OptionTypeId,
  name: r.name,
  image: r.image,
  price: r.price,
  cost: r.cost,
  available: r.available,
  productIds: readJson<string[]>(r.productIds, []),
  materialId: r.materialId,
  usesQty: r.usesQty,
  material: r.material ? { id: r.material.id, name: r.material.name, unit: r.material.unit, stock: r.material.stock, lowAt: r.material.lowAt } : null,
});

export async function loadLibrary(): Promise<LibOption[]> {
  const rows = await readOptions();
  return rows.map(toLibOption).sort((a, b) => TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type));
}
export async function loadRules(): Promise<LibRule[]> {
  return (await db.customRule.findMany({ orderBy: { createdAt: "asc" } })).map((r) => ({ id: r.id, ifOptionId: r.ifOptionId, effect: r.effect as LibRule["effect"], thenOptionId: r.thenOptionId, enabled: r.enabled }));
}

// ── For the shop ────────────────────────────────────────────────────────────

/**
 * The library options a product offers, as the product page's customisation: one choice per kind
 * (Fabric, Neckline …), the monogram as words, each add-on on its own; and the rules between them.
 * Options switched off, or whose fabric has run short, are left out.
 */
export function libraryFor(productId: string, library: LibOption[], rules: LibRule[]): Pick<Personalisation, "options" | "rules"> {
  const mine = library.filter((x) => x.productIds.includes(productId) && !hiddenReason(x));
  const options: PersonaliseOption[] = [];
  const keyOf = new Map<string, string>(); // library option id → "optionId=choice"
  for (const type of TYPE_ORDER) {
    const of = mine.filter((x) => x.type === type);
    if (!of.length) continue;
    if (type === "MONOGRAM") {
      for (const m of of) {
        const id = `lib-monogram-${m.id.slice(-6)}`;
        options.push({ id, name: m.name, kind: "text", required: false, choices: [], maxLength: 12, price: m.price, hint: "Up to 12 letters" });
        keyOf.set(m.id, `${id}=*`);
      }
    } else if (type === "ADDON") {
      for (const a of of) {
        const id = `lib-addon-${a.id.slice(-6)}`;
        options.push({ id, name: a.name, kind: "choice", required: false, choices: [{ label: "Add", price: a.price, ...(a.image && { image: a.image }) }] });
        keyOf.set(a.id, `${id}=Add`);
      }
    } else {
      const id = `lib-${type.toLowerCase()}`;
      options.push({ id, name: TYPE_LABEL[type], kind: "choice", required: false, choices: of.map((x) => ({ label: x.name, price: x.price, ...(x.image && { image: x.image }) })) });
      for (const x of of) keyOf.set(x.id, `${id}=${x.name}`);
    }
  }
  const byId = new Map(library.map((x) => [x.id, x]));
  const out = rules
    .filter((r) => r.enabled && keyOf.has(r.ifOptionId) && keyOf.has(r.thenOptionId))
    .map((r) => {
      const a = byId.get(r.ifOptionId)!;
      const b = byId.get(r.thenOptionId)!;
      return { when: keyOf.get(r.ifOptionId)!, effect: r.effect, then: keyOf.get(r.thenOptionId)!, text: r.effect === "BLOCK" ? `${a.name} cannot be made with ${b.name}.` : `${a.name} is made with ${b.name}: please choose it too.` };
    });
  return { options, rules: out };
}
