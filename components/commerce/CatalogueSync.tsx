"use client";

import { registerCatalogue } from "@/lib/bag";
import type { Product } from "@/lib/types";

/**
 * Hands the server's catalogue (the house database) to the bag and the search in the browser. Placed
 * first in the page, so it is in place before anything that looks a piece up renders.
 */
export function CatalogueSync({ products }: { products: Product[] }) {
  registerCatalogue(products);
  return null;
}
