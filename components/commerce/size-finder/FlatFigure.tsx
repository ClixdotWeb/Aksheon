"use client";

import { useEffect, useId, useRef } from "react";
import { motion } from "framer-motion";
import type { FigureState } from "./figure-scene";
import { mirror, smooth, type Pt } from "./smooth";

/**
 * The mannequin in two dimensions, for a browser without WebGL (switched off, or no graphics
 * acceleration): the same body as the 3D figure, front on, in the same stone tone, easing to each
 * new shape. A taller body stands taller, as in the 3D stage (the frame fits 2.1 m).
 */
const VB_W = 220;
const VB_H = 440;
const FLOOR = 426;
const SCALE = 400 / 210; // px per cm: the tallest body (210 cm) fills the frame
const CX = VB_W / 2;
/** Girth (cm) to half the front width (cm). */
const HALF = 5.8;

function shapes({ sex, body }: FigureState) {
  const H = body.heightCm;
  const s = SCALE;
  const top = FLOOR - H * s;
  const X = (half: number) => CX + half * s;
  const Y = (frac: number) => top + frac * H * s;
  const neck = 0.034 * H;
  const chest = body.chest / HALF;
  const waist = body.waist / HALF;
  const hip = body.hip / HALF;
  const shoulder = chest * (sex === "men" ? 1.24 : 1.14);
  const knee = hip * 0.6;
  const ankle = hip * 0.38;
  const right: Pt[] = [
    [X(neck), Y(0.125)],
    [X(neck), Y(0.158)],
    [X(shoulder - 1.6), Y(0.177)],
    [X(shoulder), Y(0.205)],
    [X(chest), Y(0.235)],
    [X(chest), Y(0.255)],
    [X(waist), Y(0.385)],
    [X(hip), Y(0.5)],
    [X(hip * 0.93), Y(0.565)],
    [X(knee), Y(0.72)],
    [X(ankle), Y(0.955)],
    [X(ankle + 0.022 * H), Y(0.996)],
    [X(0.9), Y(0.996)],
    [X(1.1), Y(0.955)],
    [X(1.4), Y(0.72)],
    [X(0.5), Y(0.53)],
  ];
  const n = right.length;
  const bodyPath = smooth(mirror(right, CX), [10, 11, 12, 13, 2 * n - 11, 2 * n - 12, 2 * n - 13, 2 * n - 14]);

  // The arms hang a little away from the hips
  const armTop = 0.056 * H;
  const wristW = 0.034 * H;
  const x0 = shoulder - armTop / 2 + 0.6;
  const y0 = 0.2 * H;
  const x1 = Math.max(hip + wristW / 2 + 0.6, x0 + 1.5);
  const y1 = 0.5 * H;
  const arm: Pt[] = [
    [x0 + armTop / 2, y0],
    [(x0 + x1) / 2 + (armTop + wristW) / 4, (y0 + y1) / 2],
    [x1 + wristW / 2, y1],
    [x1 + wristW * 0.3, y1 + 0.09 * H],
    [x1 - wristW * 0.3, y1 + 0.09 * H],
    [x1 - wristW / 2, y1],
    [(x0 + x1) / 2 - (armTop + wristW) / 4, (y0 + y1) / 2],
    [x0 - armTop / 2 + 0.5, y0 + 0.03 * H],
  ];
  const toView = ([x, y]: Pt, side: 1 | -1): Pt => [CX + side * x * s, top + y * s];
  const armPath = (side: 1 | -1) => smooth(arm.map((p) => toView(p, side)), [2, 5]);
  const head = { cx: CX, cy: Y(0.064), rx: 0.046 * H * s, ry: 0.064 * H * s };
  return { bodyPath, armR: armPath(1), armL: armPath(-1), head };
}

/** How far the figure turns (degrees) at the end of a drag or sway; the light swings further. */
const TURN = 14;
const LIGHT = { azimuth: 235, swing: 55 };

export function FlatFigure({ state, reduced }: { state: FigureState; reduced: boolean }) {
  const g = shapes(state);
  const id = useId().replace(/:/g, "");
  const ease = { duration: reduced ? 0 : 0.6, ease: [0.22, 1, 0.36, 1] as const };
  const tone = { fill: "var(--mannequin)", stroke: "var(--mannequin-edge)", filter: `url(#${id}-vol)` };
  const stage = useRef<HTMLDivElement>(null);
  const lights = useRef<(SVGFEDistantLightElement | null)[]>([]);
  const shadow = useRef<SVGEllipseElement>(null);

  // The turn: a slow sway when idle, the hand's when dragged; written straight to the DOM each frame
  useEffect(() => {
    let turn = 0;
    let raf = 0;
    let drag: { x: number; turn: number } | null = null;
    let idleFrom = performance.now();
    const el = stage.current;
    const apply = () => {
      if (el) el.style.transform = `perspective(900px) rotateY(${(turn * TURN).toFixed(2)}deg)`;
      const az = String(LIGHT.azimuth - turn * LIGHT.swing);
      for (const l of lights.current) l?.setAttribute("azimuth", az);
      shadow.current?.setAttribute("cx", String(CX + turn * 10));
    };
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (drag) return;
      // Eases back into the sway a moment after a drag
      const t = (now - idleFrom) / 1000;
      const sway = Math.sin(t * 0.55) * 0.55;
      turn += (sway * Math.min(1, t / 1.5) - turn) * 0.06;
      apply();
    };
    const down = (e: PointerEvent) => {
      e.preventDefault();
      drag = { x: e.clientX, turn };
      el?.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      turn = Math.max(-1, Math.min(1, drag.turn + (e.clientX - drag.x) / 160));
      apply();
    };
    const up = () => {
      if (!drag) return;
      drag = null;
      idleFrom = performance.now();
      if (reduced) apply();
    };
    apply();
    // A press on the figure turns it; it neither selects the page nor moves focus to the dialog
    const still = (e: MouseEvent) => e.preventDefault();
    el?.addEventListener("mousedown", still);
    el?.addEventListener("pointerdown", down);
    el?.addEventListener("pointermove", move);
    el?.addEventListener("pointerup", up);
    el?.addEventListener("pointercancel", up);
    if (!reduced) raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      el?.removeEventListener("mousedown", still);
      el?.removeEventListener("pointerdown", down);
      el?.removeEventListener("pointermove", move);
      el?.removeEventListener("pointerup", up);
      el?.removeEventListener("pointercancel", up);
    };
  }, [reduced]);

  return (
    <div className="relative size-full">
      <div ref={stage} className="size-full cursor-grab touch-pan-y select-none active:cursor-grabbing">
        <svg aria-hidden viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="xMidYMax meet" className="size-full overflow-visible py-6">
          <defs>
            {/* Volume: each outline's blurred edge read as height, lit by a warm key light, then a soft highlight */}
            <filter id={`${id}-vol`} x="-15%" y="-5%" width="130%" height="110%" colorInterpolationFilters="sRGB">
              <feGaussianBlur in="SourceAlpha" stdDeviation="4.5" result="bump" />
              <feDiffuseLighting in="bump" surfaceScale="5" diffuseConstant="1.05" lightingColor="#fff6e8" result="diffuse">
                <feDistantLight ref={(el) => void (lights.current[0] = el)} azimuth={LIGHT.azimuth} elevation={48} />
              </feDiffuseLighting>
              <feComposite in="diffuse" in2="SourceGraphic" operator="arithmetic" k1="0.95" k2="0" k3="0.18" k4="0" result="shaded" />
              <feSpecularLighting in="bump" surfaceScale="5" specularConstant="0.55" specularExponent="18" lightingColor="#fffaf0" result="spec">
                <feDistantLight ref={(el) => void (lights.current[1] = el)} azimuth={LIGHT.azimuth} elevation={44} />
              </feSpecularLighting>
              <feComposite in="spec" in2="SourceAlpha" operator="in" result="gloss" />
              <feComposite in="shaded" in2="gloss" operator="arithmetic" k1="0" k2="1" k3="0.45" k4="0" result="lit" />
              <feComposite in="lit" in2="SourceAlpha" operator="in" />
            </filter>
            <filter id={`${id}-soft`} x="-50%" y="-200%" width="200%" height="500%">
              <feGaussianBlur stdDeviation="4" />
            </filter>
          </defs>
          <ellipse ref={shadow} cx={CX} cy={FLOOR + 2} rx={50} ry={7} filter={`url(#${id}-soft)`} style={{ fill: "var(--mannequin-shadow)" }} />
          <motion.path initial={false} animate={{ d: g.armL }} transition={ease} style={tone} strokeWidth={0.6} />
          <motion.path initial={false} animate={{ d: g.armR }} transition={ease} style={tone} strokeWidth={0.6} />
          <motion.path initial={false} animate={{ d: g.bodyPath }} transition={ease} style={tone} strokeWidth={0.6} />
          <motion.ellipse initial={false} animate={{ cx: g.head.cx, cy: g.head.cy, rx: g.head.rx, ry: g.head.ry }} transition={ease} style={tone} strokeWidth={0.6} />
        </svg>
      </div>
      <p className="pointer-events-none absolute bottom-4 right-4 hidden text-[0.72rem] text-house-ink/45 md:block">Drag to turn</p>
    </div>
  );
}
