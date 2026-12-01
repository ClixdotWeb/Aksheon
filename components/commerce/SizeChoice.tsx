"use client";

import { useSearchParams } from "next/navigation";
import { createContext, Suspense, useContext, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { SizeLineup } from "@/components/SizeLineup";
import type { Product } from "@/lib/types";
import { firstSize, photoAlt, PHOTO_VIEWS, SizeCarousel, SizePhoto, photographedSizes } from "./SizePhotos";

/**
 * The size chosen on a product page, shared by the size buttons and the photograph. A piece with a
 * photograph per size (images.sizes) opens on M, or its first size; any other opens as it always
 * has, with a size chosen only when there is just one.
 */
type Choice = { size: string | null; setSize: (size: string) => void };
const SizeContext = createContext<Choice | null>(null);

function openingSize(product: Product): string | null {
  const { variants, images } = product;
  if (product.imagesBySize) return firstSize(product);
  if (images.sizes) {
    const shown = variants.filter((v) => v.available && v.size && images.sizes![v.size]).map((v) => v.size!);
    return shown.includes("M") ? "M" : (shown[0] ?? null);
  }
  return variants.length === 1 ? (variants[0].size ?? null) : null;
}

export function SizeProvider({ product, children }: { product: Product; children: React.ReactNode }) {
  const [size, setSize] = useState(() => openingSize(product));
  return (
    <SizeContext value={{ size, setSize }}>
      {/* Only the address is read late: the page itself is still built ahead of time */}
      <Suspense fallback={null}>
        <SizeFromAddress product={product} setSize={setSize} />
      </Suspense>
      {children}
    </SizeContext>
  );
}

/** A size brought in the address (?size=L). Taken once: coming back to a kept page keeps what was chosen there. */
function SizeFromAddress({ product, setSize }: { product: Product; setSize: (size: string) => void }) {
  const asked = useSearchParams().get("size");
  const taken = useRef<string | null>(null);
  useEffect(() => {
    if (!asked || taken.current === asked) return;
    taken.current = asked;
    if (product.variants.some((v) => v.available && v.size === asked)) setSize(asked);
  }, [asked, product, setSize]);
  return null;
}

export function useSize(): Choice {
  const choice = useContext(SizeContext);
  if (!choice) throw new Error("useSize needs a SizeProvider");
  return choice;
}

/**
 * The models, size by size (SizeLineup), kept in step with the size buttons and the bag, and the
 * caption beneath.
 */
export function SizeGallery({ product }: { product: Product }) {
  const { size, setSize } = useSize();
  const images = product.images.sizes ?? {};
  const sizes = product.variants.flatMap((v) => (v.size && v.available && images[v.size] ? [v.size] : []));
  // A size without a model of its own (a custom size) keeps the one in the centre.
  const [shown, setShown] = useState(() => openingSize(product) ?? sizes[0]);
  if (size && size !== shown && sizes.includes(size)) setShown(size);

  return (
    <figure>
      <SizeLineup images={images} sizes={sizes} selectedSize={shown} onSelect={setSize} label={product.name} />
      <figcaption className="mt-4 min-h-6 text-center text-[0.86rem] text-world-muted" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={shown} className="block" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            Model wearing size {shown}
          </motion.span>
        </AnimatePresence>
      </figcaption>
    </figure>
  );
}

/**
 * The photographs of a piece worn in every size (Product.imagesBySize), laid out as Gallery is:
 * another size changes them all and keeps the view.
 */
export function SizePhotoGallery({ product }: { product: Product }) {
  const { size } = useSize();
  const [shown, setShown] = useState(() => firstSize(product));
  const [view, setView] = useState(0);
  // A custom size keeps the photographs of the last one chosen.
  if (size && size !== shown && photographedSizes(product).includes(size)) setShown(size);
  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:gap-8">
      <div className="relative aspect-[9/10] flex-1 overflow-hidden rounded-[1.5rem] bg-world-surface max-lg:flex-none">
        <SizeCarousel product={product} size={shown} view={view} onView={setView} eager />
      </div>
      <ul className="flex gap-3 lg:w-[7.25rem] lg:flex-col lg:gap-5">
        {product.imagesBySize![shown].map((_, i) => (
          <li key={i} className="w-20 shrink-0 lg:w-full">
            <button
              type="button"
              aria-label={`Show the ${PHOTO_VIEWS[i]} view`}
              aria-current={i === view}
              title={photoAlt(product, shown, i)}
              onClick={() => setView(i)}
              className={`relative block aspect-[9/10] w-full overflow-hidden rounded-[0.5rem] border-2 transition-colors duration-300 ${i === view ? "border-house-gold" : "border-transparent"}`}
            >
              <SizePhoto product={product} size={shown} view={i} only={i} alt="" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
