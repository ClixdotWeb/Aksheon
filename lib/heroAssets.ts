// Server-only (reads the file system); imported from server components.
import { existsSync } from "node:fs";
import { join } from "node:path";

/**
 * The royal-entrance hero's layers, as found in /public/hero. Every file is optional:
 * a missing layer is simply left out, so the hero works before the artwork arrives and
 * picks each piece up as soon as it is dropped in (on the next build / dev request).
 *
 *   layer-bg.webp          palace hall (background, 16:9)       → layer-bg-mobile.webp (9:16)
 *   layer-mid.png          chandeliers + columns (transparent)  → layer-mid-mobile.png
 *   layer-fg.png           dark arched doorway (transparent)    → layer-fg-mobile.png
 *   hero.mp4               looping hall video (replaces bg)     → hero-mobile.mp4
 *   hero-poster.webp       the video's poster (else layer-bg)
 */
export type HeroAssets = {
  bg?: string;
  bgMobile?: string;
  mid?: string;
  midMobile?: string;
  fg?: string;
  fgMobile?: string;
  video?: string;
  videoMobile?: string;
  poster?: string;
};

const FILES: Record<keyof HeroAssets, string> = {
  bg: "layer-bg.webp",
  bgMobile: "layer-bg-mobile.webp",
  mid: "layer-mid.png",
  midMobile: "layer-mid-mobile.png",
  fg: "layer-fg.png",
  fgMobile: "layer-fg-mobile.png",
  video: "hero.mp4",
  videoMobile: "hero-mobile.mp4",
  poster: "hero-poster.webp",
};

export function heroAssets(): HeroAssets {
  const dir = join(process.cwd(), "public", "hero");
  const found: HeroAssets = {};
  for (const [key, file] of Object.entries(FILES) as [keyof HeroAssets, string][]) {
    if (existsSync(join(dir, file))) found[key] = `/hero/${file}`;
  }
  return found;
}
