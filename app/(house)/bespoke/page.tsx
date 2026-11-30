import Link from "next/link";
import { BESPOKE_STAGES } from "@/lib/types";
import { CustomFitHero } from "@/components/house/CustomFitHero";
import { MeasureGuide } from "@/components/house/MeasureGuide";
import { Media } from "@/components/ui/Media";
import { ButtonLink, Container, SectionHeading } from "@/components/ui/Section";
import { CustomFitProcess } from "@/components/home/sections";
import jacket from "@/public/assets/collections/collection-banner/thefitbanner.jpg";

export const metadata = { title: "Custom Fit" };

// Custom Fit / Bespoke (CLAUDE.md §4.5). World: house.
// TODO: the 8-step configurator (components/bespoke) and quote request.
export default function BespokePage() {
  const starts = [
    { title: "Begin from a piece", body: "Choose a design from any collection, then change its fabric, motif, cut and measure.", href: "/shop", cta: "Choose a piece", media: "A collection piece", photo: { src: jacket.src, alt: "A black tailored jacket over the back of a chair in a pale studio" } },
    { title: "Begin from a blank canvas", body: "Bring an occasion and an idea. The design team draws it with you.", href: "/contact?about=custom-fit", cta: "Request an appointment", media: "A dress form", photo: "world-future" as const },
  ];
  const steps = ["Base piece", "Fabric & colour", "Motif & embroidery", "Cut, sleeve & neckline", "Measurements", "Notes & references", "Quote", "Confirmation"];

  return (
    <>
      <CustomFitHero />

      <CustomFitProcess />

      <MeasureGuide />

      <section id="begin" className="scroll-mt-24 py-24 md:py-32">
        <Container>
          <SectionHeading title="Two ways to begin" />
          <ul className="mt-14 grid gap-5 md:grid-cols-2">
            {starts.map((s) => (
              <li key={s.title} className="flex flex-col gap-5">
                <Media label={s.media} src={s.photo} position="top" sizes="(min-width: 768px) 50vw, 100vw" className="aspect-[4/5]" />
                <h3 className="font-display text-3xl font-light">{s.title}</h3>
                <p className="max-w-md text-world-muted">{s.body}</p>
                <div>
                  <ButtonLink href={s.href} variant="outline">{s.cta}</ButtonLink>
                </div>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <section className="pb-24 md:pb-32">
        <Container className="grid gap-12 lg:grid-cols-2">
          <div>
            <SectionHeading align="left" eyebrow="Designing your piece" title="Eight considered choices" />
            <ol className="mt-10 grid gap-x-8 sm:grid-cols-2">
              {steps.map((s, i) => (
                <li key={s} className="flex items-center gap-4 border-t border-world-border py-4">
                  <span className="label-caps w-6 text-world-accent">{String(i + 1).padStart(2, "0")}</span>
                  {s}
                </li>
              ))}
            </ol>
          </div>
          <div>
            <SectionHeading align="left" eyebrow="After you request" title="Follow it in the atelier" />
            <ol className="mt-10">
              {BESPOKE_STAGES.map((s) => (
                <li key={s} className="flex items-center gap-4 border-t border-world-border py-4">
                  <span aria-hidden className="size-2 rotate-45 border border-world-accent" />
                  {s}
                </li>
              ))}
            </ol>
            <p className="mt-6 text-sm text-world-muted">
              Every stage, with photographs, appears in{" "}
              <Link href="/account/bespoke" className="underline underline-offset-4">your account</Link>.
            </p>
          </div>
        </Container>
      </section>
    </>
  );
}
