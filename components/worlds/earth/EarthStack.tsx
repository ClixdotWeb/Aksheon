"use client";

import Image, { type StaticImageData } from "next/image";
import { useEffect, useRef } from "react";
import { useMotionValueEvent, useReducedMotion, useScroll } from "framer-motion";

export type EarthSlide = {
  image: StaticImageData;
  alt: string;
  /** object-position of the full-screen photograph */
  backdrop: string;
  /** object-position of the look, laid on its side in the card */
  look: string;
  /** the close crop on the card's paper half: where, and how close */
  detail: string;
  zoom: number;
  /** One quiet line set on the paper beside the close crop. */
  line: string;
};

const RISE = 1.3; // screens of scrolling per slide: the panels travel at under the page's speed

/**
 * The Earth's slides: full-screen photographs, each with an editorial card — the whole look laid
 * on its side across a landscape panel, and a paper half with one quiet line and a close crop.
 *
 * Motion (after dsgn interior's project panels, replica/recon.md S30): the slides are pinned and
 * stacked; scrolling raises each one over the last, slower than the page, while its photograph
 * moves more slowly still inside its frame — revealed rather than carried. The card rides a
 * little ahead of its photograph, and the slide being covered drifts up and dims a touch.
 * Transforms and opacity only. Reduced motion: the slides simply follow one another.
 *
 * Every photograph is served as the original file (never re-compressed).
 */
export function EarthStack({ slides, label }: { slides: EarthSlide[]; label: string }) {
  const reduced = useReducedMotion() ?? false;
  const section = useRef<HTMLElement>(null);
  const frames = useRef<(HTMLDivElement | null)[]>([]);
  const photos = useRef<(HTMLDivElement | null)[]>([]);
  const cards = useRef<(HTMLDivElement | null)[]>([]);
  const shades = useRef<(HTMLDivElement | null)[]>([]);
  const n = slides.length;
  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end end"] });

  const apply = (v: number) => {
    const P = v * (n - 1); // 0 … n−1: how many slides have risen
    for (let k = 0; k < n; k++) {
      const p = k === 0 ? 1 : Math.min(1, Math.max(0, P - (k - 1))); // this slide's rise
      const q = k === n - 1 ? 0 : Math.min(1, Math.max(0, P - k)); // the next one rising over it
      const frame = frames.current[k];
      const photo = photos.current[k];
      const card = cards.current[k];
      const shade = shades.current[k];
      if (frame) frame.style.transform = `translate3d(0, ${((1 - p) * 100).toFixed(3)}%, 0)`;
      // The photograph lags its frame (it is revealed), then drifts up as it is covered.
      if (photo) photo.style.transform = `translate3d(0, ${(-(1 - p) * 14 - q * 8).toFixed(3)}%, 0)`;
      // The card rides a little ahead, and lifts away as it is covered.
      if (card) card.style.transform = `translate3d(0, ${((1 - p) * 18 - q * 10).toFixed(3)}vh, 0)`;
      if (shade) shade.style.opacity = (q * 0.45).toFixed(3);
    }
  };

  useMotionValueEvent(scrollYProgress, "change", (v) => !reduced && apply(v));
  useEffect(() => {
    if (!reduced) apply(scrollYProgress.get());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);

  return (
    <section
      ref={section}
      aria-label={label}
      className="relative bg-earth-olive-deep"
      style={reduced ? undefined : { height: `${100 + (n - 1) * RISE * 100}svh` }}
    >
      <div className={reduced ? "" : "sticky top-0 h-svh overflow-hidden"}>
        {slides.map((s, k) => (
          <div
            key={k}
            ref={(el) => {
              frames.current[k] = el;
            }}
            className={`${reduced ? "relative h-svh" : "absolute inset-0 will-change-transform"} flex items-center justify-center overflow-hidden bg-earth-olive-deep`}
            style={{ zIndex: k + 1 }}
          >
            {/* The photograph, full screen and sharp; taller than the frame so it can lag behind */}
            <div
              ref={(el) => {
                photos.current[k] = el;
              }}
              aria-hidden
              className={`absolute inset-x-0 top-0 ${reduced ? "h-full" : "h-[116%] will-change-transform"}`}
            >
              <Image src={s.image} alt="" fill unoptimized sizes="100vw" className="object-cover" style={{ objectPosition: s.backdrop }} />
              {/* A light olive grade and vignette so the card reads in front */}
              <div className="absolute inset-0 bg-earth-olive/20 mix-blend-multiply" />
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_50%,transparent_40%,color-mix(in_srgb,var(--earth-olive-deep)_55%,transparent)_100%)]" />
            </div>

            {/* The card */}
            <div
              ref={(el) => {
                cards.current[k] = el;
              }}
              className={`relative ${reduced ? "" : "will-change-transform"}`}
            >
              <div className="w-[min(86vw,31rem)] shadow-[0_40px_80px_-30px_color-mix(in_srgb,var(--house-black)_60%,transparent),0_12px_24px_-12px_color-mix(in_srgb,var(--house-black)_35%,transparent)]">
                {/* The whole look, laid on its side */}
                <div className="relative aspect-[5/3] overflow-hidden bg-earth-olive-deep [container-type:size]">
                  <div className="absolute left-1/2 top-1/2 h-[100cqw] w-[100cqh] -translate-x-1/2 -translate-y-1/2 -rotate-90">
                    <Image src={s.image} alt={s.alt} fill unoptimized sizes="31rem" className="object-cover" style={{ objectPosition: s.look }} />
                  </div>
                </div>
                {/* The paper half, with a close crop of the same look */}
                <div className="flex aspect-[5/2.4] items-center justify-between gap-[7%] bg-earth-paper px-[8%]">
                  <div className="min-w-0">
                    <p className="label-caps text-[0.58rem] text-world-accent">
                      Nº {String(k + 1).padStart(2, "0")} <span className="text-world-muted">/ {String(n).padStart(2, "0")}</span>
                    </p>
                    <span aria-hidden className="mt-3 block h-px w-8 bg-world-accent/60" />
                    <p className="mt-3 font-display text-[clamp(0.95rem,1.35vw,1.22rem)] italic leading-snug text-world-text">{s.line}</p>
                  </div>
                  <div className="relative aspect-[4/3] w-[40%] shrink-0 overflow-hidden">
                    <Image
                      src={s.image}
                      alt=""
                      fill
                      unoptimized
                      sizes="14rem"
                      className="object-cover"
                      style={{ objectPosition: s.detail, transform: `scale(${s.zoom})`, transformOrigin: s.detail }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Dims a touch while the next slide rises over it */}
            <div
              ref={(el) => {
                shades.current[k] = el;
              }}
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-earth-olive-deep opacity-0"
            />
          </div>
        ))}
      </div>
    </section>
  );
}
