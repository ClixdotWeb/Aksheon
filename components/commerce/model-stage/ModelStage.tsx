"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEventHandler, type ReactNode, type Ref } from "react";

/**
 * The stage every model-by-size gallery stands on: one focusable frame that steps with the left and
 * right arrow keys, takes the scene's own pointer handling, and (when given) announces what it shows.
 * The scene inside is the lineup (SizeLineup): the Luxe Linen Set on its own, the Red Banarasi
 * Silk Saree, in its scene, with views (SizeLineup with a scene).
 */
export function ModelStage({
  ref,
  label,
  onStep,
  live,
  className,
  style,
  children,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onPointerLeave,
}: {
  ref?: Ref<HTMLDivElement>;
  label: string;
  /** An arrow key: -1 back, 1 on. */
  onStep: (by: 1 | -1) => void;
  /** Said politely to screen readers whenever it changes. */
  live?: string;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
  onPointerDown?: PointerEventHandler<HTMLDivElement>;
  onPointerMove?: PointerEventHandler<HTMLDivElement>;
  onPointerUp?: PointerEventHandler<HTMLDivElement>;
  onPointerCancel?: PointerEventHandler<HTMLDivElement>;
  onPointerLeave?: PointerEventHandler<HTMLDivElement>;
}) {
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    onStep(e.key === "ArrowRight" ? 1 : -1);
  };

  return (
    <div
      ref={ref}
      role="group"
      tabIndex={0}
      aria-label={label}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onPointerLeave={onPointerLeave}
      className={className}
      style={style}
    >
      {children}
      {live !== undefined && (
        <p aria-live="polite" className="sr-only">
          {live}
        </p>
      )}
    </div>
  );
}

/**
 * Holds a stage back until its photographs are in, so nothing moves half drawn: `arrived` each one
 * (loaded or failed), `ready` once all `count` have (or after `timeout`, never left waiting on one
 * slow photograph), and `live` two frames later, so the first paint is still and only changes move.
 */
export function useLoadGate(count: number, timeout = 8000) {
  const loaded = useRef(new Set<string>());
  const [ready, setReady] = useState(false);
  const [live, setLive] = useState(false);

  const arrived = (key: string) => {
    loaded.current.add(key);
    if (loaded.current.size >= count) setReady(true);
  };

  useEffect(() => {
    const t = setTimeout(() => setReady(true), timeout);
    return () => clearTimeout(t);
  }, [timeout]);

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

  return { arrived, ready, live };
}
