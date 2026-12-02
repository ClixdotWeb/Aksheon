import type { Product, StagePhoto } from "./types";

/** What each of a size's photographs shows, in the order they are kept. */
export const STAGE_VIEWS = ["front", "side", "back"] as const;

/** The sizes a piece on a model stage is sold in, in order: the stage's ruler. */
export const stageSizes = (product: Product) => product.variants.flatMap((v) => (v.size && v.available ? [v.size] : []));

/** The size the stage opens on. */
export function stageOpening(product: Product): string {
  const sizes = stageSizes(product);
  const wanted = product.modelStage?.defaultSize;
  return wanted && sizes.includes(wanted) ? wanted : sizes[0];
}

const warned = new Set<string>();

/** A size's photographs; a size without any shows the default size's (and says so, in development). */
export function stagePhotos(product: Product, size: string): StagePhoto[] {
  const stage = product.modelStage;
  if (!stage) return [];
  const own = stage.sizes[size];
  if (own?.length) return own;
  if (process.env.NODE_ENV !== "production" && !warned.has(`${product.slug}|${size}`)) {
    warned.add(`${product.slug}|${size}`);
    console.warn(`[model stage] ${product.slug}: no photographs for size ${size}; showing ${stage.defaultSize}.`);
  }
  return stage.sizes[stage.defaultSize] ?? Object.values(stage.sizes).find((p) => p.length) ?? [];
}

export const viewName = (i: number) => STAGE_VIEWS[i] ?? `view ${i + 1}`;

export const stageAlt = (product: Product, size: string, i: number, photo: StagePhoto) => photo.alt ?? `${product.name} in size ${size}, ${viewName(i)} view`;
