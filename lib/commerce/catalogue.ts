import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db, readJson } from "@/lib/db";
import type { Media, Product } from "@/lib/types";
import { swarnamayuraProducts } from "@/lib/seed/swarnamayura";
import { libraryFor, loadLibrary, loadRules } from "@/lib/admin/customization";
import type { LibOption, LibRule } from "@/lib/customize";
import { redBanarasiSaree, worldProducts } from "@/lib/seed/worlds";

// The house's catalogue, as the storefront sees it: the active products in the database (written in
// the admin), in their order. Cached, and refreshed the moment the admin changes a product (the
// "products" tag, lib/admin/storefront.ts). Should the database be unreachable or empty (a fresh
// checkout before `npm run db:seed`), the seed pieces stand in, so the shop never goes blank.

type Row = Awaited<ReturnType<typeof readRows>>[number];
const readRows = () =>
  db.product.findMany({
    where: { status: "ACTIVE" },
    orderBy: { sortOrder: "asc" },
    include: { variants: { orderBy: { sortOrder: "asc" } }, category: { select: { name: true } } },
  });

function toProduct(r: Row, library: LibOption[] = [], rules: LibRule[] = []): Product {
  const extra = readJson<Partial<Product> & { imagesBySize?: Record<string, string> }>(r.extra, {});
  const { imagesBySize, ...rest } = extra;
  const pics = readJson<Media[]>(r.images, []);
  return {
    ...rest,
    id: r.id,
    slug: r.slug,
    name: r.name,
    collection: r.collection ?? undefined,
    element: r.element as Product["element"],
    category: r.category?.name ?? rest.category ?? "Pieces",
    gender: r.gender as Product["gender"],
    price: r.price,
    description: r.description,
    variants: r.variants.map((v) => ({ id: v.id, size: v.size ?? undefined, colour: v.color ?? undefined, available: r.madeToOrder || v.stock > 0, tryOnImage: v.tryOnImage ?? undefined })),
    fabric: r.fabric ?? undefined,
    technique: r.technique ?? undefined,
    care: r.care ?? undefined,
    madeToOrder: r.madeToOrder,
    leadTimeDays: r.leadTimeDays ?? undefined,
    tags: readJson<string[]>(r.tags, []),
    seoTitle: r.seoTitle ?? rest.seoTitle,
    images: { front: pics[0], back: pics[1], details: pics.slice(2), sizes: imagesBySize },
    completeTheLookIds: readJson<string[]>(r.relatedIds, []),
    customizable: rest.customizable ?? true,
    personalise: withLibrary(rest.personalise, libraryFor(r.id, library, rules)),
  };
}

/** The product's own options, then those linked from the Customization library. */
function withLibrary(own: Product["personalise"], lib: ReturnType<typeof libraryFor>): Product["personalise"] {
  if (!lib.options.length) return own;
  return { ...own, options: [...(own?.options ?? []), ...lib.options], rules: [...(own?.rules ?? []), ...(lib.rules ?? [])] };
}

const SEED: Product[] = [redBanarasiSaree, ...swarnamayuraProducts, ...worldProducts.filter((p) => p !== redBanarasiSaree)];

export async function loadCatalogue(): Promise<Product[]> {
  "use cache";
  cacheTag("products");
  cacheLife("max");
  try {
    const [rows, library, rules] = await Promise.all([readRows(), loadLibrary().catch(() => []), loadRules().catch(() => [])]);
    if (rows.length) return rows.map((row) => toProduct(row, library, rules));
  } catch (e) {
    console.error("[catalogue] the house database could not be read; showing the seed pieces.", e);
  }
  return SEED;
}
