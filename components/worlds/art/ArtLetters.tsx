import Image, { type StaticImageData } from "next/image";
import { Reveal } from "@/components/motion/Reveal";

/**
 * The art of Akshéon: a photograph in a white mount with hairlines running out to either side,
 * and beneath it a short passage on how The Art's pieces are made, signed in script. One
 * gesture: the mount and the words rise into view. Reduced motion: simply there.
 */
export function ArtLetters({
  title,
  image,
  alt,
  text,
  signature,
}: {
  title: string;
  image: StaticImageData;
  alt: string;
  text: string;
  signature: string;
}) {
  return (
    <section aria-labelledby="art-note" className="bg-world-bg py-24 md:py-32">
      <Reveal className="mx-auto max-w-[1440px] px-5 md:px-10">
        <h2 id="art-note" className="rv-rise text-center font-display text-[clamp(2.2rem,4vw,3.4rem)] font-light leading-tight text-world-text">
          {title}
        </h2>

        {/* The mounted photograph, with hairlines running out to either side */}
        <div className="mt-12 grid grid-cols-[1fr_auto_1fr] items-center gap-6 md:mt-14 md:gap-12">
          <span aria-hidden className="h-px bg-world-border" />
          <figure className="rv-rise bg-world-surface p-2.5 shadow-[0_24px_50px_-30px_color-mix(in_srgb,var(--world-text)_40%,transparent)] ring-1 ring-world-border md:p-3 [--rv-delay:150ms]">
            <div className="relative aspect-[3/4] w-[min(62vw,19rem)]">
              <Image src={image} alt={alt} fill unoptimized sizes="19rem" className="object-cover object-[50%_35%]" />
            </div>
          </figure>
          <span aria-hidden className="h-px bg-world-border" />
        </div>

        {/* The passage, signed */}
        <div className="rv-rise mx-auto mt-12 max-w-[40rem] text-center md:mt-14 [--rv-delay:300ms]">
          <p className="text-[0.98rem] leading-[1.8] text-world-muted">{text}</p>
          <p className="mt-7 font-script text-[1.8rem] leading-none text-world-text/80">
            <span aria-hidden className="text-world-muted">~ </span>
            {signature}
            <span aria-hidden className="text-world-muted"> ~</span>
          </p>
        </div>
      </Reveal>
    </section>
  );
}
