import Link from "next/link";
import type { Product } from "@/lib/types";
import { formatINR } from "@/lib/format";
import { worlds } from "@/themes";
import { Media } from "@/components/ui/Media";
import { HeartIcon } from "@/components/ui/Icons";

/**
 * The product card, shared by every world (colours and hover timing come from the theme).
 * A tall 2:3 frame with rounded corners and the wishlist heart in a dark circle; beneath,
 * centred: the world in small grey capitals, the name on one line, the price.
 */
export function ProductCard({ product }: { product: Product }) {
  const world = worlds[product.element]?.shortName.replace(/^The\s+/, "") ?? "";
  return (
    <article className="group relative flex flex-col">
      <div className="relative aspect-[2/3] overflow-hidden rounded-[0.9rem] bg-world-surface">
        <Link href={`/product/${product.slug}`} aria-label={product.name} className="absolute inset-0 block">
          <Media
            label={`${product.name} — front`}
            src={product.images.front}
            position="top"
            sizes="(min-width: 1024px) 25vw, 50vw"
            className="absolute inset-0 transition-transform duration-(--world-duration) ease-world group-hover:scale-[1.03]"
          />
          {/* Back view crossfades in on hover. */}
          <Media
            label={`${product.name} — back`}
            src={product.images.back}
            position="top"
            sizes="(min-width: 1024px) 25vw, 50vw"
            className="absolute inset-0 opacity-0 transition-opacity duration-(--world-duration) ease-world group-hover:opacity-100"
          />
        </Link>
        {product.madeToOrder && (
          <span className="label-caps pointer-events-none absolute left-4 top-4 rounded-full bg-world-bg/90 px-3 py-1.5 text-[0.5625rem] text-world-text">
            Made to order
          </span>
        )}
        {/* TODO: wishlist service */}
        <button
          type="button"
          aria-label={`Add ${product.name} to wishlist`}
          className="absolute right-3 top-3 flex size-11 items-center justify-center"
        >
          <span className="flex size-10 items-center justify-center rounded-full bg-house-black/65 text-[1.05rem] text-house-ivory transition-colors duration-300 group-hover:bg-house-black/80">
            <HeartIcon />
          </span>
        </button>
      </div>
      <div className="mt-6 flex flex-col items-center gap-1.5 px-2 text-center">
        {world && <span className="text-[0.82rem] uppercase tracking-[0.06em] text-world-muted">{world}</span>}
        <Link
          href={`/product/${product.slug}`}
          className="block w-full truncate text-[1.05rem] tracking-[0.02em] text-world-text"
        >
          {product.name}
        </Link>
        <span className="text-[0.95rem] text-world-text">{formatINR(product.price)}</span>
      </div>
    </article>
  );
}
