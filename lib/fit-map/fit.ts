/**
 * The Fit Map's logic: how a size of a piece sits on a shopper, zone by zone.
 *
 * Pure and framework-free (no React, no "@/" imports), so it runs in the browser, on the server and
 * under `npm test` (lib/fit-map/fit.test.ts). The placeholder numbers live in size-charts.json.
 *
 * ── How the body is estimated ──────────────────────────────────────────────────────────────────
 * Chest, waist and hips come from lib/size-engine's estimateBody: a reference body per sex
 * (women 162 cm at BMI 22: 88/72/97 cm; men 175 cm at BMI 23.5: 96/84/98 cm), moved by
 *   measure = reference + perBmi × (BMI − reference BMI) + perCm × (height − reference height)
 * Two more are estimated here, in the same way (FIT_BODY below):
 *   shoulder (seam to seam) = ref + 0.18 × Δheight + 0.3 × ΔBMI
 *   arm (shoulder to wrist)  = ref + 0.36 × Δheight
 * Then the three shape answers add or take a few cm (size-charts.json → answers; README.md):
 * shoulders narrow / broad ±2.5 on the shoulder, stomach flat / rounded ±5 on the waist,
 * hips straight / curvy ±4 on the hips.
 *
 * ── How a zone is judged ───────────────────────────────────────────────────────────────────────
 * Girths and shoulders: target = body + the ease this kind of piece is cut with (+ the fit liked);
 * difference = garment − target. Sleeves and length: the middle size of the chart shows where the
 * design means them to fall on the reference body; that point is scaled to the shopper's arm or
 * height, and the difference is garment − that. Within ±right cm it is "just right", beyond ±far
 * it is too tight / too loose (too short / too long); between, snug or relaxed.
 */
import { estimateBody, SIZE_ENGINE, type FitPreference, type Sex } from "../size-engine";
import data from "./size-charts.json";

export type Zone = "shoulder" | "chest" | "waist" | "hip" | "sleeve" | "length";
export const ZONES: Zone[] = ["shoulder", "chest", "waist", "hip", "sleeve", "length"];
export type Family = "top" | "kurta" | "blouse" | "dress" | "bottom";
/** -2 too tight / short, -1 snug / a little short, 0 just right, +1 relaxed / a little long, +2 too loose / long. */
export type Status = -2 | -1 | 0 | 1 | 2;

/** One size of the piece, as the finished garment measures (cm). */
export type GarmentRow = { size: string } & Partial<Record<Zone, number>>;
export type FitBody = { heightCm: number; chest: number; waist: number; hip: number; shoulder: number; arm: number };
export type EaseRules = {
  /** Ease at a regular fit, garment − body (cm), for the girths, shoulder and sleeve. */
  ease: Partial<Record<Zone, number>>;
  /** cm added to the girth eases for each fit liked. */
  preference: Record<FitPreference, number>;
  tolerance: Record<Zone, { right: number; far: number }>;
  /** Where the design means the hem and cuff to fall, as fractions of height and of arm length. */
  intended: { length: number; sleeve: number };
  /** Where the length is measured from, as a fraction of height from the crown: shoulder or waist. */
  lengthFrom: number;
  /** How much of the long sleeve this cut has: 1 long, about 0.55 elbow, 0.3 short, 0 none. */
  sleeveRatio: number;
};

export type ZoneFit = {
  zone: Zone;
  status: Status;
  /** Garment minus where it should be, cm (negative: tighter or shorter). */
  differenceCm: number;
  /** The pill's words: "Just right", "2 cm long", "Hits mid-thigh". */
  label: string;
  /** The status alone, in words: "Snug", "A little long". */
  statusText: string;
  /** For the tooltip. */
  bodyCm: number;
  garmentCm: number;
  /** Garment − body (cm), for girths and shoulders. */
  easeCm: number | null;
  /** Where the hem falls ("mid-thigh"), for the length. */
  hits?: string;
};
export type SizeFit = { size: string; zones: ZoneFit[]; score: number; verdict: string };
export type FitResult = { sizes: SizeFit[]; recommendedSize: string };

// ── The body ──────────────────────────────────────────────────────────────────────────────────

export const FIT_BODY = {
  women: { shoulder: 37, arm: 57 },
  men: { shoulder: 44, arm: 63 },
  shoulderPerCm: 0.18,
  shoulderPerBmi: 0.3,
  armPerCm: 0.36,
} as const;

/** The three body-shape questions of the finder's second step; "average" changes nothing. */
export type Shoulders = "narrow" | "average" | "broad";
export type Stomach = "flat" | "average" | "rounded";
export type Hips = "straight" | "average" | "curvy";
export type BodyAnswers = { shoulders: Shoulders; stomach: Stomach; hips: Hips };
export const AVERAGE_BODY: BodyAnswers = { shoulders: "average", stomach: "average", hips: "average" };
/** Everything the finder asks, as the fit logic takes it. */
export type FitAnswers = BodyAnswers & { heightCm: number; weightKg: number; sex: Sex; fit: FitPreference };

type Adjust = Partial<Record<"shoulder" | "chest" | "waist" | "hip", number>>;
const ANSWERS = data.answers as unknown as { shoulders: Record<Shoulders, Adjust>; stomach: Record<Stomach, Adjust>; hips: Record<Hips, Adjust> };

/** The shopper's measurements from height, weight and the shape answers (see the note at the top). */
export function estimateFitBody(input: { heightCm: number; weightKg: number; sex: Sex } & Partial<BodyAnswers>): FitBody {
  const b = estimateBody({ ...input, shape: "average" });
  const ref = SIZE_ENGINE.reference[input.sex];
  const dh = input.heightCm - ref.heightCm;
  const r1 = (n: number) => Math.round(n * 10) / 10;
  const adds = [ANSWERS.shoulders[input.shoulders ?? "average"], ANSWERS.stomach[input.stomach ?? "average"], ANSWERS.hips[input.hips ?? "average"]];
  const add = (k: keyof Adjust) => adds.reduce((sum, a) => sum + (a?.[k] ?? 0), 0);
  return {
    heightCm: input.heightCm,
    chest: r1(b.chest + add("chest")),
    waist: r1(b.waist + add("waist")),
    hip: r1(b.hip + add("hip")),
    shoulder: r1(FIT_BODY[input.sex].shoulder + FIT_BODY.shoulderPerCm * dh + FIT_BODY.shoulderPerBmi * (b.bmi - ref.bmi) + add("shoulder")),
    arm: r1(FIT_BODY[input.sex].arm + FIT_BODY.armPerCm * dh),
  };
}

// ── The rules and charts in size-charts.json ─────────────────────────────────────────────────

/** Fractions of height from the crown: where the body's landmarks fall, for drawing and for "Hits …". */
export const LANDMARKS = {
  shoulder: 0.175, // the high point of the shoulder, where tops are measured from
  chest: 0.255,
  waist: 0.385,
  hip: 0.5,
  crotch: 0.53,
  knee: 0.72,
  ankle: 0.955,
} as const;
const HITS: [number, string][] = [
  [0.33, "above waist"],
  [0.385, "waist"],
  [0.45, "high hip"],
  [0.5, "hip"],
  [0.56, "upper thigh"],
  [0.62, "mid-thigh"],
  [0.68, "above knee"],
  [0.72, "knee"],
  [0.77, "below knee"],
  [0.84, "mid-calf"],
  [0.94, "ankle"],
  [1, "floor"],
];
export const hitsAt = (frac: number) => HITS.reduce((a, b) => (Math.abs(b[0] - frac) < Math.abs(a[0] - frac) ? b : a))[1];

const SLEEVE_RATIO = { long: 1, elbow: 0.55, short: 0.3, none: 0 } as const;
export type SleeveCut = keyof typeof SLEEVE_RATIO;

export const templateChart = (sex: Sex, family: Family): GarmentRow[] => {
  const bySex = data.charts[sex] as Partial<Record<Family, GarmentRow[]>>;
  const fallback: Family = family === "blouse" ? "top" : family === "dress" ? "kurta" : "top";
  return bySex[family] ?? bySex[fallback]!;
};

/** The rules for a family of piece cut for one sex, from size-charts.json; `chart` sets the intended hem and cuff. */
export function rulesFor(sex: Sex, family: Family, sleeves: SleeveCut, chart: GarmentRow[] = templateChart(sex, family)): EaseRules {
  const ref = SIZE_ENGINE.reference[sex];
  const middle = chart[Math.floor((chart.length - 1) / 2)] ?? {};
  const bottom = family === "bottom";
  const tol = data.tolerance;
  return {
    ease: data.ease[family] as Partial<Record<Zone, number>>,
    preference: data.preference,
    tolerance: { chest: tol.chest, waist: tol.waist, hip: tol.hip, shoulder: tol.shoulder, sleeve: tol.sleeve, length: tol.length },
    intended: { length: middle.length ? middle.length / ref.heightCm : 0, sleeve: middle.sleeve ? middle.sleeve / FIT_BODY[sex].arm : 1 },
    lengthFrom: bottom ? LANDMARKS.waist : LANDMARKS.shoulder,
    sleeveRatio: bottom ? 0 : SLEEVE_RATIO[sleeves],
  };
}

// ── Judging ───────────────────────────────────────────────────────────────────────────────────

const GIRTH_WORDS: Record<Status, string> = { [-2]: "Too tight", [-1]: "Snug", 0: "Just right", 1: "Relaxed", 2: "Too loose" };
const LENGTH_WORDS: Record<Status, string> = { [-2]: "Too short", [-1]: "A little short", 0: "Just right", 1: "A little long", 2: "Too long" };
export const statusWords = (zone: Zone) => (zone === "sleeve" || zone === "length" ? LENGTH_WORDS : GIRTH_WORDS);

export function statusOf(d: number, t: { right: number; far: number }): Status {
  if (d < -t.far) return -2;
  if (d < -t.right) return -1;
  if (d <= t.right) return 0;
  if (d <= t.far) return 1;
  return 2;
}

/** How much each zone counts in the score; zones a piece does not have are left out. */
const WEIGHTS: Record<Zone, number> = { chest: 0.3, shoulder: 0.15, waist: 0.2, hip: 0.15, sleeve: 0.1, length: 0.1 };
/**
 * 0–100 for one zone: full marks near the target, falling away with each tolerance's width (about 89
 * at the edge of "just right", 69 at "too loose"); tight costs more. It never reaches 0, so a size
 * that is less wrong still scores higher than one that is more wrong.
 */
const zoneScore = (d: number, right: number) => {
  const u = d / right;
  return 100 * Math.exp(-0.15 * Math.max(0, Math.abs(u) - 0.2) * (u < 0 ? 1.3 : 1));
};
export const verdictFor = (score: number) => (score >= 85 ? "Great fit" : score >= 72 ? "Good fit" : score >= 58 ? "Fair fit" : "Not your best fit");

const r1 = (n: number) => Math.round(n * 10) / 10;
const cm = (n: number) => `${Math.max(1, Math.round(Math.abs(n)))} cm`;

/** One size on this body: every zone the garment has a measurement for. */
export function fitSize(body: FitBody, row: GarmentRow, fit: FitPreference, rules: EaseRules): SizeFit {
  const zones: ZoneFit[] = [];
  for (const zone of ZONES) {
    const g = row[zone];
    if (g == null) continue;
    const t = rules.tolerance[zone];
    if (zone === "sleeve") {
      if (!rules.sleeveRatio) continue;
      const k = rules.sleeveRatio;
      const target = body.arm * rules.intended.sleeve * k;
      const d = g * k - target;
      const status = statusOf(d, t);
      zones.push({ zone, status, differenceCm: r1(d), label: status === 0 ? "Just right" : `${cm(d)} ${d < 0 ? "short" : "long"}`, statusText: LENGTH_WORDS[status], bodyCm: r1(body.arm), garmentCm: r1(g * k), easeCm: null });
    } else if (zone === "length") {
      if (!rules.intended.length) continue;
      const target = body.heightCm * rules.intended.length;
      const d = g - target;
      const status = statusOf(d, t);
      const hits = hitsAt(rules.lengthFrom + g / body.heightCm);
      zones.push({ zone, status, differenceCm: r1(d), label: status === 0 ? `Hits ${hits}` : `${cm(d)} ${d < 0 ? "short" : "long"}`, statusText: LENGTH_WORDS[status], bodyCm: r1(target), garmentCm: g, easeCm: null, hits });
    } else {
      const ease = rules.ease[zone];
      if (ease == null) continue;
      const b = body[zone];
      const target = b + ease + (zone === "shoulder" ? 0 : rules.preference[fit]);
      const d = g - target;
      const status = statusOf(d, t);
      zones.push({ zone, status, differenceCm: r1(d), label: GIRTH_WORDS[status], statusText: GIRTH_WORDS[status], bodyCm: b, garmentCm: g, easeCm: r1(g - b) });
    }
  }
  let sum = 0;
  let weight = 0;
  for (const z of zones) {
    sum += WEIGHTS[z.zone] * zoneScore(z.differenceCm, rules.tolerance[z.zone].right);
    weight += WEIGHTS[z.zone];
  }
  const score = weight ? Math.round(sum / weight) : 0;
  return { size: row.size, zones, score, verdict: verdictFor(score) };
}

/**
 * Every size of a chart on this body, and the one that fits best (the highest score; on a tie the
 * larger, since too small is worse). Rows smallest first.
 */
export function fitMap(input: { body: FitBody; chart: GarmentRow[]; fit: FitPreference; rules: EaseRules }): FitResult {
  const sizes = input.chart.map((row) => fitSize(input.body, row, input.fit, input.rules));
  let best = 0;
  sizes.forEach((s, i) => {
    if (s.score >= sizes[best].score) best = i;
  });
  return { sizes, recommendedSize: sizes[best]?.size ?? "" };
}

// ── Words for the panel and the result ───────────────────────────────────────────────────────

const ZONE_NAMES: Record<Zone, string> = { shoulder: "shoulders", chest: "chest", waist: "waist", hip: "hips", sleeve: "sleeves", length: "length" };
export const zoneName = (z: Zone) => ZONE_NAMES[z];
const list = (w: string[]) => (w.length > 1 ? `${w.slice(0, -1).join(", ")} and ${w[w.length - 1]}` : (w[0] ?? ""));

/** "L vs M: looser at the chest and waist, sleeves 1 cm longer." Garment against garment, size against size. */
export function compareSizes(chart: GarmentRow[], size: string, against: string): string | null {
  if (size === against) return null;
  const a = chart.find((r) => r.size === size);
  const b = chart.find((r) => r.size === against);
  if (!a || !b) return null;
  const looser: string[] = [];
  const tighter: string[] = [];
  for (const z of ["shoulder", "chest", "waist", "hip"] as Zone[]) {
    if (a[z] == null || b[z] == null) continue;
    const d = a[z]! - b[z]!;
    if (d >= 1.5) looser.push(ZONE_NAMES[z]);
    else if (d <= -1.5) tighter.push(ZONE_NAMES[z]);
  }
  const parts: string[] = [];
  if (looser.length) parts.push(`looser at the ${list(looser)}`);
  if (tighter.length) parts.push(`closer at the ${list(tighter)}`);
  const longer = (z: Zone, what: string) => {
    if (a[z] == null || b[z] == null) return;
    const d = Math.round(a[z]! - b[z]!);
    if (d) parts.push(`${what} ${Math.abs(d)} cm ${d > 0 ? "longer" : "shorter"}`);
  };
  longer("sleeve", "sleeves");
  longer("length", "the length");
  return parts.length ? `${size} vs ${against}: ${parts.join(", ")}.` : `${size} vs ${against}: much the same on you.`;
}

/** The neighbour worth naming on the result, when it scores within a few points of the best. */
export function alternativeFor(result: FitResult): { size: string; note: string } | null {
  const i = result.sizes.findIndex((s) => s.size === result.recommendedSize);
  const best = result.sizes[i];
  if (!best) return null;
  const near = [result.sizes[i - 1], result.sizes[i + 1]].filter((s): s is SizeFit => Boolean(s) && s.score >= best.score - 6).sort((x, y) => y.score - x.score)[0];
  if (!near) return null;
  return { size: near.size, note: `Choose ${near.size} for a ${result.sizes.indexOf(near) > i ? "roomier" : "closer"} fit` };
}

/** Beyond the chart: the largest size is still too tight, or the smallest still too loose. */
export function outsideChart(result: FitResult): "above" | "below" | null {
  const i = result.sizes.findIndex((s) => s.size === result.recommendedSize);
  const girths = (s?: SizeFit) => s?.zones.filter((z) => z.zone === "chest" || z.zone === "waist" || z.zone === "hip") ?? [];
  if (i === result.sizes.length - 1 && girths(result.sizes[i]).some((z) => z.status === -2)) return "above";
  if (i === 0 && girths(result.sizes[i]).some((z) => z.status === 2)) return "below";
  return null;
}

/** "M sits just right on the chest, shoulders and waist." */
export function explainFit(fit: SizeFit): string {
  const right = fit.zones.filter((z) => z.status === 0 && z.zone !== "length" && z.zone !== "sleeve").map((z) => ZONE_NAMES[z.zone]);
  return right.length ? `Based on your height, weight and preferred fit, ${fit.size} sits just right on the ${list(right)}.` : `Based on your height, weight and preferred fit, ${fit.size} is the closest of the sizes.`;
}
