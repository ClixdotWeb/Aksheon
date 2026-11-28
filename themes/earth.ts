import type { WorldTheme } from "./types";
import { houseFonts } from "./house";

// CLAUDE.md §3.3 — Natural, grounded. Handmade cream paper, sage and moss, an olive studio
// green and the antique gold of a wax seal (the client's references for The Earth).
export const earth: WorldTheme = {
  id: "earth",
  name: "Akshéon: The Earth",
  shortName: "The Earth",
  mood: ["Natural", "Peaceful", "Authentic", "Grounded"],
  colors: {
    bg: "#F1ECE2", // handmade cream paper
    surface: "#FAF7F0", // raw cotton
    text: "#2E3224", // moss ink
    muted: "#66665A",
    accent: "#56653A", // moss (≈ 6.4:1 on the paper)
    accentAlt: "#A07A3C", // antique gold, the wax seal
    border: "#D8D2C1",
  },
  fonts: {
    ...houseFonts,
    // TODO: warm humanist serif for display.
  },
  motion: { duration: 1100, ease: [0.45, 0, 0.55, 1], stagger: 140, reveal: "bloom" },
  transition: "leafDissolve",
  textures: {
    background: "/assets/textures/earth/paper-grain.avif",
    overlay: "/assets/textures/earth/leaf-shadow.avif",
  },
};
