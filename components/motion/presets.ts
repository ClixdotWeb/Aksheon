// Motion presets derive from each theme's `motion` block (themes/*.ts).
// Animate transform & opacity only (plus clip-path/masks) — CLAUDE.md §3.6.
// Libraries to add when building: framer-motion, gsap (+ ScrollTrigger), lenis.
import type { ThemeMotion } from "@/themes/types";

export function toSeconds(motion: ThemeMotion) {
  return { duration: motion.duration / 1000, stagger: motion.stagger / 1000 };
}
