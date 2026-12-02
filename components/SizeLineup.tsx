"use client";

import Image from "next/image";
import { useRef, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { ModelStage, useLoadGate } from "@/components/commerce/model-stage/ModelStage";
import { DRAG_SLOP, FLICK, LINEUP_MOTION as MOTION, TURN } from "@/components/commerce/model-stage/motion";

const SPACING = 30; // % of the stage between two models' centres

const track = (index: number, dragged = 0, spacing = SPACING) => `translate3d(calc(${-index * spacing}% + ${dragged}px), 0, 0)`;

/**
 * A scene the line stands in (the Red Banarasi Silk Saree): a backdrop that never moves, and a line
 * of one size's poses (side, front, back) instead of one model per size.
 */
export type LineupScene = {
  /** A backdrop fixed behind the line, if any; without one the line stands on the page, as the Luxe Linen Set does. */
  backdrop?: string;
  /** Each pose's photographs, one per size in order (all cutouts on one canvas). */
  layers: Record<string, string[]>;
  /** The size shown: which of each pose's photographs is solid. */
  layer: number;
  /** The width / height of the cutouts' canvas, e.g. "616 / 1200". */
  aspect: string;
  /** % of the stage between two poses' centres, for wider cutouts (default 30, as the sizes). */
  spacing?: number;
  /** A pose's name, for its button ("Side view"). */
  name: (pose: string) => string;
  /** A pose's alt text in the size shown. */
  alt: (pose: string, layer: number) => string;
};

/**
 * Every size's model, side by side on one floor line. The chosen one stands in the centre, solid
 * and a little larger; the rest wait either side as ghosts. Choosing another size slides the whole
 * line until that model is in the centre. One translateX moves the line and each model changes
 * state with it, as CSS transitions, so a second choice part way carries on from where things are.
 *
 * Choose by the size buttons, a click on a ghost, the arrow keys (stage focused) or a swipe.
 * Reduced motion: no slide, a short crossfade. Transform, opacity and filter only.
 *
 * With a `scene`, the line stands in a fixed backdrop and holds one size's poses: the pose chosen
 * stands in the centre, the others beside her, and a drag (mouse too), a click on one beside her or
 * the arrow keys bring another to the centre, exactly as sizes move alone. Another size changes
 * every pose in place, a crossfade from the centre outward.
 *
 * It stands on the shared ModelStage (keys, focus, loading gate, motion values).
 */
export function SizeLineup({
  images,
  sizes,
  selectedSize,
  onSelect,
  label,
  scene,
}: {
  images: Record<string, string>;
  sizes: string[];
  selectedSize: string;
  onSelect: (size: string) => void;
  /** What the models wear, for the stage's name and the photographs' alt text. */
  label: string;
  scene?: LineupScene;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; from: number; dx: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  // Every photograph is in: show the stage (ready); and only then let changes move (live).
  const { arrived, ready, live } = useLoadGate(sizes.length);

  const index = Math.max(0, sizes.indexOf(selectedSize));
  const spacing = scene?.spacing ?? SPACING;

  const step = (by: number) => {
    const to = Math.min(sizes.length - 1, Math.max(0, index + by));
    if (to !== index) onSelect(sizes[to]);
  };

  // ── Swipe: the line follows the finger, then settles on the nearest model ──
  const onPointerDown = (e: ReactPointerEvent) => {
    suppressClick.current = false;
    if ((e.pointerType === "mouse" && !scene) || !ready) return;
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
      d.from = new DOMMatrixReadOnly(getComputedStyle(el).transform).m41 + (index * spacing * el.offsetWidth) / 100;
      el.style.transition = "none";
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    d.dx = e.clientX - d.x;
    el.style.transform = track(index, d.from + d.dx, spacing);
  };
  const onPointerEnd = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.moved) return;
    suppressClick.current = true;
    const el = line.current!;
    const gap = (el.offsetWidth * spacing) / 100;
    let by = Math.round(-(d.from + d.dx) / gap);
    if (by === 0 && Math.abs(d.dx) > FLICK) by = d.dx < 0 ? 1 : -1;
    const to = Math.min(sizes.length - 1, Math.max(0, index + by));
    el.style.transition = ""; // back to the class's own
    el.style.transform = track(to, 0, spacing);
    if (to !== index) onSelect(sizes[to]);
  };

  const moves = live ? "" : "!transition-none";

  return (
    <ModelStage
      ref={stage}
      label={scene ? `${label}, pose by pose. Drag, select a pose beside her, or use the left and right arrow keys, to see her from every side.` : `${label}, size by size. Use the left and right arrow keys to change size.`}
      onStep={step}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      className={
        scene?.backdrop
          ? "relative isolate h-[60svh] min-h-[22rem] w-full touch-pan-y select-none overflow-hidden rounded-[1.25rem] bg-house-black outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-house-gold-light/70 lg:h-[75svh]"
          : "relative isolate h-[60svh] min-h-[22rem] w-full touch-pan-y select-none overflow-hidden outline-none [mask-image:linear-gradient(90deg,transparent_2%,black_16%,black_84%,transparent_98%)] focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-world-text/50 lg:h-[75svh]"
      }
    >
      {scene?.backdrop && (
        // The scene: fixed, it never moves with the line; it fades in once the models are in.
        <div aria-hidden className={`absolute inset-0 transition-opacity duration-1000 ease-world ${ready ? "opacity-100" : "opacity-0"}`}>
          <Image src={scene.backdrop} alt="" fill loading="eager" fetchPriority="high" sizes="(min-width: 1024px) 56vw, 100vw" quality={90} className="pointer-events-none object-cover object-[50%_55%]" />
        </div>
      )}
      <Edges faded={Boolean(scene?.backdrop)}>
      <div
        ref={line}
        data-lineup
        className={`absolute inset-0 will-change-transform [transition:transform_var(--lineup-motion)] motion-reduce:[transition:none] ${moves} ${ready ? "" : "invisible"}`}
        style={{ transform: track(index, 0, spacing), ["--lineup-motion" as string]: MOTION }}
      >
        {sizes.map((s, i) => {
          const on = i === index;
          const state: CSSProperties = {
            left: `${50 + i * spacing}%`,
            transform: `translateX(-50%) scale(${on ? 1.12 : 0.92})`,
            opacity: on ? 1 : 0.36,
            // An identity filter rather than "none": the two ends then blend without a step.
            filter: on ? "grayscale(0) brightness(1)" : "grayscale(0.4) brightness(1)",
            zIndex: on ? sizes.length + 1 : sizes.length - Math.abs(i - index),
          };
          if (scene) state.aspectRatio = scene.aspect;
          const layers = scene?.layers[s];
          return (
            <button
              key={s}
              type="button"
              tabIndex={-1}
              data-size={s}
              data-on={on}
              aria-label={scene ? scene.name(s) : `Size ${s}`}
              aria-pressed={on}
              onClick={() => {
                if (suppressClick.current) suppressClick.current = false;
                else if (!on) onSelect(s);
              }}
              className={`absolute bottom-[3%] ${scene ? "" : "aspect-[528/1344] "}h-[84%] origin-bottom outline-none will-change-[transform,opacity,filter] [transition:transform_var(--lineup-motion),opacity_var(--lineup-motion),filter_var(--lineup-motion)] motion-reduce:[transition:opacity_200ms] ${moves} ${
                on ? (scene ? "cursor-grab" : "cursor-default") : "cursor-pointer"
              }`}
              style={state}
            >
              {scene && layers ? (
                <>
                  {/* Her shadow on the floor, in a scene */}
                  {scene.backdrop && <span aria-hidden className="absolute -bottom-[1.5%] left-1/2 h-[4%] w-[70%] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--house-black)_70%,transparent),transparent)]" />}
                  {layers.map((src, v) => (
                    <Image
                      key={src}
                      src={src}
                      alt={on && v === scene.layer ? scene.alt(s, v) : ""}
                      fill
                      loading="eager"
                      quality={90}
                      sizes="(min-width: 1024px) 24rem, 18rem"
                      draggable={false}
                      onLoad={v === 0 ? () => arrived(s) : undefined}
                      onError={v === 0 ? () => arrived(s) : undefined}
                      // Another size: a crossfade, the centre first and each pose outward a beat later.
                      style={{ transitionDelay: `${Math.abs(i - index) * TURN.wave}ms` }}
                      className={`pointer-events-none object-contain object-bottom transition-opacity duration-[650ms] ease-world motion-reduce:duration-200 ${v === scene.layer ? "opacity-100" : "opacity-0"}`}
                    />
                  ))}
                </>
              ) : (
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
              )}
            </button>
          );
        })}
      </div>
      </Edges>

      {/* Until every model is in */}
      {!ready && <div aria-hidden className="absolute bottom-[3%] left-1/2 h-[90%] w-[22%] -translate-x-1/2 rounded-full bg-world-text/[0.05] motion-safe:animate-pulse" />}
    </ModelStage>
  );
}

/**
 * In a scene, the line's two ends fade out before the stage's edge, on a layer that stays still while
 * the line slides beneath it (a mask on the line itself would slide with it). Alone, the line is as it was.
 */
function Edges({ faded, children }: { faded: boolean; children: React.ReactNode }) {
  if (!faded) return children;
  return <div className="absolute inset-0 [mask-image:linear-gradient(90deg,transparent_1%,black_15%,black_85%,transparent_99%)]">{children}</div>;
}
