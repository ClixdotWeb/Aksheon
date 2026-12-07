"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import veilImage from "@/public/assets/hero/veil-arches.jpg";
import haveliImage from "@/public/assets/hero/haveli-night.jpg";
import type { HeroPicture } from "@/lib/commerce/house";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/**
 * Stripe widths (% of their column): read as zari bands sweeping in from the right.
 * `wide` stripes only show from md up, so phones get fewer, bolder bands.
 */
const STRIPES = Array.from({ length: 48 }, (_, i) => ({
  // Thin bars with narrow gaps (≈16–20px gold, ≈10px gap at 1440px), varied a little so the
  // rhythm reads as woven zari rather than a barcode.
  w: 52 + ((i * 7) % 5) * 4,
  wide: i % 4 !== 0, // the rest show from md up; phones get 12
}));

/** The window's arch: horizontal radius 50%, vertical radius = half its width (aspect 3 : 4.2). */
const ARCH_RADIUS = "50% 50% 0% 0% / 35.7% 35.7% 0% 0%";

/**
 * Home opening — a long, scroll-linked sequence (replica/recon.md S01–S05), paced like
 * an Apple product page: nothing jumps, everything eases.
 *  1. the veil photograph; words lift away, the photo drifts slower (parallax),
 *  2. an ivory arch rises from below the fold while gold zari bands sweep across,
 *  3. the arch widens until the ivory fills the screen,
 *  4. an arched window with the haveli photograph grows to its full size — faint at
 *     first, gaining opacity as it grows.
 *
 * Phones: the same scenes over a shorter track. The finger already has its own glide, so the scenes
 * follow it closely, and the window comes up with the arch, so the ivory is never left empty.
 *
 * Transform/opacity only. Initial styles are inline so the
 * server render is stage 0. Smooth scrolling comes from components/motion/SmoothScroll.
 * Reduced motion: no pinning, no movement; the haveli image is shown still after the hero.
 */
export function HeroSequence({ displayClassName, photo, arch }: { displayClassName: string; photo?: HeroPicture | null; arch?: HeroPicture | null }) {
  // The admin's photographs keep the sequence exactly as it is: only the picture, and the point kept in view, change
  const photoPos = photo ? ({ "--hp-m": `${photo.mx ?? photo.x}% ${photo.my ?? photo.y}%`, "--hp-d": `${photo.x}% ${photo.y}%` } as React.CSSProperties) : undefined;
  const archPos = arch ? { objectPosition: `${arch.x}% ${arch.y}%` } : undefined;
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add({ still: "(prefers-reduced-motion: reduce)", phone: "(max-width: 767px)", desk: "(min-width: 768px)" }, (context) => {
        const { still, phone } = context.conditions as { still: boolean; phone: boolean };
        if (still) return;
        const q = gsap.utils.selector(root);
        const win = q("[data-window]")[0] as HTMLElement;
        // Only the bands this screen shows.
        const bands = q("[data-stripe]").filter((s: Element) => s.getClientRects().length > 0);
        const small = phone ? { scale: 0.72, yPercent: 20 } : { scale: 0.42, yPercent: 38 };
        // Hand the inline SSR styles over to GSAP in one frame, then re-apply stage 0
        // straight away (a scrubbed timeline does not draw its first frame until it moves).
        gsap.set(q("[data-anim]"), { clearProps: "transform,opacity" });
        const applyStart = () => {
          gsap.set(bands, { scaleX: 0 });
          gsap.set(q("[data-gold-fill]"), { opacity: 0 });
          gsap.set(q("[data-arch]"), { yPercent: 101, scale: 1 });
          gsap.set(q("[data-arch-copy]"), { opacity: 0, y: 24 });
          gsap.set(win, { opacity: 0, ...small });
        };
        applyStart();
        const onRefresh = () => {
          if ((tl.scrollTrigger?.progress ?? 0) === 0) applyStart();
        };
        ScrollTrigger.addEventListener("refresh", onRefresh);

        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: root.current,
            start: "top top",
            end: "bottom bottom",
            // The timeline trails the scroll softly instead of snapping to it
            scrub: phone ? 0.45 : 1.4,
          },
        });

        // Starting state, pinned at time 0, so scrolling back to the top always restores it.
        tl.set(bands, { scaleX: 0 }, 0)
          .set(q("[data-gold-fill]"), { opacity: 0 }, 0)
          .set(q("[data-arch]"), { yPercent: 101, scale: 1 }, 0)
          .set(q("[data-arch-copy]"), { opacity: 0, y: 24 }, 0)
          .set(win, { opacity: 0, ...small }, 0);

        // 1 · Parallax: words lift fastest, the photo drifts slowly behind them.
        tl.fromTo(q("[data-hero-copy]"), { yPercent: 0, opacity: 1 }, { yPercent: -80, opacity: 0, duration: 0.24, ease: "power1.in" }, 0)
          .fromTo(q("[data-hero-photo]"), { yPercent: 0 }, { yPercent: -13, duration: 0.42 }, 0)

          // 2 · The arch starts fully below the fold and rises slowly, gathering pace.
          .fromTo(q("[data-arch]"), { yPercent: 101, scale: 1 }, { yPercent: 10, duration: 0.3, ease: "sine.inOut" }, 0.03)
          .fromTo(bands, { scaleX: 0 }, { scaleX: 1, duration: 0.16, ease: "power2.out", stagger: { amount: 0.16, from: "end" } }, 0.08)
          .fromTo(q("[data-gold-fill]"), { opacity: 0 }, { opacity: 1, duration: 0.08 }, 0.3)
          .fromTo(q("[data-arch-copy]"), { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.08, ease: "power2.out" }, phone ? 0.3 : 0.22)

          // 3 · Hold the arch on the ivory for a beat, then widen it until ivory fills the screen.
          .to(q("[data-arch]"), { scale: 2.8, duration: 0.2, ease: "power2.inOut" }, 0.4)
          .to(q("[data-arch-copy]"), { opacity: 0, y: -32, duration: 0.08, ease: "power1.in" }, 0.72)

          // 4 · The window grows to its own size inside the ivory. It is faint while
          // small and reaches full opacity as it arrives at full size.
          .fromTo(win, { opacity: 0 }, phone ? { opacity: 1, duration: 0.2, ease: "power1.out" } : { opacity: 1, duration: 0.6, ease: "power1.in" }, 0.22)
          .fromTo(win, small, { scale: 1, yPercent: 0, duration: phone ? 0.66 : 0.76, ease: "power1.inOut" }, 0.22);
        return () => ScrollTrigger.removeEventListener("refresh", onRefresh);
      });
    },
    { scope: root },
  );

  return (
    <div ref={root} data-text-static className="relative h-[240svh] motion-reduce:h-auto md:h-[310svh]">
      <div className="sticky top-0 h-lvh min-h-[560px] overflow-hidden bg-house-black motion-reduce:relative">
        {/* 1 · Photograph (116% tall so its parallax drift never uncovers the bottom) */}
        <div data-anim data-hero-photo className="absolute inset-x-0 top-0 h-[116%] will-change-transform">
          <Image
            src={photo?.src ?? veilImage}
            alt={photo?.alt ?? "A figure in a long amber veil that drifts through haze before glowing lattice arches"}
            fill
            priority
            sizes="100vw"
            style={photoPos}
            className={photo ? "object-cover object-[var(--hp-m)] md:object-[var(--hp-d)]" : "object-cover object-[30%_50%] md:object-center"}
          />
        </div>
        <div aria-hidden className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-house-black/55 to-transparent" />
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-house-black/80 via-house-black/30 to-transparent" />

        {/* Hero line */}
        <div
          data-anim
          data-hero-copy
          className="absolute inset-x-0 bottom-[13svh] flex flex-col items-center px-6 text-center text-house-ivory will-change-transform"
        >
          <p className="label-caps text-house-gold-light">The House of Akshat Nair</p>
          <h1 className={`${displayClassName} mt-5 text-[clamp(1.9rem,4.2vw,3.6rem)] font-normal leading-[1.1] tracking-[0.08em]`}>
            WOVEN IN LIGHT
          </h1>
          <p className="mt-4 max-w-md text-[0.95rem] leading-relaxed text-house-ivory/80">
            The new collection, cut and embroidered by hand in the atelier.
          </p>
          <Link href="/elements/couture/collections/swarnamayura" className="nav-link group mt-8 text-house-ivory">
            Discover the Collection
          </Link>
        </div>

        {/* 2 · Bands of the house's warm ivory sweep across, then close into one plain ivory field behind the arch */}
        <div aria-hidden className="absolute inset-0 flex motion-reduce:hidden">
          {STRIPES.map((s, i) => (
            <div key={i} className={`h-full flex-1 justify-end ${s.wide ? "hidden md:flex" : "flex"}`}>
              <div
                data-anim
                data-stripe
                className="h-full origin-right bg-[var(--couture-ground)] will-change-transform"
                style={{ width: `${s.w}%`, transform: "scaleX(0)" }}
              />
            </div>
          ))}
        </div>
        <div data-anim data-gold-fill aria-hidden className="absolute inset-0 bg-[var(--couture-ground)] motion-reduce:hidden" style={{ opacity: 0 }} />

        {/* 3 · The arch — starts entirely below the fold */}
        <div aria-hidden className="pointer-events-none absolute inset-0 flex items-end justify-center motion-reduce:hidden">
          <div
            data-anim
            data-arch
            className="h-svh w-[92vw] origin-bottom rounded-t-full bg-house-ivory shadow-[0_-24px_60px_-28px_color-mix(in_srgb,var(--couture-vignette)_45%,transparent)] ring-1 ring-house-gold/50 will-change-transform max-md:shadow-none md:w-[min(76vw,1100px)]"
            style={{ transform: "translateY(101%)" }}
          />
        </div>

        {/* Line inside the arch */}
        <div
          data-anim
          data-arch-copy
          className="pointer-events-none absolute inset-x-0 top-[17.5svh] flex flex-col items-center gap-4 text-center motion-reduce:hidden md:top-[16svh] md:gap-5"
          style={{ opacity: 0 }}
        >
          <p className="label-caps text-[0.8rem] tracking-[0.42em] text-house-umber max-md:text-[0.6rem] max-md:![letter-spacing:0.3em]">The House of Akshat Nair</p>
          <span aria-hidden className="flex items-center gap-3 text-house-gold">
            <span className="h-px w-10 bg-current" />
            <span className="size-1.5 rotate-45 bg-current" />
            <span className="h-px w-10 bg-current" />
          </span>
        </div>

        {/* 4 · The window — grows from a faint arch to the full screen */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center pt-[6svh] motion-reduce:hidden">
          <div
            data-anim
            data-window
            className="relative aspect-[3/4.2] w-[min(76vw,38svh)] overflow-hidden will-change-transform sm:w-[min(34vw,420px)]"
            style={{ opacity: 0, transform: "translateY(38%) scale(0.42)", borderRadius: ARCH_RADIUS }}
          >
            <Image
              src={arch?.src ?? haveliImage}
              alt={arch?.alt ?? "A candle-lit haveli balcony at night: chandeliers, ivory drapes, and women in gold couture"}
              style={archPos}
              fill
              loading="eager"
              sizes="(min-width: 640px) 34vw, 76vw"
              className="object-cover object-[50%_62%]"
            />
          </div>
        </div>
      </div>

      {/* Reduced motion: the haveli image as a still, after the hero. */}
      <div className="hidden bg-house-ivory py-20 motion-reduce:block">
        <div
          className="relative mx-auto aspect-[3/4.2] w-[66vw] overflow-hidden sm:w-[min(34vw,420px)]"
          style={{ borderRadius: ARCH_RADIUS }}
        >
          <Image
            src={arch?.src ?? haveliImage}
            alt={arch?.alt ?? "A candle-lit haveli balcony at night: chandeliers, ivory drapes, and women in gold couture"}
            style={archPos}
            fill
            sizes="(min-width: 640px) 34vw, 66vw"
            className="object-cover object-[50%_62%]"
          />
        </div>
      </div>
    </div>
  );
}
