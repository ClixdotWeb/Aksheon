import type { Product } from "@/lib/types";
import { garmentFor, type GarmentKind } from "@/lib/garment";
import type { Sex } from "@/lib/size-engine";
import data from "./size-charts.json";
import { estimateFitBody, fitMap, rulesFor, templateChart, type EaseRules, type Family, type FitAnswers, type FitBody, type FitResult, type GarmentRow, type SleeveCut } from "./fit";

/**
 * A piece in the Fit Map's terms: which family of chart it reads, its sizes as garment measurements,
 * and the rules it is judged by. The piece's own size chart (Admin → product → Size finder, body
 * measurements per size) is turned into garment girths by adding the family's regular ease; what it
 * lacks (shoulder, sleeve, and length unless given) comes from the placeholder chart for that size.
 */
const FAMILY: Record<GarmentKind, Family> = {
  saree: "blouse", // the drape is free size; the blouse is what fits
  lehenga: "dress",
  gown: "dress",
  dress: "dress",
  kurta: "kurta",
  set: "kurta",
  shirt: "top",
  jacket: "top",
  blouse: "blouse",
  trousers: "bottom",
};

export type PieceFit = { family: Family; sleeves: SleeveCut; chart: GarmentRow[]; rules: EaseRules };

const norm = (s: string) => s.trim().toUpperCase();
const mid = (r?: [number, number]) => (r ? (r[0] + r[1]) / 2 : undefined);

export function pieceFit(product: Pick<Product, "variants" | "sizeChart" | "gender" | "category" | "name" | "subtitle" | "fabric" | "technique" | "description">, sex: Sex): PieceFit | null {
  if (product.sizeChart?.enabled === false) return null;
  const spec = garmentFor(product);
  const family = FAMILY[spec.kind];
  const template = templateChart(sex, family);
  const sizes = [...new Set(product.variants.flatMap((v) => (v.size ? [norm(v.size)] : [])))];
  const own = product.sizeChart?.rows?.length ? product.sizeChart.rows : null;
  const ease = data.ease[family] as Partial<Record<"chest" | "waist" | "hip", number>>;

  let full: GarmentRow[];
  if (own) {
    full = own.map((r, i) => {
      const t = template.find((x) => norm(x.size) === norm(r.size)) ?? template[Math.min(template.length - 1, Math.round((i / Math.max(1, own.length - 1)) * (template.length - 1)))];
      const g = (k: "chest" | "waist" | "hip") => {
        const m = mid(r[k]);
        return m != null && ease[k] != null ? Math.round((m + ease[k]!) * 10) / 10 : t[k];
      };
      return { size: r.size, chest: g("chest"), waist: g("waist"), hip: g("hip"), shoulder: t.shoulder, sleeve: t.sleeve, length: mid(r.length) ?? t.length };
    });
  } else full = template;

  const chart = full.filter((r) => sizes.includes(norm(r.size)));
  if (chart.length < 2) return null;
  return { family, sleeves: spec.sleeves, chart, rules: rulesFor(sex, family, spec.sleeves, full) };
}

/** The whole Fit Map for a piece and a shopper's answers; null when the piece is not on a chart. */
export function productFit(piece: PieceFit | null, input: FitAnswers): { body: FitBody; result: FitResult } | null {
  if (!piece) return null;
  const body = estimateFitBody(input);
  return { body, result: fitMap({ body, chart: piece.chart, fit: input.fit, rules: piece.rules }) };
}
