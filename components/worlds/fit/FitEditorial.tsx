"use client";

import Image, { type StaticImageData } from "next/image";
import { useRef } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import fit1 from "@/public/assets/collections/collection-banner/thefit1.jpg";
import fit2 from "@/public/assets/collections/collection-banner/thefit2.jpg";

/**
 * An editorial spread for The Fit: two photographs set off-grid on a quiet ground, the house
 * name running vertically beside the first, a short credo running up beside the second.
 * Monochrome at rest, warming to colour on hover; each picture is uncovered top to bottom as
 * it arrives, and the two drift at slightly different speeds. Transform, opacity and
 * clip-path only. Reduced motion: still, fully shown.
 */
export function FitEditorial() {
  const reduced = useReducedMotion() ?? false;
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const driftA = useTransform(p, [0, 1], reduced ? ["0%", "0%"] : ["4%", "-4%"]);
  const driftB = useTransform(p, [0, 1], reduced ? ["0%", "0%"] : ["7%", "-7%"]);

  return (
    <section ref={ref} aria-labelledby="fit-editorial" className="overflow-hidden bg-world-bg py-24 md:py-36">
      <h2 id="fit-editorial" className="sr-only">
        At Akshéon, ease is the new elegance
      </h2>
      <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-y-10 px-5 md:grid-cols-12 md:gap-x-6 md:gap-y-0 md:px-10">
        {/* The first picture, upper left */}
        <motion.div className="md:col-span-6 md:col-start-2" style={{ y: driftA }}>
          <Frame src={fit1} alt="The back of an oversized cream T-shirt, worn with black trousers, studio" ratio="aspect-[16/10]" focus="object-[50%_30%]" />
        </motion.div>

        {/* The house name, set vertically beside it */}
        <p
          aria-hidden
          className="hidden self-center justify-self-center text-[0.8rem] font-medium uppercase tracking-[0.9em] text-world-text [writing-mode:vertical-rl] md:col-start-9 md:block"
        >
          Akshéon
        </p>

        {/* The credo, reading upward beside the second picture (desktop): set vertically and
            turned, so its columns run left to right and its lines read bottom to top */}
        <div className="md:col-span-2 md:col-start-2 md:row-start-2 md:self-end md:justify-self-end">
          <div className="font-display text-[1.02rem] leading-[1.35] text-world-text md:h-[17rem] md:rotate-180 md:[writing-mode:vertical-rl]">
            <p className="font-semibold">At Akshéon, ease is the new elegance.</p>
            <p className="mt-4 text-world-muted md:mt-0 md:[margin-block-start:1.25rem]">
              <b className="font-semibold text-world-text">Tailored</b> to move.
              <br />
              <b className="font-semibold text-world-text">Made</b> for every day.
              <br />
              <b className="font-semibold text-world-text">Worn</b> your way.
            </p>
          </div>
        </div>

        {/* The second picture, lower right */}
        <motion.div className="md:col-span-7 md:col-start-4 md:row-start-2 md:mt-20" style={{ y: driftB }}>
          <Frame src={fit2} alt="Two models in brown sweatshirts and cream wide-leg trousers, one seated on a white block, studio" ratio="aspect-[16/10]" focus="object-[50%_34%]" />
        </motion.div>
      </div>
    </section>
  );
}

/** A picture uncovered top to bottom on arrival; monochrome at rest, colour on hover. */
function Frame({ src, alt, ratio, focus }: { src: StaticImageData; alt: string; ratio: string; focus: string }) {
  const reduced = useReducedMotion() ?? false;
  return (
    <motion.figure
      className={`group relative overflow-hidden bg-world-surface ${ratio}`}
      initial={reduced ? false : { clipPath: "inset(0% 0% 100% 0%)" }}
      whileInView={{ clipPath: "inset(0% 0% 0% 0%)" }}
      viewport={{ once: true, margin: "0px 0px -15% 0px" }}
      transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
    >
      <motion.div
        className="absolute inset-0"
        initial={reduced ? false : { scale: 1.12 }}
        whileInView={{ scale: 1 }}
        viewport={{ once: true, margin: "0px 0px -15% 0px" }}
        transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* Colour underneath; a monochrome copy on top fades away on hover */}
        <Image src={src} alt={alt} fill sizes="(min-width: 768px) 60vw, 100vw" className={`object-cover ${focus}`} />
        <Image
          src={src}
          alt=""
          aria-hidden
          fill
          sizes="(min-width: 768px) 60vw, 100vw"
          className={`object-cover ${focus} [filter:grayscale(1)_contrast(1.05)] transition-opacity duration-700 ease-out group-hover:opacity-0`}
        />
      </motion.div>
    </motion.figure>
  );
}
