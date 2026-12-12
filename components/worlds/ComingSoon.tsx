import Image from "next/image";
import Link from "next/link";
import type { WorldTheme } from "@/themes/types";

/**
 * A world not yet open (lib/launch.ts): its photograph veiled, as if seen through a curtain, its
 * name, and a spark of light that keeps crossing the rule beneath it. World: its own theme, on the
 * house black. Motion: the words rise once; the spark is the one signature. Reduced motion: still.
 */
export function ComingSoon({ world, eyebrow, photo }: { world: WorldTheme; eyebrow: string; photo: { src: string; alt: string } }) {
  return (
    <section data-nav-overlay-end aria-label={`${world.shortName}, coming soon`} className="relative isolate flex h-svh min-h-[620px] items-center justify-center overflow-hidden bg-house-black text-house-ivory">
      {/* Glimpsed, not shown */}
      <div aria-hidden className="absolute inset-0 scale-110 opacity-45 blur-2xl motion-safe:animate-settle">
        <Image src={photo.src} alt="" fill priority sizes="100vw" className="object-cover" />
      </div>
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,color-mix(in_srgb,var(--house-black)_35%,transparent)_0%,color-mix(in_srgb,var(--house-black)_85%,transparent)_100%)]" />

      <div className="relative flex max-w-2xl flex-col items-center px-6 text-center">
        <p className="label-caps text-[0.68rem] text-house-gold-light motion-safe:animate-rise">{eyebrow}</p>
        <h1 className="mt-6 font-display text-[clamp(2.75rem,8vw,6rem)] font-light leading-none motion-safe:animate-rise [animation-delay:150ms]">{world.shortName}</h1>
        <div aria-hidden className="relative mt-10 h-px w-40 overflow-hidden bg-house-ivory/20 motion-safe:animate-rise [animation-delay:300ms]">
          <span className="absolute inset-0 bg-[linear-gradient(90deg,transparent,var(--house-gold-light),transparent)] motion-safe:animate-glint" />
        </div>
        <p className="label-caps mt-10 text-[0.78rem] !tracking-[0.5em] text-house-gold-light motion-safe:animate-rise [animation-delay:450ms]">Coming soon</p>
        <p className="mt-6 max-w-md text-[1.02rem] leading-relaxed text-house-ivory/80 motion-safe:animate-rise [animation-delay:600ms]">
          The atelier is still at work behind these doors. They open soon.
        </p>
        <Link href="/elements" className="nav-link mt-12 text-[0.7rem] text-house-ivory motion-safe:animate-rise [animation-delay:750ms]">
          Explore the open collections
        </Link>
      </div>
    </section>
  );
}
