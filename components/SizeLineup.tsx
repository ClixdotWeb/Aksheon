"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";

const SPACING = 30; // % of the stage between two models' centres
const MOTION = "700ms cubic-bezier(0.22, 1, 0.36, 1)";
const DRAG_SLOP = 6; // px before a touch becomes a drag
const FLICK = 40; // px of drag that is always worth one step

const track = (index: number, dragged = 0) => `translate3d(calc(${-index * SPACING}% + ${dragged}px), 0, 0)`;

/**
 * Every size's model, side by side on one floor line. The chosen one stands in the centre, solid
 * and a little larger; the rest wait either side as ghosts. Choosing another size slides the whole
 * line until that model is in the centre. One translateX moves the line and each model changes
 * state with it, as CSS transitions, so a second choice part way carries on from where things are.
 *
 * Choose by the size buttons, a click on a ghost, the arrow keys (stage focused) or a swipe.
 * Reduced motion: no slide, a short crossfade. Transform, opacity and filter only.
 */
export function SizeLineup({
  images,
  sizes,
  selectedSize,
  onSelect,
  label,
}: {
  images: Record<string, string>;
  sizes: string[];
  selectedSize: string;
  onSelect: (size: string) => void;
  /** What the models wear, for the stage's name and the photographs' alt text. */
  label: string;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; from: number; dx: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const loaded = useRef(new Set<string>());
  const [ready, setReady] = useState(false); // every photograph is in: show the stage
  const [live, setLive] = useState(false); // … and only then let changes move

  const index = Math.max(0, sizes.indexOf(selectedSize));

  const arrived = (size: string) => {
    loaded.current.add(size);
    if (loaded.current.size >= sizes.length) setReady(true);
  };

  useEffect(() => {
    // Never leave the skeleton up over one slow photograph.
    const t = setTimeout(() => setReady(true), 8000);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!ready) return;
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setLive(true));
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [ready]);

  const step = (by: number) => {
    const to = Math.min(sizes.length - 1, Math.max(0, index + by));
    if (to !== index) onSelect(sizes[to]);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    step(e.key === "ArrowRight" ? 1 : -1);
  };

  // ── Swipe: the line follows the finger, then settles on the nearest model ──
  const onPointerDown = (e: ReactPointerEvent) => {
    suppressClick.current = false;
    if (e.pointerType === "mouse" || !ready) return;
    drag.current = { id: e.pointerId, x: e.clientX, from: 0, dx: 0, moved: false };
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const el = line.current!;
    if (!d.moved) {
      if (Math.abs(e.clientX - d.x) < DRAG_SLOP) return;
      d.moved = true;
      d.x = e.clientX;
      // Pick the line up wherever it is, even part way through a slide.
      d.from = new DOMMatrixReadOnly(getComputedStyle(el).transform).m41 + (index * SPACING * el.offsetWidth) / 100;
      el.style.transition = "none";
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    d.dx = e.clientX - d.x;
    el.style.transform = track(index, d.from + d.dx);
  };
  const onPointerEnd = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.moved) return;
    suppressClick.current = true;
    const el = line.current!;
    const gap = (el.offsetWidth * SPACING) / 100;
    let by = Math.round(-(d.from + d.dx) / gap);
    if (by === 0 && Math.abs(d.dx) > FLICK) by = d.dx < 0 ? 1 : -1;
    const to = Math.min(sizes.length - 1, Math.max(0, index + by));
    el.style.transition = ""; // back to the class's own
    el.style.transform = track(to);
    if (to !== index) onSelect(sizes[to]);
  };

  const moves = live ? "" : "!transition-none";

  return (
    <div
      ref={stage}
      role="group"
      tabIndex={0}
      aria-label={`${label}, size by size. Use the left and right arrow keys to change size.`}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      className="relative isolate h-[60svh] min-h-[22rem] w-full touch-pan-y select-none overflow-hidden outline-none [mask-image:linear-gradient(90deg,transparent_2%,black_16%,black_84%,transparent_98%)] focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-world-text/50 lg:h-[75svh]"
    >
      <div
        ref={line}
        data-lineup
        className={`absolute inset-0 will-change-transform [transition:transform_var(--lineup-motion)] motion-reduce:[transition:none] ${moves} ${ready ? "" : "invisible"}`}
        style={{ transform: track(index), ["--lineup-motion" as string]: MOTION }}
      >
        {sizes.map((s, i) => {
          const on = i === index;
          const state: CSSProperties = {
            left: `${50 + i * SPACING}%`,
            transform: `translateX(-50%) scale(${on ? 1.12 : 0.92})`,
            opacity: on ? 1 : 0.36,
            // An identity filter rather than "none": the two ends then blend without a step.
            filter: on ? "grayscale(0) brightness(1)" : "grayscale(0.4) brightness(1)",
            zIndex: on ? sizes.length + 1 : sizes.length - Math.abs(i - index),
          };
          return (
            <button
              key={s}
              type="button"
              tabIndex={-1}
              data-size={s}
              data-on={on}
              aria-label={`Size ${s}`}
              aria-pressed={on}
              onClick={() => {
                if (suppressClick.current) suppressClick.current = false;
                else if (!on) onSelect(s);
              }}
              className={`absolute bottom-[3%] aspect-[528/1344] h-[84%] origin-bottom outline-none will-change-[transform,opacity,filter] [transition:transform_var(--lineup-motion),opacity_var(--lineup-motion),filter_var(--lineup-motion)] motion-reduce:[transition:opacity_200ms] ${moves} ${on ? "cursor-default" : "cursor-pointer"}`}
              style={state}
            >
              <Image
                src={images[s]}
                alt={on ? `${label}, worn by a model in size ${s}` : ""}
                fill
                loading="eager"
                sizes="(min-width: 1024px) 18rem, 14rem"
                draggable={false}
                onLoad={() => arrived(s)}
                onError={() => arrived(s)}
                className="pointer-events-none object-contain object-bottom"
              />
            </button>
          );
        })}
      </div>

      {/* Until every model is in */}
      {!ready && <div aria-hidden className="absolute bottom-[3%] left-1/2 h-[90%] w-[22%] -translate-x-1/2 rounded-full bg-world-text/[0.05] motion-safe:animate-pulse" />}
    </div>
  );
}
