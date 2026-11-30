import type { CSSProperties } from "react";
import type { AnyTheme, ElementId, WorldTheme } from "./types";
import { house } from "./house";
import { couture } from "./couture";
import { fit } from "./fit";
import { earth } from "./earth";
import { art } from "./art";
import { future } from "./future";

export * from "./types";
export { house };

export const worlds: Record<ElementId, WorldTheme> = { couture, fit, earth, art, future };

/** Map a theme to the --world-* CSS variables consumed by Tailwind (see app/globals.css). */
export function themeToCssVars(theme: AnyTheme): CSSProperties {
  const { colors, fonts, motion } = theme;
  return {
    "--world-bg": colors.bg,
    "--world-surface": colors.surface,
    "--world-text": colors.text,
    "--world-muted": colors.muted,
    "--world-accent": colors.accent,
    "--world-accent-alt": colors.accentAlt,
    "--world-border": colors.border,
    "--world-font-display": fonts.display,
    "--world-font-body": fonts.body,
    "--world-font-label": fonts.label,
    "--world-font-script": fonts.script ?? fonts.display,
    "--world-duration": `${motion.duration}ms`,
    "--world-ease":
      motion.ease === "spring" ? "cubic-bezier(0.34, 1.56, 0.64, 1)" : `cubic-bezier(${motion.ease.join(", ")})`,
  } as CSSProperties;
}

/** For what belongs to the house wherever it opens (menu, search, bag): never the world's tint. */
export const houseVars = () => themeToCssVars(house);
