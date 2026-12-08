"use client";

import { useId, useMemo, useState, type KeyboardEvent } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { compareSizes, LANDMARKS, zoneName, type FitBody, type FitResult, type SizeFit, type Status, type Zone, type ZoneFit } from "@/lib/fit-map/fit";
import type { PieceFit } from "@/lib/fit-map/product";
import { mirror as mirrorAbout, smooth, type Pt } from "./smooth";

/**
 * The Fit Map: a quiet, front-facing body outline with the piece drawn over it in a thin line, its
 * zones coloured from too tight (terracotta) through just right (sage) to too loose (blue-grey).
 * Each zone carries a pill that says its fit in words; hovering or tapping one shows the numbers.
 * Size tabs above switch the size tried; the outline and colours ease to the new size (300 ms).
 * On phones it folds to a strip (verdict, sizes, a line per zone) that opens on tap.
 * World: the house. Motion: the change between sizes is the one signature.
 */

type Props = {
  piece: PieceFit;
  body: FitBody;
  result: FitResult;
  selected: string;
  onSelect: (size: string) => void;
  available: (size: string) => boolean;
  /** "186 cm · 70 kg", in the shopper's units. */
  measures: string;
  productName: string;
  /** Glow the zones an answer changes (the picture questions; not while the sliders move). */
  pulse?: boolean;
};

export const TONE: Record<Status, string> = {
  [-2]: "var(--fitmap-tight)",
  [-1]: "var(--fitmap-snug)",
  0: "var(--fitmap-right)",
  1: "var(--fitmap-relaxed)",
  2: "var(--fitmap-loose)",
};
const LEGEND: { s: Status; label: string }[] = [
  { s: -2, label: "Too tight" },
  { s: -1, label: "Snug" },
  { s: 0, label: "Just right" },
  { s: 1, label: "Relaxed" },
  { s: 2, label: "Too loose" },
];
/** The pill's words, short enough for it: a length that is right says only where it falls ("Below knee"). */
const short = (z: ZoneFit) => (z.zone === "length" && z.status === 0 && z.hits ? z.hits[0].toUpperCase() + z.hits.slice(1) : z.label);
const TITLE: Record<Zone, string> = { shoulder: "Shoulders", chest: "Chest", waist: "Waist", hip: "Hips", sleeve: "Sleeves", length: "Length" };

// ── Drawing ───────────────────────────────────────────────────────────────────────────────────

const VB_W = 300;
const VB_H = 420;
const TOP = 20;
const FIG_H = 382;
const CX = VB_W / 2;
/** Girth (cm) to half the front width (cm): a body is near an ellipse a little under 3 times as round as it is wide. */
const HALF = 5.8;
/** Ease is drawn larger than life, so a size's difference can be seen. */
const GAIN = 1.6;
const f = (n: number) => n.toFixed(1);
const mirror = (right: Pt[]) => mirrorAbout(right, CX);

type Geometry = ReturnType<typeof geometry>;

function geometry(body: FitBody, piece: PieceFit, fit: SizeFit | undefined) {
  const H = body.heightCm;
  const s = FIG_H / H;
  const X = (half: number) => CX + half * s;
  const Y = (frac: number) => TOP + frac * FIG_H;
  const L = LANDMARKS;

  // The body, in half widths (cm)
  const neck = 0.034 * H;
  const shoulder = body.shoulder / 2 + 1;
  const chest = body.chest / HALF;
  const waist = body.waist / HALF;
  const hip = body.hip / HALF;
  const knee = hip * 0.6;
  const ankle = hip * 0.38;
  const bodyRight: Pt[] = [
    [X(neck), Y(0.125)],
    [X(neck), Y(0.158)],
    [X(shoulder - 1.6), Y(0.177)],
    [X(shoulder), Y(0.205)],
    [X(chest), Y(0.235)],
    [X(chest), Y(L.chest)],
    [X(waist), Y(L.waist)],
    [X(hip), Y(L.hip)],
    [X(hip * 0.93), Y(0.565)],
    [X(knee), Y(L.knee)],
    [X(ankle), Y(L.ankle)],
    [X(ankle + 0.022 * H), Y(0.996)],
    [X(0.9), Y(0.996)],
    [X(1.1), Y(L.ankle)],
    [X(1.4), Y(L.knee)],
    [X(0.5), Y(L.crotch)],
  ];
  const n = bodyRight.length;
  const bodyPath = smooth(mirror(bodyRight), [10, 11, 12, 13, 2 * n - 11, 2 * n - 12, 2 * n - 13, 2 * n - 14]);
  const head = { cx: CX, cy: Y(0.064), rx: 0.046 * H * s, ry: 0.064 * H * s };

  // The arms hang a little away from the hips
  const armTop = 0.056 * H;
  const wristW = 0.034 * H;
  const armLen = body.arm * 0.98;
  const a0: Pt = [shoulder - armTop / 2 + 0.6, 0.2 * H];
  const wristX = Math.max(hip + wristW / 2 + 0.6, a0[0] + 1.5);
  const a1: Pt = [wristX, a0[1] + Math.sqrt(Math.max(1, armLen ** 2 - (wristX - a0[0]) ** 2))];
  const along = (t: number): Pt => [a0[0] + (a1[0] - a0[0]) * t, a0[1] + (a1[1] - a0[1]) * t];
  const width = (t: number) => armTop + (wristW - armTop) * t;
  const ux = (a1[1] - a0[1]) / armLen; // the perpendicular, pointing outward
  const uy = -(a1[0] - a0[0]) / armLen;
  const edge = (t: number, side: 1 | -1, extra = 0): Pt => {
    const [x, y] = along(t);
    const w = (width(t) + extra) / 2;
    return [x + ux * w * side, y + uy * w * side];
  };
  const toView = ([x, y]: Pt, flip = 1): Pt => [CX + x * s * flip, TOP + y * s];
  const armRight: Pt[] = [edge(0, 1), edge(0.5, 1), edge(1, 1), [a1[0] + 0.2, a1[1] + 0.09 * H] as Pt, [a1[0] - wristW * 0.25, a1[1] + 0.1 * H] as Pt, edge(1, -1), edge(0.5, -1), edge(0.04, -1)].map((p) => toView(p));
  const armLeft = armRight.map(([x, y]) => [2 * CX - x, y] as Pt);

  // The piece, drawn from its measurements for this size
  const zone = (z: Zone) => fit?.zones.find((x) => x.zone === z);
  const row = piece.chart.find((r) => r.size === fit?.size);
  const gHalf = (z: "chest" | "waist" | "hip", bodyHalf: number, fallbackEase: number) => {
    const g = row?.[z];
    const b = body[z];
    const e = g != null ? g - b : fallbackEase;
    return Math.max(bodyHalf - 2, bodyHalf + (e / HALF) * GAIN);
  };
  const bottom = piece.family === "bottom";
  const len = row?.length ?? (bottom ? 0.55 * H : 0.4 * H);
  const hem = Math.min(0.995, piece.rules.lengthFrom + len / H);
  const chestEase = row?.chest != null ? row.chest - body.chest : 8;
  const gChest = gHalf("chest", chest, 8);
  const gWaist = gHalf("waist", waist, chestEase);
  const gHip = gHalf("hip", hip, chestEase);
  const gShoulder = Math.max(shoulder - 1.5, shoulder + (((row?.shoulder ?? body.shoulder + 1) - body.shoulder) / 2) * GAIN);
  const flare = { top: 0.06, kurta: 0.2, dress: 0.6, blouse: 0, bottom: 0 }[piece.family];

  let garment: string;
  let garmentTop: number;
  let sleeveRight: string | null = null;
  let sleeveLeft: string | null = null;
  let sleeveEnd: Pt | null = null;
  let sleeveStart: Pt = toView([gShoulder, 0.2 * H]);
  if (bottom) {
    garmentTop = Y(L.waist - 0.012);
    const right: Pt[] = [
      [X(gWaist), garmentTop],
      [X(gHip), Y(L.hip)],
      [X(gHip * 0.95), Y(0.565)],
      [X(gHip * 0.68), Y(Math.min(hem, L.knee))],
      [X(gHip * 0.62), Y(hem)],
      [X(gHip * 0.17), Y(hem)],
      [X(gHip * 0.15), Y(Math.min(hem, L.knee))],
      [X(0.4), Y(L.crotch + 0.02)],
    ];
    garment = smooth(mirror(right), [0, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 15]);
  } else {
    // Half width at a height (frac), along the piece's own outline
    const anchors: [number, number][] = [
      [0.205, gShoulder],
      [0.24, gChest],
      [L.chest + 0.015, gChest],
      [L.waist, gWaist],
      [L.hip, gHip],
      [1, gHip * (1 + flare)],
    ];
    const at = (y: number) => {
      for (let i = 1; i < anchors.length; i++) {
        const [y0, w0] = anchors[i - 1];
        const [y1, w1] = anchors[i];
        if (y <= y1) return w0 + ((w1 - w0) * (y - y0)) / (y1 - y0);
      }
      return anchors[anchors.length - 1][1];
    };
    const clampY = (y: number) => Math.min(y, hem);
    garmentTop = Y(0.172);
    const right: Pt[] = [
      [X(neck + 2.2), Y(0.172)],
      [X(gShoulder), Y(0.205)],
      ...anchors.slice(1, 5).map(([y]) => [X(at(clampY(y))), Y(clampY(y))] as Pt),
      [X(at(hem)), Y(hem)],
    ];
    const pts = mirror(right);
    // The neckline: a shallow scoop between the two neck points
    pts.push([CX, Y(0.205)]);
    const k = right.length;
    garment = smooth(pts, [0, k - 1, k, 2 * k - 1]);

    const ratio = piece.rules.sleeveRatio;
    const sleeve = zone("sleeve");
    if (ratio > 0) {
      const lengthCm = sleeve ? sleeve.garmentCm : body.arm * ratio;
      const t = Math.min(1.06, Math.max(0.12, lengthCm / armLen));
      const extra = 1.6 + Math.max(0, chestEase) * 0.06;
      const sl: Pt[] = [[gShoulder, 0.198 * H] as Pt, edge(t * 0.5, 1, extra), edge(t, 1, extra), edge(t, -1, extra), [gChest - 0.5, 0.25 * H] as Pt].map((p) => toView(p));
      sleeveRight = smooth(sl, [2, 3, 4]);
      sleeveLeft = smooth(sl.map(([x, y]) => [2 * CX - x, y] as Pt), [2, 3, 4]);
      sleeveEnd = toView(along(t));
      sleeveStart = toView(a0);
    }
  }

  // Where each zone sits (for the colour, the bands and the pills)
  const midY = (a: number, b: number) => (a + b) / 2;
  const hemY = Y(hem);
  const bands: Partial<Record<Zone, [number, number]>> = bottom
    ? { waist: [garmentTop, Y(0.44)], hip: [Y(0.44), Math.min(Y(0.6), hemY - 0.05 * H * s)], length: [hemY - 0.06 * H * s, hemY + 2] }
    : {
        shoulder: [garmentTop, Y(0.232)],
        chest: [Y(0.232), Y(midY(L.chest, L.waist))],
        waist: [Y(midY(L.chest, L.waist)), Y(midY(L.waist, L.hip))],
        hip: [Y(midY(L.waist, L.hip)), Math.min(Y(0.57), hemY - 0.045 * H * s)],
        length: [hemY - 0.05 * H * s, hemY + 2],
      };
  const centre: Partial<Record<Zone, number>> = bottom
    ? { waist: Y(L.waist + 0.01), hip: Y(L.hip), length: hemY }
    : { shoulder: Y(0.2), chest: Y(L.chest + 0.01), waist: Y(L.waist), hip: Y(L.hip), length: hemY };
  const hemHalf = bottom ? gHip * 0.62 : (() => {
    const h = hem;
    return h <= 0.5 ? gWaist + ((gHip - gWaist) * Math.max(0, h - L.waist)) / (L.hip - L.waist) : gHip * (1 + (flare * (h - 0.5)) / 0.5);
  })();
  const anchor: Partial<Record<Zone, Pt>> = {
    shoulder: [CX - gShoulder * s, Y(0.205)],
    chest: [CX + gChest * s, centre.chest!],
    waist: [CX - gWaist * s, centre.waist!],
    hip: [CX + gHip * s, centre.hip!],
    length: [CX - hemHalf * s, hemY],
    sleeve: sleeveEnd ?? undefined,
  };

  return { bodyPath, head, armRight: smooth(armRight, [2, 4, 5]), armLeft: smooth(armLeft, [2, 4, 5]), garment, garmentTop, hemY, sleeveRight, sleeveLeft, sleeveStart, sleeveEnd, bands, centre, anchor };
}

/** The pills, in two columns beside the figure, never on top of each other. */
function placePills(zones: ZoneFit[], g: Geometry) {
  const LEFT: Zone[] = ["shoulder", "waist", "length"];
  const PILL_H = 32;
  const GAP = 6;
  const cols: Record<"left" | "right", { zone: ZoneFit; y: number; ay: number; ax: number }[]> = { left: [], right: [] };
  for (const z of zones) {
    const a = g.anchor[z.zone];
    if (!a) continue;
    cols[LEFT.includes(z.zone) ? "left" : "right"].push({ zone: z, ay: a[1], ax: a[0], y: 0 });
  }
  for (const col of Object.values(cols)) {
    col.sort((p, q) => p.ay - q.ay);
    let floor = 4;
    for (const p of col) {
      p.y = Math.max(floor, p.ay - PILL_H / 2);
      floor = p.y + PILL_H + GAP;
    }
    // Pushed past the bottom: walk them back up
    let ceil = VB_H - 4 - PILL_H;
    for (let i = col.length - 1; i >= 0; i--) {
      col[i].y = Math.min(col[i].y, ceil);
      ceil = col[i].y - PILL_H - GAP;
    }
  }
  return { cols, PILL_H };
}

// ── The component ─────────────────────────────────────────────────────────────────────────────

export function FitMap({ piece, body, result, selected, onSelect, available, measures, productName, pulse = false }: Props) {
  const reduced = useReducedMotion() ?? false;
  const uid = useId().replace(/:/g, "");
  const [active, setActive] = useState<Zone | null>(null);
  const [open, setOpen] = useState(false);
  const fit = result.sizes.find((s) => s.size === selected) ?? result.sizes.find((s) => s.size === result.recommendedSize);
  const g = useMemo(() => geometry(body, piece, fit), [body, piece, fit]);
  const zones = fit?.zones ?? [];
  const tone = (z: Zone) => TONE[zones.find((x) => x.zone === z)?.status ?? 0];
  const change = fit ? compareSizes(piece.chart, fit.size, result.recommendedSize) : null;
  const ease = { duration: reduced ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] as const };
  const { cols, PILL_H } = placePills(zones, g);

  // An answer that changes a zone's fit (same size shown) makes that zone glow once
  const fitKey = `${fit?.size}|${zones.map((z) => `${z.zone}:${z.differenceCm}`).join(",")}`;
  const [seen, setSeen] = useState({ key: fitKey, size: fit?.size, diffs: Object.fromEntries(zones.map((z) => [z.zone, z.differenceCm])) as Partial<Record<Zone, number>> });
  const [glow, setGlow] = useState<{ zones: Zone[]; n: number }>({ zones: [], n: 0 });
  if (seen.key !== fitKey) {
    const changed = pulse && seen.size === fit?.size ? zones.filter((z) => Math.abs((seen.diffs[z.zone] ?? z.differenceCm) - z.differenceCm) >= 0.5).map((z) => z.zone) : [];
    setSeen({ key: fitKey, size: fit?.size, diffs: Object.fromEntries(zones.map((z) => [z.zone, z.differenceCm])) });
    if (changed.length && !reduced) setGlow((p) => ({ zones: changed, n: p.n + 1 }));
  }
  const shownZone = zones.find((z) => z.zone === active);

  // The torso's colour, fading from zone to zone down the piece
  const torsoZones = zones.filter((z) => z.zone !== "sleeve");
  const span = Math.max(1, g.hemY - g.garmentTop);
  const stops = torsoZones
    .map((z) => ({ z, at: Math.min(1, Math.max(0, ((z.zone === "length" ? g.hemY - 0.03 * FIG_H : (g.centre[z.zone] ?? g.garmentTop)) - g.garmentTop) / span)) }))
    .sort((a, b) => a.at - b.at);

  const summary = fit
    ? `${productName} in size ${fit.size} on your measurements: ${zones.map((z) => `${zoneName(z.zone)} ${z.zone === "length" && z.status === 0 ? `just right, ${z.label.toLowerCase()}` : z.label.toLowerCase()}`).join(", ")}.`
    : "";

  const tip = (z: ZoneFit) => {
    if (z.zone === "length") return `${z.hits ? `Hits ${z.hits}` : ""} · Garment ${z.garmentCm} cm · For your height ≈ ${Math.round(z.bodyCm)} cm`;
    if (z.zone === "sleeve") return `Your arm ≈ ${Math.round(z.bodyCm)} cm · Sleeve ${Math.round(z.garmentCm)} cm`;
    return `Your ${zoneName(z.zone)} ≈ ${Math.round(z.bodyCm)} cm · Garment ${z.garmentCm} cm · ${z.easeCm! >= 0 ? `${Math.round(z.easeCm!)} cm ease` : `${Math.round(Math.abs(z.easeCm!))} cm under`}`;
  };

  // Size tabs: one tab stop, arrows move between sizes
  const sizes = result.sizes.map((s) => s.size);
  const onTabsKey = (e: KeyboardEvent) => {
    const i = sizes.indexOf(fit?.size ?? "");
    const to = e.key === "ArrowRight" || e.key === "ArrowDown" ? i + 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? sizes.length - 1 : null;
    if (to == null) return;
    e.preventDefault();
    const next = sizes[(to + sizes.length) % sizes.length];
    onSelect(next);
    requestAnimationFrame(() => document.getElementById(`${uid}-size-${next}`)?.focus());
  };

  const pillButton = (p: { zone: ZoneFit }, side: "left" | "right") => {
    const z = p.zone;
    const on = active === z.zone;
    const glowing = glow.zones.includes(z.zone);
    return (
      <button
        type="button"
        aria-pressed={on}
        aria-label={`${TITLE[z.zone]}: ${z.label}${z.label === z.statusText ? "" : `, ${z.statusText.toLowerCase()}`}. ${tip(z)}`}
        onPointerEnter={(e) => e.pointerType === "mouse" && setActive(z.zone)}
        onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
        onFocus={() => setActive(z.zone)}
        onBlur={() => setActive(null)}
        onClick={() => setActive(on ? null : z.zone)}
        className={`flex h-full w-full items-center gap-[5px] rounded-full border bg-house-white/90 px-[7px] text-left shadow-[0_1px_2px_rgba(22,18,14,0.08)] transition-colors duration-200 ${side === "left" ? "flex-row-reverse text-right" : ""} ${on ? "border-house-ink" : "border-house-ink/12 hover:border-house-ink/40"} ${glowing ? "fitmap-pill-pulse" : ""}`}
      >
        <span aria-hidden className="size-[8px] shrink-0 rounded-full transition-colors duration-300 motion-reduce:transition-none" style={{ background: TONE[z.status] }} />
        <span className="min-w-0 leading-[1.15]">
          <span className="block text-[7px] font-medium uppercase tracking-[0.16em] text-house-ink/55">{TITLE[z.zone]}</span>
          <span className="block truncate text-[9.5px] font-medium text-house-ink">{short(z)}</span>
        </span>
      </button>
    );
  };

  return (
    <div className="flex h-full min-h-0 flex-col px-4 pb-3 pt-4 md:px-6 md:pb-5 md:pt-6">
      {/* The verdict */}
      <div className="flex items-start justify-between gap-3">
        <div aria-live="polite" className="min-w-0">
          <p className="font-display text-[1.25rem] leading-tight md:text-[1.45rem]">
            {fit ? (
              <>
                Size {fit.size} · {fit.verdict}
              </>
            ) : (
              "Your fit"
            )}
          </p>
          <p className="mt-0.5 text-[0.74rem] tabular-nums text-house-ink/55">{measures}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {fit && (
            <span className="rounded-full bg-house-ink px-2.5 py-1 text-[0.78rem] font-medium tabular-nums text-house-ivory" title="Fit match">
              {fit.score}%<span className="sr-only"> fit match</span>
            </span>
          )}
          <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex min-h-8 items-center gap-1 rounded-full border border-house-ink/15 px-2.5 text-[0.74rem] font-medium md:hidden">
            {open ? "Hide map" : "Fit map"}
            <svg aria-hidden viewBox="0 0 24 24" className={`size-3.5 transition-transform duration-300 ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
        </div>
      </div>

      {/* The sizes */}
      <div role="radiogroup" aria-label="Size shown on the fit map" onKeyDown={onTabsKey} className="mt-3 flex gap-1 rounded-[11px] bg-house-ink/[0.05] p-1">
        {result.sizes.map((s) => {
          const on = s.size === fit?.size;
          const best = s.size === result.recommendedSize;
          return (
            <button
              key={s.size}
              id={`${uid}-size-${s.size}`}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              aria-label={`${s.size}${best ? ", best fit" : ""}${available(s.size) ? "" : ", sold out"}`}
              onClick={() => onSelect(s.size)}
              className={`relative min-h-9 min-w-0 flex-1 rounded-[8px] text-[0.84rem] font-medium tabular-nums transition-colors duration-300 ${on ? "bg-house-ink text-house-ivory shadow-sm" : "text-house-ink/70 hover:bg-house-white/70 hover:text-house-ink"} ${available(s.size) ? "" : "line-through decoration-house-ink/40"}`}
            >
              {s.size}
              {best && (
                <span aria-hidden className="absolute -top-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-house-gold-deep px-1.5 py-px text-[0.52rem] font-medium uppercase tracking-[0.12em] text-house-ivory">
                  Best fit
                </span>
              )}
            </button>
          );
        })}
      </div>
      <p aria-live="polite" className="mt-2 min-h-[1.2rem] text-[0.78rem] leading-snug text-house-ink/70">
        {change ?? (fit ? "The best fit for your answers." : "")}
      </p>

      {/* Phones, folded: a line per zone */}
      {!open && (
        <ul className="mt-2 flex gap-1.5 overflow-x-auto pb-1 md:hidden" aria-label="Fit by area">
          {zones.map((z) => (
            <li key={z.zone} className="flex shrink-0 items-center gap-1.5 rounded-full border border-house-ink/12 bg-house-white/80 px-2.5 py-1 text-[0.72rem]">
              <span aria-hidden className="size-2 rounded-full" style={{ background: TONE[z.status] }} />
              <span className="font-medium">{TITLE[z.zone]}</span>
              <span className="text-house-ink/65">{z.label}</span>
            </li>
          ))}
        </ul>
      )}

      {/* The map */}
      <div className={`${open ? "flex" : "hidden"} relative mt-1 h-[46dvh] min-h-0 flex-col md:mt-2 md:flex md:h-auto md:flex-1`}>
        <svg viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="xMidYMid meet" role="group" aria-label={summary} className="size-full min-h-0 flex-1 overflow-visible">
          <defs>
            <linearGradient id={`${uid}-torso`} gradientUnits="userSpaceOnUse" x1={CX} x2={CX} y1={g.garmentTop} y2={g.hemY}>
              {stops.map(({ z, at }) => (
                <stop key={z.zone} offset={at} className="transition-[stop-color] duration-300 motion-reduce:transition-none" style={{ stopColor: TONE[z.status] }} />
              ))}
            </linearGradient>
            {g.sleeveEnd && (
              <linearGradient id={`${uid}-sleeve`} gradientUnits="userSpaceOnUse" x1={g.sleeveStart[0]} y1={g.sleeveStart[1]} x2={g.sleeveEnd[0]} y2={g.sleeveEnd[1]}>
                <stop offset={0} className="transition-[stop-color] duration-300 motion-reduce:transition-none" style={{ stopColor: tone("shoulder") }} />
                <stop offset={1} className="transition-[stop-color] duration-300 motion-reduce:transition-none" style={{ stopColor: tone("sleeve") }} />
              </linearGradient>
            )}
            <clipPath id={`${uid}-clip`}>
              <motion.path initial={false} animate={{ d: g.garment }} transition={ease} />
            </clipPath>
          </defs>

          <g aria-hidden>
            {/* The body */}
            <ellipse cx={g.head.cx} cy={g.head.cy} rx={g.head.rx} ry={g.head.ry} className="fill-house-ink/[0.07] stroke-house-ink/20" strokeWidth={0.8} />
            <motion.path initial={false} animate={{ d: g.bodyPath }} transition={ease} className="fill-house-ink/[0.07] stroke-house-ink/20" strokeWidth={0.8} />
            <motion.path initial={false} animate={{ d: g.armRight }} transition={ease} className="fill-house-ink/[0.07] stroke-house-ink/20" strokeWidth={0.8} />
            <motion.path initial={false} animate={{ d: g.armLeft }} transition={ease} className="fill-house-ink/[0.07] stroke-house-ink/20" strokeWidth={0.8} />

            {/* The piece, coloured by fit */}
            <motion.path initial={false} animate={{ d: g.garment }} transition={ease} fill={`url(#${uid}-torso)`} fillOpacity={0.78} className="stroke-house-ink" strokeWidth={1.1} strokeLinejoin="round" />
            {g.sleeveRight && g.sleeveLeft && (
              <>
                <motion.path initial={false} animate={{ d: g.sleeveRight }} transition={ease} fill={`url(#${uid}-sleeve)`} fillOpacity={0.78} className="stroke-house-ink" strokeWidth={1.1} strokeLinejoin="round" />
                <motion.path initial={false} animate={{ d: g.sleeveLeft }} transition={ease} fill={`url(#${uid}-sleeve)`} fillOpacity={0.78} className="stroke-house-ink" strokeWidth={1.1} strokeLinejoin="round" />
              </>
            )}

            {/* The body's line over the piece: where it is tight, the line shows outside */}
            <motion.path initial={false} animate={{ d: g.bodyPath }} transition={ease} fill="none" className="stroke-house-ink/30" strokeWidth={0.7} strokeDasharray="2 2.5" />

            {/* The zones an answer just changed */}
            {glow.zones.map((z) =>
              z === "sleeve" ? (
                g.sleeveRight && (
                  <g key={`${z}-${glow.n}`} className="fitmap-pulse">
                    <path d={g.sleeveRight} style={{ fill: tone("sleeve") }} />
                    <path d={g.sleeveLeft!} style={{ fill: tone("sleeve") }} />
                  </g>
                )
              ) : (
                g.bands[z] && (
                  <g key={`${z}-${glow.n}`} clipPath={`url(#${uid}-clip)`}>
                    <rect x={0} width={VB_W} y={g.bands[z]![0]} height={Math.max(2, g.bands[z]![1] - g.bands[z]![0])} style={{ fill: tone(z) }} className="fitmap-pulse" />
                  </g>
                )
              ),
            )}

            {/* The zone in focus */}
            {active && active !== "sleeve" && g.bands[active] && (
              <g clipPath={`url(#${uid}-clip)`}>
                <rect x={0} width={VB_W} y={g.bands[active]![0]} height={Math.max(2, g.bands[active]![1] - g.bands[active]![0])} style={{ fill: tone(active) }} className="stroke-house-ink" strokeWidth={1.4} />
              </g>
            )}
            {active === "sleeve" && g.sleeveRight && (
              <>
                <path d={g.sleeveRight} style={{ fill: tone("sleeve") }} className="stroke-house-ink" strokeWidth={1.6} />
                <path d={g.sleeveLeft!} style={{ fill: tone("sleeve") }} className="stroke-house-ink" strokeWidth={1.6} />
              </>
            )}

            {/* The leader lines */}
            {(["left", "right"] as const).flatMap((side) =>
              cols[side].map((p) => {
                const px = side === "left" ? 88 : VB_W - 88;
                const on = active === p.zone.zone;
                return (
                  <g key={p.zone.zone} className={`transition-opacity duration-200 ${active && !on ? "opacity-35" : ""}`}>
                    <path d={`M${f(p.ax)},${f(p.ay)} L${f(px + (side === "left" ? 6 : -6))},${f(p.y + PILL_H / 2)} L${f(px)},${f(p.y + PILL_H / 2)}`} fill="none" className="stroke-house-ink/45" strokeWidth={0.7} />
                    <circle cx={p.ax} cy={p.ay} r={on ? 2.6 : 1.8} className="fill-house-ink" />
                  </g>
                );
              }),
            )}
          </g>

          {/* The pills */}
          {(["left", "right"] as const).flatMap((side) =>
            cols[side].map((p) => (
              <foreignObject key={p.zone.zone} x={side === "left" ? 4 : VB_W - 88} y={p.y} width={84} height={PILL_H}>
                {pillButton(p, side)}
              </foreignObject>
            )),
          )}

          {/* The numbers, for the zone in focus */}
          {shownZone &&
            (() => {
              const side = (["left", "right"] as const).find((sd) => cols[sd].some((p) => p.zone.zone === shownZone.zone))!;
              const p = cols[side].find((q) => q.zone.zone === shownZone.zone)!;
              const below = p.y + PILL_H + 58 < VB_H;
              const W = 156;
              const x = side === "left" ? 4 : VB_W - 4 - W;
              return (
                <foreignObject x={x} y={below ? p.y + PILL_H + 4 : p.y - 56} width={W} height={52} className="pointer-events-none">
                  <div role="tooltip" className={`flex h-full flex-col justify-center rounded-[8px] bg-house-ink px-2 text-[8.5px] leading-[1.35] text-house-ivory shadow-lg ${side === "left" ? "" : "text-right"}`}>
                    <span className="font-medium">
                      {TITLE[shownZone.zone]} · {shownZone.statusText}
                    </span>
                    <span className="text-house-ivory/80">{tip(shownZone)}</span>
                  </div>
                </foreignObject>
              );
            })()}
        </svg>

        {/* The legend */}
        <ul aria-label="Colour key" className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[0.68rem] text-house-ink/65">
          {LEGEND.map((l) => (
            <li key={l.s} className="flex items-center gap-1.5">
              <span aria-hidden className="h-2 w-4 rounded-full" style={{ background: TONE[l.s] }} />
              {l.label}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

