"use client";

import { useEffect } from "react";

/** The text that rises in: headings and paragraphs inside the page (not the nav or footer). */
export const TR_TARGETS = "main h1, main h2, main h3, main h4, main p, main blockquote";
/**
 * Text left alone: anything already animated another way (Reveal/SplitText, GSAP sections
 * marked data-text-static, CSS entrance classes), hidden or screen-reader-only text.
 * Mirrored in globals.css, so the same text that is hidden before paint is the text revealed.
 */
export const TR_SKIP =
  '[data-reveal] *, [data-text-static], [data-text-static] *, [class*="rv-"], [class*="animate-"], [aria-hidden="true"], [aria-hidden="true"] *, .sr-only';

declare global {
  interface Window {
    __trLive?: boolean;
  }
}

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

/**
 * Every text on the site rises in as it comes into view — headings through a mask, lines of
 * copy fading up — staggered within each group, as the home page's statement does. It plays on
 * every visit and every reload (nothing is remembered), and picks up text added later (View
 * more, tabs, client navigation). Reduced motion: nothing is hidden and nothing moves.
 *
 * The text is hidden by a stylesheet rule (html.tr-js, set before the first paint) and
 * revealed with the Web Animations API, holding its final frame — so no attribute or style is
 * ever written to an element React owns (no hydration mismatch), and an element's own
 * translate is kept (the rise is added to it).
 */
export function TextReveal() {
  useEffect(() => {
    window.__trLive = true;
    const root = document.documentElement;
    if (!root.classList.contains("tr-js") || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      root.classList.remove("tr-js");
      return;
    }

    const reveal = (el: HTMLElement, i: number) => {
      const heading = /^H[1-4]$/.test(el.tagName);
      const delay = Math.min(i, 6) * 90 + (heading ? 0 : 80);
      el.animate(
        heading
          ? [
              { opacity: 0, translate: "0 0.55em", clipPath: "inset(0 -20% 100% -20%)" },
              { opacity: 1, translate: "0 0", clipPath: "inset(-40% -20% -40% -20%)" },
            ]
          : [
              { opacity: 0, translate: "0 16px" },
              { opacity: 1, translate: "0 0" },
            ],
        { duration: heading ? 1150 : 950, delay, easing: EASE, fill: "both", composite: "add" },
      );
    };

    const seen = new WeakSet<Element>();
    const io = new IntersectionObserver(
      (entries) => {
        entries
          .filter((e) => e.isIntersecting)
          .map((e) => e.target as HTMLElement)
          .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
          .forEach((el, i) => {
            io.unobserve(el);
            reveal(el, i);
          });
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
    );

    const scan = () => {
      document.querySelectorAll<HTMLElement>(TR_TARGETS).forEach((el) => {
        if (seen.has(el) || el.matches(TR_SKIP)) return;
        seen.add(el);
        io.observe(el);
      });
    };
    scan();

    // New content (View more, a tab, the next page): observe its text too.
    let queued = false;
    const mo = new MutationObserver(() => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        scan();
      });
    });
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, []);

  return null;
}
