"use client";

/** What /api/tryon says: offered or not, the house's models, and today's allowance left. */
export type TryOnStatus = { ready: boolean; models: { id: string; src: string; label: string }[]; left: number; limit: number };

let asked: Promise<TryOnStatus> | null = null;
/** Asked once a page visit (again when `fresh`, for the allowance as it stands). */
export function tryOnStatus(fresh = false): Promise<TryOnStatus> {
  if (!asked || fresh)
    asked = fetch("/api/tryon", { cache: "no-store" })
      .then((r) => r.json() as Promise<TryOnStatus>)
      .catch(() => ({ ready: false, models: [], left: 0, limit: 0 }));
  return asked;
}
