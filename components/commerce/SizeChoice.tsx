"use client";

import { useSearchParams } from "next/navigation";
import { createContext, Suspense, useContext, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { SizeLineup, type LineupScene } from "@/components/SizeLineup";
import { stageOpening, stagePhotos, stageSizes, STAGE_VIEWS } from "@/lib/model-stage";
import type { Product } from "@/lib/types";

/**
 * The size chosen on a product page, shared by the size buttons and the photograph. A piece with a
 * photograph per size (images.sizes) opens on M, or its first size; any other opens as it always
 * has, with a size chosen only when there is just one.
 *
 * It also holds the measures panel (MadeToMeasureModal) open or shut, so the size buttons anywhere
 * on the page can ask for a custom size.
 */
type Choice = {
  size: string | null;
  setSize: (size: string) => void;
  measuring: boolean;
  setMeasuring: (open: boolean) => void;
  /** Custom size was asked for: open the measures. */
  askCustom: () => void;
};
const SizeContext = createContext<Choice | null>(null);

function openingSize(product: Product): string | null {
  const { variants, images } = product;
  if (product.modelStage) return stageOpening(product);
  if (images.sizes) {
    const shown = variants.filter((v) => v.available && v.size && images.sizes![v.size]).map((v) => v.size!);
    return shown.includes("M") ? "M" : (shown[0] ?? null);
  }
  return variants.length === 1 ? (variants[0].size ?? null) : null;
}

export function SizeProvider({ product, children }: { product: Product; children: React.ReactNode }) {
  const [size, setSize] = useState(() => openingSize(product));
  const [measuring, setMeasuring] = useState(false);
  const askCustom = () => setMeasuring(true);
  return (
    <SizeContext value={{ size, setSize, measuring, setMeasuring, askCustom }}>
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
 *
 * A piece on a model stage (Product.modelStage) shows one size at a time instead: its poses stand in
 * the line (side, front, back) on the page, as cutouts the way the Luxe Linen Set's are, the front in the centre. Another size
 * changes every pose and brings the front back to the centre.
 */
export function SizeGallery({ product }: { product: Product }) {
  const { size, setSize } = useSize();
  const staged = product.modelStage;
  const images = staged ? Object.fromEntries(stageSizes(product).map((s) => [s, stagePhotos(product, s)[0]?.src ?? ""])) : (product.images.sizes ?? {});
  const sizes = product.variants.flatMap((v) => (v.size && v.available && images[v.size] ? [v.size] : []));
  // A size without a model of its own (a custom size) keeps the one in the centre.
  const [shown, setShown] = useState(() => openingSize(product) ?? sizes[0]);
  // Every size opens on her front.
  const [pose, setPose] = useState<string>("front");
  if (size && size !== shown && sizes.includes(size)) {
    setShown(size);
    setPose("front");
  }

  if (staged) {
    const layers = Object.fromEntries(
      POSE_ORDER.map((p) => [p, sizes.map((s) => stagePhotos(product, s)[STAGE_VIEWS.indexOf(p)]?.src ?? stagePhotos(product, s)[0]?.src ?? "")]),
    );
    const scene: LineupScene = {
      layers,
      layer: Math.max(0, sizes.indexOf(shown)),
      aspect: staged.modelAspect ?? "1 / 2",
      spacing: 36, // the pallu flares wide: a little more room between her poses
      name: (p) => `${p[0].toUpperCase()}${p.slice(1)} view`,
      alt: (p) => stagePhotos(product, shown)[STAGE_VIEWS.indexOf(p as (typeof STAGE_VIEWS)[number])]?.alt ?? `${product.name} in size ${shown}, ${p} view`,
    };
    return (
      <figure>
        <SizeLineup images={{}} sizes={[...POSE_ORDER]} selectedSize={pose} onSelect={setPose} label={product.name} scene={scene} />
        {/* No caption on the page; screen readers still hear what is shown */}
        <figcaption className="sr-only" aria-live="polite">
          Model wearing size {shown}, {pose} view
        </figcaption>
        <p className="mt-4 text-center text-[0.78rem] text-world-muted">Drag, or tap a pose beside her</p>
      </figure>
    );
  }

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

/** The line of poses, left to right: the front in the middle. */
const POSE_ORDER = ["side", "front", "back"] as const;
