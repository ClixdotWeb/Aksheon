import type { WorldTheme } from "./types";
import { houseFonts } from "./house";
import { swarnamayura } from "./collections/swarnamayura";

// CLAUDE.md §3.1 — Royal, timeless. Swarnamayura is the reference implementation.
const sm = swarnamayura.palette;

export const couture: WorldTheme = {
  id: "couture",
  name: "Akshéon: The Couture",
  shortName: "The Couture",
  mood: ["Royal", "Timeless", "Sophisticated", "Extravagant"],
  colors: {
    bg: sm.night,
    surface: sm.bronzeDark,
    text: sm.ivorySilk,
    muted: "#C9B58F",
    accent: sm.gold,
    accentAlt: sm.antiqueGold,
    border: sm.bronze,
  },
  fonts: {
    ...houseFonts,
    // TODO: high-contrast didone (e.g. Bodoni Moda) for all-caps titles.
  },
  motion: { duration: 1000, ease: [0.22, 1, 0.36, 1], stagger: 120, reveal: "veil" },
  transition: "lightBeam",
  textures: {
    background: "/assets/textures/couture/bronze-plaster.avif",
    decor: ["/assets/textures/couture/vine-corner.svg"],
  },
};
