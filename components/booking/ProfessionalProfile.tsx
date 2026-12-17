import Image from "next/image";
import Link from "next/link";
import type { Professional } from "@/lib/types";
import { doesStyling } from "@/lib/event-booking";
import { formatINR } from "@/lib/format";
import { Ornament } from "@/components/house/Ornament";
import { ButtonLink } from "@/components/ui/Section";

/**
 * A stylist's or makeup artist's profile (CLAUDE.md §6.3), in the house palette: the portrait beside
 * the introduction, then the details that matter when booking (experience, what they do, languages,
 * where they are based, fee), notable work, and the way to book them.
 */
export function ProfessionalProfile({ person }: { person: Professional }) {

  return (
    <div data-text-static className="mx-auto grid w-full max-w-[1300px] gap-12 px-5 pb-24 pt-8 md:px-10 md:pb-32 md:pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-[6vw]">
      <div className="lg:sticky lg:top-[7.5rem] lg:self-start">
        <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-world-surface motion-safe:animate-settle">
          {person.photo && <Image src={person.photo.src} alt={person.photo.alt} fill priority sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover object-[50%_25%]" style={person.photoFocus ? { objectPosition: person.photoFocus } : undefined} />}
        </div>
      </div>

      <div className="lg:pt-6">
        <nav aria-label="Breadcrumb" className="label-caps text-[0.62rem] text-world-muted motion-safe:animate-rise">
          <Link href="/the-style" className="hover:text-world-text">
            The Style
          </Link>
          <span aria-hidden className="mx-3">·</span>
          <Link href="/the-style/stylists" className="hover:text-world-text">
            Stylists
          </Link>
        </nav>
        <p className="label-caps mt-8 text-[0.66rem] text-world-accent motion-safe:animate-rise">{person.specialisations.join(" & ")}</p>
        <h1 className="mt-3 font-display text-[clamp(2.8rem,5.5vw,4.8rem)] font-light leading-[1] text-world-text motion-safe:animate-rise motion-safe:[animation-delay:100ms]">{person.name}</h1>
        <Ornament className="mt-8 w-40" />
        <p className="mt-8 max-w-[38rem] text-[1.05rem] leading-[1.8] text-world-muted motion-safe:animate-rise motion-safe:[animation-delay:220ms]">{person.intro}</p>

        <ProfessionalDetails person={person} />
      </div>
    </div>
  );
}

/** What matters when booking: experience, work, languages, base, fee; what they are known for; and Book. */
export function ProfessionalDetails({ person }: { person: Professional }) {
  const first = person.name.split(" ")[0];
  // Their own booking: a stylist's at The Style, a makeup artist's at Beauty, with them chosen.
  const book = `${doesStyling(person) ? "/the-style/personal-stylist" : "/the-style/makeup-artist"}?with=${encodeURIComponent(person.slug)}`;
  const details: [string, string][] = [
    ["Experience", person.experience ?? `${person.experienceYears} years`],
    ["Work", person.specialisations.join(" & ")],
    ...(person.languages?.length ? [["Languages", person.languages.join(", ")] as [string, string]] : []),
    ...(person.basedIn ? [["Based in", person.basedIn] as [string, string]] : []),
    ["Fee", person.startingFee ? `From ${formatINR(person.startingFee)}` : "Quotation-based pricing"],
  ];
  return (
    <>
      <dl className="mt-10 max-w-[38rem] border-t border-world-border">
        {details.map(([k, v]) => (
          <div key={k} className="grid gap-1 border-b border-world-border py-4 sm:grid-cols-[10rem_1fr]">
            <dt className="label-caps pt-1 text-[0.6rem] text-world-muted">{k}</dt>
            <dd className="text-[1rem] text-world-text">{v}</dd>
          </div>
        ))}
      </dl>

      {person.highlights?.length ? (
        <section className="mt-10 max-w-[38rem]" aria-labelledby={`${person.slug}-known`}>
          <h4 id={`${person.slug}-known`} className="label-caps text-[0.62rem] text-world-muted">
            Known for
          </h4>
          <ul className="mt-4 flex flex-wrap gap-2">
            {person.highlights.map((h) => (
              <li key={h} className="rounded-full border border-world-text/25 px-4 py-2 text-[0.9rem] text-world-text">
                {h}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="mt-12 flex flex-wrap items-center gap-4">
        <ButtonLink href={book}>Book {first}</ButtonLink>
        <ButtonLink href="/the-style/consultation" variant="outline">
          Begin with a consultation
        </ButtonLink>
      </div>
      <p className="mt-5 max-w-[34rem] text-[0.88rem] leading-relaxed text-world-muted">Tell us the occasion, the date and the city: the house confirms {first}&rsquo;s availability and sends a quotation within a working day.</p>
    </>
  );
}

/**
 * A stylist presented in full where they are introduced (The Style page): the portrait on one side, the
 * introduction and every detail on the other, so nothing needs a page of its own. Mirrored for every
 * second stylist.
 */
export function ProfessionalFeature({ person, mirrored }: { person: Professional; mirrored?: boolean }) {
  return (
    <article className="grid items-start gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-[5vw]">
      <div className={`lg:sticky lg:top-[7.5rem] ${mirrored ? "lg:order-2" : ""}`}>
        <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-world-surface">
          {person.photo && <Image src={person.photo.src} alt={person.photo.alt} fill sizes="(min-width: 1024px) 42vw, 100vw" className="object-cover object-[50%_25%]" style={person.photoFocus ? { objectPosition: person.photoFocus } : undefined} />}
        </div>
      </div>
      <div className="lg:pt-4">
        <p className="label-caps text-[0.66rem] text-world-accent">{person.specialisations.join(" & ")}</p>
        <h3 className="mt-3 font-display text-[clamp(2.4rem,4.4vw,3.8rem)] font-light leading-[1.02] text-world-text">{person.name}</h3>
        <Ornament className="mt-7 w-40" />
        <p className="mt-7 max-w-[38rem] text-[1.02rem] leading-[1.8] text-world-muted">{person.intro}</p>
        <ProfessionalDetails person={person} />
      </div>
    </article>
  );
}
