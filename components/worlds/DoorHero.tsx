import Image from "next/image";
import type { ReactNode } from "react";

/**
 * The world's door, opened: its campaign photograph full screen, the title centred (as on the
 * Collections door), with a soft vignette, a scroll cue, and the nav floating over it.
 * Shared by The Fit and The Earth so every world enters the same way; each world passes its
 * own call to action (The Fit's is magnetic, The Earth's is still).
 */
export function DoorHero({
  photo,
  position = "48% 42%",
  label,
  eyebrow,
  title,
  line,
  action,
  original = false,
}: {
  photo: { src: string; alt: string };
  /** object-position of the photograph */
  position?: string;
  label: string;
  eyebrow: string;
  title: string;
  line: string;
  action?: ReactNode;
  /** Serve the photograph as its original file (no re-compression), for small but precious images. */
  original?: boolean;
}) {
  return (
    <section data-nav-overlay-end aria-label={label} className="relative isolate flex h-svh min-h-[620px] items-center justify-center overflow-hidden bg-house-black">
      <div className="absolute inset-0 motion-safe:animate-settle">
        <Image src={photo.src} alt={photo.alt} fill priority unoptimized={original} sizes="100vw" className="object-cover" style={{ objectPosition: position }} />
      </div>
      {/* The same shade as the door: a soft vignette, darker at the top and foot */}
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,color-mix(in_srgb,var(--house-black)_30%,transparent)_0%,color-mix(in_srgb,var(--house-black)_12%,transparent)_45%,color-mix(in_srgb,var(--house-black)_55%,transparent)_100%)]" />
      <div aria-hidden className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-house-black/60 to-transparent" />
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-house-black/55 to-transparent" />

      <div className="relative z-10 flex flex-col items-center px-6 pt-[6svh] text-center text-house-ivory">
        <p className="label-caps text-house-gold-light motion-safe:animate-rise [animation-delay:150ms]">{eyebrow}</p>
        <h1 className="heading-caps mt-6 text-[clamp(3rem,8.5vw,8rem)] leading-[0.95] motion-safe:animate-rise [animation-delay:300ms] [text-shadow:0_4px_40px_rgba(0,0,0,0.55)]">
          {title}
        </h1>
        <p className="mt-6 max-w-md text-[1rem] leading-relaxed text-house-ivory/85 motion-safe:animate-rise [animation-delay:450ms] [text-shadow:0_2px_20px_rgba(0,0,0,0.6)]">
          {line}
        </p>
        {action}
      </div>

      <div aria-hidden className="absolute bottom-7 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center gap-3 text-house-ivory">
        <span className="label-caps text-[0.6rem] text-house-ivory/80">Scroll to explore</span>
        <span className="scroll-cue relative block h-10 w-px overflow-hidden bg-house-ivory/25" />
      </div>
    </section>
  );
}

/** The hero's call to action: a pill outlined in ivory that fills on hover. */
export const doorActionClass =
  "label-caps mt-9 inline-flex min-h-14 items-center gap-3 rounded-full border border-house-ivory/80 bg-house-black/30 px-10 text-house-ivory backdrop-blur-sm transition-colors duration-500 hover:bg-house-ivory hover:text-house-black motion-safe:animate-rise [animation-delay:600ms]";
