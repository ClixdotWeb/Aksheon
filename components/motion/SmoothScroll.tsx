"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "lenis/dist/lenis.css";

gsap.registerPlugin(ScrollTrigger);
// A phone's address bar sliding away is not a resize worth measuring the whole page again for.
ScrollTrigger.config({ ignoreMobileResize: true });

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

/** Jump to a scroll position at once, through Lenis when it is running (so the two agree). */
export function jumpTo(y: number) {
  if (instance) instance.scrollTo(y, { immediate: true, force: true });
  else window.scrollTo(0, y);
}

/** Glide to a scroll position, through Lenis when it is running; the browser's own smooth scroll if not. */
export function glideTo(y: number, duration = 1.6) {
  if (instance) instance.scrollTo(y, { duration, easing: (t) => 1 - Math.pow(1 - t, 4) });
  else window.scrollTo({ top: y, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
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
    // A new page starts at its top. A glide still running when a link is followed would otherwise
    // carry on into the new page and leave it part way down. Back, forward and #links keep the
    // position the browser gives them.
    let path = window.location.pathname;
    let returning = false;
    const onPop = () => (returning = true);
    window.addEventListener("popstate", onPop);
    const tick = (time: number) => {
      if (path !== window.location.pathname) {
        path = window.location.pathname;
        if (returning || window.location.hash) {
          lenis.stop(); // ends the glide where it is
          if (pauses === 0) lenis.start();
        } else lenis.scrollTo(0, { immediate: true, force: true });
        returning = false;
      }
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      window.removeEventListener("popstate", onPop);
      gsap.ticker.remove(tick);
      lenis.destroy();
      if (instance === lenis) instance = null;
    };
  }, []);

  return null;
}
