"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

const motionOK = () =>
  typeof window !== "undefined" &&
  !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
  window.matchMedia("(hover: hover) and (pointer: fine)").matches;

/**
 * A link that leans towards the cursor (a "magnetic" button, CLAUDE.md §3.2) and springs
 * back when it leaves. Transform only; off for touch and reduced motion.
 */
export function MagneticLink({ href, className = "", children }: { href: string; className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !motionOK()) return;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - (r.left + r.width / 2)) * 0.28;
      const y = (e.clientY - (r.top + r.height / 2)) * 0.36;
      el.style.transition = "transform 0.15s ease-out";
      el.style.transform = `translate(${x}px, ${y}px)`;
    };
    const leave = () => {
      el.style.transition = "transform 0.45s cubic-bezier(0.34, 1.56, 0.64, 1)";
      el.style.transform = "";
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    };
  }, []);
  return (
    <Link ref={ref} href={href} className={`will-change-transform ${className}`}>
      {children}
    </Link>
  );
}
