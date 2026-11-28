"use client";

import Image, { type StaticImageData } from "next/image";
import { useEffect, useRef, useState } from "react";

export type MuseumWork = { src: string; alt: string; title: string; caption: string };

const SIDE = 0.64; // the neighbours hang smaller than the piece in front of you
const CAPTION = 58; // room beneath a work for its placard (px)

/** The arrows: thin circles with a hairline arrow, in the house's outline style. */
function Arrow({ dir, onClick, label }: { dir: -1 | 1; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="pointer-events-auto flex size-12 items-center justify-center rounded-full border border-world-text/60 bg-world-surface/70 text-world-text backdrop-blur-sm transition-colors duration-500 hover:bg-world-text hover:text-world-surface md:size-14"
    >
      <svg viewBox="0 0 24 12" aria-hidden className={`h-3 w-6 ${dir < 0 ? "-scale-x-100" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.2">
        <path d="M0 6h22M17 1l5 5-5 5" />
      </svg>
    </button>
  );
}

type Room = { w: number; gap: number; reach: number; wallTop: number; wallH: number; floorH: number };

/**
 * Enjoy the art as you would in a museum: one room, exactly one screen tall. The title is
 * centred at the top; below it the works hang on a gallery wall, the one in front of you larger
 * than the rest, each lit from above with its placard beneath; on the floor before them, a bench.
 *
 * The room is measured (its height, the title, the floor) and the works sized to the wall that
 * is left, so title, works, placards and bench are always seen together without scrolling.
 * Light and shade make it a room: a toned wall with a pool of light over every work, long soft
 * shadows cast down and to the right, the horizon of the floor, a contact shadow under the
 * bench (printed onto the floor with multiply, so only the bench and its own shadow remain),
 * darker corners.
 *
 * The arrows (or a swipe, or the arrow keys) move along the wall; every work glides to its new
 * place and size together (transform and opacity, 0.9s). Reduced motion: it moves at once.
 */
export function ArtMuseum({
  eyebrow,
  title,
  works,
  bench,
}: {
  eyebrow: string;
  title: string;
  works: MuseumWork[];
  /** A bench photographed on white (printed onto the floor with multiply). */
  bench: StaticImageData;
}) {
  const n = works.length;
  const [active, setActive] = useState(Math.floor(n / 2));
  const room = useRef<HTMLElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const [r, setR] = useState<Room>({ w: 220, gap: 56, reach: 2, wallTop: 300, wallH: 400, floorH: 200 });

  useEffect(() => {
    const el = room.current;
    const hd = head.current;
    if (!el || !hd) return;
    const measure = () => {
      const W = el.clientWidth;
      const H = el.clientHeight;
      const floorH = Math.round(Math.min(240, Math.max(130, H * 0.22)));
      const wallTop = hd.offsetTop + hd.offsetHeight + Math.round(H * 0.035);
      const wallH = Math.max(160, H - floorH - wallTop);
      const byHeight = (wallH - CAPTION) / 1.5;
      const wide = W >= 1024;
      const mid = W >= 640;
      const byWidth = W * (wide ? 0.26 : mid ? 0.34 : 0.6);
      setR({
        w: Math.max(110, Math.min(byWidth, byHeight)),
        gap: wide ? 56 : mid ? 36 : 18,
        reach: wide ? 2 : 1,
        wallTop,
        wallH,
        floorH,
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    ro.observe(hd);
    document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, []);

  const go = (d: number) => setActive((v) => (v + d + n) % n);
  const swipe = useRef<{ x: number; y: number } | null>(null);

  const { w, gap, reach, wallTop, wallH, floorH } = r;
  const h = w * 1.5;
  const ws = w * SIDE;
  const xOf = (o: number) => (o === 0 ? 0 : Math.sign(o) * (w / 2 + gap + ws / 2 + (Math.abs(o) - 1) * (ws + gap)));
  const top = Math.max(0, (wallH - h - CAPTION) / 2); // the row, centred on the wall
  const glide = "transition-[transform,opacity] duration-[900ms] ease-[cubic-bezier(0.65,0,0.35,1)] motion-reduce:transition-none";
  const benchW = Math.min(floorH * 2.05, 620);

  return (
    <section
      ref={room}
      aria-labelledby="art-museum"
      aria-roledescription="carousel"
      className="relative h-svh min-h-[36rem] overflow-hidden bg-[color-mix(in_srgb,var(--world-surface)_93%,var(--world-text))]"
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") go(-1);
        if (e.key === "ArrowRight") go(1);
      }}
    >
      {/* The room's light: brightest high in the middle of the wall, the corners in shade */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_60%_at_50%_38%,var(--world-surface)_0%,color-mix(in_srgb,var(--world-surface)_70%,transparent)_45%,transparent_80%)]" />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_120%_100%_at_50%_45%,transparent_55%,color-mix(in_srgb,var(--world-text)_10%,transparent)_100%)]" />

      {/* The title, centred (as the house's sections are) */}
      <div ref={head} className="relative z-20 mx-auto flex max-w-[84rem] flex-col items-center px-5 pt-[calc(5.25rem+2.5svh)] text-center">
        <p className="label-caps text-world-accent">{eyebrow}</p>
        <h2 id="art-museum" className="mt-4 font-display text-[clamp(2.4rem,4.6vw,4.6rem)] font-light leading-[1.02] text-world-text">
          {title}
        </h2>
      </div>

      {/* The wall */}
      <div
        className="absolute inset-x-0 z-10 mx-auto max-w-[1440px] touch-pan-y"
        style={{ top: wallTop, height: wallH }}
        onPointerDown={(e) => (swipe.current = { x: e.clientX, y: e.clientY })}
        onPointerUp={(e) => {
          const s = swipe.current;
          swipe.current = null;
          if (!s) return;
          const dx = e.clientX - s.x;
          if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.clientY - s.y)) go(dx < 0 ? 1 : -1);
        }}
      >
        <div className="absolute inset-x-0" style={{ top, height: h + CAPTION }}>
          {works.map((work, k) => {
            let o = (((k - active) % n) + n) % n;
            if (o > n / 2) o -= n;
            const front = o === 0;
            const scale = front ? 1 : SIDE;
            const shown = Math.abs(o) <= reach;
            const x = xOf(o);
            const drop = (h * (1 - scale)) / 2; // with the scale about the centre, every work's foot rests on one line
            return (
              <div key={work.src} aria-hidden={!shown || undefined} className="pointer-events-none">
                {/* A pool of light falling on the wall from above the work */}
                <div
                  aria-hidden
                  className={`absolute left-1/2 top-0 ${glide}`}
                  style={{
                    width: w * 2,
                    height: h * 1.35,
                    marginLeft: -w,
                    marginTop: -h * 0.22,
                    transform: `translate3d(${x}px, ${drop}px, 0) scale(${scale})`,
                    opacity: shown ? (front ? 1 : 0.75) : 0,
                    zIndex: 0,
                    background: "radial-gradient(ellipse 50% 60% at 50% 18%, var(--world-surface) 0%, color-mix(in srgb, var(--world-surface) 55%, transparent) 40%, transparent 72%)",
                  }}
                />
                {/* The work, with its shadow cast down and to the right by the ceiling light */}
                <div
                  className={`absolute left-1/2 top-0 ${glide}`}
                  style={{
                    width: w,
                    height: h,
                    marginLeft: -w / 2,
                    transform: `translate3d(${x}px, ${drop}px, 0) scale(${scale})`,
                    opacity: shown ? 1 : 0,
                    zIndex: 10 - Math.abs(o),
                  }}
                >
                  <div className="relative h-full w-full shadow-[6px_16px_30px_-12px_color-mix(in_srgb,var(--world-text)_32%,transparent),1px_3px_6px_-1px_color-mix(in_srgb,var(--world-text)_16%,transparent)] ring-1 ring-world-text/10">
                    <Image src={work.src} alt={shown ? work.alt : ""} fill sizes="(min-width: 1024px) 320px, 56vw" className="object-cover" />
                    {/* The top of the canvas catches the light a little more than its foot */}
                    <span aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,color-mix(in_srgb,var(--world-surface)_10%,transparent),transparent_35%,color-mix(in_srgb,var(--world-text)_12%,transparent))]" />
                  </div>
                </div>
                {/* Its placard: beneath the left edge of the work, always the same size */}
                <div
                  className={`absolute left-1/2 ${glide}`}
                  style={{
                    // Every work's foot rests on the same line (h), so the placards share it too.
                    top: h + 12,
                    width: Math.max(ws, 160),
                    transform: `translate3d(${x - (w * scale) / 2}px, 0, 0)`,
                    // On narrow screens only the work in front is labelled (the others are cut by the edge).
                    opacity: shown && (front || reach > 1) ? 1 : 0,
                    zIndex: 30,
                  }}
                >
                  <p className={`text-[0.8rem] font-medium tracking-[0.01em] text-world-text ${front ? "" : "opacity-80"}`}>{work.title}</p>
                  <p className="mt-0.5 text-[0.75rem] text-world-muted">{work.caption}</p>
                </div>
              </div>
            );
          })}
          {/* The arrows, at eye level on either side of the wall */}
          <div className="pointer-events-none absolute inset-x-0 z-20 flex -translate-y-1/2 justify-between px-3 md:px-10" style={{ top: h / 2 }}>
            <Arrow dir={-1} onClick={() => go(-1)} label="Previous work" />
            <Arrow dir={1} onClick={() => go(1)} label="Next work" />
          </div>
          <p className="sr-only" aria-live="polite">
            {works[active].title} {active + 1} of {n}
          </p>
        </div>
      </div>

      {/* The floor, and the bench before the works */}
      <div aria-hidden className="absolute inset-x-0 bottom-0" style={{ height: floorH }}>
        {/* Where the wall meets the floor: a fine line, then a soft, even floor */}
        <div className="absolute inset-x-0 bottom-0 top-[22%] bg-[linear-gradient(180deg,color-mix(in_srgb,var(--world-surface)_93%,var(--world-text))_0%,color-mix(in_srgb,var(--world-surface)_97%,var(--world-text))_60%,var(--world-surface)_100%)]" />
        <div className="absolute inset-x-0 top-[22%] h-px bg-[color-mix(in_srgb,var(--world-surface)_88%,var(--world-text))]" />
        {/* The bench, printed onto the floor (multiply: its white studio disappears, its own
            soft shadow stays) */}
        <div className="absolute bottom-[4%] left-1/2 -translate-x-1/2 mix-blend-multiply" style={{ width: benchW }}>
          <div className="relative aspect-[736/290] overflow-hidden">
            <Image src={bench} alt="" fill unoptimized sizes="40rem" className="object-cover object-[50%_68%]" />
          </div>
        </div>
      </div>
    </section>
  );
}
