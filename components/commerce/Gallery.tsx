"use client";

import Image from "next/image";
import { useState } from "react";
import type { Media } from "@/lib/types";

const THUMBS = 4;

/**
 * A piece's photographs (CLAUDE.md §4.4): one large, the others as a column of thumbnails beside
 * it — the one on show framed in gold, and the last counting any that do not fit. Phones: the
 * thumbnails run in a row below. TODO: zoom and full screen.
 */
export function Gallery({ name, views }: { name: string; views: { label: string; img: Media }[] }) {
  const [at, setAt] = useState(0);
  const [all, setAll] = useState(false);
  const shown = all ? views : views.slice(0, THUMBS);
  const more = views.length - THUMBS;

  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:gap-8">
      <div className="relative aspect-[4/5] flex-1 overflow-hidden rounded-[1.5rem] bg-world-surface">
        {views.map((v, i) => (
          <Image
            key={v.label}
            src={v.img.src}
            alt={i === at ? v.img.alt || `${name}, ${v.label.toLowerCase()}` : ""}
            aria-hidden={i !== at}
            fill
            preload={i === 0}
            sizes="(min-width: 1024px) 42vw, 100vw"
            className={`object-cover object-[50%_20%] transition-opacity duration-500 ${i === at ? "opacity-100" : "opacity-0"}`}
          />
        ))}
      </div>
      {views.length > 1 && (
        <ul className="flex gap-3 overflow-x-auto pb-1 [scrollbar-width:none] lg:w-[7.25rem] lg:flex-col lg:gap-5 lg:overflow-visible lg:pb-0">
          {shown.map((v, i) => {
            const counts = !all && more > 0 && i === THUMBS - 1;
            return (
              <li key={v.label} className="w-20 shrink-0 lg:w-full">
                <button
                  type="button"
                  aria-label={counts ? `Show ${more} more photographs` : `Show ${v.label.toLowerCase()}`}
                  aria-current={i === at}
                  onClick={() => {
                    if (counts) setAll(true);
                    setAt(i);
                  }}
                  className={`relative block aspect-[2/3] w-full overflow-hidden rounded-[0.5rem] border-2 transition-colors duration-300 ${i === at ? "border-house-gold" : "border-transparent"}`}
                >
                  <Image src={v.img.src} alt="" fill sizes="116px" className="object-cover object-[50%_20%]" />
                  {counts && <span className="absolute inset-0 flex items-center justify-center bg-house-black/35 text-[1.6rem] text-house-ivory">+{more}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
