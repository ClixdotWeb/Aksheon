import Link from "next/link";
import { Reveal } from "@/components/motion/Reveal";
import { SplitText } from "@/components/motion/SplitText";

/**
 * The quieter pieces of the styling and makeup page (its photographs are in Editorial.tsx):
 *
 *   SalonHeading  a centred heading over the gold rule.
 *   SalonSteps    how it unfolds: numbered steps, as Custom Fit's "Made for one".
 *   SalonBand     a closing invitation on the faded damask of "Heritage, worn beautifully".
 *
 * Motion: each rises into view as it is reached. Transform and opacity only.
 */

type Action = { href: string; label: string };

const solid =
  "label-caps inline-flex min-h-14 items-center justify-center rounded-full border border-house-umber-deep bg-house-umber-deep px-10 text-house-parchment transition-colors duration-500 hover:border-house-gold-deep hover:bg-house-gold-deep";
/** The gold rule with its diamond, as under the logo. */
export function Ornament({ className = "" }: { className?: string }) {
  return (
    <span aria-hidden className={`flex items-center gap-3 text-house-gold ${className}`}>
      <span className="h-px w-10 bg-current" />
      <span className="size-1.5 rotate-45 bg-current" />
      <span className="h-px w-10 bg-current" />
    </span>
  );
}

/** A centred heading for the sections below the hero. */
export function SalonHeading({ eyebrow, title, intro }: { eyebrow: string; title: string; intro?: string }) {
  return (
    <Reveal className="mx-auto flex max-w-2xl flex-col items-center text-center">
      <p className="label-caps text-[0.68rem] text-house-gold-deep [letter-spacing:0.35em]">
        <SplitText text={eyebrow} />
      </p>
      <h2 className="heading-caps mt-5 text-[clamp(2rem,3.6vw,3.25rem)] text-world-text">
        <SplitText text={title} delay={150} />
      </h2>
      <Ornament className="mt-6" />
      {intro && <p className="rv-rise mt-6 max-w-xl text-[0.98rem] leading-relaxed text-world-muted [--rv-delay:500ms]">{intro}</p>}
    </Reveal>
  );
}

/**
 * How it unfolds: numbered steps under a fine rule, as Custom Fit's "Made for one". A step with an
 * href is a way in (its title underlines and a small arrow follows on hover); `action` closes the
 * list with the invitation to begin, and `secondary` a quieter way beside it.
 */
export function SalonSteps({ steps, action, secondary }: { steps: { title: string; body: string; href?: string }[]; action?: Action; secondary?: Action }) {
  return (
    <>
      {/* Phones: one compact row a step (number beside it, a hairline between). From sm: the large columns. */}
    <Reveal as="ol" threshold={0.1} className={`mt-10 grid sm:mt-16 sm:grid-cols-2 sm:gap-10 ${steps.length === 5 ? "lg:grid-cols-3 xl:grid-cols-5" : "lg:grid-cols-4"}`}>
      {steps.map((s, i) => (
        <li
          key={s.title}
          className="rv-rise grid grid-cols-[2.75rem_1fr] items-baseline gap-x-3 border-t border-world-text/20 py-5 last:border-b sm:block sm:border-world-text sm:py-0 sm:pt-6 sm:last:border-b-0"
          style={{ ["--rv-delay" as string]: `${i * 110}ms` }}
        >
          <span className="font-display text-[1.75rem] font-light leading-none text-world-accent sm:text-5xl">{String(i + 1).padStart(2, "0")}</span>
          {s.href ? (
            <Link href={s.href} className="group block rounded-sm outline-offset-4 focus-visible:outline-2 focus-visible:outline-world-accent">
              <h3 className="font-display text-[1.45rem] font-light leading-tight decoration-world-accent decoration-1 underline-offset-[6px] group-hover:underline sm:mt-3 sm:text-3xl">
                {s.title}
                <span aria-hidden className="ml-2 inline-block text-[0.7em] text-world-accent transition-transform duration-500 group-hover:translate-x-1">→</span>
              </h3>
              <p className="mt-1 text-[0.9rem] leading-relaxed text-world-muted sm:mt-2 sm:text-[0.9375rem]">{s.body}</p>
            </Link>
          ) : (
            <div>
              <h3 className="font-display text-[1.45rem] font-light leading-tight sm:mt-3 sm:text-3xl">{s.title}</h3>
              <p className="mt-1 text-[0.9rem] leading-relaxed text-world-muted sm:mt-2 sm:text-[0.9375rem]">{s.body}</p>
            </div>
          )}
        </li>
      ))}
    </Reveal>
    {action && (
      <Reveal className="mt-12 flex flex-wrap items-center justify-center gap-x-8 gap-y-5 sm:mt-16">
        <Link href={action.href} className={`rv-rise ${solid} max-sm:w-full`}>
          {action.label}
        </Link>
        {secondary && (
          <Link href={secondary.href} className="rv-rise underline-link group text-[0.72rem] text-world-text [--rv-delay:120ms]">
            {secondary.label}
          </Link>
        )}
      </Reveal>
    )}
    </>
  );
}

/** A closing invitation on the faded damask. */
export function SalonBand({ eyebrow, title, body, primary, secondary }: { eyebrow: string; title: string; body: string; primary: Action; secondary?: Action }) {
  return (
    <section className="relative isolate overflow-hidden py-24 md:py-32">
      <div aria-hidden className="couture-backdrop opacity-50 [mask-image:linear-gradient(to_bottom,transparent,black_18%,black_82%,transparent)]" />
      <Reveal className="mx-auto flex max-w-[46rem] flex-col items-center px-6 text-center">
        <p className="label-caps text-[0.68rem] text-house-gold-deep [letter-spacing:0.35em]">
          <SplitText text={eyebrow} />
        </p>
        <h2 className="heading-caps mt-5 text-[clamp(2.1rem,4vw,3.6rem)] text-house-umber-deep">
          <SplitText text={title} delay={150} />
        </h2>
        <Ornament className="mt-6" />
        <p className="rv-rise mt-6 max-w-xl text-[1rem] leading-[1.75] text-house-umber-deep/80 [--rv-delay:500ms]">{body}</p>
        <div className="rv-rise mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-5 [--rv-delay:650ms]">
          <Link href={primary.href} className={solid}>
            {primary.label}
          </Link>
          {secondary && (
            <Link href={secondary.href} className="underline-link group text-[0.72rem] text-house-umber-deep">
              {secondary.label}
            </Link>
          )}
        </div>
      </Reveal>
    </section>
  );
}
