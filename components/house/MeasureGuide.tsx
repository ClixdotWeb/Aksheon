import { ButtonLink } from "@/components/ui/Section";
import { Reveal } from "@/components/motion/Reveal";
import { SalonHeading } from "./Salon";
import { FittingRoom } from "./fitting-room/FittingRoom";

/**
 * Taking your measure (CLAUDE.md §4.5, guided self-measure). World: house, on parchment.
 * The Fitting Room (components/house/fitting-room): she turns as the page scrolls, and each measure
 * is a chapter with its own tape. Reduced motion: five still cards.
 */
export function MeasureGuide() {
  return (
    <section id="measure" aria-label="How to take your measurements" className="scroll-mt-[5.25rem] overflow-clip bg-house-parchment pt-24 pb-24 md:pt-32 md:pb-32">
      <div className="mx-auto w-full max-w-[1440px] px-5 md:px-10">
        <SalonHeading
          eyebrow="Your measure"
          title="Taking Your Measure"
          intro="Five measures are where a piece begins. Take them over light clothing, with the tape close but never tight."
        />
      </div>

      <FittingRoom />

      <div className="mx-auto w-full max-w-[1440px] px-5 md:px-10">
        <Reveal className="mt-10 flex flex-col items-center gap-7 text-center lg:mt-16">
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
