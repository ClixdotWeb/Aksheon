import Image from "next/image";
import Link from "next/link";
import type { Professional } from "@/lib/types";
import { formatINR } from "@/lib/format";

/** The profile's address: stylists under The Style, makeup artists under Beauty. */
export const profileHref = (p: Professional) => (p.type === "makeup_artist" ? `/beauty/artists/${p.slug}` : `/the-style/stylists/${p.slug}`);

/**
 * A stylist or makeup artist, as the directory shows them (CLAUDE.md §6.3): portrait, name, what they
 * do, experience and languages, where they are based, fee or quotation, and the way to their profile.
 */
export function StylistCard({ person, priority }: { person: Professional; priority?: boolean }) {
  const href = profileHref(person);
  return (
    <article className="group flex flex-col">
      <Link href={href} className="relative block aspect-[4/5] overflow-hidden rounded-2xl bg-world-surface" aria-label={`${person.name}, view profile`}>
        {person.photo && (
          <Image
            src={person.photo.src}
            alt={person.photo.alt}
            fill
            priority={priority}
            sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw"
            className="object-cover object-[50%_25%] transition-transform duration-[1200ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
            style={person.photoFocus ? { objectPosition: person.photoFocus } : undefined}
          />
        )}
      </Link>
      <p className="label-caps mt-5 text-[0.62rem] text-world-accent">{person.specialisations.join(" & ")}</p>
      <h3 className="mt-2 font-display text-[1.9rem] font-light leading-tight text-world-text">
        <Link href={href} className="hover:underline hover:decoration-1 hover:underline-offset-4">
          {person.name}
        </Link>
      </h3>
      <p className="mt-2 text-[0.92rem] leading-relaxed text-world-muted">
        {person.experience ?? `${person.experienceYears} years`} of experience
        {person.languages?.length ? ` · ${person.languages.join(", ")}` : ""}
      </p>
      {person.basedIn && <p className="text-[0.92rem] text-world-muted">Based in {person.basedIn}</p>}
      <div className="mt-4 flex items-center justify-between gap-4 border-t border-world-border pt-4">
        <span className="text-[0.9rem] text-world-text">{person.startingFee ? `From ${formatINR(person.startingFee)}` : "Quotation-based pricing"}</span>
        <Link href={href} className="nav-link text-[0.68rem]">
          View profile
        </Link>
      </div>
    </article>
  );
}
