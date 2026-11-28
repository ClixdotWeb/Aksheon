"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { COPY, IMAGES, SHOTS, type Shot } from "@/lib/seed/future-lookbook";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/** The tall condensed face of the lookbook's wordmarks (The Future's display font). */
const WORDMARK: CSSProperties = { fontFamily: "var(--font-oswald)", fontWeight: 300 };
const label = "label-caps text-[0.62rem] text-world-text";

/**
 * A photograph from the lookbook config: fades in from a soft grey once loaded, cropped by its
 * Shot (object-position and zoom). `fx` marks the inner layer the animations move (parallax,
 * scale), so the frame itself stays still.
 */
function Photo({ shot, sizes, priority = false, className = "", blur = 0, fx }: { shot: Shot; sizes: string; priority?: boolean; className?: string; blur?: number; fx?: string }) {
  const [loaded, setLoaded] = useState(false);
  const img = IMAGES[shot.img];
  const inner = (
    <div data-fx={fx} className="absolute inset-0 will-change-transform" style={{ transform: shot.zoom ? `scale(${shot.zoom})` : undefined }}>
      <Image
        src={img.src}
        alt={blur ? "" : img.alt}
        fill
        sizes={sizes}
        priority={priority}
        onLoad={() => setLoaded(true)}
        className={`object-cover transition-opacity duration-700 ${loaded ? "opacity-100" : "opacity-0"}`}
        style={{ objectPosition: shot.pos, filter: blur ? `blur(${blur}px)` : undefined }}
      />
    </div>
  );
  const frame = `relative overflow-hidden bg-[#e9ebeb] ${className}`;
  return shot.href ? (
    <Link href={shot.href} className={`block ${frame}`}>
      {inner}
    </Link>
  ) : (
    <div className={frame}>{inner}</div>
  );
}

/** A blurred, washed photograph filling its section (the atmospheric frame). */
function Backdrop({ shot, blur, wash = "bg-white/60", fx }: { shot: Shot; blur: number; wash?: string; fx?: string }) {
  return (
    <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden">
      <div data-fx={fx} className="absolute -inset-[8%] will-change-transform">
        <Photo shot={shot} blur={blur} sizes="100vw" className="h-full w-full" />
      </div>
      <div className={`absolute inset-0 ${wash}`} />
    </div>
  );
}

const YearLines = ({ className = "" }: { className?: string }) => (
  <p className={`${label} leading-[1.9] ${className}`}>
    {COPY.yearLine.map((l) => (
      <span key={l} className="block">
        {l}
      </span>
    ))}
  </p>
);

// ── 1. Hero card ────────────────────────────────────────────────────────────
function HeroCard() {
  return (
    <section data-s="hero" aria-label={`${COPY.wordmark}, ${COPY.collection} ${COPY.year}`}>
      <div className="relative isolate px-4 pb-4 pt-4">
        <Backdrop shot={SHOTS.heroBackdrop} blur={20} fx="hero-bg" />
        <div data-fx="hero-card" className="bg-white p-5 md:p-8">
          <div className="flex items-start justify-between gap-6">
            <h1 className="flex uppercase leading-[0.82] text-world-text" style={{ ...WORDMARK, fontSize: "clamp(64px, 11vw, 180px)", letterSpacing: "0.04em" }}>
              <span className="sr-only">{COPY.wordmark}</span>
              {[...COPY.wordmark].map((ch, i) => (
                <span key={i} aria-hidden className="-mt-[0.24em] inline-block overflow-hidden pb-[0.04em] pt-[0.24em]">
                  <span data-fx="hero-letter" className="inline-block will-change-transform">
                    {ch}
                  </span>
                </span>
              ))}
            </h1>
            <YearLines className="pt-2 text-right" />
          </div>
          <Photo shot={SHOTS.hero} priority sizes="(min-width: 1024px) 92vw, 100vw" fx="hero-img" className="mt-6 aspect-[4/3] md:mt-8 md:aspect-auto md:h-[max(22rem,calc(100svh-5.25rem-clamp(64px,11vw,180px)-6.5rem))]" />
        </div>
      </div>
      <div className="flex flex-col items-center gap-5 bg-white py-16 md:py-20">
        <span className="inline-flex min-h-14 items-center rounded-[50%] border border-world-text px-12 uppercase text-world-text" style={{ ...WORDMARK, fontSize: "1.2rem", letterSpacing: "0.3em" }}>
          {COPY.wordmark}
        </span>
        <p className={label}>{COPY.pillSub}</p>
      </div>
    </section>
  );
}

// ── 2. Two-up and statement ─────────────────────────────────────────────────
function TwoUp() {
  return (
    <section data-s="twoup" aria-label="The collection" className="bg-white pb-24 md:pb-32">
      <div className="grid grid-cols-1 gap-6 px-5 sm:grid-cols-2 md:px-[8%]">
        {SHOTS.twoUp.map((s, i) => (
          <div key={i} data-fx="wipe" className="will-change-[clip-path]">
            <Photo shot={s} sizes="(min-width: 640px) 42vw, 100vw" fx="wipe-img" className="aspect-[3/4]" />
          </div>
        ))}
      </div>
      <div data-fx="statement" className="mx-auto mt-16 flex max-w-[820px] flex-col gap-5 px-6 text-center text-[0.92rem] leading-[1.8] text-world-muted md:mt-20">
        {COPY.statement.map((p) => (
          <p key={p.slice(0, 20)}>{p}</p>
        ))}
      </div>
    </section>
  );
}

// ── 3. Cinematic frame (sticky; the frame grows and the line fills as you pass) ──
function Cinema() {
  return (
    <section data-s="cinema" aria-label="A cinematic frame" className="relative isolate md:h-[180svh]">
      <div className="relative flex min-h-[70svh] items-center justify-center overflow-hidden py-16 md:sticky md:top-0 md:h-svh md:py-0">
        <Backdrop shot={{ ...SHOTS.cinema, zoom: 1.4 }} blur={12} />
        <div data-fx="cinema-frame" className="relative w-[88%] md:w-[75%]">
          <Photo shot={SHOTS.cinema} sizes="75vw" className="aspect-[16/9] max-h-[78svh] shadow-[0_40px_80px_-40px_rgba(17,17,17,0.45)]" />
          <span aria-hidden className="absolute inset-x-0 -bottom-4 block h-px bg-world-text/20">
            <span data-fx="cinema-bar" className="block h-full w-full origin-left scale-x-0 bg-world-accent" />
          </span>
        </div>
      </div>
    </section>
  );
}

// ── 4. Asymmetric editorial ─────────────────────────────────────────────────
function Editorial() {
  return (
    <section data-s="editorial" aria-label="Editorial" className="relative overflow-hidden bg-white pb-[14vw] pt-[20vh]">
      <div className="grid grid-cols-1 gap-12 px-5 md:grid-cols-12 md:gap-0 md:px-0">
        <div data-fx="ed-left" className="md:col-span-4 md:col-start-2 md:mt-[34vh] md:w-[78%]">
          <YearLines className="mb-6" />
          {SHOTS.editorialLeft.map((s, i) => (
            <Photo key={i} shot={s} sizes="(min-width: 768px) 26vw, 80vw" className={`aspect-[3/4] ${i ? "ml-auto w-[80%] md:ml-0 md:w-full" : "w-[80%] md:w-full"}`} />
          ))}
        </div>
        <div data-fx="ed-right" className="md:col-span-5 md:col-start-8">
          <Photo shot={SHOTS.editorialRight} sizes="(min-width: 768px) 40vw, 100vw" className="aspect-[2/3]" />
        </div>
      </div>
      <p aria-hidden className="pointer-events-none absolute -right-[3vw] bottom-0 uppercase leading-none text-world-text" style={{ ...WORDMARK, fontSize: "clamp(56px, 13vw, 220px)", letterSpacing: "0.04em" }}>
        {COPY.wordmark}
      </p>
    </section>
  );
}

// ── 5. The print in hand ────────────────────────────────────────────────────
function Print() {
  return (
    <section data-s="print" aria-label={COPY.script} className="relative isolate flex min-h-[110svh] items-center justify-center overflow-hidden py-24">
      <Backdrop shot={SHOTS.printBackdrop} blur={0} wash="bg-white/60" />
      <div className="absolute left-5 top-10 md:left-10 md:top-14">
        <p className={label}>{COPY.wordmark}</p>
        <span aria-hidden className="mt-3 block h-px w-12 bg-world-text" />
      </div>
      <div data-fx="print" className="relative w-[min(70vw,26rem)]">
        <span aria-hidden className="absolute inset-0 rotate-[4deg] bg-[#fbfbfa] shadow-[0_24px_50px_-24px_rgba(17,17,17,0.35)]" />
        <div className="relative rotate-[-2deg] bg-white p-[14px] shadow-[0_34px_60px_-26px_rgba(17,17,17,0.5)]">
          <Photo shot={SHOTS.print} sizes="26rem" className="aspect-[4/5]" />
        </div>
        <span
          data-fx="script"
          aria-hidden
          className="absolute -bottom-[14%] left-[38%] whitespace-nowrap font-script leading-none text-world-text"
          style={{ fontSize: "clamp(60px, 9vw, 150px)" }}
        >
          {COPY.script}
        </span>
      </div>
    </section>
  );
}

// ── 6. Runway grid ──────────────────────────────────────────────────────────
function Runway() {
  const prose = "max-w-[900px] text-[0.72rem] uppercase leading-[1.9] tracking-[0.14em] text-world-text";
  const rows = [SHOTS.runway.slice(0, 3), SHOTS.runway.slice(3, 6)];
  return (
    <section data-s="runway" aria-label="The looks" className="overflow-hidden bg-white py-24 md:py-32">
      <p className={`${prose} px-5 md:px-10`}>{COPY.runwayIntro}</p>
      <div className="mt-14 grid grid-cols-2 gap-3 px-5 md:mt-20 md:block md:px-0">
        {rows.map((row, r) => (
          <div key={r} data-fx={r ? "row-left" : "row-right"} className={`contents md:flex md:gap-4 ${r ? "md:-ml-[6vw] md:mt-4 md:justify-start" : "md:justify-end md:pr-10"}`}>
            {row.map((s, i) => {
              const n = r * 3 + i + 1;
              return (
                <figure key={n} className="group relative md:w-[24vw]">
                  <div className="overflow-hidden">
                    <div className="transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]">
                      <Photo shot={s} sizes="(min-width: 768px) 24vw, 46vw" className="aspect-[3/4]" />
                    </div>
                  </div>
                  <figcaption className={`${label} absolute bottom-3 left-3 bg-white/85 px-2.5 py-1 opacity-0 transition-opacity duration-500 group-hover:opacity-100`}>
                    Look {String(n).padStart(2, "0")}
                  </figcaption>
                </figure>
              );
            })}
          </div>
        ))}
      </div>
      <p className={`${prose} mt-14 px-5 md:mt-20 md:px-10`}>{COPY.runwayOutro}</p>
    </section>
  );
}

// ── 7. Split with title ─────────────────────────────────────────────────────
function Split() {
  return (
    <section data-s="split" aria-label={COPY.splitSub} className="relative overflow-hidden">
      <div className="grid md:grid-cols-2">
        {SHOTS.split.map((s, i) => (
          <div key={i} data-fx={i ? "split-right" : "split-left"} className="will-change-transform">
            <Photo shot={s} sizes="(min-width: 768px) 50vw, 100vw" className="h-[70svh] md:h-[90svh]" />
          </div>
        ))}
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/45 to-transparent" />
      <div data-fx="split-title" className="absolute inset-x-0 bottom-[9%] flex flex-col items-center text-center text-white">
        <p className="uppercase leading-none" style={{ ...WORDMARK, fontWeight: 400, fontSize: "clamp(3rem, 9vw, 9rem)", letterSpacing: "0.2em" }}>
          {COPY.splitTitle}
        </p>
        <p className="label-caps mt-4 text-[0.62rem] text-white/85">{COPY.splitSub}</p>
      </div>
    </section>
  );
}

// ── 8. Finale ───────────────────────────────────────────────────────────────
function Finale() {
  return (
    <section data-s="finale" aria-label="Finale" className="relative isolate flex min-h-[115svh] flex-col items-center justify-between overflow-hidden py-14">
      <Backdrop shot={SHOTS.finaleBackdrop} blur={0} wash="bg-[#111]/40" />
      <p data-fx="finale-word" aria-hidden className="whitespace-nowrap uppercase leading-none text-white/35" style={{ ...WORDMARK, fontSize: "27vw", letterSpacing: "0.02em" }}>
        {COPY.wordmark}
      </p>
      <div data-fx="finale-print" className="relative my-10 w-[min(64vw,22rem)]">
        <span aria-hidden className="absolute inset-0 rotate-[5deg] bg-[#fbfbfa]/90 shadow-[0_24px_50px_-24px_rgba(0,0,0,0.5)]" />
        <div className="relative rotate-[-3deg] bg-white p-[12px] shadow-[0_34px_60px_-26px_rgba(0,0,0,0.6)]">
          <Photo shot={SHOTS.finale} sizes="22rem" className="aspect-[4/5]" />
        </div>
        <YearLines className="absolute inset-0 flex flex-col items-center justify-center text-center !text-white [text-shadow:0_2px_14px_rgba(0,0,0,0.6)]" />
      </div>
      <p className="uppercase leading-none text-white" style={{ ...WORDMARK, fontWeight: 400, fontSize: "clamp(3rem, 10vw, 10rem)", letterSpacing: "0.12em" }}>
        {COPY.splitTitle}
      </p>
    </section>
  );
}

/**
 * The Future, as a printed lookbook: white space, an asymmetric grid, framed prints, huge
 * condensed wordmarks and one handwritten accent. Every photograph and line of copy comes from
 * lib/seed/future-lookbook.ts. Scroll motion (GSAP + ScrollTrigger, with the site's Lenis):
 * letters rising from a mask, clip-path wipes, a sticky cinematic frame, parallax columns, a
 * print settling into place, runway rows sliding in from opposite sides, the split closing and
 * the finale wordmark drifting. Transform, opacity and clip-path only. Reduced motion: still.
 */
export function FutureCollectionLookbook({ children }: { children?: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const q = gsap.utils.selector(root);
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const at = (s: string, start = "top 78%") => ({ trigger: q(`[data-s="${s}"]`)[0], start });
        const scrub = (s: string) => ({ trigger: q(`[data-s="${s}"]`)[0], start: "top bottom", end: "bottom top", scrub: true });

        // 1. Letters rise from their masks; the card fades up; the photograph settles; the backdrop drifts.
        gsap.from(q('[data-fx="hero-letter"]'), { yPercent: 110, duration: 1.1, ease: "power4.out", stagger: 0.06, delay: 0.15 });
        gsap.from(q('[data-fx="hero-card"]'), { opacity: 0, y: 40, duration: 1.2, ease: "power3.out" });
        gsap.fromTo(q('[data-fx="hero-img"]'), { scale: 1.15 }, { scale: 1, duration: 2, ease: "power3.out" });
        gsap.fromTo(q('[data-fx="hero-bg"]'), { yPercent: -4 }, { yPercent: 6, ease: "none", scrollTrigger: scrub("hero") });

        // 2. The two photographs wipe up from the bottom, staggered, with a little inner drift.
        gsap.fromTo(q('[data-fx="wipe"]'), { clipPath: "inset(100% 0% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 1.4, ease: "power3.inOut", stagger: 0.15, scrollTrigger: at("twoup", "top 72%") });
        gsap.fromTo(q('[data-fx="wipe-img"]'), { yPercent: -6, scale: 1.1 }, { yPercent: 6, scale: 1.1, ease: "none", scrollTrigger: scrub("twoup") });
        gsap.from(q('[data-fx="statement"] p'), { opacity: 0, y: 18, duration: 1, ease: "power2.out", stagger: 0.12, scrollTrigger: { trigger: q('[data-fx="statement"]')[0], start: "top 85%" } });

        // 3. While the frame is held, it grows from 0.85 and the accent line fills.
        const cinema = q('[data-s="cinema"]')[0];
        if (window.matchMedia("(min-width: 768px)").matches) {
          gsap.timeline({ scrollTrigger: { trigger: cinema, start: "top top", end: "bottom bottom", scrub: true } })
            .fromTo(q('[data-fx="cinema-frame"]'), { scale: 0.85 }, { scale: 1, ease: "none" }, 0)
            .fromTo(q('[data-fx="cinema-bar"]'), { scaleX: 0 }, { scaleX: 1, ease: "none" }, 0);
        } else {
          gsap.set(q('[data-fx="cinema-bar"]'), { scaleX: 1 });
        }

        // 4. The columns move at different speeds (left slower, right faster).
        gsap.fromTo(q('[data-fx="ed-left"]'), { yPercent: 6 }, { yPercent: -6, ease: "none", scrollTrigger: scrub("editorial") });
        gsap.fromTo(q('[data-fx="ed-right"]'), { yPercent: 14 }, { yPercent: -14, ease: "none", scrollTrigger: scrub("editorial") });

        // 5. The print drops in and settles; the script writes itself left to right.
        gsap.from(q('[data-fx="print"]'), { y: -90, rotate: -6, opacity: 0, duration: 1.6, ease: "back.out(1.4)", scrollTrigger: at("print", "top 60%") });
        gsap.fromTo(q('[data-fx="script"]'), { clipPath: "inset(-20% 100% -20% 0%)" }, { clipPath: "inset(-20% -5% -20% 0%)", duration: 1.8, ease: "power2.inOut", delay: 0.7, scrollTrigger: at("print", "top 60%") });

        // 6. The runway rows slide in from opposite sides.
        gsap.from(q('[data-fx="row-right"]'), { xPercent: 18, opacity: 0, duration: 1.4, ease: "power3.out", scrollTrigger: at("runway", "top 65%") });
        gsap.from(q('[data-fx="row-left"]'), { xPercent: -18, opacity: 0, duration: 1.4, ease: "power3.out", delay: 0.15, scrollTrigger: at("runway", "top 50%") });

        // 7. The halves close in from either side, then the title rises.
        gsap.from(q('[data-fx="split-left"]'), { xPercent: -40, duration: 1.4, ease: "power3.out", scrollTrigger: at("split", "top 75%") });
        gsap.from(q('[data-fx="split-right"]'), { xPercent: 40, duration: 1.4, ease: "power3.out", scrollTrigger: at("split", "top 75%") });
        gsap.from(q('[data-fx="split-title"]'), { opacity: 0, y: 30, duration: 1.1, ease: "power2.out", delay: 0.7, scrollTrigger: at("split", "top 75%") });

        // 8. The wordmark drifts with the scroll; the print rises and straightens.
        gsap.fromTo(q('[data-fx="finale-word"]'), { xPercent: -5 }, { xPercent: 5, ease: "none", scrollTrigger: scrub("finale") });
        gsap.from(q('[data-fx="finale-print"]'), { y: 70, rotate: 4, opacity: 0, duration: 1.5, ease: "power3.out", scrollTrigger: at("finale", "top 55%") });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <div ref={root} data-text-static className="overflow-x-clip bg-white text-world-text">
      <HeroCard />
      <TwoUp />
      <Cinema />
      <Editorial />
      <Print />
      <Runway />
      <Split />
      <Finale />
      {children}
    </div>
  );
}
