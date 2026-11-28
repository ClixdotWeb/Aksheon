"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "lenis/dist/lenis.css";

gsap.registerPlugin(ScrollTrigger);

let instance: Lenis | null = null;
let pauses = 0;

/** Stop smooth scrolling (e.g. a full-screen chapter stage). Calls nest; pair with resume. */
export function pauseSmoothScroll() {
  pauses += 1;
  instance?.stop();
}

export function resumeSmoothScroll() {
  pauses = Math.max(0, pauses - 1);
  if (pauses === 0) instance?.start();
}

/**
 * Site-wide smooth scrolling (Lenis, CLAUDE.md §8), driven by GSAP's ticker so every
 * ScrollTrigger animation reads the same smoothed position. Off for reduced motion.
 */
export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const lenis = new Lenis({
      duration: 1.35, // a long, soft glide
      easing: (t) => 1 - Math.pow(1 - t, 4), // ease-out quart: quick to respond, slow to settle
      wheelMultiplier: 0.85,
      touchMultiplier: 1.4,
      anchors: true,
    });
    instance = lenis;
    // A page may have asked for a pause before this (parent) effect ran.
    if (pauses > 0) lenis.stop();

    lenis.on("scroll", ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
      if (instance === lenis) instance = null;
    };
  }, []);

  return null;
}
