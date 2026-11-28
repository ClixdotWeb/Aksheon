import Link from "next/link";
import { getProfessionals } from "@/lib/cms";
import { EVENT_TYPES } from "@/lib/booking";
import { PageHero } from "@/components/ui/PageHero";
import { Media } from "@/components/ui/Media";
import { ButtonLink, Container, SectionHeading, TextLink } from "@/components/ui/Section";
import { WorldScope } from "@/components/worlds/WorldScope";

export const metadata = { title: "Styling" };

// Styling — AKSHEON: The Style hub (CLAUDE.md §6). World: house.
export default async function StylingPage() {
  const stylists = await getProfessionals("stylist");
  const services = [
    { n: "01", eyebrow: "Online", title: "Stylist consultation", body: "By video or phone. Share your occasion, receive a curated edit you can shop.", href: "/the-style/consultation", cta: "Begin your consultation" },
    { n: "02", eyebrow: "In person", title: "A stylist for your event", body: "At your home, venue, hotel or studio. Priced by city and occasion.", href: "/the-style/personal-stylist", cta: "Reserve your stylist" },
    { n: "03", eyebrow: "Beauty", title: "Makeup artist", body: "Bridal, HD and airbrush, editorial and evening artists.", href: "/beauty", cta: "Reserve your artist" },
  ];
  const steps = ["Your occasion", "Choose a stylist", "Date & quote", "Confirm", "Your edit"];

  return (
    <>
      <PageHero
        eyebrow="Styling"
        title="A private salon"
        intro="Your personal fashion destination: a stylist on a call, at your event, or beside your makeup artist."
        media="Bride and groom, styled for the day"
        photo="couple-road"
      />

      <Container className="pb-24 md:pb-32">
        <ul className="grid gap-4 md:grid-cols-3">
          {services.map((s) => (
            <li key={s.n}>
              <Link href={s.href} className="group flex h-full min-h-[26rem] flex-col gap-5 border border-world-border p-8 transition-colors duration-(--world-duration) ease-world hover:bg-world-surface">
                <span className="label-caps text-world-accent">{s.n} · {s.eyebrow}</span>
                <span className="font-display text-4xl font-light leading-tight">{s.title}</span>
                <span className="flex-1 text-[0.9375rem] text-world-muted">{s.body}</span>
                <span className="nav-link self-start">{s.cta}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Container>

      <WorldScope element="couture" className="py-20">
        <Container className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
          <div>
            <p className="label-caps text-world-accent">For weddings &amp; photoshoots</p>
            <h2 className="mt-3 font-display text-4xl font-light md:text-5xl">Stylist and makeup, together.</h2>
          </div>
          <ButtonLink href="/contact">Request an appointment</ButtonLink>
        </Container>
      </WorldScope>

      <section className="py-24 md:py-32">
        <Container>
          <SectionHeading title="How a booking unfolds" />
          <ol className="mt-14 grid gap-8 sm:grid-cols-3 lg:grid-cols-5">
            {steps.map((s, i) => (
              <li key={s} className="flex flex-col gap-4">
                <span aria-hidden className="flex items-center gap-3">
                  <span className="size-2.5 rotate-45 bg-world-accent" />
                  {i < steps.length - 1 && <span className="h-px flex-1 bg-world-border" />}
                </span>
                <span className="font-display text-2xl">{s}</span>
              </li>
            ))}
          </ol>
          <p className="mt-12 text-center text-sm text-world-muted">
            For {EVENT_TYPES.map((e) => e.label.toLowerCase()).join(", ")}.
          </p>
        </Container>
      </section>

      <section className="border-t border-world-border py-24 md:py-32">
        <Container>
          <SectionHeading align="left" title="Choose your stylist" action={{ href: "/the-style/stylists", label: "All stylists" }} />
          {stylists.length === 0 ? (
            <div className="mt-10 grid items-center gap-10 md:grid-cols-2">
              <Media label="Fitting in the atelier" src="atelier-mannequin" position="top" sizes="(min-width: 768px) 50vw, 100vw" className="aspect-[4/5]" />
              <div className="flex flex-col gap-5">
                <p className="font-display text-2xl italic text-world-muted">The house&rsquo;s stylists will be introduced here, with their portfolios, cities and calendars.</p>
                <div><TextLink href="/the-style/consultation">Begin with a consultation</TextLink></div>
              </div>
            </div>
          ) : null}
        </Container>
      </section>
    </>
  );
}
