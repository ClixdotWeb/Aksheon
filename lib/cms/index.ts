// CMS client. Backed by seed data until Sanity is connected (CLAUDE.md §8).
import type { ElementId } from "@/themes/types";
import type { Collection, Professional, ProfessionalType } from "@/lib/types";
import { swarnamayuraCollection } from "@/lib/seed/swarnamayura";
import { professionals as seededProfessionals } from "@/lib/seed/professionals";

const collections: Collection[] = [swarnamayuraCollection];
const professionals: Professional[] = seededProfessionals;

export async function getCollection(element: ElementId, slug: string) {
  return collections.find((c) => c.element === element && c.slug === slug) ?? null;
}

export async function getCollections(element?: ElementId) {
  return collections.filter((c) => !element || c.element === element);
}

export async function getProfessionals(type: ProfessionalType) {
  return professionals.filter((p) => p.type === type);
}

export async function getProfessional(type: ProfessionalType, slug: string) {
  return professionals.find((p) => p.type === type && p.slug === slug) ?? null;
}

/** Everyone the house books, stylists and makeup artists together, for the directory. */
export async function getAllProfessionals() {
  return professionals;
}
