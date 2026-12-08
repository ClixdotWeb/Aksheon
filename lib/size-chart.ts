import type { Product } from "@/lib/types";
import { HOUSE_CHARTS, type Sex, type SizeChart, type SizeRow } from "@/lib/size-engine";

/**
 * The chart the size finder reads for a piece: its own (Admin → product → Size chart), or else the
 * house's chart for the sizes it is cut in. None, and the finder is not offered, when the house has
 * switched it off for the piece, or when fewer than two of its sizes are on a chart.
 */
export function finderChart(product: Pick<Product, "variants" | "sizeChart" | "gender">, sex: Sex = product.gender === "men" ? "men" : "women"): SizeRow[] | null {
  if (product.sizeChart?.enabled === false) return null;
  const sizes = [...new Set(product.variants.flatMap((v) => (v.size ? [v.size.trim().toUpperCase()] : [])))];
  const own = product.sizeChart?.rows?.length ? product.sizeChart.rows : null;
  const chart = (own ?? HOUSE_CHARTS[sex]).filter((r) => sizes.includes(r.size.trim().toUpperCase()));
  return chart.length >= 2 ? chart : null;
}

/** For the admin: the size chart from the form, cleaned (numbers in range, min under max). */
export function cleanSizeChart(raw: unknown): SizeChart | undefined {
  const x = raw as Partial<SizeChart> | null;
  if (!x || typeof x !== "object") return undefined;
  const range = (r: unknown): [number, number] | undefined => {
    if (!Array.isArray(r)) return undefined;
    const [a, b] = r.map((n) => (typeof n === "number" ? n : Number(n)));
    if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0 || a > 300 || b > 300) return undefined;
    return a <= b ? [a, b] : [b, a];
  };
  const rows: SizeRow[] = (Array.isArray(x.rows) ? x.rows : []).flatMap((r) => {
    const size = typeof r?.size === "string" ? r.size.trim().slice(0, 12) : "";
    if (!size) return [];
    const row: SizeRow = { size };
    for (const k of ["chest", "waist", "hip", "length"] as const) {
      const v = range(r[k]);
      if (v) row[k] = v;
    }
    return [row];
  });
  const enabled = x.enabled !== false;
  if (enabled && !rows.length) return undefined;
  return { enabled, rows };
}
