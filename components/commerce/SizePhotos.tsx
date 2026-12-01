"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { Product } from "@/lib/types";

/** What each of a size's photographs shows, in the order they are kept (Product.imagesBySize). */
export const PHOTO_VIEWS = ["side", "front", "back"] as const;
const SWIPE = 40; // px

export const photoAlt = (product: Product, size: string, view: number) => `${product.name} in size ${size}, ${PHOTO_VIEWS[view] ?? `photograph ${view + 1}`} view`;

/** The sizes that have photographs and can be had, in the order they are sold. */
export const photographedSizes = (product: Product) => product.variants.flatMap((v) => (v.size && v.available && product.imagesBySize?.[v.size] ? [v.size] : []));

/** The size a piece with photographs per size opens on. */
export function firstSize(product: Product): string {
  const sizes = photographedSizes(product);
  return product.defaultSize && sizes.includes(product.defaultSize) ? product.defaultSize : sizes[0];
}

/**
 * One photograph, out of every size and view, filling its box. Changing either crossfades: the new
 * one fades in over the last, which stays solid beneath, so the box is never bare. All are fetched
 * once the box comes near the screen, so a change is immediate. Opacity only; nothing moves.
 */
export function SizePhoto({ product, size, view, only, alt, eager = false }: { product: Product; size: string; view: number; /** A box that never leaves this view. */ only?: number; alt?: string; eager?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const now = `${size}|${view}`;
  const [pair, setPair] = useState({ now, last: now });
  if (pair.now !== now) setPair({ now, last: pair.now });

  useEffect(() => {
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        setNear(true);
        io.disconnect();
      },
      { rootMargin: "300px" },
    );
    io.observe(box.current!);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={box} className="absolute inset-0 isolate">
      {photographedSizes(product).flatMap((s) =>
        product.imagesBySize![s].map((src, v) => {
          const key = `${s}|${v}`;
          const on = key === now;
          if (only !== undefined ? v !== only : false) return null;
          if (!near && !on && key !== pair.last) return null;
          return (
            <Image
              key={key}
              data-photo={key}
              src={src}
              alt={on ? (alt ?? photoAlt(product, s, v)) : ""}
              aria-hidden={!on}
              fill
              unoptimized
              loading={near || eager ? "eager" : "lazy"}
              draggable={false}
              className={`object-cover object-top ${on ? "z-[2] opacity-100 transition-opacity duration-300" : key === pair.last ? "z-[1] opacity-100" : "opacity-0"}`}
            />
          );
        }),
      )}
    </div>
  );
}

const ARROW = "absolute top-1/2 z-10 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-house-black/55 text-house-ivory transition-opacity duration-300 hover:bg-house-black/80 focus-visible:opacity-100";

/**
 * A size's photographs, one at a time: arrows (on hover, where there is a mouse), dots, or a swipe.
 */
export function SizeCarousel({ product, size, view, onView, eager }: { product: Product; size: string; view: number; onView: (view: number) => void; eager?: boolean }) {
  const start = useRef<{ id: number; x: number } | null>(null);
  const count = product.imagesBySize![size].length;
  const go = (by: number) => onView((view + by + count) % count);

  const onDown = (e: ReactPointerEvent) => {
    if (e.pointerType !== "mouse") start.current = { id: e.pointerId, x: e.clientX };
  };
  const onUp = (e: ReactPointerEvent) => {
    const s = start.current;
    start.current = null;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x;
    if (Math.abs(dx) < SWIPE) return;
    go(dx < 0 ? 1 : -1);
  };

  return (
    <div
      role="group"
      aria-roledescription="carousel"
      aria-label={`${product.name}, size ${size}, ${PHOTO_VIEWS[view]} view`}
      onPointerDown={onDown}
      onPointerUp={onUp}
      onPointerCancel={() => (start.current = null)}
      className="group/carousel absolute inset-0 touch-pan-y select-none"
    >
      <SizePhoto product={product} size={size} view={view} eager={eager} />
      {([["Previous", -1, "left-2.5"], ["Next", 1, "right-2.5"]] as const).map(([name, by, side]) => (
        <button key={name} type="button" aria-label={`${name} photograph`} onClick={() => go(by)} className={`${ARROW} ${side} opacity-0 group-hover/carousel:opacity-100 [@media(hover:none)]:hidden`}>
          <svg aria-hidden viewBox="0 0 24 24" className={`size-4 ${by < 0 ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.4">
            <path d="m9 5 7 7-7 7" />
          </svg>
        </button>
      ))}
      <div className="absolute inset-x-0 bottom-1.5 z-10 flex justify-center">
        {Array.from({ length: count }, (_, i) => (
          <button key={i} type="button" aria-label={`Show the ${PHOTO_VIEWS[i]} view`} aria-current={i === view} onClick={() => onView(i)} className="flex size-6 items-center justify-center">
            <span className={`size-[7px] rounded-full border border-house-ivory/90 transition-colors duration-300 ${i === view ? "bg-house-ivory" : "bg-house-black/30"}`} />
          </button>
        ))}
      </div>
    </div>
  );
}
