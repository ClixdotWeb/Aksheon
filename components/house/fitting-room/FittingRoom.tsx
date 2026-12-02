"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import manifestJson from "@/data/custom-fit-frames.json";
import keyframesJson from "@/data/custom-fit-keyframes.json";
import { CHAPTERS, chapterAt, frameSrc, interpolate, ringPaths, ringPoint, turnAt, type Chapter, type FramesManifest, type Keyframes } from "@/lib/fitting-room";
import { glideTo } from "@/components/motion/SmoothScroll";
import { ButtonLink } from "@/components/ui/Section";
import { saveMeasures, useBag } from "@/lib/bag";
import { EXTRA_RANGE, fromCm, RANGE, toCm, type Unit } from "@/lib/measures";
import { closestSize, SIZE_DEFAULTS } from "@/lib/made-to-measure";

gsap.registerPlugin(ScrollTrigger);

const manifest = manifestJson as FramesManifest;
const keyframes = keyframesJson as Keyframes;
const LAST = manifest.count - 1;

// Dev only: ?calibrate=1 opens the overlay that fits the tapes to her (never shipped to a build).
const Calibrate = process.env.NODE_ENV === "development" ? dynamic(() => import("./Calibrate").then((m) => m.Calibrate), { ssr: false }) : null;

/** The motion: the house ease, the tape drawn in DRAW ms, the leader out after it, the text after that. */
const DRAW = 900;
const LEAD = { delay: 640, ms: 620 };
const SCRUB = 1.8;
const PRIORITY = 10;
const noop = () => () => {};
const out3 = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

/** The frame a chapter shows once she has turned into it. */
const restFrame = (c: Chapter) => Math.round(c.turn[0] * LAST);
/** Where a chapter's name stands, down the figure: level with its tape. */
const levelOf = (c: Chapter) => {
  const f = restFrame(c);
  return c.id === "length" ? (interpolate(keyframes.drops.length, f)?.top ?? 0.3) : (interpolate(keyframes.rings[c.id], f)?.cy ?? 0.3);
};

type Geometry = { bx: number; by: number; bw: number; bh: number; edge: number | null };

/**
 * The Fitting Room (CLAUDE.md §4.5, guided self-measure). World: house. Motion: the house ease, scrubbed.
 * The section holds still (sticky) for 1250svh (850 on phones) while the scroll turns her: a frame
 * sequence drawn on a canvas, smoothed (scrub 1.8) so she turns with some weight and each chapter
 * holds long enough to read. Each measure is a
 * chapter: she turns into its pose, its tape draws round her (the near side over her, the far side
 * dashed and faint, behind), a diamond runs along it, a gold line reaches out to its name, and the
 * name rises in while the last one rises away. At the end she faces front, every tape together.
 *
 * The tapes follow keyframes against the frame (data/custom-fit-keyframes.json, set with ?calibrate=1).
 * Everything moves from one GSAP ticker: the canvas, the tapes, the line. Text is real text.
 * Reduced motion: none of this; five still cards, a frame and a drawn tape each.
 */
export function FittingRoom() {
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const textCol = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const figure = useRef<SVGGElement>(null);
  const leader = useRef<SVGLineElement>(null);
  const anchor = useRef<SVGPathElement>(null);
  const railFill = useRef<HTMLSpanElement>(null);
  const [active, setActive] = useState(-1);
  /** The chapter the count shows: the first before it begins, the last at the end. */
  const counted = Math.min(CHAPTERS.length - 1, Math.max(0, active));
  const [ready, setReady] = useState(false);
  // ?calibrate=1, in dev: read once from the address, never on the server.
  const asked = useSyncExternalStore(noop, () => Boolean(Calibrate) && new URLSearchParams(window.location.search).get("calibrate") === "1", () => false);
  const [closed, setClosed] = useState(false);
  const calibrating = asked && !closed;
  const bag = useBag();
  const saved = bag.measures;
  const [unit, setUnit] = useState<Unit>("cm");

  useEffect(() => {
    const mm = gsap.matchMedia();
    mm.add({ moving: "(prefers-reduced-motion: no-preference)", wide: "(min-width: 1024px)" }, (ctx) => {
      const { moving, wide } = ctx.conditions as { moving: boolean; wide: boolean };
      if (!moving) return;
      // The elements, taken once: React clears the refs on leaving the page before this effect's
      // cleanup stops the ticker, so a last frame in between must not read them.
      const els = { stage: stage.current, box: box.current, textCol: textCol.current, canvas: canvas.current, svg: svg.current, figure: figure.current, rail: railFill.current, leader: leader.current, anchor: anchor.current, video: video.current };
      if (!els.stage || !els.box || !els.textCol || !els.canvas || !els.svg || !els.figure || !els.rail || !els.leader || !els.anchor) return;
      const { stage: stageEl, box: boxEl, textCol: textEl, canvas: canvasEl, svg: svgEl, figure: figureEl, rail: railEl, leader: leaderEl, anchor: anchorEl, video: videoEl } = els;

      // ── Frames: the first few first, then the rest in order, a few at a time ──
      const dir = wide ? manifest.desktop : manifest.mobile;
      const frames: (HTMLImageElement | undefined)[] = new Array(manifest.count);
      let alive = true;
      let dirty = true;
      let want = 0;
      const load = (i: number) =>
        new Promise<void>((done) => {
          const img = new Image();
          img.decoding = "async";
          img.onload = () => {
            if (alive) {
              frames[i] = img;
              if (Math.abs(i - want) < 3) dirty = true;
            }
            done();
          };
          img.onerror = () => done();
          img.src = frameSrc(dir, i, manifest.version);
        });
      (async () => {
        await Promise.all(Array.from({ length: Math.min(PRIORITY, manifest.count) }, (_, i) => load(i)));
        if (!alive) return;
        setReady(true);
        let next = PRIORITY;
        const worker = async () => {
          while (alive && next < manifest.count) await load(next++);
        };
        await Promise.all(Array.from({ length: 6 }, worker));
      })();

      // ── Sizes: the canvas to the figure's box, the overlay to the stage ──
      const geo: Geometry = { bx: 0, by: 0, bw: 0, bh: 0, edge: null };
      const measure = () => {
        const s = stageEl.getBoundingClientRect();
        const b = boxEl.getBoundingClientRect();
        Object.assign(geo, { bx: b.left - s.left, by: b.top - s.top, bw: b.width, bh: b.height });
        geo.edge = wide ? textEl.getBoundingClientRect().right - s.left - 18 : null;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        canvasEl.width = Math.round(b.width * dpr);
        canvasEl.height = Math.round(b.height * dpr);
        svgEl.setAttribute("viewBox", `0 0 ${s.width} ${s.height}`);
        dirty = true;
      };
      const ro = new ResizeObserver(measure);
      ro.observe(stageEl);
      measure();

      // ── Scroll: one value, smoothed ──
      const state = { p: 0 };
      const tween = gsap.to(state, {
        p: 1,
        ease: "none",
        scrollTrigger: { trigger: track.current, start: "top top", end: "bottom bottom", scrub: SCRUB, invalidateOnRefresh: true },
      });

      // ── Every frame: the canvas, the tapes, the line ──
      const ctx2d = canvasEl.getContext("2d")!;
      const tapes = CHAPTERS.map((c) => svgEl.querySelector<SVGGElement>(`[data-tape="${c.id}"]`)!);
      const shown = CHAPTERS.map(() => 0); // each tape's opacity, eased toward where it should be
      const drawn = CHAPTERS.map(() => 0);
      let chapter = -2;
      let since = 0;
      let painted = -1;

      const paint = (i: number) => {
        // The frame wanted, or the nearest one in while it loads.
        let j = i;
        if (!frames[i])
          for (let d = 1; d < manifest.count; d++) {
            if (frames[i - d]) { j = i - d; break; }
            if (frames[i + d]) { j = i + d; break; }
          }
        const img = frames[j];
        if (!img || (!dirty && painted === j)) return;
        ctx2d.clearRect(0, 0, ctx2d.canvas.width, ctx2d.canvas.height);
        ctx2d.drawImage(img, 0, 0, ctx2d.canvas.width, ctx2d.canvas.height);
        painted = j;
        dirty = false;
      };

      const tick = () => {
        const now = performance.now();
        const p = state.p;
        const at = chapterAt(p);
        if (at !== chapter) {
          chapter = at;
          since = now;
          setActive(at);
        }
        const frame = turnAt(p) * LAST;
        // The rail fills to each diamond as its chapter begins.
        const first = CHAPTERS[0].span[0];
        const lastStart = CHAPTERS[CHAPTERS.length - 1].span[0];
        railEl.style.transform = `scaleY(${Math.min(1, Math.max(0, (p - first) / (lastStart - first)))})`;
        want = Math.round(frame);
        paint(want);

        // She breathes (idle.mp4) until the scroll begins.
        const v = videoEl;
        if (v) {
          const still = p < 0.012;
          v.style.opacity = still ? "1" : "0";
          if (still && v.paused) v.play().catch(() => {});
          else if (!still && !v.paused) v.pause();
        }

        if (!geo.bw) return;
        figureEl.setAttribute("transform", `translate(${geo.bx} ${geo.by})`);
        const t = now - since;
        const finale = at === CHAPTERS.length;
        let lead: { x: number; y: number } | null = null;

        CHAPTERS.forEach((c, i) => {
          const el = tapes[i];
          const target = finale || i === at ? 1 : 0;
          shown[i] += (target - shown[i]) * (finale ? 0.06 : 0.16);
          if (target === 0 && shown[i] < 0.01) shown[i] = 0;
          el.style.opacity = String(shown[i]);
          if (shown[i] === 0) return;
          const d = finale ? 1 : i === at ? out3(t / DRAW) : drawn[i];
          drawn[i] = d;
          const spark = el.querySelector<SVGPathElement>("[data-spark]")!;
          const near = el.querySelector<SVGPathElement>("[data-near]")!;

          if (c.id === "length") {
            const k = interpolate(keyframes.drops.length, frame);
            if (!k) return;
            const x = k.x * geo.bw;
            const top = k.top * geo.bh;
            const bottom = k.bottom * geo.bh;
            near.setAttribute("d", `M ${x} ${top} L ${x} ${bottom}`);
            near.style.strokeDashoffset = String(1 - d);
            spark.setAttribute("transform", `translate(${x} ${top + (bottom - top) * d})`);
            spark.style.opacity = String(d < 1 ? 1 : 0);
            if (i === at) lead = { x: x + geo.bx, y: top + geo.by };
            return;
          }

          const k = interpolate(keyframes.rings[c.id], frame);
          if (!k) return;
          const path = ringPaths(k, geo.bw, geo.bh);
          const far = el.querySelector<SVGPathElement>("[data-far]")!;
          const farMask = el.querySelector<SVGPathElement>("[data-far-mask]")!;
          near.setAttribute("d", path.near);
          far.setAttribute("d", path.far);
          farMask.setAttribute("d", path.far);
          // The near side first, round her front; then the far side, behind her, back to where it began.
          const dn = Math.min(1, d / 0.55);
          const df = Math.max(0, (d - 0.45) / 0.55);
          near.style.strokeDashoffset = String(1 - dn);
          farMask.style.strokeDashoffset = String(1 - df);
          const pt = d < 0.55 ? ringPoint(k, Math.PI * (1 - dn), geo.bw, geo.bh) : ringPoint(k, -Math.PI * df, geo.bw, geo.bh);
          spark.setAttribute("transform", `translate(${pt.x} ${pt.y})`);
          spark.style.opacity = String(d >= 1 ? 0 : d < 0.55 ? 1 : 0.45);
          if (i === at) lead = { x: path.left.x + geo.bx, y: path.left.y + geo.by };
        });

        // The line out to the name, once the tape is round her.
        const l = leaderEl;
        const a = anchorEl;
        if (lead && geo.edge !== null && !finale) {
          const { x, y } = lead as { x: number; y: number };
          const k = out3((t - LEAD.delay) / LEAD.ms);
          l.setAttribute("x1", String(x));
          l.setAttribute("y1", String(y));
          l.setAttribute("x2", String(x + (geo.edge - x) * k));
          l.setAttribute("y2", String(y));
          l.style.opacity = k > 0 ? "1" : "0";
          a.setAttribute("transform", `translate(${x} ${y}) scale(${out3((t - LEAD.delay + 120) / 300)})`);
        } else {
          l.style.opacity = "0";
          a.setAttribute("transform", "scale(0)");
        }
      };
      gsap.ticker.add(tick);

      return () => {
        alive = false;
        gsap.ticker.remove(tick);
        tween.scrollTrigger?.kill();
        tween.kill();
        ro.disconnect();
      };
    });
    return () => mm.revert();
  }, []);

  const goTo = (i: number) => {
    const el = track.current!;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const length = el.offsetHeight - window.innerHeight;
    const [a, b] = i < CHAPTERS.length ? CHAPTERS[i].span : [0.94, 1];
    glideTo(top + length * (a + (b - a) * 0.4));
  };

  // What has been typed here, on this visit: only that is shown back (the boxes, the summary), never
  // a measure saved elsewhere, such as a standard size chosen in Made to measure.
  const [typed, setTyped] = useState<Partial<Record<Chapter["id"], number>>>({});

  const keep = (c: Chapter, cm: number | null) => {
    setTyped((t) => {
      const next = { ...t };
      if (cm === null) delete next[c.id];
      else next[c.id] = cm;
      return next;
    });
    if (cm === null) return;
    const base = saved ?? { by: "self" as const, unit, fit: "Regular" as const, cm: {} };
    saveMeasures({
      ...base,
      by: "self",
      unit,
      cm: "measure" in c.keep ? { ...base.cm, [c.keep.measure]: cm } : base.cm,
      extra: "extra" in c.keep ? { ...base.extra, [c.keep.extra]: cm } : base.extra,
    });
  };
  const keptOf = (c: Chapter) => typed[c.id];

  // The house size nearest everything kept so far (bust, waist, hips), and how many of the five are in.
  const nearest = closestSize({ bust: typed.bust, waist: typed.waist, hips: typed.hips }, "M");
  const keptCount = CHAPTERS.filter((c) => keptOf(c) !== undefined).length;

  const sizeInput = (c: Chapter, on: boolean) => (
    <SizeInput
      key={`${c.id}-${unit}`}
      c={c}
      unit={unit}
      setUnit={setUnit}
      kept={keptOf(c)}
      onKeep={(cm) => keep(c, cm)}
      focusable={on}
    />
  );

  return (
    <>
      {/* ── Moving: pinned and scrubbed ── */}
      <div ref={track} className="relative mt-10 h-[850svh] motion-reduce:hidden md:mt-14 lg:h-[1250svh]">
        <div
          ref={stage}
          className="sticky top-0 h-svh overflow-hidden pt-[5.25rem] [--fr-h:min(52svh,26rem)] lg:[--fr-h:min(100svh-9rem,54rem)]"
          style={{ ["--fr-aspect" as string]: manifest.aspect } as CSSProperties}
        >
          <div className="relative mx-auto flex h-full max-w-[1440px] flex-col items-center px-5 pt-4 md:px-10 lg:grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:items-center lg:pt-0">
            {/* The names: level with their tapes (desktop), under her (phones) */}
            <div ref={textCol} className="relative order-2 mt-6 h-[13.5rem] w-full max-w-md lg:order-none lg:mt-0 lg:h-[var(--fr-h)] lg:max-w-none">
              {CHAPTERS.map((c, i) => {
                const state = i === active ? "on" : i < active ? "past" : "next";
                return (
                  <div
                    key={c.id}
                    data-state={state}
                    className={`group absolute inset-x-0 top-0 text-center lg:left-auto lg:right-12 lg:top-[var(--level)] lg:w-[19rem] lg:-translate-y-[0.95rem] lg:text-right ${state === "on" ? "" : "pointer-events-none"}`}
                    style={{ ["--level" as string]: `${levelOf(c) * 100}%` } as CSSProperties}
                  >
                    <Masked as="h3" className="heading-caps text-[1.9rem] leading-none text-house-umber-deep lg:text-[2.2rem]" delay={1}>
                      {c.name}
                    </Masked>
                    <Masked className="mx-auto mt-3 max-w-[19rem] text-[0.93rem] leading-relaxed text-house-umber-deep/75 lg:ml-auto lg:mr-0" delay={2}>
                      {c.body}
                    </Masked>
                    <div className="mt-5 flex justify-center opacity-0 transition-[opacity,transform] duration-700 ease-world translate-y-3 group-data-[state=on]:translate-y-0 group-data-[state=on]:opacity-100 group-data-[state=on]:delay-[950ms] lg:justify-end">
                      {sizeInput(c, i === active)}
                    </div>
                  </div>
                );
              })}
              <div
                data-state={active === CHAPTERS.length ? "on" : "next"}
                className={`group absolute inset-x-0 top-0 text-center lg:left-auto lg:right-12 lg:top-1/2 lg:w-[22rem] lg:-translate-y-1/2 lg:text-right ${active === CHAPTERS.length ? "" : "pointer-events-none"}`}
              >
                {/* Only what was typed here; with nothing typed, the way on alone */}
                {keptCount > 0 && (
                  <>
                <Masked as="h3" className="heading-caps text-[1.6rem] leading-tight text-house-umber-deep lg:text-[1.95rem]" delay={1}>
                  {keptCount === CHAPTERS.length ? "Every measure, taken" : "Your measures"}
                </Masked>
                <Masked className="mx-auto mt-3 max-w-[20rem] text-[0.93rem] leading-relaxed text-house-umber-deep/75 lg:ml-auto lg:mr-0" delay={2}>
                  {`Every custom-size piece now opens with ${keptCount === 1 ? "this measure" : "these"} filled in.${nearest ? ` Nearest house size: ${nearest}.` : ""}`}
                </Masked>

                {/* The five, each a way back to its chapter (desktop) */}
                <ul className="mt-6 hidden border-t border-house-umber-deep/15 opacity-0 transition-opacity duration-700 ease-world group-data-[state=on]:opacity-100 group-data-[state=on]:delay-[850ms] lg:block">
                  {CHAPTERS.map((c, i) => {
                    const v = keptOf(c);
                    return (
                      <li key={c.id}>
                        <button
                          type="button"
                          tabIndex={active === CHAPTERS.length ? 0 : -1}
                          onClick={() => goTo(i)}
                          className="group/row flex min-h-11 w-full items-center justify-between gap-6 border-b border-house-umber-deep/15 text-left"
                        >
                          <span className="label-caps text-[0.62rem] text-house-umber-deep/70">{c.name}</span>
                          <span className={`font-display lining-nums tabular-nums ${v === undefined ? "text-[0.95rem] italic text-house-gold-deep" : "text-[1.15rem] text-house-umber-deep"}`}>
                            {v === undefined ? "Add" : `${fromCm(v, unit)} ${unit}`}
                            <span aria-hidden className="ml-2 inline-block text-house-gold transition-transform duration-500 group-hover/row:translate-x-0.5">→</span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                  </>
                )}

                {/* The ways on: one above the other, each the width of the list above them */}
                <div className="mx-auto mt-6 flex w-full max-w-[20rem] flex-col gap-3 opacity-0 transition-[opacity,transform] duration-700 ease-world translate-y-3 group-data-[state=on]:translate-y-0 group-data-[state=on]:opacity-100 group-data-[state=on]:delay-[1000ms] lg:ml-auto lg:mr-0 lg:max-w-none">
                  {keptCount > 0 && (
                    <ButtonLink href="/shop" variant="solid" className="w-full">
                      Shop in your measure
                    </ButtonLink>
                  )}
                  <ButtonLink href="#begin" variant="outline" className="w-full">
                    Start your custom fit <span aria-hidden className="ml-2">→</span>
                  </ButtonLink>
                </div>
              </div>
            </div>

            {/* Her */}
            <div ref={box} aria-hidden className="relative order-1 h-[var(--fr-h)] shrink-0 lg:order-none" style={{ aspectRatio: manifest.aspect }}>
              <span className="absolute bottom-[1%] left-1/2 h-[3%] w-[70%] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--house-umber-deep)_26%,transparent),transparent)]" />
              <canvas ref={canvas} className={`absolute inset-0 h-full w-full mix-blend-darken transition-opacity duration-700 ease-world ${ready ? "opacity-100" : "opacity-0"}`} />
              {manifest.idle && (
                <video ref={video} src={manifest.idle} muted loop playsInline preload="auto" poster={frameSrc(manifest.desktop, 0, manifest.version)} className="absolute inset-0 h-full w-full object-contain mix-blend-darken transition-opacity duration-500" />
              )}
              {!ready && <span className="absolute inset-[6%_18%] rounded-[45%_45%_8%_8%] bg-[linear-gradient(100deg,transparent_30%,color-mix(in_srgb,var(--house-ivory)_80%,transparent)_50%,transparent_70%),color-mix(in_srgb,var(--house-umber-deep)_7%,transparent)] bg-[length:250%_100%] motion-safe:animate-[fr-shimmer_1.6s_linear_infinite]" />}
            </div>

            {/* The chapters, down the right: where she is (the count) and how far (the line) */}
            <nav aria-label="Measures" className="absolute right-6 top-1/2 hidden -translate-y-1/2 items-center gap-8 md:right-12 lg:flex">
              <div aria-hidden className={`text-right transition-opacity duration-700 ease-world ${active < 0 ? "opacity-0" : "opacity-100"}`}>
                <div className="flex items-baseline justify-end gap-2">
                  <span className="block h-[2.75rem] overflow-hidden">
                    <span className="block transition-transform duration-[900ms] ease-world" style={{ transform: `translateY(-${counted * 2.75}rem)` }}>
                      {CHAPTERS.map((c, i) => (
                        <span key={c.id} className="block h-[2.75rem] font-display text-[2.75rem] font-light leading-[2.75rem] lining-nums tabular-nums text-house-umber-deep">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                      ))}
                    </span>
                  </span>
                  <span className="label-caps text-[0.6rem] text-house-umber-deep/45">/ {String(CHAPTERS.length).padStart(2, "0")}</span>
                </div>
                <span className="mt-2 block h-4 overflow-hidden">
                  <span className="block transition-transform duration-[900ms] ease-world" style={{ transform: `translateY(-${counted}rem)` }}>
                    {CHAPTERS.map((c) => (
                      <span key={c.id} className="label-caps block h-4 text-[0.62rem] leading-4 text-house-gold-deep">
                        {c.name}
                      </span>
                    ))}
                  </span>
                </span>
              </div>

              <ol className="relative h-[15rem] w-px bg-house-umber-deep/15">
                <span ref={railFill} aria-hidden className="absolute inset-0 origin-top bg-house-gold" style={{ transform: "scaleY(0)" }} />
                {CHAPTERS.map((c, i) => {
                  const on = i === active;
                  const done = i < active;
                  return (
                    <li key={c.id} className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2" style={{ top: `${(i / (CHAPTERS.length - 1)) * 100}%` }}>
                      <button
                        type="button"
                        onClick={() => goTo(i)}
                        aria-label={`${c.name}, measure ${i + 1} of ${CHAPTERS.length}`}
                        aria-current={on ? "step" : undefined}
                        className="group flex size-8 items-center justify-center outline-none"
                      >
                        <span
                          className={`size-[7px] rotate-45 border transition-[transform,background-color,border-color] duration-500 ease-world group-hover:scale-[1.35] group-focus-visible:outline group-focus-visible:outline-1 group-focus-visible:outline-offset-4 group-focus-visible:outline-house-gold-deep ${
                            on ? "scale-[1.5] border-house-gold bg-house-gold" : done ? "border-house-gold bg-house-gold" : "border-house-umber-deep/35 bg-house-parchment"
                          }`}
                        />
                      </button>
                    </li>
                  );
                })}
              </ol>
            </nav>
          </div>

          {/* The tapes and the line out to each name, over the whole stage */}
          <svg ref={svg} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
            <g ref={figure}>
              {CHAPTERS.map((c) => (
                <g key={c.id} data-tape={c.id} style={{ opacity: 0 }}>
                  {c.id !== "length" && (
                    <>
                      <mask id={`fr-far-${c.id}`} maskUnits="userSpaceOnUse" x="-5000" y="-5000" width="10000" height="10000">
                        <path data-far-mask fill="none" stroke="#fff" strokeWidth={8} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1} />
                      </mask>
                      <path data-far fill="none" stroke="var(--house-gold)" strokeWidth={1} strokeDasharray="3 4" opacity={0.5} mask={`url(#fr-far-${c.id})`} />
                    </>
                  )}
                  <path data-near fill="none" stroke="var(--house-gold)" strokeWidth={1.6} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1} />
                  <path data-spark d="M0 -5 L5 0 L0 5 L-5 0 Z" fill="var(--house-gold-light)" style={{ filter: "drop-shadow(0 0 5px var(--house-gold-light))", opacity: 0 }} />
                </g>
              ))}
            </g>
            <line ref={leader} stroke="var(--house-gold)" strokeWidth={1} style={{ opacity: 0 }} />
            <path ref={anchor} d="M0 -4 L4 0 L0 4 L-4 0 Z" fill="var(--house-gold)" transform="scale(0)" />
          </svg>
        </div>
      </div>

      {/* ── Reduced motion: five still cards ── */}
      <ol className="mx-auto mt-14 hidden max-w-6xl gap-x-6 gap-y-14 px-5 motion-reduce:grid sm:grid-cols-2 md:px-10 lg:grid-cols-5">
        {CHAPTERS.map((c) => (
          <li key={c.id} className="flex flex-col items-center text-center">
            <StillTape c={c} />
            <h3 className="heading-caps mt-6 text-[1.6rem] leading-none text-house-umber-deep">{c.name}</h3>
            <p className="mt-3 text-[0.93rem] leading-relaxed text-house-umber-deep/75">{c.body}</p>
            <div className="mt-4">{sizeInput(c, true)}</div>
          </li>
        ))}
      </ol>

      {calibrating && Calibrate && <Calibrate manifest={manifest} initial={keyframes} onClose={() => setClosed(true)} />}
    </>
  );
}

/** Text that rises out of its own line on its chapter, and away above it when the next comes. */
function Masked({ as: Tag = "p", className, delay, children }: { as?: "p" | "h3"; className: string; delay: number; children: React.ReactNode }) {
  const enter = ["group-data-[state=on]:delay-[640ms]", "group-data-[state=on]:delay-[720ms]", "group-data-[state=on]:delay-[820ms]"][delay];
  return (
    <Tag className={`overflow-hidden pb-[0.12em] ${className}`}>
      <span className={`block translate-y-[115%] transition-transform duration-[900ms] ease-world group-data-[state=on]:translate-y-0 group-data-[state=past]:-translate-y-[115%] ${enter}`}>{children}</span>
    </Tag>
  );
}

/** A typical figure, for the empty box (size M of the house, and a shoulder and length to go with it). */
const EXAMPLE: Record<Chapter["id"], number> = { bust: SIZE_DEFAULTS.M.bust, waist: SIZE_DEFAULTS.M.waist, hips: SIZE_DEFAULTS.M.hips, shoulder: 38, length: 140 };

/**
 * One chapter's own measure: typed in cm or inches, counted up beside it, and kept with the
 * custom-size form's (every piece's Made to measure opens with it filled in). A number that cannot be
 * right says so; nothing else is said.
 */
function SizeInput({
  c,
  unit,
  setUnit,
  kept,
  onKeep,
  focusable,
}: {
  c: Chapter;
  unit: Unit;
  setUnit: (u: Unit) => void;
  kept?: number;
  /** A measure that can be right, or null once the box is emptied or holds one that cannot. */
  onKeep: (cm: number | null) => void;
  focusable: boolean;
}) {
  const [text, setText] = useState(kept !== undefined ? String(fromCm(kept, unit)) : "");
  const readout = useRef<HTMLSpanElement>(null);
  const shown = useRef({ v: 0 });
  const range = "measure" in c.keep ? RANGE[c.keep.measure] : EXTRA_RANGE[c.keep.extra];
  const n = Number.parseFloat(text);
  const cm = Number.isFinite(n) ? toCm(n, unit) : null;
  const wrong = cm !== null && (cm < range[0] || cm > range[1]);
  const ok = cm !== null && !wrong;

  useEffect(() => {
    const target = Number.isFinite(n) ? n : 0;
    const el = readout.current!;
    const tween = gsap.to(shown.current, {
      v: target,
      duration: 0.7,
      ease: "power3.out",
      onUpdate: () => {
        el.textContent = target ? shown.current.v.toFixed(unit === "in" ? 1 : 0) : "";
      },
    });
    return () => {
      tween.kill();
    };
  }, [n, unit]);

  const id = `fr-size-${c.id}`;

  return (
    <div className="flex w-full max-w-[19rem] flex-col items-center lg:items-end">
      <div className="flex items-end gap-4">
        <span aria-hidden className={`text-right font-display text-[2.2rem] font-light leading-none lining-nums tabular-nums text-house-umber-deep transition-opacity duration-500 ${ok ? "opacity-100" : "opacity-0"}`}>
          <span ref={readout} />
          <span className="ml-1 text-[0.9rem] text-house-umber-deep/55">{unit}</span>
        </span>
        <div className="text-left">
          <label htmlFor={id} className="label-caps block text-[0.58rem] text-house-umber-deep/60">
            Your {c.name.toLowerCase()}
          </label>
          <div className="mt-1 flex items-center gap-2">
            <input
              id={id}
              inputMode="decimal"
              autoComplete="off"
              tabIndex={focusable ? 0 : -1}
              value={text}
              placeholder={String(fromCm(EXAMPLE[c.id], unit))}
              aria-invalid={wrong || undefined}
              aria-describedby={`${id}-status`}
              onChange={(e) => {
                const v = e.target.value.replace(/[^\d.]/g, "");
                setText(v);
                const x = Number.parseFloat(v);
                const inCm = Number.isFinite(x) ? toCm(x, unit) : null;
                onKeep(inCm !== null && inCm >= range[0] && inCm <= range[1] ? inCm : null);
              }}
              className="w-16 border-b border-house-umber-deep/30 bg-transparent py-1 text-[0.95rem] tabular-nums text-house-umber-deep !outline-none transition-colors duration-300 placeholder:text-house-umber-deep/30 focus:border-house-gold-deep"
            />
            <div role="group" aria-label="Unit" className="flex text-[0.78rem]">
              {(["cm", "in"] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  tabIndex={focusable ? 0 : -1}
                  aria-pressed={unit === u}
                  onClick={() => setUnit(u)}
                  className={`min-h-8 px-1.5 ${unit === u ? "text-house-umber-deep underline decoration-house-gold underline-offset-4" : "text-house-umber-deep/45"}`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <p id={`${id}-status`} aria-live="polite" className="mt-2 min-h-5 text-[0.8rem] text-house-gold-deep">
        {wrong && `Between ${fromCm(range[0], unit)} and ${fromCm(range[1], unit)} ${unit}, please.`}
      </p>
    </div>
  );
}

/** Reduced motion: a chapter's frame with its tape drawn, still. */
function StillTape({ c }: { c: Chapter }) {
  const f = restFrame(c);
  const w = 1000 * manifest.aspect;
  const h = 1000;
  let tape: React.ReactNode = null;
  if (c.id === "length") {
    const k = interpolate(keyframes.drops.length, f);
    if (k) tape = <path d={`M ${k.x * w} ${k.top * h} L ${k.x * w} ${k.bottom * h}`} stroke="var(--house-gold)" strokeWidth={3} />;
  } else {
    const k = interpolate(keyframes.rings[c.id], f);
    if (k) {
      const p = ringPaths(k, w, h);
      tape = (
        <>
          <path d={p.far} fill="none" stroke="var(--house-gold)" strokeWidth={2} strokeDasharray="6 8" opacity={0.5} />
          <path d={p.near} fill="none" stroke="var(--house-gold)" strokeWidth={3} />
        </>
      );
    }
  }
  return (
    <div className="relative h-[22rem]" style={{ aspectRatio: manifest.aspect }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a frame of the sequence, already sized */}
      <img src={frameSrc(manifest.mobile, f, manifest.version)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-contain" />
      <svg aria-hidden viewBox={`0 0 ${w} ${h}`} className="absolute inset-0 h-full w-full overflow-visible">
        {tape}
      </svg>
    </div>
  );
}
