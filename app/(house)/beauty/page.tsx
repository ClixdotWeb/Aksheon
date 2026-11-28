import { PageHero } from "@/components/ui/PageHero";
import { Media } from "@/components/ui/Media";
import type { PhotoKey } from "@/lib/media";
import { ButtonLink, Container, SectionHeading } from "@/components/ui/Section";

export const metadata = { title: "Beauty" };

// Beauty — makeup artist booking, same system as stylists (CLAUDE.md §6.4). World: house.
export default function BeautyPage() {
  const specialities = [
    { title: "Bridal", media: "Bridal makeup", photo: "bridal-closeup" as PhotoKey },
    { title: "HD & airbrush", media: "Luminous skin", photo: "glow-portrait" as PhotoKey },
    { title: "Editorial", media: "Gold eye", photo: "makeup-eye" as PhotoKey },
    { title: "Evening & party", media: "Evening look", photo: "kundan-portrait" as PhotoKey },
  ];
  return (
    <>
      <PageHero
        eyebrow="Beauty"
        title="For your most photographed day"
        intro="Makeup artists chosen by the house, booked with your look, in your city."
        media="A makeup artist at work"
        photo="makeup-blush"
        actions={[{ href: "/contact", label: "Reserve your artist" }]}
      />

      <section className="py-24 md:py-32">
        <Container>
          <SectionHeading title="Specialities" intro="Choose the artist for the moment." />
          <ul className="mt-14 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {specialities.map((s) => (
              <li key={s.title} className="flex flex-col gap-4">
                <Media label={s.media} src={s.photo} position="top" sizes="(min-width: 1024px) 25vw, 50vw" className="aspect-[3/4]" />
                <span className="font-display text-2xl">{s.title}</span>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <section className="border-t border-world-border py-24">
        <Container className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
          <div>
            <p className="label-caps text-world-accent">Weddings &amp; photoshoots</p>
            <h2 className="mt-3 font-display text-4xl font-light md:text-5xl">Stylist and makeup, together.</h2>
          </div>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/the-style" variant="outline">Meet the stylists</ButtonLink>
            <ButtonLink href="/contact">Request an appointment</ButtonLink>
          </div>
        </Container>
      </section>
    </>
  );
}
