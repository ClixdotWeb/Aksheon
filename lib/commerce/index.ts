// Commerce client. Products come from the house database (written in the admin, /admin), cached
// and refreshed on every admin change: lib/commerce/catalogue.ts. Looks are still seed data.
import "server-only";
import type { ElementId } from "@/themes/types";
import type { Look, Product } from "@/lib/types";
import { swarnamayuraLooks } from "@/lib/seed/swarnamayura";
import { loadCatalogue } from "./catalogue";

const looks: Look[] = [...swarnamayuraLooks];

export async function getProduct(slug: string): Promise<Product | null> {
  return (await loadCatalogue()).find((p) => p.slug === slug) ?? null;
}

export async function getProducts(filter: { element?: ElementId; collection?: string } = {}) {
  return (await loadCatalogue()).filter(
    (p) =>
      (!filter.element || p.element === filter.element) &&
      (!filter.collection || p.collection === filter.collection),
  );
}

export async function getProductsByIds(ids: string[]): Promise<Product[]> {
  const all = await loadCatalogue();
  return ids.map((id) => all.find((p) => p.id === id)).filter((p): p is Product => Boolean(p));
}

export async function getAllProductSlugs(): Promise<string[]> {
  return (await loadCatalogue()).map((p) => p.slug);
}

export async function getLooks(): Promise<Look[]> {
  return looks;
}

/** Distinct categories in display order, for category tiles and filters. */
export function categoriesOf(list: Product[]): string[] {
  return [...new Set(list.map((p) => p.category))];
}

export { loadCatalogue };
