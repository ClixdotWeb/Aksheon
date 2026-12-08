/**
 * The size finder's engine ("Find my ideal size"): from a shopper's height, weight, body shape and the
 * fit they like, it estimates their chest, waist and hips, then reads the piece's size chart.
 *
 * Everything to tune lives in SIZE_ENGINE below: the reference bodies, how much each measure grows
 * with BMI and with height, what each body shape adds, how the measures are weighed, and how the
 * confidence is worked out. No React, no browser: the same file runs on the server and in tests.
 */

export type Range = [min: number, max: number];
/** The body measurements (cm) a size fits. length: the piece's own length (cm), where known. */
export type SizeRow = { size: string; chest?: Range; waist?: Range; hip?: Range; length?: Range };
export type SizeChart = { enabled: boolean; rows: SizeRow[] };

export type Sex = "women" | "men";
export type Shape = "slim" | "average" | "curvy" | "full" | "athletic" | "broad";
export type FitPreference = "snug" | "regular" | "relaxed";

/** What a shopper tells the finder; kept in this browser (lib/size-profile). */
export type BodyInput = { heightCm: number; weightKg: number; shape: Shape; fit: FitPreference; sex: Sex };
export type Body = { chest: number; waist: number; hip: number; heightCm: number; bmi: number };

export type MeasureKey = "chest" | "waist" | "hip";
export const MEASURE_KEYS: MeasureKey[] = ["chest", "waist", "hip"];

// ── The numbers to tune ─────────────────────────────────────────────────────

export const SIZE_ENGINE = {
  height: { min: 140, max: 210 },
  weight: { min: 40, max: 150 },
  /**
   * A reference body for each, and how each measure (cm) moves for one point of BMI above the
   * reference and for one cm of height above it.
   */
  reference: {
    women: { heightCm: 162, bmi: 22, chest: 88, waist: 72, hip: 97, perBmi: { chest: 2.0, waist: 2.6, hip: 2.2 }, perCm: { chest: 0.15, waist: 0.12, hip: 0.25 } },
    men: { heightCm: 175, bmi: 23.5, chest: 96, waist: 84, hip: 98, perBmi: { chest: 2.0, waist: 2.8, hip: 1.8 }, perCm: { chest: 0.2, waist: 0.15, hip: 0.2 } },
  },
  /** cm each shape adds to (or takes from) the estimate. */
  shapes: {
    women: {
      slim: { label: "Slim", chest: -2, waist: -2, hip: -2 },
      average: { label: "Average", chest: 0, waist: 0, hip: 0 },
      curvy: { label: "Curvy", chest: 3, waist: -1, hip: 4 },
      full: { label: "Full", chest: 2, waist: 4, hip: 2 },
    },
    men: {
      slim: { label: "Slim", chest: -2, waist: -2, hip: -1 },
      average: { label: "Average", chest: 0, waist: 0, hip: 0 },
      athletic: { label: "Athletic", chest: 4, waist: -3, hip: 0 },
      broad: { label: "Broad", chest: 3, waist: 4, hip: 2 },
    },
  } as Record<Sex, Partial<Record<Shape, { label: string; chest: number; waist: number; hip: number }>>>,
  /** How much each measure counts, by the kind of piece. */
  weights: {
    top: { chest: 0.5, waist: 0.3, hip: 0.2 },
    bottom: { chest: 0, waist: 0.55, hip: 0.45 },
    dress: { chest: 0.4, waist: 0.35, hip: 0.25 },
  },
  /** Too small is worse than too big: cm over a size's largest measure count this many times. */
  tightPenalty: 2.5,
  /** Tight: one size down only while the body is at most this many cm over that size's chart. */
  tightAllowance: 3,
  /** Where in a size's range (0 its smallest, 1 its largest) the next size is worth a mention. */
  between: { low: 0.28, high: 0.72 },
  confidence: { best: 0.96, perCmOutside: 0.035, edge: 0.24, shifted: 0.03, min: 0.55, max: 0.97 },
} as const;

/** The house's chart, for pieces without their own: body measurements (cm) each letter size fits. */
export const HOUSE_CHARTS: Record<Sex, SizeRow[]> = {
  women: [
    { size: "XS", chest: [78, 82], waist: [60, 64], hip: [86, 90] },
    { size: "S", chest: [82, 86], waist: [64, 68], hip: [90, 94] },
    { size: "M", chest: [86, 92], waist: [68, 74], hip: [94, 100] },
    { size: "L", chest: [92, 98], waist: [74, 80], hip: [100, 106] },
    { size: "XL", chest: [98, 104], waist: [80, 86], hip: [106, 112] },
    { size: "XXL", chest: [104, 112], waist: [86, 94], hip: [112, 120] },
  ],
  men: [
    { size: "XS", chest: [84, 88], waist: [70, 74], hip: [86, 90] },
    { size: "S", chest: [88, 94], waist: [74, 80], hip: [90, 96] },
    { size: "M", chest: [94, 100], waist: [80, 86], hip: [96, 102] },
    { size: "L", chest: [100, 106], waist: [86, 92], hip: [102, 108] },
    { size: "XL", chest: [106, 112], waist: [92, 98], hip: [108, 114] },
    { size: "XXL", chest: [112, 120], waist: [98, 106], hip: [114, 122] },
  ],
};

// ── Estimating the body ─────────────────────────────────────────────────────

export const shapesFor = (sex: Sex) => Object.entries(SIZE_ENGINE.shapes[sex]).map(([id, s]) => ({ id: id as Shape, label: s!.label }));

export function estimateBody({ heightCm, weightKg, shape, sex }: Pick<BodyInput, "heightCm" | "weightKg" | "shape" | "sex">): Body {
  const ref = SIZE_ENGINE.reference[sex];
  const bmi = weightKg / (heightCm / 100) ** 2;
  const add = SIZE_ENGINE.shapes[sex][shape] ?? SIZE_ENGINE.shapes[sex].average!;
  const one = (k: MeasureKey) => Math.round((ref[k] + ref.perBmi[k] * (bmi - ref.bmi) + ref.perCm[k] * (heightCm - ref.heightCm) + add[k]) * 10) / 10;
  return { chest: one("chest"), waist: one("waist"), hip: one("hip"), heightCm, bmi: Math.round(bmi * 10) / 10 };
}

// ── Reading the chart ───────────────────────────────────────────────────────

export type PieceKind = keyof typeof SIZE_ENGINE.weights;
const BOTTOMS = /trouser|pant|skirt|short|jean|palazzo|dhoti|salwar/i;
const DRESSES = /dress|gown|lehenga|anarkali|jumpsuit|co-ord|set/i;
export const pieceKind = (category: string): PieceKind => (BOTTOMS.test(category) ? "bottom" : DRESSES.test(category) ? "dress" : "top");

export type FitWord = "snug" | "right" | "roomy";
export type Recommendation = {
  recommendedSize: string;
  /** The neighbour worth naming, and why ("Choose M for a slimmer fit"). */
  alternativeSize: string | null;
  alternativeNote: string | null;
  /** 0–1: how well the body sits inside the recommended size. */
  confidence: number;
  /** The measures that sit inside the recommended size, e.g. ["chest", "waist"]. */
  fitsOn: MeasureKey[];
  /** How each size would sit, for trying them on the figure. */
  feel: Record<string, FitWord>;
  /** The body is beyond the chart: above the largest, or below the smallest. */
  outside: "above" | "below" | null;
  body: Body;
};

function scoreRow(row: SizeRow, body: Body, w: Record<MeasureKey, number>) {
  let sum = 0;
  let weight = 0;
  let pos = 0;
  let posWeight = 0;
  for (const k of MEASURE_KEYS) {
    const r = row[k];
    if (!r || !w[k]) continue;
    const [lo, hi] = r;
    const v = body[k];
    sum += w[k] * (v > hi ? (v - hi) * SIZE_ENGINE.tightPenalty : v < lo ? lo - v : 0);
    weight += w[k];
    pos += w[k] * (hi > lo ? (v - lo) / (hi - lo) : 0.5);
    posWeight += w[k];
  }
  return { score: weight ? sum / weight : Infinity, position: posWeight ? pos / posWeight : 0.5 };
}

/**
 * The size for this body in this chart. Rows are in order, smallest first. Returns null when the
 * chart has nothing to compare (no rows with a measure the piece weighs).
 */
export function recommendSize(input: BodyInput, chart: SizeRow[], kind: PieceKind = "top"): Recommendation | null {
  const w = SIZE_ENGINE.weights[kind];
  const rows = chart.filter((r) => MEASURE_KEYS.some((k) => r[k] && w[k]));
  if (!rows.length) return null;
  const body = estimateBody(input);
  const scored = rows.map((r) => ({ row: r, ...scoreRow(r, body, w) }));
  let best = 0;
  scored.forEach((s, i) => {
    if (s.score < scored[best].score) best = i;
  });
  const natural = best;
  const at = scored[natural];

  // The fit they like moves it one size, where that still makes sense.
  let chosen = natural;
  if (input.fit === "snug" && natural > 0) {
    const down = scored[natural - 1];
    const over = Math.max(...MEASURE_KEYS.map((k) => (down.row[k] && w[k] ? body[k] - down.row[k]![1] : -Infinity)));
    if (over <= SIZE_ENGINE.tightAllowance) chosen = natural - 1;
  } else if (input.fit === "relaxed" && natural < scored.length - 1) chosen = natural + 1;

  // The neighbour worth naming
  let alternativeSize: string | null = null;
  let alternativeNote: string | null = null;
  if (chosen !== natural) {
    alternativeSize = at.row.size;
    alternativeNote = `Choose ${at.row.size} for a regular fit`;
  } else if (at.position >= SIZE_ENGINE.between.high && natural < scored.length - 1) {
    alternativeSize = scored[natural + 1].row.size;
    alternativeNote = `Choose ${alternativeSize} for a roomier fit`;
  } else if (at.position <= SIZE_ENGINE.between.low && natural > 0) {
    alternativeSize = scored[natural - 1].row.size;
    alternativeNote = `Choose ${alternativeSize} for a slimmer fit`;
  }

  const c = SIZE_ENGINE.confidence;
  const edge = Math.max(0, Math.abs(at.position - 0.5) - 0.25) * 2; // 0 in the middle half, up to 0.5 at the ends
  const confidence = Math.min(c.max, Math.max(c.min, c.best - c.perCmOutside * at.score - c.edge * edge - (chosen !== natural ? c.shifted : 0)));

  const row = scored[chosen].row;
  const fitsOn = MEASURE_KEYS.filter((k) => w[k] && row[k] && body[k] >= row[k]![0] - 1 && body[k] <= row[k]![1] + 1);
  const feel = Object.fromEntries(
    scored.map((s, i) => [s.row.size, i < natural ? "snug" : i > natural ? "roomy" : "right"] as const),
  ) as Record<string, FitWord>;

  const last = scored[scored.length - 1];
  const first = scored[0];
  const outside = natural === scored.length - 1 && last.score > 2 && last.position > 1 ? "above" : natural === 0 && first.score > 2 && first.position < 0 ? "below" : null;

  return { recommendedSize: row.size, alternativeSize, alternativeNote, confidence: Math.round(confidence * 100) / 100, fitsOn, feel, outside, body };
}

/** A sentence on why: "Based on your height, weight and preferred fit, L will fit best on chest and waist." */
export function explain(rec: Recommendation, kind: PieceKind): string {
  const on = rec.fitsOn.length ? rec.fitsOn : kind === "bottom" ? (["waist", "hip"] as MeasureKey[]) : (["chest"] as MeasureKey[]);
  const words = on.map((k) => (k === "hip" ? "hips" : k));
  const list = words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}` : words[0];
  return `Based on your height, weight and preferred fit, ${rec.recommendedSize} will fit best on the ${list}.`;
}

// ── Units ───────────────────────────────────────────────────────────────────

export const cmToFtIn = (cm: number) => {
  const inches = Math.round(cm / 2.54);
  return `${Math.floor(inches / 12)}′ ${inches % 12}″`;
};
export const kgToLb = (kg: number) => Math.round(kg * 2.20462);
