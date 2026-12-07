// Customisation: what a client may choose on a piece beyond its size (sleeve, neckline, embroidery,
// a monogram …), and what made to measure adds. Set per product in the admin; chosen on the product
// page; carried by the bag; checked and priced again on the server (CLAUDE.md §11.6). Shared by
// browser and server: nothing here touches the database.

import type { Product } from "@/lib/types";

/** One answer to a choice, and what it adds to the price (whole rupees; 0 for nothing). */
export type PersonaliseChoice = { label: string; price: number; /** A swatch (a fabric, a print), from the Customization library. */ image?: string };

export type PersonaliseOption = {
  id: string;
  name: string;
  /** choice: pick one of the choices; text: the client's own words (a monogram, a name). */
  kind: "choice" | "text";
  required: boolean;
  choices: PersonaliseChoice[];
  /** text: the most characters, and what writing it adds. */
  maxLength?: number;
  price?: number;
  /** A line under the option's name, e.g. "Stitched by hand inside the collar". */
  hint?: string;
};

export type Personalisation = {
  options: PersonaliseOption[];
  /** What made to measure (Custom size) adds to the price, and to the making time. */
  sizeSurcharge?: number;
  sizeExtraDays?: number;
  /**
   * What may not go together, or must (from the Customization rules), between choices named as
   * "optionId=choice" ("optionId=*" for any words written).
   */
  rules?: { when: string; effect: "BLOCK" | "REQUIRE"; then: string; text: string }[];
};

/** What was chosen: option id → the choice's label, or the words written. */
export type Picked = Record<string, string>;

export const CUSTOM_SIZE_LABEL = "Custom size";

export const optionsOf = (p: Pick<Product, "personalise">) => p.personalise?.options ?? [];

/** What the choices add, per piece. */
export function choicesExtra(p: Pick<Product, "personalise">, picked?: Picked): number {
  if (!picked) return 0;
  return optionsOf(p).reduce((sum, o) => {
    const v = picked[o.id]?.trim();
    if (!v) return sum;
    if (o.kind === "text") return sum + (o.price ?? 0);
    return sum + (o.choices.find((c) => c.label === v)?.price ?? 0);
  }, 0);
}

/** A piece's price with its size and choices; null while the piece has no price. */
export function unitPrice(p: Pick<Product, "price" | "personalise" | "customizable">, size: string, picked?: Picked): number | null {
  if (p.price === null) return null;
  const custom = size === CUSTOM_SIZE_LABEL && p.customizable ? (p.personalise?.sizeSurcharge ?? 0) : 0;
  return p.price + custom + choicesExtra(p, picked);
}

/** The choices as lines to read ("Sleeve length: Three-quarter", with what each adds). */
export function describePicked(p: Pick<Product, "personalise">, picked?: Picked): { name: string; value: string; price: number }[] {
  if (!picked) return [];
  return optionsOf(p).flatMap((o) => {
    const v = picked[o.id]?.trim();
    if (!v) return [];
    const price = o.kind === "text" ? (o.price ?? 0) : (o.choices.find((c) => c.label === v)?.price ?? 0);
    return [{ name: o.name, value: v, price }];
  });
}

/** The required options still to choose. */
export const missingChoices = (p: Pick<Product, "personalise">, picked: Picked) => optionsOf(p).filter((o) => o.required && !picked[o.id]?.trim());

/**
 * Checks what a client sent against the piece's options (the server's check, and the bag's): only
 * known options, only offered choices, words within their length. Returns the clean choices.
 */
export function checkPicked(p: Pick<Product, "personalise" | "name">, raw: unknown): { ok: true; picked: Picked | undefined } | { ok: false; message: string } {
  const options = optionsOf(p);
  const given = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const picked: Picked = {};
  for (const o of options) {
    const v = typeof given[o.id] === "string" ? (given[o.id] as string).trim() : "";
    if (!v) {
      if (o.required) return { ok: false, message: `Please choose ${o.name.toLowerCase()} for ${p.name}.` };
      continue;
    }
    if (o.kind === "choice" && !o.choices.some((c) => c.label === v)) return { ok: false, message: `${o.name} for ${p.name} is no longer offered. Please choose again.` };
    if (o.kind === "text" && v.length > (o.maxLength ?? 40)) return { ok: false, message: `${o.name} for ${p.name} is too long.` };
    picked[o.id] = v;
  }
  const problems = ruleProblems(p, picked);
  if (problems.length) return { ok: false, message: `${p.name}: ${problems[0]}` };
  return { ok: true, picked: Object.keys(picked).length ? picked : undefined };
}

/** The choices made, as "optionId=choice" (the rules' terms). */
export function pickedKeys(p: Pick<Product, "personalise">, picked?: Picked): string[] {
  if (!picked) return [];
  return optionsOf(p).flatMap((o) => {
    const v = picked[o.id]?.trim();
    return v ? [`${o.id}=${o.kind === "text" ? "*" : v}`] : [];
  });
}
/** Choices the rules rule out, given what is chosen (a "don't allow" works both ways). */
export function blockedBy(p: Pick<Product, "personalise">, picked: Picked): Map<string, string> {
  const has = new Set(pickedKeys(p, picked));
  const out = new Map<string, string>();
  for (const r of p.personalise?.rules ?? []) {
    if (r.effect !== "BLOCK") continue;
    if (has.has(r.when)) out.set(r.then, r.text);
    if (has.has(r.then)) out.set(r.when, r.text);
  }
  return out;
}
/** The rules a set of choices breaks, in words. */
export function ruleProblems(p: Pick<Product, "personalise">, picked?: Picked): string[] {
  const has = new Set(pickedKeys(p, picked));
  return (p.personalise?.rules ?? []).filter((r) => (r.effect === "BLOCK" ? has.has(r.when) && has.has(r.then) : has.has(r.when) && !has.has(r.then))).map((r) => r.text);
}

/** A picked set is well formed (the bag's check on what it reads back from the browser). */
export const isPicked = (v: unknown): v is Picked => !!v && typeof v === "object" && !Array.isArray(v) && Object.values(v as object).every((x) => typeof x === "string" && x.length <= 200);

// ── For the admin ───────────────────────────────────────────────────────────

/** Ready-made options to start from; each can be changed once added. */
export const OPTION_TEMPLATES: Omit<PersonaliseOption, "id">[] = [
  { name: "Sleeve length", kind: "choice", required: false, choices: ["As shown", "Full", "Three-quarter", "Elbow", "Short", "Sleeveless"].map((label) => ({ label, price: 0 })) },
  { name: "Neckline", kind: "choice", required: false, choices: ["As shown", "Round", "V-neck", "Boat", "Square", "Sweetheart", "High collar"].map((label) => ({ label, price: 0 })) },
  { name: "Length", kind: "choice", required: false, choices: ["As shown", "Shorter by 2 in", "Longer by 2 in"].map((label) => ({ label, price: 0 })) },
  { name: "Colour", kind: "choice", required: false, choices: [{ label: "As shown", price: 0 }] },
  { name: "Hand embroidery", kind: "choice", required: false, choices: [{ label: "None", price: 0 }, { label: "Delicate motifs", price: 0 }, { label: "Full embroidery", price: 0 }] },
  { name: "Lining", kind: "choice", required: false, choices: [{ label: "Self-lined", price: 0 }, { label: "Silk lining", price: 0 }] },
  { name: "Monogram", kind: "text", required: false, choices: [], maxLength: 12, price: 0, hint: "Up to 12 letters, embroidered by hand" },
];

export const optionId = (name: string, taken: string[]) => {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "option";
  let id = base;
  for (let n = 2; taken.includes(id); n++) id = `${base}-${n}`;
  return id;
};

/** The admin's options, made safe to keep: bounded names, whole prices, no empty choices. */
export function cleanOptions(raw: unknown): PersonaliseOption[] {
  if (!Array.isArray(raw)) return [];
  const out: PersonaliseOption[] = [];
  const money = (n: unknown) => Math.max(0, Math.min(1_000_000, Math.round(Number(n) || 0)));
  for (const r of raw.slice(0, 10)) {
    if (!r || typeof r !== "object") continue;
    const o = r as Partial<PersonaliseOption>;
    const name = String(o.name ?? "").trim().slice(0, 60);
    if (!name) continue;
    const kind = o.kind === "text" ? "text" : "choice";
    const choices =
      kind === "choice"
        ? (Array.isArray(o.choices) ? o.choices : [])
            .map((c) => ({ label: String(c?.label ?? "").trim().slice(0, 60), price: money(c?.price) }))
            .filter((c, i, all) => c.label && all.findIndex((x) => x.label === c.label) === i)
            .slice(0, 16)
        : [];
    if (kind === "choice" && choices.length < 1) continue;
    out.push({
      id: optionId(String(o.id || name), out.map((x) => x.id)),
      name,
      kind,
      required: Boolean(o.required),
      choices,
      ...(kind === "text" && { maxLength: Math.max(1, Math.min(60, Math.round(Number(o.maxLength) || 20))), price: money(o.price) }),
      ...(o.hint && String(o.hint).trim() && { hint: String(o.hint).trim().slice(0, 120) }),
    });
  }
  return out;
}
