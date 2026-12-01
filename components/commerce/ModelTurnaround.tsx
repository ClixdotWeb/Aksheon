"use client";

import Image from "next/image";
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type PointerEvent as ReactPointerEvent, type Ref } from "react";
import { animate, easeInOut, useReducedMotion, type AnimationPlaybackControls } from "framer-motion";
import { POSE_SIZE, poseSrc, POSES, SIZE_KEYS, TURN, type Pose, type SizeKey } from "@/lib/made-to-measure";

export type Turnaround = {
  /** Turn all the way round and land on this size. `again`: even if it is the one shown. */
  turnTo: (size: SizeKey, again?: boolean) => void;
};

// A turn, by angle: 0 front, 1 side, 2 back, 3 the other side, 4 front again.
type View = Pose | "return";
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
function preload(): Promise<unknown> {
  return Promise.all(
    SIZE_KEYS.flatMap((s) =>
      POSES.map((p) => {
        const img = new window.Image();
        img.src = poseSrc(s, p);
        return img.decode().catch(() => undefined);
      }),
    ),
  );
}

/**
 * The model, turning. Choosing a size turns her front, side, back, and she comes round again in the
 * new size: it changes while she faces away. All frames are stacked in one place, each opaque, and
 * the next one fades in over the last, so nothing shifts or shows through. A choice made part way
 * through waits for the turn to end (the latest only). Drag sideways to turn her by hand.
 *
 * Frames are painted straight to the elements: React never re-renders during a turn. Transform and
 * opacity only. Reduced motion: a 200ms crossfade to the new front.
 */
export function ModelTurnaround({
  ref,
  initial,
  onSizeShown,
  label,
  className = "",
}: {
  ref: Ref<Turnaround>;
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
  const next = useRef<{ size: SizeKey; again: boolean } | null>(null);
  const busy = useRef(false);
  const alive = useRef(false);
  const ready = useRef<Promise<unknown> | null>(null);
  const playing = useRef<AnimationPlaybackControls | null>(null);
  const drag = useRef<{ id: number; x: number; from: number; moved: boolean } | null>(null);
  const [held, setHeld] = useState(false);

  useEffect(() => {
    alive.current = true;
    ready.current ??= preload();
    return () => {
      alive.current = false;
      playing.current?.stop();
    };
  }, []);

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
    (from: number, to: number, seconds: number, onUpdate: (v: number) => void) =>
      new Promise<void>((done) => {
        playing.current = animate(from, to, { duration: seconds, ease: "linear", onUpdate, onComplete: done });
      }),
    [],
  );

  const run = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    playing.current?.stop(); // a drag settling
    await ready.current;
    while (next.current && alive.current) {
      const { size, again } = next.current;
      next.current = null;
      const from = shown.current;
      if (size === from && !again) continue;
      if (reduced) {
        const under: Frame = { size: from, view: VIEWS[Math.round(wrap(angle.current)) % FULL] };
        onSizeShown(size);
        await play(0, 1, 0.2, (t) => paint(under, { size, view: "front" }, t, 0));
      } else {
        // Left past the back by hand: back to it first, so the size still changes out of sight.
        let start = angle.current;
        if (start > 2) {
          await play(start, 2, ((start - 2) * STEP) / 1000, (a) => paintAngle(a, from, from));
          start = 2;
        }
        let told = false;
        await play(start, FULL, ((FULL - start) * STEP) / 1000, (a) => {
          paintAngle(a, from, size);
          if (a >= 2.5 && !told) {
            told = true;
            onSizeShown(size);
          }
        });
      }
      shown.current = size;
      angle.current = 0;
      if (alive.current) paintAngle(0, size, size);
    }
    busy.current = false;
  }, [onSizeShown, paint, paintAngle, play, reduced]);

  useImperativeHandle(
    ref,
    () => ({
      turnTo: (size, again = false) => {
        next.current = { size, again };
        void run();
      },
    }),
    [run],
  );

  // ── By hand ──
  const turnByHand = (a: number) => {
    angle.current = wrap(a);
    paintAngle(angle.current, shown.current, shown.current);
  };
  const onPointerDown = (e: ReactPointerEvent) => {
    if (busy.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    playing.current?.stop();
    drag.current = { id: e.pointerId, x: e.clientX, from: angle.current, moved: false };
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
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
    if (busy.current) return;
    const from = angle.current;
    const to = Math.round(from);
    if (from !== to) void play(from, to, (reduced ? 0 : TURN.fade) / 1000, turnByHand);
  };

  return (
    <div
      role="img"
      aria-label={label}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      className={`absolute inset-0 touch-pan-y select-none ${held ? "cursor-grabbing" : "cursor-grab"} ${className}`}
    >
      {/* The edges melt into the panel: no edge to the photograph, even as it narrows */}
      <div ref={stage} data-stage className="absolute inset-0 will-change-transform [mask-composite:intersect] [mask-image:linear-gradient(90deg,transparent,black_14%,black_86%,transparent),linear-gradient(transparent,black_5%,black_98.5%,transparent)]">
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
                className="absolute inset-0"
                style={{ opacity: size === first && view === "front" ? 1 : 0 }}
              >
                <Image
                  src={poseSrc(size, view === "return" ? "side" : view)}
                  alt=""
                  {...POSE_SIZE}
                  unoptimized
                  loading="eager"
                  decoding="sync"
                  draggable={false}
                  className={`pointer-events-none size-full ${view === "return" && TURN.mirrorReturn ? "-scale-x-100" : ""}`}
                />
              </div>
            );
          }),
        )}
      </div>
    </div>
  );
}
