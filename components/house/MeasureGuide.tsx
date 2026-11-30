import Image from "next/image";
import type { CSSProperties } from "react";
import { ButtonLink } from "@/components/ui/Section";
import { Reveal } from "@/components/motion/Reveal";
import { SalonHeading } from "./Salon";
import figure from "@/public/assets/collections/customfit-measure.webp";

/**
 * The three measures. `at` is how far down the figure the line runs; `from` and `to` are where it
 * starts and ends on the cloth, from the figure's centre — all as shares of the figure's height.
 */
const MEASURES = [
  { name: "Bust", body: "Around the fullest part, with the tape level to the floor.", side: "left", at: 0.2506, from: -0.069, to: 0.067 },
  { name: "Waist", body: "Around your natural waist, where it is narrowest.", side: "right", at: 0.3411, from: -0.069, to: 0.06 },
  { name: "Hips", body: "Around the fullest part, about 20\u00a0cm below the waist.", side: "left", at: 0.4227, from: -0.08, to: 0.079 },
] as const;

const h = (share: number) => `calc(var(--figure) * ${share})`;
const draw =
  "transition-transform duration-[1300ms] ease-[cubic-bezier(0.22,1,0.36,1)] [[data-reveal=pending]_&]:scale-x-0 motion-reduce:transition-none";

/**
 * Taking your measure (CLAUDE.md §4.5, guided self-measure): a figure standing on parchment, with
 * a gold line drawn out to each measure's name. Desktop: the names stand beside the figure. Smaller
 * screens: the lines are numbered, and the three are listed below.
 * Motion: the lines draw themselves across as the figure is reached; transform and opacity only.
 */
export function MeasureGuide() {
  return (
    <section id="measure" aria-label="How to take your measurements" className="scroll-mt-[5.25rem] overflow-hidden bg-house-parchment py-24 [--figure:30rem] md:py-32 lg:[--figure:clamp(42rem,82svh,50rem)]">
      <div className="mx-auto w-full max-w-[1440px] px-5 md:px-10">
        <SalonHeading
          eyebrow="Your measure"
          title="Taking Your Measure"
          intro="Three measures are where a piece begins. Take them over light clothing, with the tape close but never tight."
        />

        <Reveal threshold={0.3} className="relative mt-14 h-[var(--figure)] md:mt-20">
          {/* The ground under the feet */}
          <span aria-hidden className="absolute bottom-[-0.6rem] left-1/2 h-5 w-[calc(var(--figure)*0.3)] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--house-umber-deep)_30%,transparent),transparent)]" />
          <div className="rv-rise absolute inset-y-0 left-1/2 -ml-[calc(var(--figure)*0.1185)] w-[calc(var(--figure)*0.237)]">
            <Image
              src={figure}
              alt="A figure standing straight in a long cocoa halter dress, arms at the sides, ready to be measured"
              fill
              sizes="(min-width: 1024px) 12rem, 8rem"
              className="object-contain"
            />
          </div>

          {MEASURES.map((m, i) => {
            const left = m.side === "left";
            const delay: CSSProperties = { transitionDelay: `${500 + i * 260}ms` };
            return (
              <div key={m.name}>
                {/* Desktop: from the name, across the cloth */}
                <span
                  aria-hidden
                  className={`absolute hidden h-px bg-house-gold lg:block ${left ? "origin-left" : "origin-right"} ${draw}`}
                  style={{
                    top: h(m.at),
                    left: left ? "calc(50% - 15rem)" : `calc(50% + ${h(m.from)})`,
                    right: left ? `calc(50% - ${h(m.to)})` : "calc(50% - 15rem)",
                    ...delay,
                  }}
                />
                <span
                  aria-hidden
                  className="absolute hidden size-[7px] -translate-x-1/2 -translate-y-[3px] rotate-45 bg-house-gold lg:block"
                  style={{ top: h(m.at), left: `calc(50% + ${h(left ? m.to : m.from)})` }}
                />
                <div
                  className={`rv-rise absolute hidden w-[16rem] lg:block ${left ? "right-[calc(50%+16.5rem)] text-right" : "left-[calc(50%+16.5rem)]"}`}
                  style={{ top: `calc(${h(m.at)} - 1.15rem)`, ["--rv-delay" as string]: `${650 + i * 260}ms` }}
                >
                  <h3 className="heading-caps text-[1.9rem] leading-none text-house-umber-deep">{m.name}</h3>
                  <p className={`mt-3 max-w-[14rem] text-[0.93rem] leading-relaxed text-house-umber-deep/75 ${left ? "ml-auto" : ""}`}>{m.body}</p>
                </div>

                {/* Smaller screens: across the cloth, out to a number */}
                <span
                  aria-hidden
                  className={`absolute h-px origin-left bg-house-gold lg:hidden ${draw}`}
                  style={{ top: h(m.at), left: `calc(50% + ${h(m.from)})`, width: `calc(${h(-m.from)} + 5.5rem)`, ...delay }}
                />
                <span aria-hidden className="label-caps absolute -translate-y-1/2 text-[0.66rem] text-house-umber-deep lg:hidden" style={{ top: h(m.at), left: "calc(50% + 6.1rem)" }}>
                  0{i + 1}
                </span>
              </div>
            );
          })}
        </Reveal>

        {/* Smaller screens: the three, listed */}
        <ol className="mx-auto mt-14 grid max-w-3xl gap-x-8 sm:grid-cols-3 lg:hidden">
          {MEASURES.map((m, i) => (
            <li key={m.name} className="flex gap-5 border-t border-house-umber-deep/20 py-5 sm:flex-col sm:gap-2">
              <span className="label-caps pt-1 text-[0.66rem] text-house-gold-deep">0{i + 1}</span>
              <div>
                <h3 className="heading-caps text-[1.4rem] leading-none text-house-umber-deep">{m.name}</h3>
                <p className="mt-2 text-[0.93rem] leading-relaxed text-house-umber-deep/75">{m.body}</p>
              </div>
            </li>
          ))}
        </ol>

        <Reveal className="mt-14 flex flex-col items-center gap-7 text-center lg:mt-20">
          <p className="rv-rise font-display text-[1.6rem] font-light italic leading-snug text-house-umber-deep">Or let the atelier take them for you, in person or by video.</p>
          <div className="rv-rise [--rv-delay:150ms]">
            <ButtonLink href="/contact?about=custom-fit" variant="outline">
              Request a fitting
            </ButtonLink>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
