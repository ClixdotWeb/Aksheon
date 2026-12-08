"use client";

import type { Product } from "@/lib/types";
import { pieceFit, productFit } from "@/lib/fit-map/product";
import { outsideChart } from "@/lib/fit-map/fit";
import { useSizeProfile } from "@/lib/size-profile";

/**
 * Whether a piece offers the size finder, and, once a shopper has used it anywhere in the house,
 * the size it recommends for this piece (from the measures kept in this browser).
 */
export function useSizeFinder(product: Product) {
  const profile = useSizeProfile();
  const offered = Boolean(pieceFit(product, "women") || pieceFit(product, "men"));
  // A piece cut for men or for women is sized as such; a unisex piece as the shopper chose
  const sex = product.gender === "unisex" ? profile?.sex : product.gender === "men" ? "men" : "women";
  const fitted = profile && sex ? productFit(pieceFit(product, sex), { ...profile, sex }) : null;
  const rec = fitted ? { recommendedSize: fitted.result.recommendedSize, outside: outsideChart(fitted.result) } : null;
  // The size as the page writes it ("l" on the chart, "L" on the button)
  const size = rec ? (product.variants.find((v) => v.size?.trim().toUpperCase() === rec.recommendedSize.toUpperCase())?.size ?? null) : null;
  const available = size ? product.variants.some((v) => v.size === size && v.available) : false;
  return { offered, size, available, outside: rec?.outside ?? null };
}

const Tape = () => (
  <svg aria-hidden viewBox="0 0 24 24" className="size-[1.1rem]" fill="none" stroke="currentColor" strokeWidth="1.4">
    <circle cx="9" cy="10" r="6" />
    <circle cx="9" cy="10" r="1.6" />
    <path d="M9 16h12v-4M13 16v-1.6M16 16v-2.2M19 16v-1.6" />
  </svg>
);

/**
 * Under the sizes: "Find my ideal size" opens the finder; once measures are kept it reads
 * "Your size: L ✓" and applies it in one tap, with "Edit my measurements" beside it.
 */
export function SizeFinderButton({ product, onOpen, onApply }: { product: Product; onOpen: (start: 1 | 4) => void; onApply: (size: string) => void }) {
  const { offered, size, available, outside } = useSizeFinder(product);
  if (!offered) return null;
  const button = "flex min-h-11 items-center justify-center gap-2.5 border border-world-text/35 px-5 text-[0.86rem] tracking-[0.02em] text-world-text transition-colors duration-300 hover:border-world-text";
  if (size && available && !outside)
    return (
      <div className="contents">
        <button type="button" onClick={() => onApply(size)} className={button}>
          <Tape />
          <span>
            Your size: <strong className="font-medium">{size}</strong>
          </span>
          <svg aria-hidden viewBox="0 0 24 24" className="size-4 text-house-moss" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </button>
        <button type="button" onClick={() => onOpen(1)} className="min-h-9 text-[0.84rem] text-world-muted underline underline-offset-4 hover:text-world-text">
          Edit my measurements
        </button>
      </div>
    );
  return (
    <div className="contents">
      <button type="button" aria-haspopup="dialog" onClick={() => onOpen(size || outside ? 4 : 1)} className={button}>
        <Tape />
        Find my ideal size
      </button>
    </div>
  );
}
