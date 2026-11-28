"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { LookbookProduct } from "@/lib/seed/fit-lookbook";
import { formatINR } from "@/lib/format";

type Intro = { eyebrow: string; title: string; line: string };
type Page = { kind: "intro" } | ({ kind: "look" } & LookbookProduct);
/** What a section's own header needs to drive the strip with its own arrows. */
export type LookbookNav = { prev: () => void; next: () => void; atStart: boolean; atEnd: boolean };

/**
 * A "folded lookbook": one strip of paper folded like an accordion (alternate pages turned
 * ±θ about their centres, spaced by w·cos θ so neighbours meet at each crease), mounted on a
 * gallery wall. It opens on a blank page of words, centred on the screen; the arrows (or a
 * swipe) glide the strip one page at a time, the chosen page always brought to the centre.
 *
 * Transform-only motion (a CSS transition on the track). Reduced motion: it moves instantly.
 */
export function FoldedLookbookCarousel({
  products,
  intro,
  title,
  caption,
  label = "New drops lookbook",
  header,
  labelledBy,
  className = "",
  start = 0,
}: {
  /** The page centred when the strip first appears. */
  start?: number;
  products: LookbookProduct[];
  /** The section's own heading and arrows, in place of the title and the strip's edge arrows. */
  header?: (nav: LookbookNav) => ReactNode;
  labelledBy?: string;
  className?: string;
  /** A blank opening page carrying only words. */
  intro?: Intro;
  title?: string;
  caption?: string;
  label?: string;
}) {
  const pages = useMemo<Page[]>(
    () => [...(intro ? [{ kind: "intro" as const }] : []), ...products.map((p) => ({ kind: "look" as const, ...p }))],
    [intro, products],
  );
  const last = pages.length - 1;

  const viewport = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(() => Math.max(0, Math.min(pages.length - 1, start)));
  const placed = useRef(false);

  // Bring page `index` to the centre of the screen.
  const place = useCallback((i: number) => {
    const el = track.current;
    const vp = viewport.current;
    const page = el?.children[i] as HTMLElement | undefined;
    if (!el || !vp || !page) return;
    const x = vp.clientWidth / 2 - (page.offsetLeft + page.offsetWidth / 2);
    el.style.transform = `translate3d(${x}px,0,0)`;
  }, []);

  useEffect(() => {
    const el = track.current;
    // The first placement is instant (no glide in from the edge); every turn after glides.
    if (!placed.current && el) {
      placed.current = true;
      el.style.transition = "none";
      place(index);
      void el.offsetWidth;
      el.style.transition = "";
      return;
    }
    place(index);
  }, [index, place]);

  useEffect(() => {
    const onResize = () => {
      const el = track.current;
      if (!el) return;
      // Re-centre without gliding.
      el.style.transition = "none";
      place(index);
      void el.offsetWidth;
      el.style.transition = "";
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [index, place]);

  const go = (i: number) => setIndex(Math.max(0, Math.min(last, i)));

  // A horizontal swipe on touch screens turns one page.
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") swipe.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s) return;
    const dx = e.clientX - s.x;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.clientY - s.y)) go(index + (dx < 0 ? 1 : -1));
  };

  const arrow =
    "pointer-events-auto flex size-12 items-center justify-center rounded-full border border-world-text bg-world-bg text-xl md:size-14 text-world-text transition-[transform,background-color,color,opacity] duration-300 [transition-timing-function:cubic-bezier(0.34,1.56,0.64,1)] hover:-translate-y-0.5 hover:bg-world-text hover:text-world-bg active:scale-95 disabled:pointer-events-none disabled:opacity-25";

  return (
    <section
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      aria-roledescription="carousel"
      data-text-static
      className={`lookbook-wall ${className}`}
    >
      {header
        ? header({ prev: () => go(index - 1), next: () => go(index + 1), atStart: index === 0, atEnd: index === last })
        : title && <h2 className="heading-caps text-center text-[clamp(1.9rem,3.4vw,3rem)] leading-none text-world-text">{title}</h2>}

      <div className="relative">
      <div
        ref={viewport}
        className="lookbook-viewport touch-pan-y"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (swipe.current = null)}
      >
        <div ref={track} className="lookbook-track">
          {pages.map((pg, i) => {
            const fold = i % 2 ? "lookbook-even" : "lookbook-odd";
            const key = pg.kind === "intro" ? "intro" : pg.id;
            const current = i === index ? " lookbook-current" : "";

            if (pg.kind === "intro" && intro) {
              return (
                <div key={key} className={`lookbook-panel ${fold}${current}`}>
                  <div className="lookbook-intro">
                    <p className="lookbook-intro-eyebrow">{intro.eyebrow}</p>
                    <p className="lookbook-intro-title">{intro.title}</p>
                    <p className="lookbook-intro-line">{intro.line}</p>
                  </div>
                  <span aria-hidden className="lookbook-shade" />
                </div>
              );
            }
            if (pg.kind !== "look") return null;

            const inner = (
              <>
                <span className={`lookbook-photo ${pg.print === "photo" ? "lookbook-photo-print" : ""}`}>
                  <Image
                    src={pg.image}
                    alt={pg.alt}
                    fill
                    sizes="(min-width: 1024px) 380px, (min-width: 640px) 290px, 230px"
                    loading={i < 4 ? "eager" : "lazy"}
                    className={`lookbook-img ${pg.print === "photo" ? "lookbook-img-print" : ""}`}
                    style={pg.lift ? { filter: `brightness(${pg.lift}) contrast(1.06)` } : undefined}
                  />
                  {pg.slug && pg.name && (
                    <span aria-hidden className="lookbook-label">
                      <span className="lookbook-name">{pg.name}</span>
                      {pg.price != null && <span className="lookbook-price">{formatINR(pg.price)}</span>}
                    </span>
                  )}
                </span>
                <span aria-hidden className="lookbook-shade" />
              </>
            );

            return pg.slug ? (
              <Link
                key={key}
                href={`/product/${pg.slug}`}
                className={`lookbook-panel ${fold}${current}`}
                onFocus={() => setIndex(i)}
                aria-label={pg.price != null ? `${pg.name}, ${formatINR(pg.price)}` : pg.name}
              >
                {inner}
              </Link>
            ) : (
              <div key={key} className={`lookbook-panel ${fold}${current}`}>
                {inner}
              </div>
            );
          })}
        </div>
      </div>

        {/* The arrows: the same round buttons as The Edit, at the left and right edges of the strip */}
        <div hidden={!!header} className="pointer-events-none absolute inset-x-0 top-1/2 flex -translate-y-1/2 justify-between px-3 md:px-10">
          <button type="button" onClick={() => go(index - 1)} disabled={index === 0} aria-label="Previous page" className={arrow}>
            <span aria-hidden>←</span>
          </button>
          <button type="button" onClick={() => go(index + 1)} disabled={index === last} aria-label="Next page" className={arrow}>
            <span aria-hidden>→</span>
          </button>
        </div>
      </div>

      <p className="label-caps -mt-6 text-center text-[0.7rem] text-world-muted" aria-live="polite">
        {String(index + 1).padStart(2, "0")} / {String(pages.length).padStart(2, "0")}
      </p>

      {caption && <p className="lookbook-caption">{caption}</p>}
    </section>
  );
}
