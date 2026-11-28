import type { HouseTheme } from "./types";

// Master brand palette — CLAUDE.md §2.4. Mirrored as CSS variables in app/globals.css.
export const housePalette = {
  black: "#0A0807",
  ink: "#16120E",
  umber: "#4F3F2E",
  gold: "#C9A56A",
  goldLight: "#E8CF94",
  champagne: "#F2E6CF",
  ivory: "#FAF5EA",
} as const;

export const houseFonts = {
  display: "var(--font-cormorant)",
  body: "var(--font-jost)",
  label: "var(--font-jost)",
  script: "var(--font-parisienne)",
} as const;

// The house frame (home, shop, services, account) uses the ivory light mode so
// photography leads, with black type and a deep gold that passes contrast on ivory.
// Campaign sections inside it switch to a world theme (e.g. The Couture).
export const house: HouseTheme = {
  id: "house",
  name: "Akshéon",
  shortName: "The House of Akshat Nair",
  mood: ["Cinematic", "Unhurried", "Editorial", "Personal"],
  colors: {
    bg: housePalette.ivory,
    surface: "#EFE6D4",
    text: housePalette.ink,
    muted: "#5E5448",
    accent: "#7A5C2E", // deep gold — 5.5:1 on ivory
    accentAlt: housePalette.gold,
    border: "#E2D6BF",
  },
  fonts: houseFonts,
  motion: { duration: 700, ease: [0.22, 1, 0.36, 1], stagger: 80, reveal: "veil" },
  textures: {},
};
