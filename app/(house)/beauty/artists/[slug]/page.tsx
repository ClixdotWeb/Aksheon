import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAllProfessionals, getProfessional } from "@/lib/cms";
import { ProfessionalProfile } from "@/components/booking/ProfessionalProfile";

// Built ahead of time, and nothing without its slug: no placeholder to show first.
export const instant = false;

export async function generateStaticParams() {
  const artists = (await getAllProfessionals()).filter((p) => p.type === "makeup_artist");
  // Nothing to build yet: one placeholder address keeps the route valid until the first artist is added.
  return artists.length ? artists.map((p) => ({ slug: p.slug })) : [{ slug: "_" }];
}

export async function generateMetadata({ params }: PageProps<"/beauty/artists/[slug]">): Promise<Metadata> {
  const p = await getProfessional("makeup_artist", (await params).slug);
  return p ? { title: `${p.name}, ${p.specialisations.join(" & ")}`, description: p.intro.slice(0, 160) } : {};
}

// Makeup artist profile: the same model and page as stylists, type "makeup_artist" (CLAUDE.md §6.4).
export default async function ArtistPage({ params }: PageProps<"/beauty/artists/[slug]">) {
  const person = await getProfessional("makeup_artist", (await params).slug);
  if (!person) notFound();
  return <ProfessionalProfile person={person} />;
}
