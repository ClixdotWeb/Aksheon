import { MEASURE_IDS, RANGE, type MeasureId } from "@/lib/measures";
import type { Gender } from "@/lib/types";

/**
 * Made to measure: the five sizes, what each one measures, and where its guides sit on the model.
 * There are two models: a woman (every piece but men's) and a man (men's pieces).
 * Everything here is meant to be tuned by hand. Photographs: scripts/split-poses.mjs (hers),
 * scripts/split-men-poses.mjs (his).
 */
export type SizeKey = "XS" | "S" | "M" | "L" | "XL";
export const SIZE_KEYS: SizeKey[] = ["XS", "S", "M", "L", "XL"];

/** In cm. Hers. */
export const SIZE_DEFAULTS: Record<SizeKey, Record<MeasureId, number>> = {
  XS: { bust: 80, waist: 62, hips: 88, height: 165 },
  S: { bust: 84, waist: 66, hips: 92, height: 165 },
  M: { bust: 90, waist: 72, hips: 98, height: 165 },
  L: { bust: 96, waist: 78, hips: 104, height: 165 },
  XL: { bust: 102, waist: 84, hips: 110, height: 165 },
};

/** In cm. His: chest, waist and seat, in the "bust" / "waist" / "hips" boxes. */
export const MEN_SIZE_DEFAULTS: Record<SizeKey, Record<MeasureId, number>> = {
  XS: { bust: 86, waist: 71, hips: 86, height: 176 },
  S: { bust: 91, waist: 76, hips: 91, height: 176 },
  M: { bust: 97, waist: 82, hips: 97, height: 176 },
  L: { bust: 103, waist: 88, hips: 103, height: 176 },
  XL: { bust: 109, waist: 95, hips: 109, height: 176 },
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
/** His guides: from the outline of each front (scripts/split-men-poses.mjs prints them). */
export const MEN_SIZE_GUIDES: Record<SizeKey, Record<GuideId, Guide>> = {
  XS: { bust: { y: 30.9, x: 34.0 }, waist: { y: 42.3, x: 35.0 }, hips: { y: 51.1, x: 30.7 } },
  S: { bust: { y: 30.1, x: 33.0 }, waist: { y: 41.7, x: 34.3 }, hips: { y: 50.6, x: 30.7 } },
  M: { bust: { y: 29.9, x: 32.3 }, waist: { y: 41.4, x: 33.7 }, hips: { y: 50.4, x: 29.7 } },
  L: { bust: { y: 29.6, x: 31.0 }, waist: { y: 41.1, x: 32.3 }, hips: { y: 50.1, x: 28.0 } },
  XL: { bust: { y: 28.9, x: 30.3 }, waist: { y: 40.7, x: 31.7 }, hips: { y: 49.7, x: 27.0 } },
};
/** His height line: a larger size stands a little taller. */
export const MEN_HEIGHT_GUIDE: Record<SizeKey, { top: number; bottom: number }> = {
  XS: { top: 9.7, bottom: 97.7 },
  S: { top: 8.7, bottom: 97.7 },
  M: { top: 8.4, bottom: 97.7 },
  L: { top: 8.0, bottom: 97.7 },
  XL: { top: 7.1, bottom: 97.7 },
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
/** A turn's four views: the fourth is the other side. */
export type View = Pose | "return";
export const POSE_SIZE = { width: 300, height: 700 };
export const poseSrc = (size: SizeKey, pose: Pose) => `/assets/collections/collection-banner/sizes/${size.toLowerCase()}-${pose}.png`;

export type ModelId = "women" | "men";
export type Model = {
  id: ModelId;
  /** Each size's photograph in each view. */
  src: (size: SizeKey, view: View) => string;
  /** The other side is the first side mirrored (she has no photograph of it). */
  mirrorReturn: boolean;
  defaults: Record<SizeKey, Record<MeasureId, number>>;
  guides: Record<SizeKey, Record<GuideId, Guide>>;
  height: Record<SizeKey, { top: number; bottom: number }>;
  /** What the model wears, for those who cannot see it. */
  wearing: string;
  /** her / him */
  pronoun: string;
};
export const MODELS: Record<ModelId, Model> = {
  women: {
    id: "women",
    src: (size, view) => poseSrc(size, view === "return" ? "side" : view),
    mirrorReturn: true,
    defaults: SIZE_DEFAULTS,
    guides: SIZE_GUIDES,
    height: HEIGHT_GUIDE,
    wearing: "a long cocoa halter dress",
    pronoun: "her",
  },
  men: {
    id: "men",
    src: (size, view) => `/assets/collections/collection-banner/sizes/men/${size.toLowerCase()}-${view}.webp`,
    mirrorReturn: false,
    defaults: MEN_SIZE_DEFAULTS,
    guides: MEN_SIZE_GUIDES,
    height: MEN_HEIGHT_GUIDE,
    wearing: "a black ribbed vest and black pleated trousers",
    pronoun: "him",
  },
};
/** Men's pieces show the man; every other piece, the woman. */
export const modelFor = (gender: Gender): Model => MODELS[gender === "men" ? "men" : "women"];

/** The turn. Four steps: each crossfades for FADE ms and rests for HOLD ms (900ms in all). */
export const TURN = {
  fade: 180,
  hold: 45,
  /** How far she narrows half way through a step. */
  squeeze: 0.08,
};

export const inRange = (id: MeasureId, cm: number) => cm >= RANGE[id][0] && cm <= RANGE[id][1];

/** The standard size nearest the measures given; null if none of them is usable. Ties keep `prefer`. */
export function closestSize(cm: Partial<Record<MeasureId, number>>, prefer: SizeKey, sizes = SIZE_DEFAULTS): SizeKey | null {
  const given = MEASURE_IDS.filter((id) => cm[id] !== undefined && inRange(id, cm[id]));
  if (!given.length) return null;
  const distance = (s: SizeKey) => given.reduce((sum, id) => sum + (cm[id]! - sizes[s][id]) ** 2, 0);
  return SIZE_KEYS.reduce((best, s) => (distance(s) < distance(best) ? s : best), prefer);
}
