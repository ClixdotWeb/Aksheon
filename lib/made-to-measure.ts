import { MEASURE_IDS, RANGE, type MeasureId } from "@/lib/measures";

/**
 * Made to measure: the five sizes, what each one measures, and where its guides sit on the model.
 * Everything here is meant to be tuned by hand. Photographs: scripts/split-poses.mjs.
 */
export type SizeKey = "XS" | "S" | "M" | "L" | "XL";
export const SIZE_KEYS: SizeKey[] = ["XS", "S", "M", "L", "XL"];

/** In cm. */
export const SIZE_DEFAULTS: Record<SizeKey, Record<MeasureId, number>> = {
  XS: { bust: 80, waist: 62, hips: 88, height: 165 },
  S: { bust: 84, waist: 66, hips: 92, height: 165 },
  M: { bust: 90, waist: 72, hips: 98, height: 165 },
  L: { bust: 96, waist: 78, hips: 104, height: 165 },
  XL: { bust: 102, waist: 84, hips: 110, height: 165 },
};

/** y: how far down the photograph a line runs. x: where on the cloth it starts. Both in %. */
export type GuideId = Exclude<MeasureId, "height">;
export type Guide = { y: number; x: number };
export const SIZE_GUIDES: Record<SizeKey, Record<GuideId, Guide>> = {
  XS: { bust: { y: 30.1, x: 34.3 }, waist: { y: 37.0, x: 38.0 }, hips: { y: 47.6, x: 31.7 } },
  S: { bust: { y: 30.4, x: 34.3 }, waist: { y: 37.0, x: 38.0 }, hips: { y: 47.6, x: 31.7 } },
  M: { bust: { y: 30.1, x: 33.7 }, waist: { y: 37.0, x: 37.0 }, hips: { y: 48.2, x: 30.3 } },
  L: { bust: { y: 29.9, x: 33.3 }, waist: { y: 37.0, x: 36.3 }, hips: { y: 47.6, x: 29.2 } },
  // XL: no photograph; L widened 8% through the body (scratchpad xl-poses), so its guides move out with her.
  XL: { bust: { y: 29.9, x: 32.0 }, waist: { y: 37.0, x: 35.2 }, hips: { y: 47.6, x: 27.5 } },
};
/** The height line, crown to sole: the same for every size. */
export const HEIGHT_GUIDE: Record<SizeKey, { top: number; bottom: number }> = {
  XS: { top: 6.9, bottom: 97.7 },
  S: { top: 6.9, bottom: 97.7 },
  M: { top: 6.9, bottom: 97.7 },
  L: { top: 6.9, bottom: 97.7 },
  XL: { top: 6.9, bottom: 97.7 },
};

export type Pose = "front" | "side" | "back";
export const POSES: Pose[] = ["front", "side", "back"];
export const POSE_SIZE = { width: 300, height: 700 };
export const poseSrc = (size: SizeKey, pose: Pose) => `/assets/collections/collection-banner/sizes/${size.toLowerCase()}-${pose}.png`;

/** The turn. Four steps: each crossfades for FADE ms and rests for HOLD ms (900ms in all). */
export const TURN = {
  fade: 180,
  hold: 45,
  /** How far she narrows half way through a step. */
  squeeze: 0.08,
  /** The second side is the first one mirrored, so she carries on round instead of turning back. */
  mirrorReturn: true,
};

export const inRange = (id: MeasureId, cm: number) => cm >= RANGE[id][0] && cm <= RANGE[id][1];

/** The standard size nearest the measures given; null if none of them is usable. Ties keep `prefer`. */
export function closestSize(cm: Partial<Record<MeasureId, number>>, prefer: SizeKey): SizeKey | null {
  const given = MEASURE_IDS.filter((id) => cm[id] !== undefined && inRange(id, cm[id]));
  if (!given.length) return null;
  const distance = (s: SizeKey) => given.reduce((sum, id) => sum + (cm[id]! - SIZE_DEFAULTS[s][id]) ** 2, 0);
  return SIZE_KEYS.reduce((best, s) => (distance(s) < distance(best) ? s : best), prefer);
}
