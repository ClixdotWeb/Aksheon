"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";

export type RunwayItem = {
  id: string;
  image: { src: string; alt: string };
  caption: string;
  detail?: string;
  href: string;
};

type Props = {
  items: RunwayItem[];
  /** Total time per step (hold + move), seconds. */
  interval?: number;
  /** Slide duration, seconds. */
  moveDuration?: number;
  /** How much side cards are trimmed top and bottom (fraction of the tall frame, each side).
   *  0.067 turns the centre card's 2:3 into ≈4:5 for the side cards. */
  crop?: number;
  autoplay?: boolean;
  label?: string;
};

const CLONES = 3;
const EASE = "power2.inOut"; // = cubic-bezier(0.65, 0, 0.35, 1)

/**
 * The Runway Slider — a centre-focus, auto-advancing card row.
 *
 * Every card is the same width. Each has a tall 2:3 frame; side cards are trimmed top and
 * bottom to ≈4:5 (clip-path, corners included), and the trim opens as a card reaches the
 * centre — the centre card is taller, never bigger. Its label follows its bottom edge.
 *
 * One number, `pos` (the index under the viewport centre, fractional while moving), drives
 * everything. Each render sets the track's translateX and every card's openness from its live
 * distance to the centre, so autoplay, drag and snap share the same maths and the hand-off
 * happens during the slide. Three clones at each end make the loop seamless:
 * when `pos` lands on a clone it jumps by exactly one set of items, which looks identical.
 */
export function RunwaySlider({
  items,
  interval = 1.3,
  moveDuration = 0.45,
  crop = 0.067,
  autoplay = true,
  label = "New arrivals",
}: Props) {
  const n = items.length;
  const ext = useMemo(
    () => [...items.slice(-CLONES), ...items, ...items.slice(0, CLONES)].map((item, e) => ({ item, e })),
    [items],
  );

  const viewport = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLElement | null)[]>([]);
  const st = useRef({
    pos: CLONES, // first real item centred
    step: 0, // px between card centres
    c0: 0, // centre of card 0 within the track
    vw: 0,
    trim: 0, // px trimmed from each side card's top and bottom
    tween: null as gsap.core.Tween | null,
    timer: null as gsap.core.Tween | null,
    hovering: false,
    visible: true,
    reduced: false,
    drag: null as null | { x: number; pos: number; lastX: number; lastT: number; v: number; moved: boolean },
  });
  const [active, setActive] = useState(0); // real index 0..n-1

  // ── Render: track position + per-card openness from the live position ──
  const render = useCallback(() => {
    const s = st.current;
    if (!track.current || !s.step) return;
    gsap.set(track.current, { x: s.vw / 2 - (s.c0 + s.pos * s.step) });
    cards.current.forEach((el, e) => {
      if (!el) return;
      const d = Math.abs(e - s.pos);
      const closed = 1 - Math.max(0, 1 - d); // 0 = centre (full height), 1 = side (trimmed)
      el.style.setProperty("--runway-trim", `${(closed * crop * 100).toFixed(3)}%`);
      el.style.setProperty("--runway-lift", `${(-closed * s.trim).toFixed(2)}px`);
      el.dataset.center = d < 0.5 ? "true" : "false";
    });
    const idx = (((Math.round(s.pos) - CLONES) % n) + n) % n;
    setActive((a) => (a === idx ? a : idx));
  }, [n, crop]);

  const measure = useCallback(() => {
    const s = st.current;
    const a = cards.current[0];
    const b = cards.current[1];
    if (!a || !b || !viewport.current) return;
    s.step = b.offsetLeft - a.offsetLeft;
    s.c0 = a.offsetLeft + a.offsetWidth / 2;
    s.vw = viewport.current.clientWidth;
    const frame = a.querySelector<HTMLElement>("[data-runway-frame]");
    s.trim = (frame?.offsetHeight ?? 0) * crop;
    render();
  }, [crop, render]);

  // Keep pos inside the real range; the clone it left looks identical, so the jump is invisible.
  const normalise = useCallback(() => {
    const s = st.current;
    if (s.pos >= n + CLONES) s.pos -= n;
    else if (s.pos < CLONES) s.pos += n;
  }, [n]);

  // ── Autoplay: hold (interval − move), then one step ──
  const goToRef = useRef<(target: number) => void>(() => {});
  const schedule = useCallback(() => {
    const s = st.current;
    s.timer?.kill();
    if (!autoplay || s.hovering || !s.visible || s.reduced || s.drag) return;
    s.timer = gsap.delayedCall(Math.max(0.1, interval - moveDuration), () => goToRef.current(s.pos + 1));
  }, [autoplay, interval, moveDuration]);

  const goTo = useCallback(
    (target: number, duration = moveDuration) => {
      const s = st.current;
      s.tween?.kill();
      s.timer?.kill();
      const to = Math.round(target);
      if (s.reduced) {
        // Reduced motion: a short fade, then the new position appears in place.
        gsap.to(track.current, {
          opacity: 0,
          duration: 0.1,
          onComplete: () => {
            s.pos = to;
            normalise();
            render();
            gsap.to(track.current, { opacity: 1, duration: 0.1 });
          },
        });
        return;
      }
      s.tween = gsap.to(s, {
        pos: to,
        duration,
        ease: EASE,
        onUpdate: render,
        onComplete: () => {
          normalise();
          render();
          schedule();
        },
      });
    },
    [moveDuration, render, schedule, normalise],
  );
  useEffect(() => {
    goToRef.current = goTo;
  }, [goTo]);

  // ── Setup: measure, observe, reduced motion, tab visibility ──
  useEffect(() => {
    const s = st.current;
    s.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    measure();
    const ro = new ResizeObserver(measure);
    if (viewport.current) ro.observe(viewport.current);
    const io = new IntersectionObserver(([entry]) => {
      s.visible = entry.isIntersecting && !document.hidden;
      if (s.visible) schedule();
      else s.timer?.kill();
    });
    if (viewport.current) io.observe(viewport.current);
    const onVis = () => {
      s.visible = !document.hidden;
      if (s.visible) schedule();
      else s.timer?.kill();
    };
    document.addEventListener("visibilitychange", onVis);
    schedule();
    return () => {
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      s.timer?.kill();
      s.tween?.kill();
    };
  }, [measure, schedule]);

  // ── Hover: pause; leaving resumes after 1s ──
  const onEnter = () => {
    st.current.hovering = true;
    st.current.timer?.kill();
  };
  const onLeave = () => {
    const s = st.current;
    s.hovering = false;
    s.timer?.kill();
    s.timer = gsap.delayedCall(1, schedule);
  };

  // ── Drag / swipe: 1:1 follow, snap to nearest, flick moves one extra ──
  const onPointerDown = (e: React.PointerEvent) => {
    const s = st.current;
    if (e.button !== 0 || !s.step) return;
    s.tween?.kill();
    s.timer?.kill();
    s.drag = { x: e.clientX, pos: s.pos, lastX: e.clientX, lastT: performance.now(), v: 0, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const s = st.current;
    const d = s.drag;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) > 6) {
      d.moved = true;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    if (!d.moved) return;
    const now = performance.now();
    d.v = (e.clientX - d.lastX) / Math.max(1, now - d.lastT); // px per ms
    d.lastX = e.clientX;
    d.lastT = now;
    s.pos = d.pos - dx / s.step;
    if (s.pos >= n + CLONES + 1) { s.pos -= n; d.pos -= n; }
    if (s.pos < CLONES - 1) { s.pos += n; d.pos += n; }
    render();
  };
  const endDrag = () => {
    const s = st.current;
    const d = s.drag;
    s.drag = null;
    if (!d) return;
    if (!d.moved) {
      schedule();
      return;
    }
    // Snap to the nearest card; a flick (> 0.6 px/ms) carries one card further that way.
    const flick = Math.abs(d.v) > 0.6 ? (d.v < 0 ? 1 : -1) : 0;
    goTo(flick ? Math.round(s.pos + flick * 0.6) : Math.round(s.pos));
    // Swallow the click that follows a drag.
    dragJustEnded.current = true;
    requestAnimationFrame(() => (dragJustEnded.current = false));
  };
  const dragJustEnded = useRef(false);

  // ── Click: side card → centre it; centre card → follow its link ──
  const onCardClick = (e: React.MouseEvent, extIndex: number) => {
    if (dragJustEnded.current) {
      e.preventDefault();
      return;
    }
    const s = st.current;
    if (Math.abs(extIndex - s.pos) >= 0.5) {
      e.preventDefault();
      goTo(extIndex);
    }
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      goTo(st.current.pos + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      goTo(st.current.pos - 1);
    }
  };

  return (
    <div
      role="region"
      data-text-static
      aria-roledescription="carousel"
      aria-label={label}
      className="relative"
      onKeyDown={onKey}
    >
      <div
        ref={viewport}
        className="relative cursor-grab touch-pan-y select-none overflow-hidden py-4 active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onMouseEnter={onEnter}
        onMouseLeave={onLeave}
      >
        <div ref={track} className="flex w-max gap-[5vw] will-change-transform md:gap-[4.1vw]">
          {ext.map(({ item, e }) => {
            const clone = e < CLONES || e >= n + CLONES;
            const real = (((e - CLONES) % n) + n) % n;
            const near = Math.abs(e - CLONES) <= 2;
            return (
              <article
                key={`${item.id}-${e}`}
                ref={(el) => {
                  cards.current[e] = el;
                }}
                role="group"
                aria-roledescription="slide"
                aria-label={`${real + 1} of ${n}`}
                aria-hidden={clone || undefined}
                data-center={e === CLONES ? "true" : "false"}
                className="runway-card relative w-[64vw] shrink-0 md:w-[25.3vw]"
                style={e === CLONES ? undefined : ({ "--runway-trim": `${crop * 100}%` } as React.CSSProperties)}
              >
                <Link
                  href={item.href}
                  tabIndex={clone ? -1 : 0}
                  draggable={false}
                  onClick={(ev) => onCardClick(ev, e)}
                  className="block rounded-[1.25rem] focus-visible:outline-offset-4"
                >
                  <div
                    data-runway-frame
                    className="relative aspect-[2/3] overflow-hidden bg-world-surface [clip-path:inset(var(--runway-trim,0%)_0%_round_1.25rem)]"
                  >
                    <Image
                      src={item.image.src}
                      alt={item.image.alt || item.caption}
                      fill
                      draggable={false}
                      sizes="(min-width: 768px) 26vw, 64vw"
                      loading={near ? "eager" : "lazy"}
                      className="runway-img object-cover object-[50%_20%]"
                    />
                  </div>
                  {/* The label sits under the card's visible bottom edge */}
                  <div className="mt-5 translate-y-(--runway-lift) text-center">
                    <p className="font-label text-[0.82rem] uppercase tracking-[0.16em] text-world-text md:text-[0.9rem]">{item.caption}</p>
                    {item.detail && <p className="mt-1 text-[0.72rem] tracking-[0.06em] text-world-muted">{item.detail}</p>}
                  </div>
                </Link>
              </article>
            );
          })}
        </div>
      </div>

      {/* Controls: previous / next at the left and right corners */}
      <div className="mx-auto mt-2 flex w-full max-w-[1440px] items-center justify-between px-5 md:px-10">
        <button type="button" onClick={() => goTo(st.current.pos - 1)} aria-label="Previous piece" className="flex size-14 items-center justify-center rounded-full border border-world-text/70 text-world-text transition-colors duration-500 hover:bg-world-text hover:text-world-bg">
          <span aria-hidden className="text-xl">←</span>
        </button>
        <span className="sr-only" aria-live="polite">
          {active + 1} of {n}
        </span>
        <button type="button" onClick={() => goTo(st.current.pos + 1)} aria-label="Next piece" className="flex size-14 items-center justify-center rounded-full border border-world-text/70 text-world-text transition-colors duration-500 hover:bg-world-text hover:text-world-bg">
          <span aria-hidden className="text-xl">→</span>
        </button>
      </div>
    </div>
  );
}
