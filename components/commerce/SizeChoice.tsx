"use client";

import { createContext, useContext, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { SizeLineup } from "@/components/SizeLineup";
import type { Product } from "@/lib/types";

/**
 * The size chosen on a product page, shared by the size buttons and the photograph. A piece with a
 * photograph per size (images.sizes) opens on M, or its first size; any other opens as it always
 * has, with a size chosen only when there is just one.
 */
type Choice = { size: string | null; setSize: (size: string) => void };
const SizeContext = createContext<Choice | null>(null);

function openingSize({ variants, images }: Product): string | null {
  if (images.sizes) {
    const shown = variants.filter((v) => v.available && v.size && images.sizes![v.size]).map((v) => v.size!);
    return shown.includes("M") ? "M" : (shown[0] ?? null);
  }
  return variants.length === 1 ? (variants[0].size ?? null) : null;
}

export function SizeProvider({ product, children }: { product: Product; children: React.ReactNode }) {
  const [size, setSize] = useState(() => openingSize(product));
  return <SizeContext value={{ size, setSize }}>{children}</SizeContext>;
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
