"use client";

import { useId } from "react";
import { motion, useReducedMotion } from "framer-motion";
import type { Family } from "@/lib/fit-map/fit";
import type { FitPreference } from "@/lib/size-engine";
import { mirror, smooth, type Pt } from "./smooth";

/**
 * The size finder's picture cards: a front-facing, gender-neutral torso, neck to mid-thigh, in one
 * fine dark line on cream, on the same canvas every time so the cards line up. In each body-shape set
 * only the area asked about changes, tinted sage (deeper once its card is chosen: --pc-tint, set by
 * PictureCardGroup). The fit set draws this piece's own outline on the same figure, snug to relaxed.
 * The lines draw themselves in as a card appears.
 */

const W = 120;
const H = 150;
const CX = W / 2;
const LINE = 1.5;

type Torso = { s: number; sy: number; c: number; w: number; h: number; belly: number };
const AVERAGE: Torso = { s: 35, sy: 27, c: 30, w: 24, h: 32, belly: 0.35 };

/** The torso's outline: neck, shoulders, a dress form's armhole, waist, stomach, hips, to mid-thigh. */
function torsoPath(t: Torso) {
  const right: Pt[] = [
    [CX + 6.5, 4],
    [CX + 7.5, 15],
    [CX + t.s - 5, t.sy - 3],
    [CX + t.s, t.sy + 3],
    [CX + t.s - 1.5, t.sy + 13],
    [CX + t.c, 47],
    [CX + t.w, 72],
    [CX + (t.w + t.h) / 2 + t.belly * 2.5, 87],
    [CX + t.h, 103],
    [CX + t.h - 1.5, 122],
    [CX + t.h * 0.78, 146],
    [CX + 2.5, 146],
    [CX + 1.2, 119],
  ];
  return smooth(mirror(right, CX), [10, 11, 14, 15]);
}

/** The curve of the stomach, drawn in a single soft arc where it is there to draw. */
const bellyPath = (t: Torso) => (t.belly > 0.05 ? `M${CX - t.w * 0.6},${80 - t.belly * 2} Q${CX},${86 + t.belly * 12} ${CX + t.w * 0.6},${80 - t.belly * 2}` : null);

const AREA = { shoulders: [6, 44], stomach: [58, 98], hips: [88, 126] } as const;
type Area = keyof typeof AREA;

function useDraw(delay = 0) {
  const reduced = useReducedMotion() ?? false;
  return reduced ? { initial: false as const } : { initial: { pathLength: 0, opacity: 0 }, animate: { pathLength: 1, opacity: 1 }, transition: { duration: 1.1, ease: [0.65, 0, 0.35, 1] as const, delay } };
}

function Figure({ torso, area, alt, faint = false, children }: { torso: Torso; area?: Area; alt: string; faint?: boolean; children?: React.ReactNode }) {
  const id = useId().replace(/:/g, "");
  const d = torsoPath(torso);
  const belly = bellyPath(torso);
  const draw = useDraw(0.08);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={alt} className="block h-auto w-full">
      <defs>
        <clipPath id={`${id}-body`}>
          <path d={d} />
        </clipPath>
        {area && (
          <linearGradient id={`${id}-area`} x1="0" x2="0" y1={AREA[area][0]} y2={AREA[area][1]} gradientUnits="userSpaceOnUse">
            <stop offset="0" stopOpacity="0" style={{ stopColor: "var(--pc-tint)" }} className="transition-[stop-color] duration-500" />
            <stop offset="0.3" style={{ stopColor: "var(--pc-tint)" }} className="transition-[stop-color] duration-500" />
            <stop offset="0.7" style={{ stopColor: "var(--pc-tint)" }} className="transition-[stop-color] duration-500" />
            <stop offset="1" stopOpacity="0" style={{ stopColor: "var(--pc-tint)" }} className="transition-[stop-color] duration-500" />
          </linearGradient>
        )}
      </defs>
      {area && <rect x="0" width={W} y={AREA[area][0]} height={AREA[area][1] - AREA[area][0]} fill={`url(#${id}-area)`} clipPath={`url(#${id}-body)`} />}
      <motion.path d={d} {...draw} fill="none" strokeWidth={LINE} strokeLinejoin="round" style={{ stroke: "var(--picture-line)", opacity: faint ? 0.38 : 1 }} />
      {belly && <motion.path d={belly} {...draw} fill="none" strokeWidth={LINE * 0.8} strokeLinecap="round" style={{ stroke: "var(--picture-line)", opacity: faint ? 0.25 : 0.55 }} />}
      {children}
    </svg>
  );
}

// ── Set A: shoulders ──────────────────────────────────────────────────────────────────────────

export const ShouldersNarrow = () => <Figure area="shoulders" torso={{ ...AVERAGE, s: 28, sy: 31, c: 28.5 }} alt="Torso with sloping shoulders, narrower than the hips" />;
export const ShouldersAverage = () => <Figure area="shoulders" torso={AVERAGE} alt="Torso with shoulders in line with the hips" />;
export const ShouldersBroad = () => <Figure area="shoulders" torso={{ ...AVERAGE, s: 42, sy: 24, c: 32 }} alt="Torso with shoulders wider than the hips" />;

// ── Set B: stomach ────────────────────────────────────────────────────────────────────────────

export const StomachFlat = () => <Figure area="stomach" torso={{ ...AVERAGE, w: 21.5, belly: 0 }} alt="Torso with a flat midsection" />;
export const StomachAverage = () => <Figure area="stomach" torso={AVERAGE} alt="Torso with a slight curve at the midsection" />;
export const StomachRounded = () => <Figure area="stomach" torso={{ ...AVERAGE, w: 28.5, belly: 1 }} alt="Torso fuller around the midsection" />;

// ── Set C: hips ───────────────────────────────────────────────────────────────────────────────

export const HipsStraight = () => <Figure area="hips" torso={{ ...AVERAGE, h: 26.5 }} alt="Torso with hips about as wide as the waist" />;
export const HipsAverage = () => <Figure area="hips" torso={AVERAGE} alt="Torso with gently curved hips" />;
export const HipsCurvy = () => <Figure area="hips" torso={{ ...AVERAGE, h: 38.5 }} alt="Torso with hips noticeably wider than the waist" />;

// ── Set D: the piece, snug to relaxed ─────────────────────────────────────────────────────────

const EASE: Record<FitPreference, { e: number; flare: number }> = {
  snug: { e: 1.2, flare: 0.03 },
  regular: { e: 4, flare: 0.1 },
  relaxed: { e: 8, flare: 0.22 },
};
const HEM: Record<Family, number> = { blouse: 64, top: 116, kurta: 146, dress: 146, bottom: 146 };
const NOUN: Record<Family, string> = { top: "top", kurta: "kurta", blouse: "blouse", dress: "dress", bottom: "pair of trousers" };

/** The piece's outline over the average figure: wider and easier with each step of the fit. */
function garmentPath(family: Family, sleeves: boolean, fit: FitPreference) {
  const t = AVERAGE;
  const { e, flare } = EASE[fit];
  if (family === "bottom") {
    const right: Pt[] = [
      [CX + t.w + e * 0.4, 71],
      [CX + t.h + e, 103],
      [CX + t.h + e * 0.9 - 1, 122],
      [CX + (t.h + e) * (0.8 + flare * 0.5), 146],
      [CX + 3 - e * 0.1, 146],
      [CX + 1, 121],
    ];
    return smooth(mirror(right, CX), [0, 3, 4, 5, 6, 7, 8, 11]);
  }
  const hem = HEM[family];
  const at = (y: number, x: number): Pt => [CX + x, Math.min(y, hem)];
  const right: Pt[] = [
    [CX + 10, 15.5],
    [CX + t.s + e * 0.3, t.sy + 0.5],
    ...(sleeves ? ([[CX + t.s + 7 + e * 0.9, t.sy + 21], [CX + t.s + 1 + e * 0.7, t.sy + 26]] as Pt[]) : ([[CX + t.s - 1 + e * 0.25, t.sy + 12]] as Pt[])),
    at(47, t.c + e),
    at(72, t.w + e * 1.05 + flare * 6),
    at(103, t.h + e),
  ];
  const hemHalf = hem <= 72 ? t.c + e - 1 : (t.h + e) * (1 + flare * ((hem - 103) / 43));
  right.push([CX + hemHalf, hem]);
  const pts = mirror(right, CX);
  pts.push([CX, 27]);
  const k = right.length;
  return smooth(pts, [0, k - 1, k, 2 * k - 1, ...(sleeves ? [2, 3, 2 * k - 3, 2 * k - 4] : [])]);
}

function FitFigure({ family, sleeves, fit, label }: { family: Family; sleeves: boolean; fit: FitPreference; label: string }) {
  const draw = useDraw(0.35);
  return (
    <Figure torso={AVERAGE} faint alt={`A ${NOUN[family]} drawn ${label}`}>
      <motion.path
        d={garmentPath(family, sleeves, fit)}
        {...draw}
        strokeWidth={LINE}
        strokeLinejoin="round"
        className="transition-[fill-opacity] duration-500"
        style={{ stroke: "var(--picture-terracotta)", fill: "var(--picture-terracotta)", fillOpacity: "var(--pc-fill, 0.15)" }}
      />
    </Figure>
  );
}

export const FitSnug = (p: { family: Family; sleeves: boolean }) => <FitFigure {...p} fit="snug" label="close to the body" />;
export const FitRegular = (p: { family: Family; sleeves: boolean }) => <FitFigure {...p} fit="regular" label="with comfortable room" />;
export const FitRelaxed = (p: { family: Family; sleeves: boolean }) => <FitFigure {...p} fit="relaxed" label="loose, with extra room" />;
