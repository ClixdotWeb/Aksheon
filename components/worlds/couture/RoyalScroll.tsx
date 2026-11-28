"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useReducedMotion, useScroll, useTransform, type MotionValue } from "framer-motion";
import openV from "@/public/assets/collections/collection-banner/scroll-open.webp";
import openH from "@/public/assets/collections/collection-banner/scroll-open-h.webp";
import closedH from "@/public/assets/collections/collection-banner/scroll-closed.webp";
import closedV from "@/public/assets/collections/collection-banner/scroll-closed-v.webp";

/**
 * Geometry of the open scroll along its opening axis (from scripts/scroll-assets.mjs, the
 * same in both orientations): the first roller ends at A, the second begins at B.
 */
const A = 110 / 706;
const B = 594 / 706;
/** Layers overlap by this much at each seam, so no hairline of background shows through. */
const SEAM = 0.004;

/** Scroll choreography (fractions of the section's scroll). */
// Every phase overlaps the next, so something is always moving: no idle stretch of scroll.
const PHASE = {
  enter: [0, 0.1] as const, // the sealed roll rises, straightens and comes forward
  glint: [0.06, 0.18] as const, // a band of gold light runs along the roll
  closedOut: [0.14, 0.17] as const, // under the light, the roll gives way…
  split: [0.14, 0.23] as const, // …to its two rollers, swelling out of it
  unroll: [0.17, 0.66] as const, // the rollers glide apart, the paper opens from the centre
  text: [0.58, 0.9] as const, // then the words rise, line by line
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const span = (v: number, [a, b]: readonly [number, number]) => clamp01((v - a) / (b - a));
const easeInOutQuart = (t: number) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);
// The unroll moves from its first pixel of scroll (no dead zone at either end) and still
// starts and settles softly.
const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;
const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t));
const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

const STANZAS = [
  ["Born of palaces and crowned in gold,", "The Couture is a tribute to timeless royalty."],
  [
    "Every thread is woven with heritage,",
    "every silhouette carries the grace of queens,",
    "and every detail whispers of an era",
    "where elegance was law.",
  ],
  ["Sophisticated in spirit.", "Extravagant by design.", "Timeless by nature."],
];
const LINE_COUNT = 3 + STANZAS.flat().length;

/**
 * The Couture's royal scroll.
 *
 *   1. ENTER    The sealed roll rises in, turned slightly, and straightens.
 *   2. RELEASE  A band of gold light runs along it; under the light the single roll splits
 *               into its two rollers, which swell out of it as a warm glow blooms behind.
 *   3. UNROLL   The rollers glide apart (a soft sine ease that moves from the first pixel)
 *               and the paper opens from the centre while the scroll comes gently forward.
 *               Soft curl shadows ride on the paper beside each roller.
 *   Every phase overlaps the next, so the scroll never sits still mid-way.
 *   4. WORDS    Each line rises through its own mask, title first, one after another.
 *   Scrolling back plays it in reverse: the scroll closes the same way.
 *
 * Desktop: a large horizontal scroll (rollers left and right). Phones: the same motion with
 * the scroll upright (rollers top and bottom), so the words stay readable.
 * Framer Motion useScroll + useTransform; transform, opacity and clip-path only.
 * Reduced motion: shown open, every line visible, nothing moves.
 */
export function RoyalScroll() {
  const reduced = useReducedMotion() ?? false;
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ["start start", "end end"] });

  // Orientation: horizontal on wider screens, upright on phones.
  const [upright, setUpright] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setUpright(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const still = useMotionValue(0);
  const axisY = useMotionValue(0); // 1 when the scroll opens vertically
  useEffect(() => still.set(reduced ? 1 : 0), [still, reduced]);
  useEffect(() => axisY.set(upright ? 1 : 0), [axisY, upright]);

  const at = (phase: readonly [number, number]) => (still.get() ? 1 : span(p.get(), phase));

  // ── 1. Enter ──
  const enter = useTransform(() => easeOutCubic(at(PHASE.enter)));
  const closedY = useTransform(() => `${(1 - enter.get()) * 14}%`);
  const closedRotate = useTransform(() => (1 - enter.get()) * -9);
  const closedScale = useTransform(() => 0.86 + 0.14 * enter.get() + 0.04 * at(PHASE.closedOut));
  // Hidden layers rest at 0.001, not 0: invisible, but already painted and decoded, so
  // they appear without a first-paint stall.
  const closedOpacity = useTransform(() => (still.get() ? 0 : Math.max(0.001, 1 - at(PHASE.closedOut))));

  // ── 2. Release: the gold light along the roll, and the split ──
  const glint = useTransform(() => `${-120 + 340 * easeInOutQuart(at(PHASE.glint))}%`);
  const glintOpacity = useTransform(() => {
    const g = at(PHASE.glint);
    return still.get() ? 0 : Math.sin(Math.PI * g);
  });
  const split = useTransform(() => easeOutExpo(at(PHASE.split)));
  const openOpacity = useTransform(() => (still.get() ? 1 : Math.max(0.001, clamp01(at(PHASE.closedOut) * 1.6))));
  // (Every value is read before choosing an axis: auto-tracking only follows what it reads.)
  // ── 3. Unroll ──
  const u = useTransform(() => easeInOutSine(at(PHASE.unroll)));
  // Depth: the scroll comes gently forward as it opens (no perspective tilt, which made
  // the upright rollers taper).
  const depth = useTransform(() => 0.92 + 0.08 * u.get());
  const scaleX = useTransform(() => {
    const s = 0.42 + 0.58 * split.get();
    const d = depth.get();
    return (axisY.get() ? 1 : s) * d;
  });
  const scaleY = useTransform(() => {
    const s = 0.42 + 0.58 * split.get();
    const d = depth.get();
    return (axisY.get() ? s : 1) * d;
  });
  const first = useTransform(() => `${(0.5 - A) * (1 - u.get()) * 100}%`); // toward the centre
  const second = useTransform(() => `${-(B - 0.5) * (1 - u.get()) * 100}%`);
  const firstX = useTransform(() => {
    const v = first.get();
    return axisY.get() ? "0%" : v;
  });
  const firstY = useTransform(() => {
    const v = first.get();
    return axisY.get() ? v : "0%";
  });
  const secondX = useTransform(() => {
    const v = second.get();
    return axisY.get() ? "0%" : v;
  });
  const secondY = useTransform(() => {
    const v = second.get();
    return axisY.get() ? v : "0%";
  });
  const paperClip = useTransform(() => {
    const s = (0.5 - u.get() * (0.5 - A) - SEAM) * 100;
    const e = (1 - (0.5 + u.get() * (B - 0.5) + SEAM)) * 100;
    return axisY.get() ? `inset(${s}% 0% ${e}% 0%)` : `inset(0% ${e}% 0% ${s}%)`;
  });
  // Curl shadows live on the paper (clipped with it), so they never fall across a roller.
  const curl = useTransform(() => (still.get() ? 0 : 0.5 * (1 - u.get()) * Math.min(1, u.get() * 5)));
  const glow = useTransform(() => {
    if (still.get()) return 0.7;
    const release = span(p.get(), [PHASE.glint[0], PHASE.split[1]]);
    return 0.12 + 0.5 * u.get() + 0.35 * Math.sin(Math.PI * release);
  });

  const open = upright ? openV : openH;
  const closed = upright ? closedH : closedV;
  const axis = upright ? "y" : "x";
  // Static clips for the two rollers (each keeps its own end of the artwork).
  const firstClip = axis === "x" ? `inset(0% ${(1 - A - SEAM) * 100}% 0% 0%)` : `inset(0% 0% ${(1 - A - SEAM) * 100}% 0%)`;
  const secondClip = axis === "x" ? `inset(0% 0% 0% ${(B - SEAM) * 100}%)` : `inset(${(B - SEAM) * 100}% 0% 0% 0%)`;
  // Curl shadows: a soft band on the paper beside each roller.
  const curlFirst =
    axis === "x"
      ? { left: `${A * 100}%`, top: "9%", bottom: "9%", width: "6%", background: "linear-gradient(90deg, color-mix(in srgb, var(--couture-ink) 45%, transparent), transparent)" }
      : { top: `${A * 100}%`, left: "11%", right: "11%", height: "6%", background: "linear-gradient(180deg, color-mix(in srgb, var(--couture-ink) 45%, transparent), transparent)" };
  const curlSecond =
    axis === "x"
      ? { left: `${(B - 0.06) * 100}%`, top: "9%", bottom: "9%", width: "6%", background: "linear-gradient(270deg, color-mix(in srgb, var(--couture-ink) 45%, transparent), transparent)" }
      : { top: `${(B - 0.06) * 100}%`, left: "11%", right: "11%", height: "6%", background: "linear-gradient(0deg, color-mix(in srgb, var(--couture-ink) 45%, transparent), transparent)" };
  // Where the words sit on the paper.
  const textBox =
    axis === "x"
      ? { left: `${(A + 0.07) * 100}%`, right: `${(1 - B + 0.07) * 100}%`, top: "13%", bottom: "13%" }
      : { top: `${(A + 0.045) * 100}%`, bottom: `${(1 - B + 0.04) * 100}%`, left: "16%", right: "16%" };

  return (
    <section ref={ref} data-text-static aria-labelledby="royal-scroll-title" className="relative h-[300svh]">
      {/* Centred in the space under the nav */}
      <div className="sticky top-0 flex h-svh items-center justify-center overflow-hidden pt-[5.25rem]">
        {/* A warm light gathers behind the scroll */}
        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-0 will-change-[opacity] bg-[radial-gradient(ellipse_at_50%_56%,color-mix(in_srgb,var(--couture-gold)_30%,transparent),transparent_62%)]"
          style={{ opacity: glow }}
        />

        {/* The open scroll's box: large and horizontal on desktop, upright on phones */}
        <div
          className={`relative [container-type:inline-size] ${
            upright
              ? "aspect-[465/706] w-[min(90vw,520px,calc((100svh-8.5rem)*465/706))]"
              : "aspect-[706/465] w-[min(92vw,1100px,calc((100svh-8.5rem)*706/465))]"
          }`}
        >
          {/* 1 — the sealed roll, with the gold light that runs along it */}
          <motion.div
            aria-hidden
            className={`absolute will-change-transform ${upright ? "inset-x-0 top-1/2 -translate-y-1/2" : "inset-y-0 left-1/2 -translate-x-1/2"}`}
            style={{ y: closedY, rotate: closedRotate, scale: closedScale, opacity: closedOpacity }}
          >
            <Image
              src={closed}
              alt=""
              loading="eager"
              sizes={upright ? "520px" : "240px"}
              className={upright ? "h-auto w-full" : "h-full w-auto"}
            />
            <div
              className="absolute inset-0 overflow-hidden"
              style={{ maskImage: `url(${closed.src})`, maskSize: "100% 100%", WebkitMaskImage: `url(${closed.src})`, WebkitMaskSize: "100% 100%" }}
            >
              <motion.div
                className={`absolute ${
                  upright
                    ? "inset-y-0 w-1/3 bg-[linear-gradient(90deg,transparent,color-mix(in_srgb,var(--house-ivory)_90%,transparent),transparent)]"
                    : "inset-x-0 h-1/3 bg-[linear-gradient(180deg,transparent,color-mix(in_srgb,var(--house-ivory)_90%,transparent),transparent)]"
                }`}
                style={upright ? { x: glint, opacity: glintOpacity } : { y: glint, opacity: glintOpacity }}
              />
            </div>
          </motion.div>

          {/* 2–4 — the opening scroll */}
          <motion.div
            className="absolute inset-0 will-change-transform"
            style={{ opacity: openOpacity, scaleX, scaleY }}
          >
            {/* The paper, opening from the centre, with the curl shadows that ride beside each
                roller (inside the paper's clip, so they never fall across a roller) */}
            <motion.div aria-hidden className="absolute inset-0" style={{ clipPath: paperClip }}>
              <Image src={open} alt="" fill loading="eager" sizes={upright ? "520px" : "1100px"} className="object-contain" />
              <motion.div className="absolute" style={{ ...curlFirst, x: firstX, y: firstY, opacity: curl }} />
              <motion.div className="absolute" style={{ ...curlSecond, x: secondX, y: secondY, opacity: curl }} />
            </motion.div>

            {/* The words */}
            <div className="absolute text-center text-couture-ink" style={textBox}>
              <div className="flex h-full flex-col items-center justify-center">
                <Line p={p} still={still} i={0} upright={upright}>
                  <h2
                    id="royal-scroll-title"
                    className={`bg-[linear-gradient(180deg,var(--couture-gold)_0%,var(--couture-gold-deep)_100%)] bg-clip-text pb-[0.08em] font-display font-normal uppercase leading-[1.05] tracking-[0.16em] text-transparent ${
                      upright ? "text-[7cqw]" : "text-[3.5cqw]"
                    }`}
                  >
                    The Couture
                  </h2>
                </Line>
                <Line p={p} still={still} i={1} upright={upright} className={upright ? "mt-[2.2cqw]" : "mt-[1.3cqw]"}>
                  <Ornament upright={upright} />
                </Line>
                <Line p={p} still={still} i={2} upright={upright} className={upright ? "mt-[2.4cqw]" : "mt-[1.4cqw]"}>
                  <p className={`font-display uppercase tracking-[0.28em] text-couture-gold-deep ${upright ? "text-[3.6cqw]" : "text-[1.45cqw]"}`}>
                    A Royal Collection
                  </p>
                </Line>
                {STANZAS.map((stanza, s) => (
                  <div key={s} className={`flex flex-col items-center ${upright ? "mt-[4.2cqw]" : "mt-[1.7cqw]"}`}>
                    {stanza.map((line) => {
                      const i = 3 + STANZAS.slice(0, s).flat().length + stanza.indexOf(line);
                      return (
                        <Line key={line} p={p} still={still} i={i} upright={upright}>
                          <p className={`font-display italic leading-[1.5] ${upright ? "text-[3.55cqw]" : "text-[1.75cqw]"}`}>{line}</p>
                        </Line>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            {/* The first roller (left / top) */}
            <motion.div aria-hidden className="absolute inset-0 will-change-transform" style={{ x: firstX, y: firstY }}>
              <div className="absolute inset-0" style={{ clipPath: firstClip }}>
                <Image src={open} alt="" fill loading="eager" sizes={upright ? "520px" : "1100px"} className="object-contain" />
              </div>
            </motion.div>

            {/* The second roller (right / bottom) */}
            <motion.div aria-hidden className="absolute inset-0 will-change-transform" style={{ x: secondX, y: secondY }}>
              <div className="absolute inset-0" style={{ clipPath: secondClip }}>
                <Image src={open} alt="" fill loading="eager" sizes={upright ? "520px" : "1100px"} className="object-contain" />
              </div>
            </motion.div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

/** One line of the words: it rises through its own mask once the paper is open. */
function Line({
  p,
  still,
  i,
  upright,
  className = "",
  children,
}: {
  p: MotionValue<number>;
  still: MotionValue<number>;
  i: number;
  upright: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  // Each line has its own slice of the text phase, overlapping the next.
  const [a, b] = PHASE.text;
  const step = (b - a) / (LINE_COUNT + 2);
  const slice = [a + i * step, a + i * step + step * 3] as const;
  const t = useTransform(() => (still.get() ? 1 : easeOutCubic(span(p.get(), slice))));
  // The line drops (1 − t) of its height and is clipped at its own baseline, so it rises
  // through a mask — but stays fully painted underneath (never culled), so revealing it
  // never costs a first-paint stall. Resting opacity is 0.001 for the same reason.
  const y = useTransform(() => `${(1 - t.get()) * 100}%`);
  const clipPath = useTransform(() => `inset(0% 0% ${(1 - t.get()) * 100}% 0%)`);
  const opacity = useTransform(() => Math.max(0.001, Math.min(1, t.get() * 1.6)));
  return (
    <motion.div
      className={`will-change-transform ${className}`}
      data-upright={upright || undefined}
      style={{ y, clipPath, opacity }}
    >
      {children}
    </motion.div>
  );
}

/** A small gold ornamental divider: hairlines either side of a lozenge. */
function Ornament({ upright }: { upright: boolean }) {
  const w = upright ? "w-[13cqw]" : "w-[7cqw]";
  const d = upright ? "size-[1.6cqw]" : "size-[0.9cqw]";
  return (
    <span aria-hidden className={`flex items-center py-[0.4em] ${upright ? "gap-[2cqw]" : "gap-[1.2cqw]"}`}>
      <span className={`block h-[1.5px] ${w} bg-gradient-to-r from-transparent via-couture-gold to-couture-gold-deep`} />
      <span className={`block ${d} rotate-45 border border-couture-gold-deep bg-couture-gold/40`} />
      <span className={`block h-[1.5px] ${w} bg-gradient-to-l from-transparent via-couture-gold to-couture-gold-deep`} />
    </span>
  );
}
