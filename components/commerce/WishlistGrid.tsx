"use client";

import { findProduct, useBag } from "@/lib/bag";
import { ProductCard } from "./ProductCard";

/** The saved pieces; `children` is shown while there are none. */
export function WishlistGrid({ children }: { children: React.ReactNode }) {
  const saved = useBag().wishlist.flatMap((slug) => findProduct(slug) ?? []);
  if (saved.length === 0) return children;
  return (
    <ul className="mt-16 grid w-full max-w-[1360px] grid-cols-2 gap-x-4 gap-y-10 md:gap-x-5 lg:grid-cols-4">
      {saved.map((p) => (
        <li key={p.id}>
          <ProductCard product={p} />
        </li>
      ))}
    </ul>
  );
}
