import Image from "next/image";
import Link from "next/link";
import atelier from "@/public/assets/collections/customfit-atelier.jpg";
import { TurningName } from "./Editorial";

/**
 * Custom Fit's opening (CLAUDE.md §4.5): the title and its sentence stand above one wide
 * photograph of a fitting, with a handwritten line across its corner and the house's name turning
 * beside the title. Motion: rises as the page opens, and the one turning line; transform and opacity.
 */
export function CustomFitHero() {
  return (
    <section data-text-static className="overflow-x-clip px-5 pb-16 pt-12 text-world-text md:px-10 md:pb-20 md:pt-16">
      <div className="mx-auto w-full max-w-[72rem]">
        <div className="flex items-start justify-between gap-6">
          <div>
            <h1 className="font-display text-[clamp(2.9rem,8vw,7.5rem)] font-light leading-[0.95] tracking-[-0.01em] motion-safe:animate-rise">
              Created <em>for you</em>
            </h1>
            <p className="mt-6 max-w-[34rem] text-[1.02rem] leading-[1.75] text-world-muted motion-safe:animate-rise motion-safe:[animation-delay:160ms] md:mt-8">
              Your fabric, your motif, your measure. Cut and finished by hand in the atelier.
            </p>
          </div>
          <TurningName text="Akshéon · Custom Fit" className="mt-2 hidden size-28 shrink-0 text-world-text sm:block md:size-[clamp(8rem,11vw,10.5rem)]" />
        </div>

        <div className="relative mt-10 motion-safe:animate-rise motion-safe:[animation-delay:300ms] md:mt-12">
          <div className="relative aspect-[657/439] overflow-hidden">
            <Image
              src={atelier}
              alt="A fitting in the atelier: a figure in a sweeping black gown and jacket stands on a block while one tailor pins the hem and another sews at a machine"
              fill
              preload
              unoptimized
              sizes="(min-width: 1152px) 1152px, 100vw"
              className="object-cover"
            />
            <div aria-hidden className="absolute inset-y-0 right-0 w-1/2 bg-[linear-gradient(270deg,color-mix(in_srgb,var(--house-black)_45%,transparent),transparent)]" />
          </div>
          <p className="absolute right-3 bottom-[9%] -rotate-6 font-script text-[clamp(2rem,6vw,5.25rem)] leading-none text-house-white md:right-8">to your measure</p>
        </div>

        <div className="mt-12 flex justify-center">
          <Link
            href="#begin"
            className="label-caps inline-flex min-h-14 items-center justify-center rounded-full border border-world-text/80 px-10 text-world-text transition-colors duration-500 hover:bg-world-text hover:text-world-bg"
          >
            Begin your piece
          </Link>
        </div>
      </div>
    </section>
  );
}
