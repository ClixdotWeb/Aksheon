"use client";

import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { animate, type AnimationPlaybackControls } from "framer-motion";
import { Reveal } from "@/components/motion/Reveal";
import { SplitText } from "@/components/motion/SplitText";
import couture from "@/public/assets/collections/carousel/couture.webp";
import fit from "@/public/assets/collections/carousel/fit.webp";
import earth from "@/public/assets/collections/carousel/earth.webp";
import future from "@/public/assets/collections/carousel/future.webp";
import art from "@/public/assets/collections/carousel/art.webp";

/**
 * One outfit per collection, in the order they come round. Names and links are edited here.
 * The images are cutouts (transparent ground, trimmed to the figure) of ctr1, fit1, erth1, ftr11
 * and thearat1 in /assets/collections/collection-banner.
 */
const COLLECTIONS: { id: string; name: string; href: string; image: StaticImageData; alt: string }[] = [
  { id: "couture", name: "The Couture", href: "/elements/couture", image: couture, alt: "A crimson silk lehenga with gold embroidery and a long gold-edged cape" },
  { id: "fit", name: "The Fit", href: "/elements/fit", image: fit, alt: "A loose ivory linen shirt and matching wide trousers, worn with leather sandals" },
  { id: "earth", name: "The Earth", href: "/elements/earth", image: earth, alt: "An olive cropped jacket and ruffled wrap skirt with a wide belt and tall dark boots" },
  { id: "future", name: "The Future", href: "/elements/future", image: future, alt: "A burgundy leather jacket and wide white trousers with a large woven black clutch" },
  { id: "art", name: "The Art", href: "/elements/art", image: art, alt: "A sculptural gown of rippling teal pleats on a dress form" },
];

const COUNT = COLLECTIONS.length;
const STEP = (Math.PI * 2) / COUNT;
const EASE = [0.65, 0, 0.35, 1] as const;
const TURN = 0.7; // seconds
const INTRO = 900; // ms after the stage is first seen, before its one turn
const DRAG_SLOP = 6; // px before a press becomes a drag
const FLICK = 48; // px of drag that is always worth one turn

const arrow =
  "flex size-11 shrink-0 items-center justify-center rounded-full border border-world-text/70 text-world-text transition-colors duration-500 hover:bg-world-text hover:text-world-bg max-md:sr-only lg:absolute lg:top-[calc(var(--tall)*0.5)] lg:size-14";

/** The collection at the front for a rotation θ (θ falls by one STEP per turn). */
const frontOf = (theta: number) => ((Math.round(-theta / STEP) % COUNT) + COUNT) % COUNT;

/** Where an item stands on the turntable. Lengths are CSS variables, so a resize needs no work. */
function place(index: number, theta: number) {
  const a = index * STEP + theta;
  const t = (Math.cos(a) + 1) / 2; // 1 = front, 0 = back
  const x = Math.sin(a).toFixed(4);
  const y = (-(1 - Math.cos(a)) / 2).toFixed(4);
  return {
    transform: `translate3d(calc(-50% + var(--ring-x) * ${x}), calc(var(--ring-y) * ${y}), 0) scale(${(0.45 + 0.55 * t).toFixed(4)})`,
    opacity: (0.45 + 0.55 * t).toFixed(4), // the front outfit is solid; the others recede
    zIndex: String(Math.round(t * 100)),
  };
}

const START: CSSProperties[] = COLLECTIONS.map((_, i) => place(i, 0));

/**
 * The Collections: the heading, then the five on a turntable seen from above — five outfits on an
 * ellipse, turning one place at a time. The one on the right walks to the front; the front one
 * leaves by the left and passes behind. It turns once by itself when first seen, to show that it
 * can, then waits for the visitor: the arrows, a click on the stage, the arrow keys, or a drag.
 * Transform, opacity and z-index only; reduced motion crossfades, and skips the first turn.
 */
export function CollectionsCarousel() {
  const root = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const items = useRef<(HTMLDivElement | null)[]>([]);
  const theta = useRef(0);
  const goal = useRef(0); // the resting θ being turned to
  const tween = useRef<AnimationPlaybackControls | null>(null);
  const fade = useRef<AnimationPlaybackControls | null>(null);
  const drag = useRef<{ id: number; x: number; theta: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const introduced = useRef(false); // the one turn by itself has been made, or is no longer needed

  const [active, setActive] = useState(0);

  /** Draw the ring at a rotation. */
  const apply = useCallback((value: number) => {
    theta.current = value;
    items.current.forEach((el, i) => el && Object.assign(el.style, place(i, value)));
    setActive(frontOf(value));
  }, []);

  /** Turn to a resting rotation. */
  const turnTo = useCallback(
    (to: number) => {
      goal.current = to;
      introduced.current = true;
      tween.current?.stop();
      fade.current?.stop();

      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const el = ring.current!;
        fade.current = animate(Number(el.style.opacity || 1), 0, {
          duration: 0.25,
          onUpdate: (v) => (el.style.opacity = String(v)),
          onComplete: () => {
            apply(to);
            fade.current = animate(0, 1, { duration: 0.35, onUpdate: (v) => (el.style.opacity = String(v)) });
          },
        });
        return;
      }
      tween.current = animate(theta.current, to, { duration: TURN, ease: EASE, onUpdate: apply });
    },
    [apply],
  );

  /** One place on (1) or back (-1), counted from where the ring is heading: it never rewinds. */
  const step = useCallback((by: 1 | -1) => turnTo(goal.current - by * STEP), [turnTo]);

  // The one turn by itself, and the arrow keys while the stage is in view.
  useEffect(() => {
    const stage = root.current!;
    const turntable = ring.current!;
    let inView = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const io = new IntersectionObserver(
      ([e]) => {
        inView = e.intersectionRatio >= 0.5;
        clearTimeout(timer);
        if (!inView || introduced.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        timer = setTimeout(() => {
          if (!introduced.current && !drag.current) step(1);
        }, INTRO);
      },
      { threshold: [0, 0.5] },
    );
    io.observe(stage);

    const onKey = (e: KeyboardEvent) => {
      if ((e.key !== "ArrowRight" && e.key !== "ArrowLeft") || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      // Leave the keys to whatever else on the page has the focus.
      const focus = document.activeElement;
      if (!inView || (focus && focus !== document.body && !stage.contains(focus))) return;
      e.preventDefault();
      step(e.key === "ArrowRight" ? 1 : -1);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(timer);
      io.disconnect();
      window.removeEventListener("keydown", onKey);
      tween.current?.stop();
      fade.current?.stop();
      // Left mid-turn (the page was navigated away from): rest at the place it was heading to.
      apply(goal.current);
      turntable.style.opacity = "";
    };
  }, [step, apply]);

  const onPointerDown = (e: ReactPointerEvent) => {
    suppressClick.current = false;
    if (e.button !== 0 || (e.target as Element).closest("a, button")) return;
    drag.current = { id: e.pointerId, x: e.clientX, theta: theta.current, moved: false };
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    if (!d.moved) {
      if (Math.abs(dx) < DRAG_SLOP) return;
      d.moved = true;
      tween.current?.stop();
      // Pick the ring up where it is now, so a drag begun mid-turn does not jump.
      d.x = e.clientX;
      d.theta = theta.current;
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    apply(d.theta + dx / (parseFloat(getComputedStyle(ring.current!).width) * 0.5));
  };
  const onPointerEnd = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.moved) return;
    suppressClick.current = true;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const dx = e.clientX - d.x;
      if (Math.abs(dx) > 30) step(dx < 0 ? 1 : -1);
      return;
    }
    // To the nearest outfit; a short flick that has not reached the next one still turns one place.
    const dx = e.clientX - d.x;
    const nearest = Math.round(theta.current / STEP) * STEP;
    const from = Math.round(d.theta / STEP) * STEP;
    turnTo(Math.abs(nearest - from) < STEP / 2 && Math.abs(dx) > FLICK ? from + Math.sign(dx) * STEP : nearest);
  };

  const current = COLLECTIONS[active];

  return (
    <section aria-labelledby="home-collections" className="overflow-hidden pb-32 pt-16 md:pb-44 md:pt-24">
      <Reveal className="relative w-full px-6 text-center md:px-16">
        <p className="label-caps text-house-gold-deep">Five worlds · One house</p>
        <h2 id="home-collections" className="heading-caps mt-5 text-[clamp(2.5rem,6vw,5.25rem)] text-world-text">
          <SplitText text="The Collections" />
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-[1.02rem] leading-relaxed text-world-muted">
          <SplitText
            by="words"
            delay={520}
            text="Step through each door into a world of its own, with its own colours, its own mood and its own way of dressing."
          />
        </p>
      </Reveal>

      {/* The stage: its height is the front outfit's, and the controls follow below its feet */}
      <div
        ref={root}
        data-text-static
        role="group"
        aria-roledescription="carousel"
        aria-label="The collections. Use the left and right arrow keys to turn."
        tabIndex={0}
        onClick={() => {
          if (suppressClick.current) suppressClick.current = false;
          else step(1);
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        className="relative isolate mt-12 cursor-grab touch-pan-y select-none outline-none [--ring-x:38vw] [--ring-y:22svh] [--tall:45svh] max-md:[--ring-x:36vw] max-md:[--ring-y:min(13svh,24vw)] max-md:[--tall:min(36svh,58vw)] focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-world-text/50 active:cursor-grabbing md:mt-16 lg:[--ring-x:32vw] lg:[--tall:60svh]"
      >
        <div className="relative h-[var(--tall)]">
          {/* The turntable: every outfit stands on its feet at the ring's front point, then is placed */}
          <div ref={ring} className="absolute bottom-0 left-1/2 h-0 w-[calc(var(--ring-x)*2)] -translate-x-1/2">
            {COLLECTIONS.map((c, i) => (
              <div
                key={c.id}
                ref={(el) => {
                  items.current[i] = el;
                }}
                className="absolute bottom-0 left-1/2 h-[var(--tall)] origin-bottom will-change-transform"
                style={{ ...START[i], aspectRatio: `${c.image.width} / ${c.image.height}` }}
              >
                <Image
                  src={c.image}
                  alt={c.alt}
                  fill
                  loading={i < 2 ? "eager" : "lazy"}
                  sizes="(min-width: 1024px) 60vh, 45vh"
                  draggable={false}
                  className="pointer-events-none object-contain object-bottom"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Below the front outfit's feet: the way into the collection at the front. The arrows stand
            at the stage's two sides on desktop and either side of the button on tablets; phones swipe, so
            there they are kept for screen readers only. */}
        <div className="relative z-10 flex items-center justify-center gap-3 px-5 pt-9 lg:static lg:pt-10">
          <button type="button" aria-label="Previous collection" onClick={(e) => (e.stopPropagation(), step(-1))} className={`${arrow} lg:left-10 lg:z-10`}>
            <span aria-hidden className="text-xl">←</span>
          </button>
          <Link
            href={current.href}
            aria-label={`Explore the collection: ${current.name}`}
            draggable={false}
            onClick={(e) => e.stopPropagation()}
            className={`label-caps inline-flex min-h-14 cursor-pointer items-center justify-center rounded-full border border-world-text/80 px-6 text-world-text transition-colors duration-500 hover:bg-world-text hover:text-world-bg max-sm:text-[0.66rem] sm:px-10`}
          >
            Explore collection
          </Link>
          <button type="button" aria-label="Next collection" onClick={(e) => (e.stopPropagation(), step(1))} className={`${arrow} lg:right-10 lg:z-10`}>
            <span aria-hidden className="text-xl">→</span>
          </button>
        </div>
        <span className="sr-only" aria-live="polite">
          {current.name}
        </span>
      </div>
    </section>
  );
}
