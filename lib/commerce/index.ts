// Commerce client. Backed by seed data until the platform is chosen
// (Shopify Storefront API or Medusa — CLAUDE.md §8, open question §12).
import type { ElementId } from "@/themes/types";
import type { Look, Product } from "@/lib/types";
import { swarnamayuraLooks, swarnamayuraProducts } from "@/lib/seed/swarnamayura";
import { worldProducts } from "@/lib/seed/worlds";

const products: Product[] = [...swarnamayuraProducts, ...worldProducts];
const looks: Look[] = [...swarnamayuraLooks];

export async function getProduct(slug: string): Promise<Product | null> {
  return products.find((p) => p.slug === slug) ?? null;
}

export async function getProducts(filter: { element?: ElementId; collection?: string } = {}) {
  return products.filter(
    (p) =>
      (!filter.element || p.element === filter.element) &&
      (!filter.collection || p.collection === filter.collection),
  );
}

export async function getProductsByIds(ids: string[]): Promise<Product[]> {
  return ids.map((id) => products.find((p) => p.id === id)).filter((p): p is Product => Boolean(p));
}

export async function getAllProductSlugs(): Promise<string[]> {
  return products.map((p) => p.slug);
}

export async function getLooks(): Promise<Look[]> {
  return looks;
}

/** Distinct categories in display order, for category tiles and filters. */
export function categoriesOf(list: Product[]): string[] {
  return [...new Set(list.map((p) => p.category))];
}
