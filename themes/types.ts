// Theme contract — CLAUDE.md §8.2. Every world exports this shape so components stay shared.

export const ELEMENT_IDS = ["couture", "fit", "earth", "art", "future"] as const;
export type ElementId = (typeof ELEMENT_IDS)[number];

export function isElementId(value: string): value is ElementId {
  return (ELEMENT_IDS as readonly string[]).includes(value);
}

export type ThemeColors = {
  bg: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  accentAlt: string;
  border: string;
};

/** CSS font-family values, usually `var(--font-…)` set by next/font in app/layout.tsx. */
export type ThemeFonts = {
  display: string;
  body: string;
  label: string;
  script?: string;
};

export type RevealStyle = "veil" | "snap" | "bloom" | "brush" | "decode";
export type WorldTransitionStyle =
  | "lightBeam"
  | "wipe"
  | "leafDissolve"
  | "paintStroke"
  | "pixelResolve";

export type ThemeMotion = {
  /** Base duration in ms. */
  duration: number;
  /** Cubic-bezier control points, or a spring. */
  ease: [number, number, number, number] | "spring";
  /** Stagger between children in ms. */
  stagger: number;
  reveal: RevealStyle;
};

export type ThemeTextures = {
  background?: string;
  overlay?: string;
  decor?: string[];
};

export type WorldTheme = {
  id: ElementId;
  /** Display name, e.g. "Akshéon: The Couture". */
  name: string;
  /** URL-safe short name, e.g. "The Couture". */
  shortName: string;
  mood: string[];
  colors: ThemeColors;
  fonts: ThemeFonts;
  motion: ThemeMotion;
  transition: WorldTransitionStyle;
  textures: ThemeTextures;
};

/** The house frame sits above the five worlds (home, The Style, account…). */
export type HouseTheme = Omit<WorldTheme, "id" | "transition"> & { id: "house" };

export type AnyTheme = WorldTheme | HouseTheme;
