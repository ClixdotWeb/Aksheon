import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAllProfessionals, getProfessional } from "@/lib/cms";
import { ProfessionalProfile } from "@/components/booking/ProfessionalProfile";

// Built ahead of time, and nothing without its slug: no placeholder to show first.
export const instant = false;

export async function generateStaticParams() {
  return (await getAllProfessionals()).filter((p) => p.type === "stylist").map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/the-style/stylists/[slug]">): Promise<Metadata> {
  const p = await getProfessional("stylist", (await params).slug);
  return p ? { title: `${p.name}, ${p.specialisations.join(" & ")}`, description: p.intro.slice(0, 160) } : {};
}

// Stylist profile (CLAUDE.md §6.3). World: house.
export default async function StylistPage({ params }: PageProps<"/the-style/stylists/[slug]">) {
  const person = await getProfessional("stylist", (await params).slug);
  if (!person) notFound();
  return <ProfessionalProfile person={person} />;
}
