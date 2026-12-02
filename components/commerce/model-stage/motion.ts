// The motion language of the model stages, shared by every product that shows a model by size.
// The Luxe Linen Set's lineup (SizeLineup) set it: 700ms on the house ease, a swipe that becomes a
// drag after 6px and always counts once past 40px, and a 200ms crossfade when motion is reduced.

/** The house ease (CLAUDE.md §3.1), as a cubic-bezier array for Framer Motion. */
export const EASE_HOUSE = [0.22, 1, 0.36, 1] as const;
/** The lineup's one transition: every model slides and changes state on it. */
export const LINEUP_MOTION = "700ms cubic-bezier(0.22, 1, 0.36, 1)";

/** px before a touch becomes a drag. */
export const DRAG_SLOP = 6;
/** px of drag that is always worth one step. */
export const FLICK = 40;

/**
 * Another size in a line of poses (side, front, back): each pose crossfades to the new size in 650ms
 * (the class duration-[650ms] in SizeLineup), the centre first and every pose outward `wave` ms later.
 */
export const TURN = { wave: 70 } as const;
