"use client";

import { FoldedLookbookCarousel } from "@/components/commerce/FoldedLookbookCarousel";
import type { LookbookProduct } from "@/lib/seed/fit-lookbook";

const arrow =
  "flex size-14 items-center justify-center rounded-full border border-world-text text-xl text-world-text transition-[transform,background-color,color,opacity] duration-300 [transition-timing-function:cubic-bezier(0.34,1.56,0.64,1)] hover:-translate-y-0.5 hover:bg-world-text hover:text-world-bg active:scale-95 disabled:pointer-events-none disabled:opacity-25";

/**
 * The Edit: "New drops", shown as the folded paper lookbook. It opens with the fourth page
 * centred, so the strip fills the width; the blank page of words about the new drops waits
 * at its start. The section's arrows turn it one page at a time.
 * On white at the top, so it follows the orbit's dive into its white centre without a seam.
 */
export function EditRail({ looks }: { looks: LookbookProduct[] }) {
  return (
    <FoldedLookbookCarousel
      products={looks}
      labelledBy="fit-edit"
      className="lookbook-wall-from-white"
      start={3}
      intro={{
        eyebrow: "Akshéon · The Fit",
        title: "New drops have landed",
        line: "Season 26. Sharp tailoring, easy pieces.",
      }}
      header={({ prev, next, atStart, atEnd }) => (
        <div className="mx-auto flex max-w-[1440px] items-end justify-between gap-6 px-5 md:px-10">
          <div>
            <p className="label-caps mb-4 text-world-accent">The edit</p>
            <h2 id="fit-edit" className="heading-caps text-[clamp(2.5rem,6vw,4.5rem)] leading-[1.02] text-world-text">
              New drops
            </h2>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={prev} disabled={atStart} aria-label="Previous pieces" className={arrow}>
              <span aria-hidden>←</span>
            </button>
            <button type="button" onClick={next} disabled={atEnd} aria-label="Next pieces" className={arrow}>
              <span aria-hidden>→</span>
            </button>
          </div>
        </div>
      )}
    />
  );
}
