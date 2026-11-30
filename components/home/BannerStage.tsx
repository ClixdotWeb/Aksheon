"use client";

import { useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { jumpTo } from "@/components/motion/SmoothScroll";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/** How far the wipe's top end runs ahead of its bottom end, as a share of the width. */
const SLANT = 55;

/**
 * Two full-screen banners on one stage (replica/recon.md, "scene wipe"). The stage holds still
 * while the page scrolls, and the second banner is uncovered over the first along a diagonal
 * edge that sweeps in from the bottom-right corner to the top-left. Its picture settles as it
 * arrives and its words rise once the edge has passed.
 *
 * Desktop with motion only (the banners are full height there). Phones, tablets and reduced
 * motion: the two banners simply follow one another. Clip-path, transform and opacity only.
 */
export function BannerStage({ first, second }: { first: ReactNode; second: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
        const wrap = root.current!;
        const panelA = wrap.querySelector<HTMLElement>("[data-panel='a']")!;
        const panelB = wrap.querySelector<HTMLElement>("[data-panel='b']")!;
        const pictures = panelB.querySelectorAll("[data-wipe-picture]");
        const rise = panelB.querySelectorAll("[data-wipe-rise]");

        const wipe = { t: 100 };
        const draw = () => {
          const t = wipe.t;
          panelB.style.clipPath = `polygon(${t + SLANT}% 0%, 200% 0%, 200% 100%, ${t}% 100%)`;
        };
        draw();
        gsap.set(pictures, { scale: 1.12 });
        gsap.set(rise, { opacity: 0, y: 28 });

        // The page scrolls 1.3 screens while the stage holds: a pause, the wipe, a pause.
        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: { trigger: wrap, start: "top top", end: "bottom bottom", scrub: 0.7 },
        });
        tl.to({}, { duration: 0.18 })
          .to(wipe, { t: -SLANT, duration: 0.5, ease: "power1.inOut", onUpdate: draw }, 0.18)
          .to(pictures, { scale: 1, duration: 0.62, ease: "power2.out" }, 0.18)
          .to(rise, { opacity: 1, y: 0, duration: 0.2, stagger: 0.035, ease: "power2.out" }, 0.56)
          .to({}, { duration: 0.12 });

        // Keyboard: tabbing into the banner that is out of sight brings it into view.
        const st = tl.scrollTrigger!;
        const toB = () => st.progress < 0.99 && jumpTo(st.end);
        const toA = () => st.progress > 0.01 && jumpTo(st.start);
        panelB.addEventListener("focusin", toB);
        panelA.addEventListener("focusin", toA);

        return () => {
          panelB.removeEventListener("focusin", toB);
          panelA.removeEventListener("focusin", toA);
          panelB.style.clipPath = "";
        };
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <div ref={root} className="relative lg:motion-safe:h-[230svh]">
      <div className="relative lg:motion-safe:sticky lg:motion-safe:top-0 lg:motion-safe:h-svh lg:motion-safe:min-h-[640px] lg:motion-safe:overflow-hidden">
        <div data-panel="a" className="lg:motion-safe:h-full">
          {first}
        </div>
        <div data-panel="b" className="lg:motion-safe:absolute lg:motion-safe:inset-0 lg:motion-safe:will-change-[clip-path]">
          {second}
        </div>
      </div>
    </div>
  );
}
