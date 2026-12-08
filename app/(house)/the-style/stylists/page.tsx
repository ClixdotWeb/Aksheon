import { getAllProfessionals } from "@/lib/cms";
import { Container, SectionHeading, TextLink } from "@/components/ui/Section";
import { StylistCard } from "@/components/booking/StylistCard";

export const metadata = { title: "Choose Your Stylist" };

// Choose Your Stylist (CLAUDE.md §6.3): the house's stylists and makeup artists. World: house.
export default async function StylistsPage() {
  const people = await getAllProfessionals();
  return (
    <section className="pb-24 pt-16 md:pb-32 md:pt-24">
      <Container>
        <SectionHeading eyebrow="The Style" title="Choose Your Stylist" intro="The house's stylists and makeup artists: their work, their languages, and where they are based." />
        {people.length ? (
          <ul className="mx-auto mt-16 grid max-w-6xl gap-x-6 gap-y-16 sm:grid-cols-2 xl:max-w-7xl xl:grid-cols-4">
            {people.map((p, i) => (
              <li key={p.id}>
                <StylistCard person={p} priority={i < 4} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mx-auto mt-16 max-w-xl text-center font-display text-[1.6rem] font-light italic text-world-text">The house&rsquo;s stylists will be introduced here.</p>
        )}
        <div className="mt-20 text-center">
          <TextLink href="/the-style/consultation">Not sure who to choose? Begin with a consultation</TextLink>
        </div>
      </Container>
    </section>
  );
}
