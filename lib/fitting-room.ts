import type { ExtraMeasureId, MeasureId } from "@/lib/measures";

/**
 * The Fitting Room (Custom Fit, "Taking your measure"): the chapters, the tape keyframes and how the
 * scroll maps to a frame of the turnaround. Everything a person tunes lives here or in
 * data/custom-fit-keyframes.json (written by the calibration overlay, ?calibrate=1 in dev).
 *
 * Coordinates are shares of the frame: x and rx of its width, y and ry of its height. tilt in degrees.
 */

/** A tape around her: an ellipse, its near half over her and its far half behind. */
export type RingKey = { frame: number; cx: number; cy: number; rx: number; ry: number; tilt: number };
/** A tape that falls straight: from her shoulder to the floor. */
export type DropKey = { frame: number; x: number; top: number; bottom: number };

export type TapeId = "bust" | "waist" | "shoulder" | "hips" | "length";
export type Keyframes = {
  /** The frame count the keyframes were set against; a new sequence with another count needs calibrating again. */
  frames: number;
  rings: Record<Exclude<TapeId, "length">, RingKey[]>;
  drops: Record<"length", DropKey[]>;
};

export type FramesManifest = {
  count: number;
  /** width / height of a frame. */
  aspect: number;
  desktop: string;
  mobile: string;
  /** null until idle.mp4 is in /public/custom-fit. */
  idle: string | null;
  /** True while the frames are stand-ins made from the size photographs (scripts/placeholder-frames.mjs). */
  placeholder: boolean;
  /** When the frames were made: part of every frame's address, so a new set is never shown from an old cache. */
  version: number;
};

export const frameSrc = (dir: string, i: number, version: number) => `${dir}/${String(i + 1).padStart(4, "0")}.webp?v=${version}`;

export type Chapter = {
  id: TapeId;
  name: string;
  body: string;
  /** Where the tape's name is drawn out to: the leader leaves the ring on this side. */
  side: "left" | "right";
  /** The share of the pinned scroll the chapter holds. */
  span: [number, number];
  /** The turn while it holds, as shares of the sequence: 0 front, 0.25 three-quarter, 0.5 side, 1 front again. */
  turn: [number, number];
  /** Where a measure typed here is kept: the custom-size form's own measures, or its extras. */
  keep: { measure: MeasureId } | { extra: ExtraMeasureId };
  /** cm a person can be, for the "Your size" input. */
};

// Placeholder copy: to be finalised by the house.
export const CHAPTERS: Chapter[] = [
  { id: "bust", name: "Bust", body: "Around the fullest part, with the tape level to the floor.", side: "left", span: [0.04, 0.2], turn: [0, 0.01], keep: { measure: "bust" } },
  { id: "waist", name: "Waist", body: "The narrowest point, usually just above the navel.", side: "left", span: [0.2, 0.36], turn: [0.01, 0.02], keep: { measure: "waist" } },
  { id: "shoulder", name: "Shoulder", body: "From shoulder tip to shoulder tip, across the back.", side: "left", span: [0.36, 0.54], turn: [0.24, 0.26], keep: { extra: "shoulder" } },
  { id: "hips", name: "Hips", body: "Around the fullest part of the seat.", side: "left", span: [0.54, 0.72], turn: [0.49, 0.5], keep: { measure: "hips" } },
  { id: "length", name: "Length", body: "From the shoulder, straight down to the floor.", side: "left", span: [0.72, 0.87], turn: [0.5, 0.51], keep: { extra: "length" } },
];
/** Every tape together, facing front again, and the way on. */
export const FINALE = { span: [0.87, 1] as [number, number], turn: [1, 1] as [number, number] };

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => t * t * (3 - 2 * t);

/** The chapter the scroll is in: -1 before the first, CHAPTERS.length for the finale. */
export function chapterAt(p: number) {
  if (p < CHAPTERS[0].span[0]) return -1;
  const i = CHAPTERS.findIndex((c) => p < c.span[1]);
  return i === -1 ? CHAPTERS.length : i;
}

/**
 * The turn (0–1 of the sequence) at a scroll share. In each chapter she first turns into its pose
 * (the first 35% of its span, eased), then drifts through its own frames.
 */
export function turnAt(p: number) {
  const stops = [...CHAPTERS, FINALE];
  let from = 0;
  for (const c of stops) {
    const [a, b] = c.span;
    if (p < a) return from;
    const settle = c === FINALE ? 0.75 : 0.35;
    const m = a + (b - a) * settle;
    if (p < m) return from + (c.turn[0] - from) * smooth((p - a) / (m - a));
    if (p <= b) return c.turn[0] + (c.turn[1] - c.turn[0]) * ((p - m) / (b - m));
    from = c.turn[1];
  }
  return from;
}

/** Between the keyframes either side of `frame`; held beyond the first and last. */
export function interpolate<K extends { frame: number }>(keys: K[], frame: number): K | null {
  if (!keys.length) return null;
  const sorted = [...keys].sort((a, b) => a.frame - b.frame);
  if (frame <= sorted[0].frame) return { ...sorted[0], frame };
  const last = sorted[sorted.length - 1];
  if (frame >= last.frame) return { ...last, frame };
  const j = sorted.findIndex((k) => k.frame > frame);
  const a = sorted[j - 1];
  const b = sorted[j];
  const t = (frame - a.frame) / (b.frame - a.frame);
  const out = { ...a, frame } as Record<string, number>;
  for (const key of Object.keys(a)) if (key !== "frame") out[key] = (a as unknown as Record<string, number>)[key] + ((b as unknown as Record<string, number>)[key] - (a as unknown as Record<string, number>)[key]) * t;
  return out as unknown as K;
}

/** A point on a ring at angle `a` (radians; 0 her right, π/2 nearest you), in the frame's px. */
export function ringPoint(r: RingKey, a: number, w: number, h: number) {
  const t = (r.tilt * Math.PI) / 180;
  const x = r.rx * w * Math.cos(a);
  const y = r.ry * h * Math.sin(a);
  return { x: r.cx * w + x * Math.cos(t) - y * Math.sin(t), y: r.cy * h + x * Math.sin(t) + y * Math.cos(t) };
}

/** A ring's two halves as SVG paths, in px of a box w × h: `near` passes in front of her, `far` behind. */
export function ringPaths(r: RingKey, w: number, h: number) {
  const rx = r.rx * w;
  const ry = r.ry * h;
  const l = ringPoint(r, Math.PI, w, h);
  const rt = ringPoint(r, 0, w, h);
  return {
    // From the left end round the front (the lower arc on screen), and from the right end round the back.
    near: `M ${l.x} ${l.y} A ${rx} ${ry} ${r.tilt} 0 0 ${rt.x} ${rt.y}`,
    far: `M ${rt.x} ${rt.y} A ${rx} ${ry} ${r.tilt} 0 0 ${l.x} ${l.y}`,
    left: l,
    right: rt,
  };
}

export const clamp01 = clamp;
