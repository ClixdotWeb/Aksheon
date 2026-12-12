"use client";

import { useEffect, useRef, useState } from "react";

export type Step = { title: string; line: string; body: string };

/**
 * The founder's journey as a path (the Maison page). As it is scrolled into view, a gold line draws
 * itself (across from md, down the side on phones) and each chapter rises in, one by one, as the line
 * reaches its lozenge, which fills with gold. World: house. Motion: the drawn path is the one signature;
 * transform and opacity only. Reduced motion, and before the page has loaded: everything shown, still.
 */
export function JourneyPath({ steps }: { steps: Step[] }) {
  const root = useRef<HTMLDivElement>(null);
  // How far the path is drawn, 0–1; null: not driven (no script yet, or reduced motion), so all shown.
  const [p, setP] = useState<number | null>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const el = root.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // Starts as its top passes 85% of the screen, drawn over about half a screen of scrolling.
      const start = vh * 0.85;
      const span = Math.max(r.height, vh * 0.55);
      setP(Math.min(1, Math.max(0, (start - r.top) / span)));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const drawn = p ?? 1;
  // Each chapter is reached at its share of the path: 0, 1/3, 2/3 (with a little lead).
  const reached = (i: number) => drawn >= (i / steps.length) * 0.9 + 0.02;
  const ease = "duration-[1000ms] ease-[cubic-bezier(0.22,1,0.36,1)]";

  return (
    <div ref={root} className="relative">
      {/* The path: across from md (to the last lozenge and a little beyond), down the side on phones */}
      <span aria-hidden className="absolute inset-x-0 top-[4px] hidden h-px bg-world-border md:block" />
      <span
        aria-hidden
        className="absolute inset-x-0 top-[4px] hidden h-px origin-left bg-gradient-to-r from-world-accent via-world-accent/70 to-world-accent/20 md:block"
        style={{ transform: `scaleX(${drawn})` }}
      />
      <span aria-hidden className="absolute inset-y-0 left-[4px] w-px bg-world-border md:hidden" />
      <span aria-hidden className="absolute inset-y-0 left-[4px] w-px origin-top bg-world-accent md:hidden" style={{ transform: `scaleY(${drawn})` }} />

      <ol className="grid gap-14 md:grid-cols-3 md:gap-10 lg:gap-16">
        {steps.map((s, i) => {
          const on = reached(i);
          return (
            <li key={s.title} className="relative flex flex-col max-md:pl-9">
              <span
                aria-hidden
                className={`absolute left-0 top-0 size-[9px] rotate-45 border border-world-accent transition-colors ${ease} ${on ? "bg-world-accent" : "bg-world-bg"}`}
              />
              <div
                className={`flex flex-col transition-[opacity,transform] md:pt-12 ${ease} ${["", "md:mt-16", "md:mt-32"][i] ?? ""} ${
                  on ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"
                }`}
              >
                <h3 className="font-display text-[clamp(2.2rem,3.4vw,3.1rem)] font-light leading-[1.02] text-world-text">{s.title}</h3>
                <p className="mt-3 font-display text-[1.25rem] italic leading-snug text-world-text/75">{s.line}</p>
                <p className="mt-6 max-w-xs leading-[1.8] text-world-muted">{s.body}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
