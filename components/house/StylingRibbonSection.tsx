"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import stillLife from "@/public/assets/collections/collection-banner/homebanner.jpg";
import ribbonV from "@/public/assets/collections/collection-banner/ribbon-vertical.webp";
import ribbonH from "@/public/assets/collections/collection-banner/ribbon-horizontal.webp";
import { RIBBON_EDGE } from "@/components/house/ribbonEdge";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const POINTS = ["Private Consultation", "Occasion Styling", "The Complete Look"] as const;

/**
 * The Art of Being Dressed — a quiet editorial band on parchment.
 *
 *   LEFT    a few words with room around them, centred in their half: eyebrow, heading, one
 *           line, three labels, then the two invitations side by side.
 *   MIDDLE  the Akshéon satin ribbon running the full height of the section.
 *   RIGHT   one photograph — the tailor's still life, standing whole at the right on its own
 *           studio wall (painted on behind it, so the picture has no visible edge) — cut along
 *           the ribbon's centre line. Picture and ribbon share one stage, so they drift
 *           together on scroll and the cut always stays hidden.
 *
 * Phones: the picture inset and whole, a short length of the ribbon centred below it, then the
 * words, centred.
 * Transform, opacity and clip-path only; reduced motion keeps simple fades.
 */
export function StylingRibbonSection() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const section = root.current!;
      const q = gsap.utils.selector(section);
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const desktopMq = window.matchMedia("(min-width: 1024px)");
      const loops: gsap.core.Animation[] = []; // paused while the section is off screen
      let onScreen = false;

      // ── The picture's edge follows the ribbon ──────────────────
      const show = q("[data-picture]")[0];
      const n = RIBBON_EDGE.length - 1;
      const cut = () => {
        // Phones: the picture stands whole, and the ribbon lies below it.
        if (!desktopMq.matches) {
          show.style.clipPath = "";
          return;
        }
        const rib = q("[data-ribbon='v']")[0];
        const s = show.getBoundingClientRect();
        const r = rib.getBoundingClientRect();
        if (!s.width || !r.width) return;
        const W = s.width + 4, H = s.height + 4;
        const pts: string[] = [];
        // Down the ribbon's centre line, then round the right-hand side.
        RIBBON_EDGE.forEach((f, i) => pts.push(`${(r.left - s.left + f * r.width).toFixed(1)}px ${(r.top - s.top + (i / n) * r.height).toFixed(1)}px`));
        pts.push(`${W}px ${H}px`, `${W}px -4px`);
        show.style.clipPath = `polygon(${pts.join(", ")})`;
      };
      cut();
      const ro = new ResizeObserver(cut);
      ro.observe(section);

      // ── Entrance: ribbon unrolls over the picture, then the text (0.3s in, ≈1.4s) ──
      const words = q("[data-line-inner]");
      const bits = { eyebrow: q("[data-eyebrow]"), body: q("[data-body]"), points: q("[data-point]"), ctas: q("[data-ctas]") };

      const mm = gsap.matchMedia();
      mm.add({ desk: "(min-width: 1024px)", phone: "(max-width: 1023.98px)" }, (ctx) => {
        const { desk } = ctx.conditions as { desk: boolean; phone: boolean };
        requestAnimationFrame(cut); // the other ribbon is now the one on screen
        const ribbon = q(desk ? "[data-ribbon='v']" : "[data-ribbon='h']")[0];
        const clip = ribbon.querySelector("[data-ribbon-clip]")!;
        const float = ribbon.querySelector("[data-ribbon-float]")!;
        const sheen = ribbon.querySelector("[data-ribbon-sheen]")!;
        const stage = q("[data-stage]")[0];
        const img = q("[data-picture] img")[0];

        const hidden = desk ? "inset(0% 0% 100% 0%)" : "inset(0% 100% 0% 0%)";
        const all = [bits.eyebrow, words, bits.body, bits.points, bits.ctas];
        gsap.set(show, { opacity: 0 });
        if (reduced) {
          gsap.set(clip, { opacity: 0 });
          gsap.set(all, { opacity: 0 });
        } else {
          gsap.set(clip, { clipPath: hidden });
          gsap.set(bits.eyebrow, { opacity: 0 });
          // y as well: a page returned to can still hold the offset in pixels, and the words would
          // rise only as far as that.
          gsap.set(words, { y: 0, yPercent: 110 });
          gsap.set([bits.body, bits.points, bits.ctas], { opacity: 0, y: 14 });
          gsap.set(img, { scale: 1.05 });
        }

        const intro = gsap.timeline({ paused: true });
        intro.to(show, { opacity: 1, duration: 1.1, ease: "sine.out" }, 0);
        if (reduced) {
          intro.to(clip, { opacity: 1, duration: 0.8 }, 0).to(all, { opacity: 1, duration: 0.6, stagger: 0.05 }, 0.3);
        } else {
          intro
            // The still life settles as it appears (a slow 1.05 → 1).
            .to(img, { scale: 1, duration: 2.2, ease: "power2.out" }, 0)
            .to(clip, { clipPath: "inset(0% 0% 0% 0%)", duration: 1.6, ease: "power3.out" }, 0)
            .to(bits.eyebrow, { opacity: 1, duration: 0.5, ease: "power2.out" }, 0.3)
            .to(words, { yPercent: 0, duration: 0.8, ease: "power3.out", stagger: 0.08 }, 0.42)
            .to(bits.body, { opacity: 1, y: 0, duration: 0.7, ease: "power2.out" }, 0.75)
            .to(bits.points, { opacity: 1, y: 0, duration: 0.55, ease: "power2.out", stagger: 0.08 }, 0.95)
            .to(bits.ctas, { opacity: 1, y: 0, duration: 0.6, ease: "power2.out" }, 1.15);
        }
        ScrollTrigger.create({ trigger: section, start: "top 65%", once: true, onEnter: () => void intro.play() });

        if (!reduced) {
          // Idle float (±6px, ±0.6°, 7s loop) and a sheen along the satin every 8s.
          const floatLoop = gsap.fromTo(
            float,
            { y: -6, rotation: -0.6 },
            { y: 6, rotation: 0.6, duration: 3.5, ease: "sine.inOut", repeat: -1, yoyo: true, paused: true },
          );
          const sheenLoop = gsap.fromTo(
            sheen,
            // Parked just outside the ribbon; travels the whole length (100% + its own 30%).
            desk ? { yPercent: 0 } : { xPercent: 0 },
            { ...(desk ? { yPercent: 440 } : { xPercent: 440 }), duration: 2.6, ease: "sine.inOut", repeat: -1, repeatDelay: 5.4, delay: 1.6, paused: true },
          );
          loops.push(floatLoop, sheenLoop);
          if (onScreen) [floatLoop, sheenLoop].forEach((l) => l.play());
          // Picture and ribbon drift together, slower than the page (−6% across the section).
          if (desk) {
            gsap.fromTo(stage, { yPercent: 3 }, {
              yPercent: -3,
              ease: "none",
              scrollTrigger: { trigger: section, start: "top bottom", end: "bottom top", scrub: true },
            });
          }
        }
        return () => {
          loops.length = 0;
        };
      });

      // Run the loops only while the section is on screen.
      ScrollTrigger.create({
        trigger: section,
        start: "top bottom",
        end: "bottom top",
        onToggle: (self) => {
          onScreen = self.isActive;
          loops.forEach((l) => (onScreen ? l.play() : l.pause()));
        },
      });

      return () => {
        ro.disconnect();
        mm.revert();
      };
    },
    { scope: root },
  );

  const shadow = "drop-shadow(0 20px 30px color-mix(in srgb, var(--house-black) 18%, transparent))";
  const sheenV = "bg-[linear-gradient(180deg,transparent,color-mix(in_srgb,var(--house-ivory)_85%,transparent)_50%,transparent)]";
  const sheenH = "bg-[linear-gradient(90deg,transparent,color-mix(in_srgb,var(--house-ivory)_85%,transparent)_50%,transparent)]";

  return (
    <section ref={root} data-text-static aria-labelledby="art-of-styling" className="h-full">
      {/* A full-bleed banner. Desktop: the full screen, never under 640px tall; the card is a size
          container so the ribbon's clearance follows its height (cqh). */}
      <div className="h-full w-full">
        <div className="relative isolate w-full overflow-hidden bg-house-parchment text-house-umber-deep lg:h-svh lg:min-h-[640px] lg:[container-type:size]">
          {/* Stage: the picture and the vertical ribbon (desktop: overscanned 5% top and bottom for the drift;
              phones: the whole photograph, inset) */}
          <div data-stage className="relative mx-auto mt-5 aspect-[736/899] w-[min(100%-2.5rem,34rem)] lg:absolute lg:mx-0 lg:mt-0 lg:aspect-auto lg:w-auto lg:inset-x-0 lg:-top-[5%] lg:h-[110%] lg:will-change-transform">
            {/* The picture: its studio wall painted behind it, the photograph standing whole at the
                right (desktop) and filling the frame on phones */}
            <div
              data-picture
              className="absolute inset-0 overflow-hidden bg-[linear-gradient(180deg,var(--style-wall-top)_4%,var(--style-wall)_31%,var(--style-wall-mid)_59%,var(--style-wall-low)_82%,var(--style-floor)_96%)] lg:left-[30%]"
            >
              <div className="absolute inset-0 lg:inset-y-[4%] lg:left-auto lg:right-0 lg:aspect-[736/899] lg:[mask-image:linear-gradient(90deg,transparent,black_38%)]">
                <Image
                  src={stillLife}
                  alt="Tailor's shears hanging from a tape measure, beside a pin and a spool of green thread, in a pale studio"
                  fill
                  unoptimized
                  sizes="(min-width: 1024px) 40vw, 100vw"
                  className="object-cover object-[50%_42%] will-change-transform"
                />
              </div>
            </div>

            {/* The ribbon on the picture's edge (desktop) */}
            <div
              data-ribbon="v"
              aria-hidden
              className="pointer-events-none absolute left-[54%] top-0 z-10 hidden aspect-[709/1800] h-full -translate-x-1/2 lg:block"
            >
              <div data-ribbon-float className="h-full w-full will-change-transform">
                <div data-ribbon-clip className="relative h-full w-full">
                  <Image src={ribbonV} alt="" fill unoptimized className="object-contain" style={{ filter: shadow }} />
                  <div
                    className="absolute inset-0 overflow-hidden opacity-40"
                    style={{ maskImage: `url(${ribbonV.src})`, maskSize: "100% 100%", WebkitMaskImage: `url(${ribbonV.src})`, WebkitMaskSize: "100% 100%" }}
                  >
                    <div data-ribbon-sheen className={`absolute inset-x-0 bottom-full h-[30%] will-change-transform ${sheenV}`} />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* A short length of the ribbon, between the picture and the heading (phones): its ends fade */}
          <div
            data-ribbon="h"
            aria-hidden
            className="pointer-events-none relative mx-auto mt-9 aspect-[1800/709] w-[min(62%,17rem)] [mask-image:linear-gradient(90deg,transparent,black_16%,black_84%,transparent)] lg:hidden"
          >
            <div data-ribbon-float className="h-full w-full will-change-transform">
              <div data-ribbon-clip className="relative h-full w-full">
                <Image src={ribbonH} alt="" fill unoptimized className="object-contain" />
                <div
                  className="absolute inset-0 overflow-hidden opacity-40"
                  style={{ maskImage: `url(${ribbonH.src})`, maskSize: "100% 100%", WebkitMaskImage: `url(${ribbonH.src})`, WebkitMaskSize: "100% 100%" }}
                >
                  <div data-ribbon-sheen className={`absolute inset-y-0 right-full w-[30%] will-change-transform ${sheenH}`} />
                </div>
              </div>
            </div>
          </div>

          {/* Text: centred in the space left of the ribbon, with an even rhythm */}
          <div className="relative flex items-center justify-center px-7 pb-16 pt-7 text-center sm:px-12 lg:h-full lg:text-left lg:w-[calc(54%-12cqh)] lg:justify-center lg:px-[6%] lg:py-12">
            <div className="w-full max-w-[26rem]">
              <p data-eyebrow className="label-caps text-[0.68rem] text-house-gold-deep [letter-spacing:0.35em]">
                Akshéon · The Style
              </p>
              <h2 id="art-of-styling" className="heading-caps mt-5 text-[clamp(2rem,2.9vw,3rem)] leading-[1.06] text-house-umber-deep">
                {["The Art of", "Being Dressed"].map((line) => (
                  <span key={line} className="block overflow-hidden pb-[0.08em]">
                    <span data-line-inner className="block will-change-transform">
                      {line}
                    </span>
                  </span>
                ))}
              </h2>
              <p data-body className="mx-auto mt-5 max-w-[19rem] text-[1rem] leading-[1.7] lg:mx-0 lg:max-w-[22rem]">
                Styling is the final stitch: every look begins with who you are and where you are going.
              </p>

              <ul className="mt-7 space-y-2.5 border-t border-house-umber-deep/15 pt-6 max-lg:grid max-lg:justify-center">
                {POINTS.map((p) => (
                  <li key={p} data-point className="label-caps flex items-center gap-4 text-[0.66rem] text-house-umber-deep">
                    <span aria-hidden className="block size-[6px] shrink-0 rotate-45 border border-house-gold" />
                    {p}
                  </li>
                ))}
              </ul>

              <div data-ctas className="mt-9 flex items-center gap-x-8 gap-y-6 max-lg:flex-col lg:flex-wrap">
                <Link
                  href="/the-style/personal-stylist"
                  className="label-caps inline-flex min-h-14 items-center justify-center rounded-full border border-house-umber-deep bg-house-umber-deep px-10 text-house-parchment transition-colors duration-500 hover:border-house-gold-deep hover:bg-house-gold-deep"
                >
                  Book a Stylist
                </Link>
                <Link href="/the-style/consultation" className="underline-link group text-[0.72rem] text-house-umber-deep">
                  Online Consultation
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
