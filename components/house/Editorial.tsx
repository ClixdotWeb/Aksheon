import Link from "next/link";
import { Media } from "@/components/ui/Media";
import { Reveal } from "@/components/motion/Reveal";
import { SplitText } from "@/components/motion/SplitText";
import type { PhotoKey } from "@/lib/media";
import { LogoMark } from "./LogoMark";

/**
 * The editorial layout of the styling and makeup page: square-edged photographs, wide margins and
 * quiet type.
 *
 *   EditorialBand   a cloth photographed close, full width; a portrait hung over its lower edge;
 *                   the house logo beside it.
 *   EditorialIntro  a portrait with the house's name turning round its corner, and a column of
 *                   text set towards it.
 *   EditorialRow    photographs edge to edge, each with its words below (phones: a row to swipe).
 *
 * `mirrored` swaps the sides, so a second chapter answers the first.
 * Motion: rises as each is reached, and the one turning line of type; transform and opacity only.
 */

type Photo = PhotoKey | { src: string; alt: string };
type Action = { href: string; label: string };

const pill =
  "label-caps inline-flex min-h-14 items-center justify-center rounded-full border border-world-text/80 px-10 text-world-text transition-colors duration-500 hover:bg-world-text hover:text-world-bg";

export function EditorialBand({
  cloth,
  clothClass = "",
  portrait,
  portraitClass = "object-[50%_20%]",
  title,
  as: Title = "h1",
  id,
  mirrored = false,
}: {
  cloth: PhotoKey;
  /** Where the cloth's crop sits, as a Tailwind object-position class written out in full. */
  clothClass?: string;
  portrait: Photo;
  /** Where the portrait's crop sits, as a Tailwind object-position class written out in full. */
  portraitClass?: string;
  title: string;
  as?: "h1" | "h2";
  /** For a chapter linked to from elsewhere on the page. */
  id?: string;
  mirrored?: boolean;
}) {
  const first = Title === "h1"; // on screen as the page opens
  return (
    <section
      id={id}
      data-text-static
      className="relative scroll-mt-[4.5rem] [--band:min(53.3vw,92svh)] md:mb-[calc(var(--band)*0.11)] md:h-[var(--band)] md:scroll-mt-[5.25rem]"
    >
      <div className="absolute inset-x-0 top-0 h-[29rem] overflow-hidden md:h-full">
        <div className={`absolute inset-0 ${first ? "motion-safe:animate-settle" : ""}`}>
          <Media label="" src={cloth} priority={first} sizes="100vw" className="absolute inset-0" imgClassName={clothClass} />
        </div>
        <div aria-hidden className="absolute inset-0 bg-house-black/25" />
        {/* Darker behind the logo, so it reads over the cloth (CLAUDE.md §2.2) */}
        <div
          aria-hidden
          className={`absolute inset-0 bg-[linear-gradient(180deg,color-mix(in_srgb,var(--house-black)_60%,transparent),transparent_75%)] ${
            mirrored
              ? "md:bg-[linear-gradient(90deg,color-mix(in_srgb,var(--house-black)_68%,transparent)_15%,transparent_85%)]"
              : "md:bg-[linear-gradient(270deg,color-mix(in_srgb,var(--house-black)_68%,transparent)_15%,transparent_85%)]"
          }`}
        />
      </div>

      {/* The logo, and what the page is */}
      <Reveal
        className={`relative flex flex-col items-center px-6 pb-9 pt-12 text-center text-house-ivory md:absolute md:inset-y-0 md:w-[46%] md:justify-center md:p-0 ${
          mirrored ? "md:left-[4%]" : "md:right-[4%]"
        }`}
      >
        <LogoMark className={`w-[13rem] md:w-[clamp(14rem,22vw,25rem)] ${first ? "motion-safe:animate-rise" : "rv-rise"}`} />
        <Title className={`mt-6 font-display text-[1.35rem] font-light leading-snug md:mt-8 md:text-[clamp(1.35rem,1.9vw,2rem)] ${first ? "motion-safe:animate-rise motion-safe:[animation-delay:180ms]" : "rv-rise [--rv-delay:180ms]"}`}>
          {title}
        </Title>
      </Reveal>

      {/* The portrait, hung over the band's lower edge */}
      <div
        className={`relative mx-auto aspect-[448/612] w-[74vw] max-w-[24rem] overflow-hidden md:absolute md:top-[15.2%] md:mx-0 md:h-[95.6%] md:w-auto md:max-w-none ${
          mirrored ? "md:right-[12.6%]" : "md:left-[12.6%]"
        }`}
      >
        <Media label="" src={portrait} priority={first} sizes="(min-width: 768px) 38vw, 74vw" className="absolute inset-0" imgClassName={portraitClass} />
      </div>
    </section>
  );
}

/** The house's name, set round a circle. */
export function TurningName({ text, className }: { text: string; className: string }) {
  const id = `turn-${text.replace(/\W/g, "").toLowerCase()}`;
  const line = `${text} · `.repeat(3).toUpperCase();
  return (
    <svg aria-hidden viewBox="0 0 160 160" className={`motion-safe:animate-turn ${className}`}>
      <defs>
        <path id={id} d="M80 80m-70 0a70 70 0 1 1 140 0a70 70 0 1 1 -140 0" />
      </defs>
      <text className="fill-current font-display text-[11.5px]">
        <textPath href={`#${id}`} textLength="436" lengthAdjust="spacing">
          {line}
        </textPath>
      </text>
    </svg>
  );
}

export function EditorialIntro({
  title,
  paragraphs,
  photo,
  photoClass = "object-[50%_25%]",
  around,
  primary,
  secondary,
  mirrored = false,
}: {
  title: string;
  paragraphs: string[];
  photo: Photo;
  photoClass?: string;
  /** The name that turns round the photograph's corner. */
  around: string;
  primary?: Action;
  secondary?: Action;
  mirrored?: boolean;
}) {
  return (
    <section className="overflow-x-clip py-20 md:pb-24 md:pt-16">
      <div className={`mx-auto grid w-full max-w-[1600px] items-center gap-14 px-6 md:gap-0 md:px-0 ${mirrored ? "md:grid-cols-[12.7fr_32.5fr_7fr_47.8fr]" : "md:grid-cols-[47.8fr_7fr_32.5fr_12.7fr]"}`}>
        <Reveal className={`flex flex-col items-start md:row-start-1 ${mirrored ? "md:col-start-4 md:pr-10" : "md:col-start-1 md:items-end md:pl-10 md:text-right"}`}>
            <h2 className="heading-caps text-[clamp(1.9rem,2.7vw,2.9rem)] text-world-text">
              <SplitText text={title} />
            </h2>
            <span aria-hidden className="mt-8 block h-px w-5 bg-world-text" />
            <div className="mt-8 flex max-w-[27rem] flex-col gap-5 text-[0.98rem] leading-[1.8] text-world-muted">
              {paragraphs.map((p, i) => (
                <p key={p} className="rv-rise" style={{ ["--rv-delay" as string]: `${300 + i * 120}ms` }}>
                  {p}
                </p>
              ))}
            </div>
            {(primary || secondary) && (
              <div className={`rv-rise mt-10 flex flex-wrap items-center gap-x-8 gap-y-5 [--rv-delay:650ms] ${mirrored ? "" : "md:justify-end"}`}>
                {primary && (
                  <Link href={primary.href} className={pill}>
                    {primary.label}
                  </Link>
                )}
                {secondary && (
                  <Link href={secondary.href} className="underline-link text-[0.72rem] text-world-text">
                    {secondary.label}
                  </Link>
                )}
              </div>
            )}
        </Reveal>

        <Reveal className={`relative md:row-start-1 md:mx-0 ${mirrored ? "ml-10 md:col-start-2" : "mr-10 md:col-start-3"}`}>
          <TurningName
            text={around}
            className={`absolute top-0 size-28 text-world-text md:size-[clamp(8rem,12.5vw,13rem)] ${
              mirrored ? "left-0 -translate-x-[35%] -translate-y-[42%]" : "right-0 translate-x-[35%] -translate-y-[42%]"
            }`}
          />
          <div className="rv-rise relative overflow-hidden">
            <Media label="" src={photo} sizes="(min-width: 768px) 33vw, 85vw" className="aspect-[390/450]" imgClassName={photoClass} />
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export type EditorialItem = { label: string; title: string; body: string; photo: Photo; photoClass?: string; href?: string; cta?: string };

export function EditorialRow({ items, label }: { items: EditorialItem[]; label: string }) {
  const four = items.length === 4;
  return (
    <section aria-label={label} className="pb-24 md:pb-32">
      <Reveal
        as="ul"
        threshold={0.1}
        className={`flex snap-x snap-mandatory scroll-px-6 gap-4 overflow-x-auto px-6 [scrollbar-width:none] md:grid md:gap-x-[1.8vw] md:overflow-visible md:px-0 ${four ? "md:grid-cols-4" : "md:grid-cols-3"}`}
      >
        {items.map((c, i) => {
          const inner = (
            <>
              <Media
                label=""
                src={c.photo}
                sizes={four ? "(min-width: 768px) 25vw, 74vw" : "(min-width: 768px) 33vw, 74vw"}
                className="aspect-[385/475]"
                imgClassName={`transition-transform duration-[1200ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03] ${c.photoClass ?? "object-[50%_20%]"}`}
              />
              <div className="flex flex-1 flex-col pt-6 md:px-6">
                <p className="label-caps text-[0.64rem] text-house-gold-deep">{c.label}</p>
                <h3 className="mt-3 font-display text-[1.6rem] font-light leading-tight text-world-text">{c.title}</h3>
                <p className="mt-3 max-w-[22rem] text-[0.93rem] leading-relaxed text-world-muted">{c.body}</p>
                {c.href && c.cta && <span className="underline-link mt-6 self-start text-[0.7rem] text-world-text">{c.cta}</span>}
              </div>
            </>
          );
          return (
            <li key={c.title} className="rv-rise w-[74vw] shrink-0 snap-start md:w-auto" style={{ ["--rv-delay" as string]: `${i * 120}ms` }}>
              {c.href ? (
                <Link href={c.href} className="group flex h-full flex-col">
                  {inner}
                </Link>
              ) : (
                <div className="group flex h-full flex-col">{inner}</div>
              )}
            </li>
          );
        })}
      </Reveal>
    </section>
  );
}
