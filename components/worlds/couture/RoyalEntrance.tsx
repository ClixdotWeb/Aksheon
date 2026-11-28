"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { motion, useMotionValue, useReducedMotion, useScroll, useTransform } from "framer-motion";
import type { HeroAssets } from "@/lib/heroAssets";

/** Motion configuration for the entrance (speeds are fractions of the scroll distance). */
const CONFIG = {
  speed: { bg: 0.2, mid: 0.5, fg: 1 },
  /** Background Ken Burns: 1.1 → 1 across the entrance. */
  bgScale: [1.1, 1] as [number, number],
  /** The arch grows and fades as you pass through it (0 → `fgOut` of the scroll). */
  fgScale: [1, 1.6] as [number, number],
  fgOut: 0.6,
  /** The heading appears as the arch clears. */
  heading: [0.35, 0.65] as [number, number],
  /** Phones move half as far. */
  mobileFactor: 0.5,
};

type Props = {
  assets: HeroAssets;
  /** Shown as the background until layer-bg / hero.mp4 arrive. */
  fallback: { src: string; alt: string };
  eyebrow: string;
  title: string;
  intro?: string;
  action?: { href: string; label: string };
};

/**
 * The Couture's royal entrance: a 200vh section with a sticky full-screen stage of three
 * layers — palace hall, chandeliers and columns, and a dark arched doorway — moving at
 * 0.2×, 0.5× and 1× the scroll. The arch grows and fades as you walk through it, the hall
 * settles from 1.1 to 1, and the title rises in gold once the doorway has cleared.
 *
 * Framer Motion's useScroll + useTransform (no scroll listeners); transform and opacity only.
 * Reduced motion: the layers sit still and the title is simply there. Phones move half as
 * far and use the 9:16 artwork when it exists.
 */
export function RoyalEntrance({ assets, fallback, eyebrow, title, intro, action }: Props) {
  const reduced = useReducedMotion() ?? false;
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ["start start", "end end"] });

  // Movement factor (1 desktop, 0.5 phones, 0 reduced) and stillness as motion values, so the
  // same section simply moves less — it is never remounted (the nav keeps tracking it).
  const k = useMotionValue(1);
  const still = useMotionValue(0);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => {
      still.set(reduced ? 1 : 0);
      k.set(reduced ? 0 : mq.matches ? CONFIG.mobileFactor : 1);
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, [k, still, reduced]);

  const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
  const shift = (speed: number) => `${-100 * speed * k.get() * p.get()}vh`;
  const bgY = useTransform(() => shift(CONFIG.speed.bg));
  const midY = useTransform(() => shift(CONFIG.speed.mid));
  const fgY = useTransform(() => shift(CONFIG.speed.fg));
  const bgScale = useTransform(() => (still.get() ? 1 : CONFIG.bgScale[0] + (CONFIG.bgScale[1] - CONFIG.bgScale[0]) * p.get()));
  const fgT = () => clamp01(p.get() / CONFIG.fgOut);
  const fgScale = useTransform(() => (still.get() ? 1 : CONFIG.fgScale[0] + (CONFIG.fgScale[1] - CONFIG.fgScale[0]) * fgT()));
  const fgOpacity = useTransform(() => (still.get() ? 1 : 1 - fgT()));
  // Without an arch there is nothing to clear: the title is there from the start.
  const headT = () =>
    still.get() || !assets.fg ? 1 : clamp01((p.get() - CONFIG.heading[0]) / (CONFIG.heading[1] - CONFIG.heading[0]));
  const headOpacity = useTransform(headT);
  const headY = useTransform(() => 40 * (1 - headT()));
  const cueOpacity = useTransform(() => (still.get() ? 1 : 1 - clamp01(p.get() / 0.12)));

  const hasBgImage = !!assets.bg;
  const useVideo = !!assets.video && !reduced;
  const poster = assets.poster ?? assets.bg ?? fallback.src;

  return (
    <section
      ref={ref}
      data-nav-overlay-end
      aria-label={title}
      className="relative h-[200svh] bg-house-black"
    >
      <div className="sticky top-0 h-svh overflow-hidden">
        {/* LAYER 3 — the palace hall (or its looping film) */}
        <motion.div
          aria-hidden={useVideo || undefined}
          className="absolute inset-x-0 top-0 h-[125%] origin-top will-change-transform"
          style={{ y: bgY, scale: bgScale }}
        >
          {useVideo ? (
            <video
              className="h-full w-full object-cover"
              muted
              autoPlay
              loop
              playsInline
              preload="auto"
              poster={poster}
            >
              {assets.videoMobile && <source src={assets.videoMobile} media="(max-width: 767px)" type="video/mp4" />}
              <source src={assets.video} type="video/mp4" />
            </video>
          ) : (
            <picture>
              {assets.bgMobile && <source media="(max-width: 767px)" srcSet={assets.bgMobile} />}
              { }
              <img
                src={assets.bg ?? fallback.src}
                alt={hasBgImage ? "A grand Baroque palace hall at golden hour" : fallback.alt}
                fetchPriority="high"
                loading="eager"
                decoding="async"
                className="h-full w-full object-cover"
              />
            </picture>
          )}
        </motion.div>

        {/* LAYER 2 — chandeliers and gilded columns */}
        {assets.mid && (
          <motion.div aria-hidden className="absolute inset-0 will-change-transform" style={{ y: midY }}>
            <picture>
              {assets.midMobile && <source media="(max-width: 767px)" srcSet={assets.midMobile} />}
              { }
              <img src={assets.mid} alt="" loading="eager" decoding="async" className="h-full w-full object-cover" />
            </picture>
          </motion.div>
        )}

        {/* Legibility: a soft shade under the nav, and a deep one under the title */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-house-black/60 to-transparent" />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-3/4 bg-gradient-to-t from-house-black/90 via-house-black/45 to-transparent" />

        {/* The title, rising in gold as the doorway clears */}
        <motion.div
          className="absolute inset-0 flex flex-col items-center justify-end px-6 pb-[14svh] text-center will-change-transform"
          style={{ opacity: headOpacity, y: headY }}
        >
          <p className="label-caps text-house-gold-light">{eyebrow}</p>
          <h1 className="heading-caps mt-6 bg-[linear-gradient(180deg,var(--house-gold-light)_0%,var(--world-accent)_45%,var(--world-accent-alt)_100%)] bg-clip-text text-[clamp(3rem,10vw,9.5rem)] leading-[0.92] text-transparent [filter:drop-shadow(0_6px_30px_color-mix(in_srgb,var(--house-black)_70%,transparent))]">
            {title}
          </h1>
          {intro && <p className="mt-6 max-w-xl text-[1.05rem] leading-relaxed text-house-champagne/85">{intro}</p>}
          {action && (
            <Link
              href={action.href}
              className="label-caps mt-10 inline-flex min-h-14 items-center justify-center rounded-full border border-house-gold-light/70 px-10 text-house-gold-light transition-colors duration-500 hover:bg-house-gold-light hover:text-house-black"
            >
              {action.label}
            </Link>
          )}
        </motion.div>

        {/* LAYER 1 — the arched doorway you walk through */}
        {assets.fg && (
          <motion.div
            aria-hidden
            className="pointer-events-none absolute inset-0 will-change-transform"
            style={{ y: fgY, scale: fgScale, opacity: fgOpacity }}
          >
            <picture>
              {assets.fgMobile && <source media="(max-width: 767px)" srcSet={assets.fgMobile} />}
              { }
              <img src={assets.fg} alt="" loading="eager" decoding="async" className="h-full w-full object-cover" />
            </picture>
          </motion.div>
        )}

        {/* Scroll cue: fades as the entrance begins */}
        <motion.div
          aria-hidden
          className="absolute bottom-6 left-1/2 flex -translate-x-1/2 flex-col items-center gap-3 text-house-gold-light"
          style={{ opacity: cueOpacity }}
        >
          <span className="label-caps text-[0.6rem]">Enter</span>
          <span className="scroll-cue relative block h-10 w-px overflow-hidden bg-house-gold-light/30" />
        </motion.div>
      </div>
    </section>
  );
}
