import type { Product } from "@/lib/types";

/** Made to measure: what the atelier needs for a piece, and how it is written out. Always kept in cm. */
export type MeasureId = "bust" | "waist" | "hips" | "height";
/** Taken in the Fitting Room on the Custom Fit page, kept for the atelier beside the four the pieces ask for. */
export type ExtraMeasureId = "shoulder" | "length";
export type Unit = "cm" | "in";
export type Fit = "Close" | "Regular" | "Relaxed";
/** An appointment asked for, not yet given: the atelier confirms it once the piece is ordered. */
export type Fitting = { mode: "person" | "video"; city: string; day: string; time: PartOfDay };
export type PartOfDay = "Morning" | "Afternoon" | "Evening";
export type Measures = {
  /** Taken by the customer, or left for the atelier to take after the order. */
  by: "self" | "atelier";
  unit: Unit;
  fit: Fit;
  cm: Partial<Record<MeasureId, number>>;
  /** In cm, as `cm`. */
  extra?: Partial<Record<ExtraMeasureId, number>>;
  fitting?: Fitting;
};

export const FITS: Fit[] = ["Close", "Regular", "Relaxed"];
export const TIMES: PartOfDay[] = ["Morning", "Afternoon", "Evening"];
export const MEASURE_IDS: MeasureId[] = ["bust", "waist", "hips", "height"];
/** What a person's measures can be, in cm: outside these, a number was probably mistyped. */
export const RANGE: Record<MeasureId, [number, number]> = { bust: [60, 160], waist: [45, 150], hips: [60, 170], height: [130, 215] };
export const EXTRA_RANGE: Record<ExtraMeasureId, [number, number]> = { shoulder: [28, 60], length: [90, 180] };

export const measureName = (id: MeasureId, gender: Product["gender"]) =>
  id === "bust" ? (gender === "women" ? "Bust" : "Chest") : id[0].toUpperCase() + id.slice(1);

/** Trousers have no need of a chest. */
export const measuresNeeded = (product: Product): MeasureId[] => (product.category === "Trousers" ? MEASURE_IDS.slice(1) : MEASURE_IDS);

const round = (n: number) => Math.round(n * 10) / 10;
export const toCm = (value: number, unit: Unit) => round(unit === "cm" ? value : value * 2.54);
export const fromCm = (cm: number, unit: Unit) => round(unit === "cm" ? cm : cm / 2.54);

const inRange = (id: MeasureId, n: unknown) => typeof n === "number" && n >= RANGE[id][0] && n <= RANGE[id][1];

const isFitting = (f: unknown): f is Fitting => {
  const x = f as Fitting;
  return !!x && (x.mode === "person" || x.mode === "video") && typeof x.city === "string" && typeof x.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x.day) && !Number.isNaN(Date.parse(x.day)) && TIMES.includes(x.time);
};

const asDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** The days a fitting can be asked for: two weeks, from three days ahead. Never call while rendering on the server. */
export function fittingDays(): string[] {
  const now = new Date();
  return Array.from({ length: 14 }, (_, i) => asDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 3 + i)));
}
export const writeDay = (day: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-IN", options).format(new Date(`${day}T12:00:00`));

export const writeFitting = (f: Fitting) =>
  `${f.mode === "video" ? "By video" : `In person, ${f.city}`}. ${writeDay(f.day, { weekday: "long", day: "numeric", month: "long" })}, ${f.time.toLowerCase()}.`;

/** For what comes back out of storage. */
export function isMeasures(m: unknown): m is Measures {
  const x = m as Measures;
  return (
    !!x &&
    (x.by === "self" || x.by === "atelier") &&
    (x.unit === "cm" || x.unit === "in") &&
    FITS.includes(x.fit) &&
    !!x.cm &&
    typeof x.cm === "object" &&
    (x.fitting === undefined || isFitting(x.fitting)) &&
    MEASURE_IDS.every((id) => x.cm[id] === undefined || inRange(id, x.cm[id])) &&
    (x.extra === undefined || (typeof x.extra === "object" && (Object.keys(EXTRA_RANGE) as ExtraMeasureId[]).every((id) => x.extra![id] === undefined || (typeof x.extra![id] === "number" && x.extra![id]! >= EXTRA_RANGE[id][0] && x.extra![id]! <= EXTRA_RANGE[id][1]))))
  );
}

/** What a piece takes from the saved measures; null if something it needs is still missing. */
export function measuresFor(product: Product, saved: Measures | null): Measures | null {
  if (!saved) return null;
  if (saved.by === "atelier") {
    // A day already gone has to be asked for again.
    if (!saved.fitting || saved.fitting.day < asDay(new Date())) return null;
    return { by: "atelier", unit: "cm", fit: "Regular", cm: {}, fitting: saved.fitting };
  }
  const ids = measuresNeeded(product);
  if (ids.some((id) => saved.cm[id] === undefined)) return null;
  return { by: "self", unit: saved.unit, fit: saved.fit, cm: Object.fromEntries(ids.map((id) => [id, saved.cm[id]])) };
}

export function writeHeight(cm: number, unit: Unit) {
  if (unit === "cm") return `${cm} cm`;
  const inches = Math.round(cm / 2.54);
  return `${Math.floor(inches / 12)} ft ${inches % 12} in`;
}

/** "Bust 88 cm, Waist 70 cm, Hips 96 cm, Height 168 cm. Regular fit." */
export function writeMeasures(m: Measures, gender: Product["gender"]) {
  if (m.by === "atelier") return m.fitting ? `Atelier fitting. ${writeFitting(m.fitting)}` : "The atelier measures you after you order.";
  const parts = MEASURE_IDS.flatMap((id) => {
    const cm = m.cm[id];
    if (cm === undefined) return [];
    return `${measureName(id, gender)} ${id === "height" ? writeHeight(cm, m.unit) : `${fromCm(cm, m.unit)} ${m.unit}`}`;
  });
  return `${parts.join(", ")}. ${m.fit} fit.`;
}
