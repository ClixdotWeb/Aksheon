// Booking service — slots, availability, quotes (CLAUDE.md §6, §8: Postgres + Prisma or Cal.com).
// Server-side only. Stubs until the booking backend is chosen.
import type { Booking, ProfessionalType } from "@/lib/types";

export type Slot = { start: string; end: string; available: boolean };

export async function getAvailability(
  _professionalId: string,
  _fromISO: string,
  _toISO: string,
): Promise<Slot[]> {
  return [];
}

export async function createBooking(_input: Omit<Booking, "id" | "status" | "paymentStatus">) {
  throw new Error("Booking service not connected yet");
}

export const EVENT_TYPES = [
  { id: "wedding", label: "Wedding" },
  { id: "engagement", label: "Engagement" },
  { id: "cocktail", label: "Cocktail" },
  { id: "party", label: "Party" },
  { id: "photoshoot", label: "Photoshoot" },
  { id: "personal_wardrobe", label: "Personal Wardrobe" },
] as const;

export const PROFESSIONAL_LABEL: Record<ProfessionalType, string> = {
  stylist: "Stylist",
  makeup_artist: "Makeup Artist",
};
