import type { WorldTheme } from "./types";
import { houseFonts, housePalette } from "./house";

// CLAUDE.md §3.4 — Expressive. Gallery white; accents may be overridden per capsule.
export const art: WorldTheme = {
  id: "art",
  name: "Akshéon: The Art",
  shortName: "The Art",
  mood: ["Creative", "Expressive", "Unconventional", "Imaginative"],
  colors: {
    bg: "#FBFAF7",
    surface: "#FFFFFF",
    text: "#141414",
    muted: "#5E5E5E",
    accent: "#7A5C2E", // the house's deep gold (as The Fit and the house) — 6:1 on gallery white
    accentAlt: housePalette.gold,
    border: "#E4E1DA",
  },
  fonts: {
    ...houseFonts,
    // TODO: characterful display face + editorial italic.
  },
  motion: { duration: 650, ease: [0.65, 0, 0.35, 1], stagger: 90, reveal: "brush" },
  transition: "paintStroke",
  textures: {
    decor: ["/assets/textures/art/brush-mask.svg"],
  },
};
