import type { WorldTheme } from "./types";
import { houseFonts } from "./house";

// CLAUDE.md §3.5 — Precise, digital. Gold becomes a cool platinum-gold.
export const future: WorldTheme = {
  id: "future",
  name: "Akshéon: The Future",
  shortName: "The Future",
  mood: ["Futuristic", "Innovative", "Technological", "Experimental"],
  // The lookbook palette: white, a cool off-white, near-black ink and hairline rules, with the
  // house gold turned cool (platinum-gold) as the one accent.
  colors: {
    bg: "#FFFFFF",
    surface: "#F2F3F3",
    text: "#111111",
    muted: "#5F6366",
    accent: "#7C6C44", // platinum-gold, 5:1 on white
    accentAlt: "#B8A77A",
    border: "#E2E4E4",
  },
  fonts: {
    ...houseFonts,
    // A tall, condensed sans for the lookbook's wordmarks and headings.
    display: "var(--font-oswald)",
  },
  motion: { duration: 450, ease: [0.16, 1, 0.3, 1], stagger: 30, reveal: "decode" },
  transition: "pixelResolve",
  textures: {
    overlay: "/assets/textures/future/grid.svg",
  },
};
