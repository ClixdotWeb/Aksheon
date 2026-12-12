import type { ElementId } from "@/themes/types";

/**
 * Worlds not yet open to customers. Each keeps its full page in the code, untouched; while it is
 * listed here, its address (and every page beneath it) shows the coming-soon door instead
 * (components/worlds/ComingSoon.tsx). To launch a world, take it off this list.
 */
export const COMING_SOON: readonly ElementId[] = ["art", "future"];

export const isComingSoon = (id: ElementId) => COMING_SOON.includes(id);
