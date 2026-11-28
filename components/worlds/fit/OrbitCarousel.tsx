"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useReducedMotion, useScroll, useTransform } from "framer-motion";

export type OrbitItem = { src: string; alt: string; name: string; href: string };

/** Each tile's own small tilt (deterministic, so server and client agree). */
const TILTS = [-9, 7, -4, 11, -12, 5, -7, 10];
const CARD = 88; // px, the white centre card
const TURN_SECONDS = 40; // one full clockwise turn

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const span = (v: number, a: number, b: number) => clamp01((v - a) / (b - a));
const easeIn = (t: number) => t * t * t;
const easeOutBack = (t: number) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;

/**
 * The orbit: a ring of pieces circling a small plain white card, with the mood line and a
 * scroll cue at its foot. Keep scrolling and you dive into the card — it grows until the
 * screen is white, and the next section (on white) follows without a seam.
 *
 * Orbit: requestAnimationFrame, transform/opacity only, paused off screen. Tiles fly out from
 * the centre on first view, turn clockwise (one turn / 40s), keep their own tilt and bob, and
 * sit smaller and fainter at the top of the ring for depth. Hover slows the ring to 20% and
 * lifts the tile with its name; click opens the piece. Phones (< 480px): six tiles, a smaller ring.
 * Dive: Framer Motion useScroll + useTransform. Reduced motion: a still ring, no dive.
 */
export function OrbitCarousel({ items, eyebrow, caption }: { items: OrbitItem[]; eyebrow: string; caption: string }) {
  const reduced = useReducedMotion() ?? false;
  const section = useRef<HTMLElement>(null);
  const tiles = useRef<(HTMLDivElement | null)[]>([]);
  const hover = useRef(-1);
  const [small, setSmall] = useState(false);
  const shown = items.slice(0, small ? 6 : 8);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 479.98px)");
    const sync = () => setSmall(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // ── The orbit ──
  useEffect(() => {
    const n = shown.length;
    const R = small ? 140 : 220;
    let angle = 0;
    let speed = 1;
    let last = performance.now();
    let visible = false;
    let start = -1;
    let raf = 0;
    const scale = new Array(n).fill(1);
    const tilt = TILTS.slice(0, n);

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && start < 0) start = performance.now();
      if (visible) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      } else cancelAnimationFrame(raf);
    });
    if (section.current) io.observe(section.current);

    function frame(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const target = hover.current >= 0 ? 0.2 : 1;
      speed += (target - speed) * Math.min(1, dt * 5);
      if (!reduced) angle += dt * (360 / TURN_SECONDS) * speed;

      for (let i = 0; i < n; i++) {
        const el = tiles.current[i];
        if (!el) continue;
        const a = ((i * 360) / n - 90 + angle) * (Math.PI / 180);
        // Fly out from the centre, one after another (0.06s apart).
        const t = reduced || start < 0 ? 1 : clamp01((now - start - i * 60) / 750);
        const out = reduced ? 1 : easeOutBack(t);
        const x = Math.cos(a) * R * out;
        const y = Math.sin(a) * R * out;
        const depth = (Math.sin(a) + 1) / 2; // 0 at the top of the ring, 1 at the bottom
        const hovered = hover.current === i;
        scale[i] += ((hovered ? 1.12 : 1) - scale[i]) * Math.min(1, dt * 10);
        tilt[i] += ((hovered ? 0 : TILTS[i]) - tilt[i]) * Math.min(1, dt * 10);
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${((0.9 + 0.1 * depth) * scale[i] * Math.max(0, out)).toFixed(4)}) rotate(${tilt[i].toFixed(2)}deg)`;
        el.style.opacity = String((0.72 + 0.28 * depth) * Math.min(1, t * 1.6));
        el.style.zIndex = String(hovered ? 30 : 10 + Math.round(depth * 10));
      }
      if (visible) raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [shown.length, small, reduced]);

  // ── The dive into the centre ──
  const { scrollYProgress: p } = useScroll({ target: section, offset: ["start start", "end end"] });
  const cover = useMotionValue(30); // card scale that covers the screen, corners included
  useEffect(() => {
    const measure = () => cover.set((Math.hypot(window.innerWidth, window.innerHeight) / CARD) * 1.4);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [cover]);
  const dive = useTransform(() => (reduced ? 0 : easeIn(span(p.get(), 0.3, 0.9))));
  const cardScale = useTransform(() => 1 + (cover.get() - 1) * dive.get());
  const ringScale = useTransform(() => 1 + 1.6 * dive.get());
  const ringOpacity = useTransform(() => (reduced ? 1 : 1 - span(p.get(), 0.4, 0.75)));
  const wordsOpacity = useTransform(() => (reduced ? 1 : 1 - span(p.get(), 0.22, 0.36)));

  return (
    <section ref={section} aria-label={`${eyebrow}: ${caption}`} className={reduced ? "relative" : "relative h-[280svh]"}>
      <div className={`${reduced ? "" : "sticky top-0"} flex h-svh items-center justify-center overflow-hidden`}>
        {/* Two quiet notes at the foot, set on the page's grid */}
        <motion.div aria-hidden className="pointer-events-none absolute inset-0 z-50" style={{ opacity: wordsOpacity }}>
          <p className="absolute bottom-8 left-5 max-w-[11rem] font-display text-[1.05rem] italic leading-snug text-world-text md:left-10 md:max-w-[15rem] md:text-[1.3rem]">
            {caption}
          </p>
          {!reduced && (
            <div className="absolute bottom-8 right-5 flex items-center gap-3 md:right-10">
              <span className="label-caps text-[0.6rem] text-world-muted">Scroll to step inside</span>
              <span className="scroll-cue relative block h-10 w-px overflow-hidden bg-world-text/20" />
            </div>
          )}
        </motion.div>
        {/* The ring, gently tilted in perspective */}
        <motion.div className="absolute inset-0 flex items-center justify-center will-change-transform" style={{ scale: ringScale, opacity: ringOpacity }}>
          <div className="relative [transform:perspective(1200px)_rotateX(12deg)]">
            {shown.map((it, i) => (
              <div
                key={it.href + i}
                ref={(el) => {
                  tiles.current[i] = el;
                }}
                className="absolute left-0 top-0 -ml-[42px] -mt-[46px] will-change-transform min-[480px]:-ml-[55px] min-[480px]:-mt-[60px]"
                style={{ transform: "scale(0)", opacity: 0 }}
                onPointerEnter={() => (hover.current = i)}
                onPointerLeave={() => (hover.current = -1)}
              >
                <div
                  className="motion-safe:animate-[orbit-bob_var(--bob)_ease-in-out_infinite_alternate]"
                  style={{ ["--bob" as string]: `${3 + (i % 3)}s`, animationDelay: `${-i * 0.7}s` }}
                >
                  <Link
                    href={it.href}
                    className="group relative block h-[92px] w-[84px] min-[480px]:h-[120px] min-[480px]:w-[110px]"
                    aria-label={it.name}
                  >
                    {/* Shadow: soft at rest, lifted on hover (opacity only) */}
                    <span aria-hidden className="absolute inset-0 rounded-[28%] shadow-[0_10px_30px_color-mix(in_srgb,var(--house-black)_12%,transparent)]" />
                    <span aria-hidden className="absolute inset-0 rounded-[28%] opacity-0 shadow-[0_22px_44px_color-mix(in_srgb,var(--house-black)_24%,transparent)] transition-opacity duration-300 group-hover:opacity-100" />
                    <span className="absolute inset-0 overflow-hidden rounded-[28%] border border-white/60 bg-world-surface">
                      <Image src={it.src} alt={it.alt} fill sizes="120px" className="object-cover object-[50%_22%]" />
                    </span>
                    <span className="label-caps pointer-events-none absolute left-1/2 top-[calc(100%+0.6rem)] -translate-x-1/2 whitespace-nowrap rounded-full bg-world-text px-3 py-1.5 text-[0.55rem] text-world-bg opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                      {it.name}
                    </span>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* The centre: a small white card that grows until the screen is white */}
        <div className="relative z-40 flex flex-col items-center">
          {/* The card's shadow stays its own size and fades as the dive begins */}
          <motion.span
            aria-hidden
            className="absolute left-0 top-0 rounded-[1.4rem] shadow-[0_12px_34px_color-mix(in_srgb,var(--house-black)_12%,transparent)]"
            style={{ width: CARD, height: CARD, opacity: wordsOpacity }}
          />
          {/* A plain white card, redrawn at each size (no will-change), so its edge stays crisp
              all the way to the full screen */}
          <motion.div
            aria-hidden
            className="relative rounded-[1.4rem] bg-world-surface"
            style={{ width: CARD, height: CARD, scale: cardScale }}
          />
          {/* The "A" of the house's logo, with its swoosh and spark, in gold on the card; it
              fades as the dive begins, leaving the card plain white */}
          <motion.span
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-1/2 block -translate-x-1/2 -translate-y-1/2"
            style={{
              width: CARD * 0.62,
              aspectRatio: "255 / 201",
              opacity: wordsOpacity,
              background:
                "linear-gradient(100deg, color-mix(in srgb, var(--house-gold) 70%, var(--house-ink)) 0%, var(--house-gold) 48%, color-mix(in srgb, var(--house-gold) 70%, var(--house-ink)) 100%)",
              maskImage: "url(/assets/logo/logo-a.png)",
              WebkitMaskImage: "url(/assets/logo/logo-a.png)",
              maskSize: "100% 100%",
              WebkitMaskSize: "100% 100%",
            }}
          />
        </div>
      </div>
    </section>
  );
}
