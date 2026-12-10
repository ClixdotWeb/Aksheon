"use client";

import Image from "next/image";
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type PointerEvent as ReactPointerEvent, type Ref } from "react";
import { animate, easeInOut, useReducedMotion, type AnimationPlaybackControls } from "framer-motion";
import { POSE_SIZE, SIZE_KEYS, TURN, type Model, type SizeKey, type View } from "@/lib/made-to-measure";

export type Turnaround = {
  /** Slide across to this size, facing front. `again`: even if it is the one shown. */
  turnTo: (size: SizeKey, again?: boolean) => void;
};

// Changing size: the shown front glides out to one side as the new one glides in from the other.
const SLIDE = { ms: 950, distance: 0.42, scale: 0.05, ease: [0.76, 0, 0.24, 1] as const };
const TAP_STEP = 0.5; // seconds for one tap to bring her round to the next view
// Moves at once and lands softly, so a tap is answered straight away.
const TAP_EASE = [0.3, 0, 0.2, 1] as const;
/** spin: `steps` views on, one per tap (taps made during a turn add to it). */
type Job = { kind: "size"; size: SizeKey; again: boolean } | { kind: "spin"; steps: number };

// A turn, by angle: 0 front, 1 side, 2 back, 3 the other side, 4 front again.
const VIEWS: View[] = ["front", "side", "back", "return"];
const FULL = 4;
const STEP = TURN.fade + TURN.hold;
const DRAG_SLOP = 6;
const DRAG_STEP = 70; // px of drag from one view to the next

type Frame = { size: SizeKey; view: View };
const keyOf = ({ size, view }: Frame) => `${size}-${view}`;
const wrap = (angle: number) => ((angle % FULL) + FULL) % FULL;
const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** Every photograph, once: the turn waits for these, so no frame is ever missing. */
function preload(model: Model): Promise<unknown> {
  return Promise.all(
    SIZE_KEYS.flatMap((s) =>
      VIEWS.map((v) => {
        const img = new window.Image();
        img.src = model.src(s, v);
        return img.decode().catch(() => undefined);
      }),
    ),
  );
}

/**
 * The model (hers or his, `model`). Choosing a size shows only her front: the one shown glides out to one side as the new
 * size glides in from the other (larger sizes arrive from the right). Each tap turns her on by one
 * view, front, side, back, other side, front, so the side and back are there when asked for. Drag sideways to
 * turn her by hand. A choice made part way through waits for the motion to end (the latest only).
 *
 * Frames are painted straight to the elements: React never re-renders during a turn. Transform and
 * opacity only. Reduced motion: a 200ms crossfade to the new front.
 */
export function ModelTurnaround({
  ref,
  model,
  initial,
  onSizeShown,
  label,
  className = "",
}: {
  ref: Ref<Turnaround>;
  model: Model;
  initial: SizeKey;
  /** The body has just become this size (half way through the turn). */
  onSizeShown: (size: SizeKey) => void;
  label: string;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const [first] = useState(initial);
  const stage = useRef<HTMLDivElement>(null);
  const frames = useRef(new Map<string, HTMLElement>());
  const lit = useRef<string[]>([keyOf({ size: initial, view: "front" })]);
  const shown = useRef(initial);
  const angle = useRef(0);
  const next = useRef<Job | null>(null);
  const busy = useRef(false);
  const alive = useRef(false);
  const ready = useRef<Promise<unknown> | null>(null);
  const playing = useRef<AnimationPlaybackControls | null>(null);
  const drag = useRef<{ id: number; x: number; from: number; moved: boolean; tapOnly?: boolean } | null>(null);
  const [held, setHeld] = useState(false);

  useEffect(() => {
    alive.current = true;
    ready.current ??= preload(model);
    return () => {
      alive.current = false;
      playing.current?.stop();
    };
  }, [model]);

  /** `over` at t over `under`; every other frame hidden. */
  const paint = useCallback((under: Frame, over: Frame, t: number, squeeze = TURN.squeeze) => {
    // Stopping an animation paints once more, and on closing the stage has already gone.
    if (!stage.current) return;
    const [a, b] = [keyOf(under), keyOf(over)];
    for (const k of lit.current) if (k !== a && k !== b) frames.current.get(k)!.style.opacity = "0";
    const lower = frames.current.get(a)!;
    const upper = frames.current.get(b)!;
    lower.style.opacity = "1";
    lower.style.zIndex = "1";
    if (a !== b) {
      upper.style.opacity = String(t);
      upper.style.zIndex = "2";
    }
    lit.current = [a, b];
    stage.current.style.transform = `scaleX(${1 - squeeze * Math.sin(Math.PI * t)})`;
  }, []);

  const paintAngle = useCallback(
    (a: number, from: SizeKey, to: SizeKey) => {
      const step = Math.min(FULL - 1, Math.floor(a));
      const t = easeInOut(clamp(((a - step) * STEP - TURN.hold / 2) / TURN.fade));
      const at = (i: number): Frame => ({ size: i > 2 ? to : from, view: VIEWS[i % FULL] });
      paint(at(step), at(step + 1), t);
    },
    [paint],
  );

  const play = useCallback(
    (from: number, to: number, seconds: number, onUpdate: (v: number) => void, ease: "linear" | readonly number[] = "linear") =>
      new Promise<void>((done) => {
        playing.current = animate(from, to, { duration: seconds, ease: ease as never, onUpdate, onComplete: done });
      }),
    [],
  );

  /** Front to front: `out` leaves towards -dir, `into` arrives from +dir, at progress p. */
  const paintSlide = useCallback((out: Frame, into: Frame, p: number, dir: 1 | -1) => {
    if (!stage.current) return;
    const [a, b] = [keyOf(out), keyOf(into)];
    for (const k of lit.current) if (k !== a && k !== b) frames.current.get(k)!.style.opacity = "0";
    const leaving = frames.current.get(a)!;
    const coming = frames.current.get(b)!;
    const d = SLIDE.distance * 100;
    leaving.style.zIndex = "1";
    leaving.style.opacity = String(1 - clamp(p * 1.5));
    leaving.style.transform = `translate3d(${-dir * d * p}%,0,0) scale(${1 - SLIDE.scale * p})`;
    coming.style.zIndex = "2";
    coming.style.opacity = String(clamp((p - 0.2) * 1.6));
    coming.style.transform = `translate3d(${dir * d * (1 - p)}%,0,0) scale(${1 - SLIDE.scale * (1 - p)})`;
    lit.current = [a, b];
    stage.current.style.transform = "";
  }, []);

  const settle = useCallback((keys: string[]) => {
    for (const k of keys) {
      const el = frames.current.get(k);
      if (el) el.style.transform = "";
    }
  }, []);

  const run = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    playing.current?.stop(); // a drag settling
    await ready.current;
    while (next.current && alive.current) {
      const job = next.current;
      next.current = null;
      const from = shown.current;

      // Tapped: she turns on to the next view, one per tap.
      if (job.kind === "spin") {
        const start = angle.current;
        const end = Math.floor(start) + job.steps;
        if (reduced) {
          const under: Frame = { size: from, view: VIEWS[Math.round(wrap(start)) % FULL] };
          await play(0, 1, 0.2, (t) => paint(under, { size: from, view: VIEWS[end % FULL] }, t, 0));
        } else {
          await play(start, end, (end - start) * TAP_STEP, (a) => paintAngle(wrap(a), from, from), TAP_EASE);
        }
        angle.current = wrap(end);
        if (alive.current) paintAngle(angle.current, from, from);
        continue;
      }

      const { size, again } = job;
      if (size === from && !again && angle.current === 0) continue;
      if (reduced) {
        const under: Frame = { size: from, view: VIEWS[Math.round(wrap(angle.current)) % FULL] };
        onSizeShown(size);
        await play(0, 1, 0.2, (t) => paint(under, { size, view: "front" }, t, 0));
      } else {
        // Turned by hand: she slides out of whatever view she was left in.
        const out: Frame = { size: from, view: VIEWS[Math.round(wrap(angle.current)) % FULL] };
        const into: Frame = { size, view: "front" };
        const i = SIZE_KEYS.indexOf(from);
        const j = SIZE_KEYS.indexOf(size);
        const dir: 1 | -1 = j >= i ? 1 : -1;
        if (keyOf(out) === keyOf(into)) {
          onSizeShown(size);
        } else {
          let told = false;
          await play(
            0,
            1,
            SLIDE.ms / 1000,
            (p) => {
              paintSlide(out, into, p, dir);
              if (p >= 0.5 && !told) {
                told = true;
                onSizeShown(size);
              }
            },
            SLIDE.ease,
          );
          settle([keyOf(out), keyOf(into)]);
        }
      }
      shown.current = size;
      angle.current = 0;
      if (alive.current) paintAngle(0, size, size);
    }
    busy.current = false;
  }, [onSizeShown, paint, paintAngle, paintSlide, play, reduced, settle]);

  useImperativeHandle(
    ref,
    () => ({
      turnTo: (size, again = false) => {
        next.current = { kind: "size", size, again };
        void run();
      },
    }),
    [run],
  );

  // A tap mid-turn is kept, not lost: she goes on round once this turn ends. A size chosen wins.
  const spin = () => {
    const queued = next.current;
    if (queued?.kind === "size") return;
    next.current = { kind: "spin", steps: Math.min(FULL - 1, (queued?.steps ?? 0) + 1) };
    void run();
  };

  // ── By hand ──
  const turnByHand = (a: number) => {
    angle.current = wrap(a);
    paintAngle(angle.current, shown.current, shown.current);
  };
  const onPointerDown = (e: ReactPointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    // While she turns, only a tap counts (it queues the next view); she is not dragged.
    if (busy.current) {
      drag.current = { id: e.pointerId, x: e.clientX, from: angle.current, moved: false, tapOnly: true };
      return;
    }
    playing.current?.stop();
    drag.current = { id: e.pointerId, x: e.clientX, from: angle.current, moved: false };
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId || d.tapOnly) return;
    // A size was chosen mid-drag: the turn takes over.
    if (busy.current) {
      drag.current = null;
      setHeld(false);
      return;
    }
    if (!d.moved) {
      if (Math.abs(e.clientX - d.x) < DRAG_SLOP) return;
      d.moved = true;
      d.x = e.clientX;
      e.currentTarget.setPointerCapture(e.pointerId);
      setHeld(true);
    }
    turnByHand(d.from + (e.clientX - d.x) / DRAG_STEP);
  };
  const onPointerEnd = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    setHeld(false);
    if (!d.moved) return spin(); // a tap: she turns on to the next view
    if (busy.current) return;
    const from = angle.current;
    const to = Math.round(from);
    if (from !== to) void play(from, to, (reduced ? 0 : TURN.fade) / 1000, turnByHand);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`${label}. Select to turn ${model.pronoun} to the next view.`}
      onKeyDown={(e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        spin();
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      className={`absolute inset-0 touch-pan-y select-none outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-house-gold-deep ${held ? "cursor-grabbing" : "cursor-pointer"} ${className}`}
    >
      {/* The edges melt into the panel: no edge to the photograph, even as it narrows or slides */}
      <div ref={stage} data-stage className="absolute inset-0 overflow-hidden will-change-transform [mask-image:linear-gradient(transparent,black_5%,black_98.5%,transparent)]">
        {SIZE_KEYS.flatMap((size) =>
          VIEWS.map((view) => {
            const key = keyOf({ size, view });
            return (
              <div
                key={key}
                data-frame={key}
                ref={(el) => {
                  if (el) frames.current.set(key, el);
                  else frames.current.delete(key);
                }}
                className="absolute inset-0 will-change-transform [mask-image:linear-gradient(90deg,transparent,black_14%,black_86%,transparent)]"
                style={{ opacity: size === first && view === "front" ? 1 : 0 }}
              >
                <Image
                  src={model.src(size, view)}
                  alt=""
                  {...POSE_SIZE}
                  unoptimized
                  loading="eager"
                  decoding="sync"
                  draggable={false}
                  className={`pointer-events-none size-full ${view === "return" && model.mirrorReturn ? "-scale-x-100" : ""}`}
                />
              </div>
            );
          }),
        )}
      </div>
    </div>
  );
}
