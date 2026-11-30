"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { Observer } from "gsap/Observer";
import { useGSAP } from "@gsap/react";
import { ELEMENT_IDS, type ElementId } from "@/themes/types";
import { photo, WORLD_PHOTO } from "@/lib/media";
import { createSceneDissolve, thresholdFor, type SceneDissolve, type SceneState } from "@/components/motion/inkShader";
import { pauseSmoothScroll, resumeSmoothScroll } from "@/components/motion/SmoothScroll";

gsap.registerPlugin(Observer, useGSAP);

const DOORS: Record<ElementId, { title: string; line: string; cta: string }> = {
  couture: {
    title: "The Couture",
    line: "Royal, timeless and unhurried: heirloom craft for the most important evenings of your life.",
    cta: "Enter The Couture",
  },
  fit: {
    title: "The Fit",
    line: "Young, confident and effortless: sharp tailoring and easy pieces made for every day.",
    cta: "Enter The Fit",
  },
  earth: {
    title: "The Earth",
    line: "Natural, calm and grounded: handwoven fibres and quiet colours, shaped by the land they come from.",
    cta: "Enter The Earth",
  },
  art: {
    title: "The Art",
    line: "Expressive and unexpected: pieces made like paintings, for those who dress to be seen.",
    cta: "Enter The Art",
  },
  future: {
    title: "The Future",
    line: "Experimental and forward-looking: new forms, new fabrics and the shape of what comes next.",
    cta: "Enter The Future",
  },
};

const N = ELEMENT_IDS.length;

/** Where each world's subject sits in its photograph (object-position, % from top-left). */
const FOCUS: Record<ElementId, [number, number]> = {
  couture: [50, 58],
  fit: [48, 42],
  earth: [50, 56],
  art: [46, 58],
  future: [50, 52],
};
const focusOf = (i: number): [number, number] => [FOCUS[ELEMENT_IDS[i]][0] / 100, FOCUS[ELEMENT_IDS[i]][1] / 100];

/** Motion configuration for the chapter system. */
const CONFIG = {
  /** After The Future, scrolling on returns to The Couture (and back the other way). */
  loop: true,
  /** Playback speed of a chapter change: < 1 is slower and softer (0.72 ≈ 2.2s). */
  speed: 0.72,
  /** After a change, input is accepted again only once the wheel has been still this long
   *  (ms) — trackpad inertia from the last gesture can never jump a second chapter. */
  settleMs: 220,
  glow: [0.91, 0.81, 0.58] as [number, number, number], // --house-gold-light, the haze at the seam
  parallax: { scene: 12, title: 2, lerp: 0.08 },
  swipeThreshold: 40,
  /** The parallax wrapper is 4% larger than the viewport (-inset-[2%]). */
  coverBoost: 1.04,
};

const idle = (fn: () => void) =>
  "requestIdleCallback" in window
    ? window.requestIdleCallback(fn, { timeout: 1200 })
    : (setTimeout(fn, 60) as unknown as number);
const cancelIdle = (h: number) =>
  "cancelIdleCallback" in window ? window.cancelIdleCallback(h) : clearTimeout(h);

/**
 * The Collections as a "Portal Chapter" system (replica/recon.md, Thorgal addendum):
 * a fixed full-screen stage; each wheel step, swipe or arrow key moves exactly one chapter.
 *
 * One continuous GSAP timeline per change — every phase overlaps the next, so something
 * moves on every frame from the first to the last:
 *
 *   EXIT      title slides down through a baseline mask, the button collapses to a hairline,
 *             labels fade, the camera pushes into the scene.
 *   DISSOLVE  a WebGL canvas takes over the photographs on the very first frame (it samples
 *             them with their live drift and parallax, so the frames match) and dissolves the
 *             old world into the new through organic, noise-driven smoke — the new scene seeps
 *             in from the edges, a warm haze glows along the seam, the centre goes last.
 *   ENTER     the new scene settles from a slight zoom, the title rises through its mask,
 *             the button expands from a hairline, labels return.
 *
 * Smoothness rules: textures for the current and neighbouring chapters are decoded and
 * uploaded in idle time; the swap underneath the canvas only toggles opacity; the canvas
 * is drawn once per frame from the ticker; ambient loops and parallax pause during a change;
 * React state changes only in onComplete. Input is locked for the whole change.
 * Reduced motion (or no WebGL): a 0.4s crossfade.
 */
export function CollectionDoors() {
  const root = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [active, setActive] = useState(0);
  const go = useRef<(to: number) => void>(() => {});
  const last = useRef(0); // where the visitor was: a page returned to opens there

  useGSAP(
    (_ctx, contextSafe) => {
      const stage = root.current!;
      const canvas = canvasRef.current!;
      const q = gsap.utils.selector(stage);
      const part = (i: number, sel: string) => q(`[data-scene="${i}"] ${sel}`);
      const scene = (i: number) => q(`[data-scene="${i}"]`);
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const wrap = (i: number) => (i + N) % N;

      // The progress rail answers the gesture at once, ahead of the picture: set on the elements
      // themselves, so nothing re-renders while a chapter is changing.
      const mark = (to: number) => {
        q("[data-rail]").forEach((el, i) => {
          if (i === to) el.setAttribute("aria-current", "step");
          else el.removeAttribute("aria-current");
        });
        q("[data-rail-label]").forEach((el, i) => gsap.to(el, { opacity: i === to ? 1 : 0, duration: 0.2, overwrite: true }));
      };

      let index = last.current;
      let busy = false;

      // ── Scene dissolve renderer: drawn once per frame from the ticker, only while on ──
      const fx: SceneDissolve | null = reduced ? null : createSceneDissolve(canvas, CONFIG.glow, CONFIG.coverBoost);
      const sx: SceneState = {
        threshold: thresholdFor(0),
        seed: 0.37,
        fromScale: 1,
        toScale: 1,
        fromBright: 1,
        toBright: 1,
        fromAmb: [1, 0, 0],
        toAmb: [1, 0, 0],
        fromPar: [0, 0],
        toPar: [0, 0],
      };
      const t0 = performance.now();
      let canvasOn = false;
      const render = () => {
        if (canvasOn) fx?.draw(sx, (performance.now() - t0) / 1000);
      };
      gsap.ticker.add(render);
      const onResize = () => fx?.resize();
      window.addEventListener("resize", onResize);

      // ── Textures: decode + upload the current and neighbouring chapters in idle time ──
      const keepFor = (i: number) => [i, wrap(i + 1), wrap(i - 1)];
      const imgOf = (i: number) => part(i, "img")[0] as HTMLImageElement | undefined;
      let idleHandles: number[] = [];
      const preloadAround = (i: number) => {
        if (!fx) return;
        idleHandles.forEach(cancelIdle);
        idleHandles = [];
        const keep = keepFor(i);
        keep.forEach((k) => {
          const img = imgOf(k);
          if (!img || fx.has(k)) return;
          const decoded = img.decode ? img.decode() : Promise.resolve();
          decoded
            .catch(() => undefined)
            // One upload per idle slot, never during a change.
            .then(() => {
              const upload = () => {
                if (busy) {
                  idleHandles.push(idle(upload));
                  return;
                }
                if (!fx.has(k)) fx.prepare(k, img, keepFor(index));
              };
              idleHandles.push(idle(upload));
            });
        });
      };

      // ── Chapter states ──
      const setNeutral = (i: number) => {
        gsap.set(part(i, "[data-bg]"), { scale: 1 });
        gsap.set(part(i, "[data-ambient]"), { scale: 1, xPercent: 0, yPercent: 0 });
        gsap.set(part(i, "[data-par-scene], [data-par-title]"), { x: 0, y: 0 });
      };
      const setPreEnter = (i: number, dir: 1 | -1) => {
        setNeutral(i);
        gsap.set(part(i, "[data-word]"), { y: 0, yPercent: dir > 0 ? 110 : -110 });
        gsap.set(part(i, "[data-line]"), { opacity: 0, y: dir > 0 ? 14 : -14 });
        gsap.set(part(i, "[data-cta]"), { scaleX: 0.15, scaleY: 0.08, opacity: 0 });
        gsap.set(part(i, "[data-cta-label]"), { opacity: 0 });
      };
      const setRest = (i: number) => {
        setNeutral(i);
        gsap.set(part(i, "[data-word]"), { y: 0, yPercent: 0 });
        gsap.set(part(i, "[data-line]"), { opacity: 1, y: 0 });
        gsap.set(part(i, "[data-cta]"), { scaleX: 1, scaleY: 1, opacity: 1 });
        gsap.set(part(i, "[data-cta-label]"), { opacity: 1 });
      };
      q("[data-scene]").forEach((el, i) => gsap.set(el, { autoAlpha: i === index ? 1 : 0 }));
      setRest(index);
      mark(index);
      gsap.set(canvas, { autoAlpha: 0 });

      // ── Ambient loops: slow drift per chapter + one shared breathing light ──
      const ambient = q("[data-scene]").map((_, i) =>
        reduced
          ? null
          : gsap.to(part(i, "[data-ambient]"), {
              scale: 1.04,
              xPercent: i % 2 ? -1 : 1,
              yPercent: -0.8,
              duration: 14,
              ease: "sine.inOut",
              repeat: -1,
              yoyo: true,
              paused: true,
            }),
      );
      const glowEl = q("[data-glow]");
      const glowLoop = reduced
        ? null
        : gsap.to(glowEl, { opacity: 0.85, duration: 4.5, ease: "sine.inOut", repeat: -1, yoyo: true, paused: true });
      const startAmbient = (i: number) => {
        ambient[i]?.restart(); // from its neutral first frame, so nothing jumps
        if (!glowLoop) return;
        gsap.fromTo(glowEl, { opacity: 0 }, { opacity: 0.5, duration: 1.2, ease: "sine.out", onComplete: () => void glowLoop.invalidate().restart() });
      };
      startAmbient(index);
      preloadAround(index);

      // ── Mouse parallax in IDLE (scene ±12px, title ±2px, opposite); frozen during a change ──
      const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
      const par = { x: 0, y: 0, tx: 0, ty: 0 };
      const onMove = (e: PointerEvent) => {
        par.tx = (e.clientX / window.innerWidth - 0.5) * 2;
        par.ty = (e.clientY / window.innerHeight - 0.5) * 2;
      };
      const tickParallax = () => {
        if (busy) return;
        par.x += (par.tx - par.x) * CONFIG.parallax.lerp;
        par.y += (par.ty - par.y) * CONFIG.parallax.lerp;
        gsap.set(part(index, "[data-par-scene]"), { x: -par.x * CONFIG.parallax.scene, y: -par.y * CONFIG.parallax.scene });
        gsap.set(part(index, "[data-par-title]"), { x: par.x * CONFIG.parallax.title, y: par.y * CONFIG.parallax.title });
      };
      if (!reduced && finePointer) {
        window.addEventListener("pointermove", onMove);
        gsap.ticker.add(tickParallax);
      }

      const finish = (from: number, to: number) => {
        index = to;
        last.current = to;
        busy = false;
        par.x = 0; // parallax eases back in from neutral
        par.y = 0;
        setActive(to); // the only React update, after everything has finished moving
        settle();
        preloadAround(to);
        void from;
      };

      const crossfade = (from: number, to: number) => {
        setRest(to);
        gsap
          .timeline({ onComplete: () => finish(from, to) })
          .to(scene(from), { autoAlpha: 0, duration: 0.4 }, 0)
          .to(scene(to), { autoAlpha: 1, duration: 0.4 }, 0);
      };

      // ── One chapter change: a single continuous timeline ──
      const change = contextSafe!((to: number, step?: 1 | -1) => {
        if (busy || to === index) return;
        if (to < 0 || to >= N) {
          if (!CONFIG.loop) return;
          to = wrap(to);
        }
        busy = true;
        mark(to);
        const from = index;
        // Direction of travel: the step asked for (so The Future → The Couture still moves
        // forward), or, for a jump from the rail, which way along the list it goes.
        const dir: 1 | -1 = step ?? (to > from ? 1 : -1);

        let ready = false;
        if (fx && !reduced) {
          // A neighbour is always prepared already; a rail jump may need an upload now.
          const keep = [...new Set([from, to, ...keepFor(from)])];
          for (const k of [from, to]) {
            const img = imgOf(k);
            if (!fx.has(k) && img) fx.prepare(k, img, keep);
          }
          ready = fx.use(from, to, { from: focusOf(from), to: focusOf(to) });
        }
        if (!ready) {
          crossfade(from, to);
          return;
        }

        // Freeze the living details where they are; the canvas samples those exact values.
        ambient[from]?.pause();
        glowLoop?.pause();
        const amb = part(from, "[data-ambient]")[0];
        const pscene = part(from, "[data-par-scene]")[0];
        const gp = (el: Element | undefined, p: string) => (el ? Number(gsap.getProperty(el, p)) || 0 : 0);
        setPreEnter(to, dir);
        Object.assign(sx, {
          threshold: thresholdFor(0),
          seed: Math.random() * 10 + (dir > 0 ? 0 : 20),
          fromScale: 1,
          toScale: dir > 0 ? 1.08 : 0.95,
          fromBright: 1,
          toBright: 0.72,
          fromAmb: [gp(amb, "scale") || 1, gp(amb, "xPercent"), gp(amb, "yPercent")],
          toAmb: [1, 0, 0],
          fromPar: [gp(pscene, "x"), gp(pscene, "y")],
          toPar: [0, 0],
        });
        // Frame 0: the canvas shows exactly the page's picture, then fades in over it.
        canvasOn = true;
        render();

        const E = { v: 0 };
        const cam = { fromScale: dir > 0 ? 1.06 : 0.96, fromBright: 0.85, duration: 1.38, ease: "power1.inOut" };

        const tl = gsap.timeline({ onComplete: () => finish(from, to) });
        tl.timeScale(CONFIG.speed);

        // EXIT ─────────────────────────────────────────────
        tl.to(part(from, "[data-word]"), { yPercent: dir > 0 ? 110 : -110, duration: 0.35, ease: "power3.in", stagger: 0.03 }, 0)
          .to(part(from, "[data-line]"), { opacity: 0, y: dir > 0 ? 10 : -10, duration: 0.28, ease: "power2.in" }, 0)
          .to(part(from, "[data-cta-label]"), { opacity: 0, duration: 0.12 }, 0.05)
          .to(part(from, "[data-cta]"), { scaleX: 0.15, scaleY: 0.08, duration: 0.24, ease: "power3.in" }, 0.08)
          .to(part(from, "[data-cta]"), { opacity: 0, duration: 0.08 }, 0.3)
          .to(q("[data-hint]"), { opacity: 0, y: 6, duration: 0.25, ease: "power2.in" }, 0)
          .to(glowEl, { opacity: 0, duration: 0.3, ease: "sine.inOut" }, 0)
          .to(canvas, { autoAlpha: 1, duration: 0.12, ease: "none" }, 0)
          // Camera push (forward) or pull back (backward), slightly dimming — on the canvas,
          // mirrored on the page photo (transform only) while the canvas fades in over it.
          .to(sx, cam, 0)
          .to(part(from, "[data-bg]"), { scale: cam.fromScale, duration: cam.duration, ease: cam.ease }, 0)

          // DISSOLVE (the cover) ─────────────────────────────
          .to(E, {
            v: 1,
            duration: 1.3,
            ease: "power2.inOut",
            onUpdate: () => void (sx.threshold = thresholdFor(E.v)),
          }, 0.08)
          // REVEAL: the new world settles from its slight zoom and dim, slowing gently.
          .to(sx, { toScale: 1, toBright: 1, duration: 1.1, ease: "power3.out" }, 0.3)
          // Under the canvas (old title already gone), swap chapters: opacity only.
          .set(scene(to), { autoAlpha: 1 }, 0.4)
          .set(scene(from), { autoAlpha: 0 }, 0.4)
          // Hand back once the smoke has cleared everywhere, centre included, and the new
          // world sits exactly as the page shows it.
          .to(canvas, { autoAlpha: 0, duration: 0.14, ease: "none" }, 1.4)
          .add(() => {
            canvasOn = false;
            startAmbient(to);
            setRest(from);
          }, 1.54)

          // ENTER ────────────────────────────────────────────
          .to(part(to, "[data-word]"), { yPercent: 0, duration: 0.55, ease: "power3.out", stagger: 0.05 }, 1.0)
          .to(part(to, "[data-line]"), { opacity: 1, y: 0, duration: 0.4, ease: "power2.out" }, 1.12)
          .set(part(to, "[data-cta]"), { opacity: 1 }, 1.2)
          .to(part(to, "[data-cta]"), { scaleX: 1, scaleY: 1, duration: 0.3, ease: "power3.out" }, 1.2)
          .to(part(to, "[data-cta-label]"), { opacity: 1, duration: 0.2 }, 1.42)
          .fromTo(q("[data-hint]"), { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.3, ease: "power2.out" }, 1.42);
      });
      go.current = (i: number) => change(i);

      // ── Gesture gate: one gesture = one chapter, even with trackpad inertia ──
      let settling = false;
      let settleTimer: ReturnType<typeof setTimeout> | undefined;
      const settle = () => {
        settling = true;
        clearTimeout(settleTimer);
        settleTimer = setTimeout(() => (settling = false), CONFIG.settleMs);
      };
      const request = (step: 1 | -1) => {
        if (busy) return;
        if (settling) {
          settle(); // still the tail of the last gesture: keep waiting for stillness
          return;
        }
        change(index + step, step);
      };

      // ── Input: wheel / touch (one step per gesture), keyboard ──
      const obs = Observer.create({
        target: window,
        type: "wheel,touch",
        wheelSpeed: -1,
        tolerance: CONFIG.swipeThreshold,
        preventDefault: true,
        onUp: () => request(1),
        onDown: () => request(-1),
      });
      const onKey = (e: KeyboardEvent) => {
        const t = e.target as HTMLElement | null;
        if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
        if (["ArrowDown", "PageDown", " "].includes(e.key)) {
          e.preventDefault();
          if (!busy) change(index + 1, 1);
        } else if (["ArrowUp", "PageUp"].includes(e.key)) {
          e.preventDefault();
          if (!busy) change(index - 1, -1);
        }
      };
      window.addEventListener("keydown", onKey);

      return () => {
        obs.kill();
        clearTimeout(settleTimer);
        idleHandles.forEach(cancelIdle);
        window.removeEventListener("keydown", onKey);
        window.removeEventListener("resize", onResize);
        window.removeEventListener("pointermove", onMove);
        gsap.ticker.remove(tickParallax);
        gsap.ticker.remove(render);
        ambient.forEach((t) => t?.kill());
        glowLoop?.kill();
        fx?.destroy();
      };
    },
    { scope: root },
  );

  // The page is only this stage; nothing behind it should scroll (smooth scroll stopped too).
  useEffect(() => {
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    pauseSmoothScroll();
    return () => {
      html.style.overflow = prev;
      resumeSmoothScroll();
    };
  }, []);

  return (
    <div ref={root} data-text-static data-nav-overlay-end data-lenis-prevent className="relative h-svh overflow-hidden bg-house-black">
      {ELEMENT_IDS.map((id, i) => {
        const d = DOORS[id];
        const img = photo(WORLD_PHOTO[id]);
        const words = d.title.split(" ");
        return (
          <section
            key={id}
            data-scene={i}
            aria-label={d.title}
            aria-hidden={active !== i}
            inert={active !== i}
            className="absolute inset-0 bg-house-black"
            style={i === 0 ? undefined : { opacity: 0, visibility: "hidden" }}
          >
            {/* L0 scene: push/settle (data-bg) › mouse parallax › ambient drift › photo */}
            <div className="absolute inset-0 overflow-hidden">
              <div data-bg className="absolute inset-0 will-change-transform">
                <div data-par-scene className="absolute -inset-[2%] will-change-transform">
                  <div data-ambient className="absolute inset-0 will-change-transform">
                    <Image
                      src={img.src}
                      alt={img.alt}
                      fill
                      sizes="100vw"
                      priority
                      className="object-cover"
                      style={{ objectPosition: `${FOCUS[id][0]}% ${FOCUS[id][1]}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* L4 content (above the dissolve canvas and the shared shade) */}
            <div className="absolute inset-0 z-40 flex flex-col items-center justify-center px-6 pt-[6svh] max-sm:px-12 text-center text-house-ivory">
              <div data-par-title className="flex flex-col items-center will-change-transform">
                <h2 className="heading-caps text-[clamp(3rem,8.5vw,8rem)] leading-[0.95] [text-shadow:0_4px_40px_rgba(0,0,0,0.55)]">
                  <span className="sr-only">{d.title}</span>
                  <span aria-hidden className="inline-flex flex-wrap justify-center gap-x-[0.3em]">
                    {words.map((w, wi) => (
                      // Each word sits in a clipping wrapper so it slides through the baseline.
                      <span key={wi} className="inline-block overflow-hidden pb-[0.06em] align-bottom">
                        <span data-word className="inline-block will-change-transform">
                          {w}
                        </span>
                      </span>
                    ))}
                  </span>
                </h2>
                <p data-line className="mt-6 max-w-md text-[1rem] leading-relaxed text-house-ivory/85 [text-shadow:0_2px_20px_rgba(0,0,0,0.6)]">
                  {d.line}
                </p>
                <Link
                  data-cta
                  href={`/elements/${id}`}
                  className="label-caps group mt-9 inline-flex min-h-14 items-center rounded-full border border-house-ivory/80 bg-house-black/30 px-10 text-house-ivory backdrop-blur-sm transition-colors duration-500 hover:bg-house-ivory hover:text-house-black will-change-transform"
                >
                  <span data-cta-label className="inline-flex items-center gap-3">
                    {d.cta}
                  </span>
                </Link>
              </div>
            </div>
          </section>
        );
      })}

      {/* L3 dissolve canvas: shown only during a chapter change, matched to the photographs */}
      <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute inset-0 z-20 h-full w-full" style={{ opacity: 0 }} />

      {/* Ambient light: one soft warm glow that breathes while a chapter is at rest */}
      <div
        data-glow
        aria-hidden
        className="pointer-events-none absolute inset-0 z-[25] opacity-0 mix-blend-soft-light bg-[radial-gradient(ellipse_at_50%_35%,rgba(232,207,148,0.35),transparent_60%)]"
      />

      {/* Shared shade for legibility (identical for every chapter, so it sits above the canvas) */}
      <div aria-hidden className="pointer-events-none absolute inset-0 z-30 bg-[radial-gradient(ellipse_at_center,rgba(10,8,7,0.35)_0%,rgba(10,8,7,0.15)_45%,rgba(10,8,7,0.6)_100%)]" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-30 h-40 bg-gradient-to-b from-house-black/60 to-transparent" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-1/3 bg-gradient-to-t from-house-black/55 to-transparent" />

      {/* Side label / progress rail (moved by mark(), never re-rendered mid-change) */}
      <nav aria-label="Collections" className="absolute left-5 top-1/2 z-50 -translate-y-1/2 md:left-10">
        <ol className="relative flex flex-col gap-7">
          <span aria-hidden className="absolute bottom-2 left-[6px] top-2 w-px bg-house-ivory/25" />
          {ELEMENT_IDS.map((id, i) => (
            <li key={id} className="relative flex items-center gap-4">
              <button
                type="button"
                onClick={() => go.current(i)}
                aria-label={`Go to ${DOORS[id].title}`}
                data-rail
                // Moved by mark() from here on; constant, so React never sets it back
                aria-current={i === 0 ? "step" : undefined}
                className="group/rail flex size-[13px] items-center justify-center"
              >
                <span className="block size-[9px] rotate-45 border border-house-ivory/60 bg-house-black transition-[scale,background-color,border-color] duration-200 group-aria-[current=step]/rail:scale-125 group-aria-[current=step]/rail:border-house-gold-light group-aria-[current=step]/rail:bg-house-gold-light" />
              </button>
              <span
                data-rail-label={i}
                aria-hidden
                className="label-caps pointer-events-none hidden text-[0.6rem] text-house-ivory sm:inline"
                style={i === 0 ? undefined : { opacity: 0 }}
              >
                {DOORS[id].title}
              </span>
            </li>
          ))}
        </ol>
      </nav>

      {/* Scroll cue */}
      <div
        data-hint
        aria-hidden
        className="absolute bottom-7 left-1/2 z-50 flex -translate-x-1/2 flex-col items-center gap-3 text-house-ivory"
      >
        <span className="label-caps text-[0.6rem] text-house-ivory/80">Scroll to explore</span>
        <span className="scroll-cue relative block h-10 w-px overflow-hidden bg-house-ivory/25" />
      </div>
    </div>
  );
}
