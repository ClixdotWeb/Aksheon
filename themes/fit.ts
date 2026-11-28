import type { WorldTheme } from "./types";
import { houseFonts, housePalette } from "./house";

// CLAUDE.md §3.2 — Young, energetic. Accent colour awaiting client confirmation (§12).
export const fit: WorldTheme = {
  id: "fit",
  name: "Akshéon: The Fit",
  shortName: "The Fit",
  mood: ["Young", "Energetic", "Confident", "Effortless"],
  colors: {
    bg: "#F4F3EF",
    surface: "#FFFFFF",
    text: "#1E1F22",
    muted: "#5C5F66",
    // Deep gold, as The Couture's sections (the client asked to drop the electric cobalt).
    accent: "#7A5C2E",
    accentAlt: housePalette.gold, // thin gold thread back to the house
    border: "#D8D7D2",
  },
  fonts: {
    ...houseFonts,
    // TODO: bold condensed grotesk for headlines.
  },
  motion: { duration: 320, ease: "spring", stagger: 40, reveal: "snap" },
  transition: "wipe",
  textures: {},
};
