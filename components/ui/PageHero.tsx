import { Media } from "./Media";
import type { PhotoKey } from "@/lib/media";
import { ButtonLink } from "./Section";

/** Editorial page opener: full-bleed image with title, or a quiet text-only variant. */
export function PageHero({
  eyebrow,
  title,
  intro,
  media,
  photo,
  actions = [],
  tagline,
}: {
  eyebrow: string;
  title: string;
  intro?: string;
  media?: string;
  photo?: PhotoKey;
  tagline?: string;
  actions?: { href: string; label: string; variant?: "solid" | "outline" }[];
}) {
  if (!media) {
    return (
      <section className="mx-auto max-w-[1440px] px-5 pb-16 pt-20 text-center md:px-10 md:pb-24 md:pt-28">
        <p className="label-caps text-world-accent">{eyebrow}</p>
        <h1 className="heading-caps mx-auto mt-6 max-w-4xl text-[clamp(2.75rem,7vw,6rem)] text-world-text">{title}</h1>
        {intro && <p className="mx-auto mt-6 max-w-xl text-[1.05rem] leading-relaxed text-world-muted">{intro}</p>}
        {actions.length > 0 && (
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            {actions.map((a) => (
              <ButtonLink key={a.href + a.label} href={a.href} variant={a.variant}>
                {a.label}
              </ButtonLink>
            ))}
          </div>
        )}
      </section>
    );
  }
  return (
    <section className="relative flex min-h-[78svh] items-end overflow-hidden">
      <Media label={media} src={photo} position="top" priority sizes="100vw" className="absolute inset-0" />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-world-bg/85 via-world-bg/10 to-transparent" />
      <div className="relative mx-auto w-full max-w-[1440px] px-5 pb-14 md:px-10 md:pb-20">
        <p className="label-caps text-world-accent">{eyebrow}</p>
        <h1 className="mt-5 font-display text-[clamp(2.25rem,9.5vw,9rem)] font-light uppercase leading-[0.88] tracking-[0.04em]">
          {title}
        </h1>
        {tagline && <p className="mt-3 font-script text-[clamp(1.6rem,3vw,2.4rem)] text-world-accent-alt">{tagline}</p>}
        {intro && <p className="mt-5 max-w-xl text-[1.05rem] leading-relaxed text-world-muted">{intro}</p>}
        {actions.length > 0 && (
          <div className="mt-8 flex flex-wrap gap-3">
            {actions.map((a) => (
              <ButtonLink key={a.href + a.label} href={a.href} variant={a.variant}>
                {a.label}
              </ButtonLink>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
