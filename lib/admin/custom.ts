// A made-to-measure piece's details, as the shop saved them with its order line (OrderItem.custom).
import { readJson } from "@/lib/db";

export type CustomDetails = {
  by: "self" | "atelier";
  unit?: "cm" | "in";
  fit?: string;
  cm: Partial<Record<"bust" | "waist" | "hips" | "height", number>>;
  extra?: Partial<Record<"shoulder" | "length", number>>;
  fitting?: { mode: "person" | "video"; city?: string; day: string; time: string; confirmed?: string };
};

export const readCustom = (json: string | null): CustomDetails => readJson<CustomDetails>(json, { by: "self", cm: {} });

const NAMES: Record<string, string> = { bust: "Bust", waist: "Waist", hips: "Hips", height: "Height", shoulder: "Shoulder", length: "Length" };
/** The measures in order, with their names (Chest for men). */
export function measureRows(c: CustomDetails, gender: string): { name: string; cm: number }[] {
  const all = { ...c.cm, ...c.extra } as Record<string, number | undefined>;
  return ["bust", "waist", "hips", "shoulder", "length", "height"].flatMap((k) => (typeof all[k] === "number" ? [{ name: k === "bust" && gender !== "women" ? "Chest" : NAMES[k], cm: all[k]! }] : []));
}
/** The customisation chosen with a piece (OrderItem.options): name, value and what it added. */
export type ChosenOption = { name: string; value: string; price: number };
export const readOptions = (json: string | null | undefined): ChosenOption[] => readJson<ChosenOption[]>(json ?? null, []).filter((o) => o && typeof o.name === "string" && typeof o.value === "string");
/** A piece for the atelier: made to measure, or customised (both are given a stage when ordered). */
export const ATELIER_PIECE = { stage: { not: null } } as const;

export const inches = (cm: number) => `${(cm / 2.54).toFixed(1)} in`;

export const fittingLine = (f: NonNullable<CustomDetails["fitting"]>) => `${f.mode === "video" ? "By video" : `In person${f.city ? `, ${f.city}` : ""}`} · ${new Date(`${f.day}T12:00:00+05:30`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}, ${f.time.toLowerCase()}`;
