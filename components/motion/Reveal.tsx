"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Starts the entrance reveal of its children when they scroll into view
 * (replica/recon.md S08–S10). Children opt in with the CSS hooks in app/globals.css:
 * `.rv-piece` (letters/words from <SplitText>) and `.rv-card` (grow from top-left).
 *
 * No-JS / first paint: everything is visible. Only content that is still below the
 * fold when this mounts is hidden ("pending") and then revealed — so nothing on screen
 * ever disappears and comes back.
 */
export function Reveal({
  as: Tag = "div",
  className = "",
  children,
  threshold = 0.2,
}: {
  as?: "div" | "section" | "ul" | "ol" | "header";
  className?: string;
  children: React.ReactNode;
  threshold?: number;
}) {
  const ref = useRef<HTMLElement>(null);
  const [state, setState] = useState<"idle" | "pending" | "in">("idle");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.92) return; // already on screen
    setState("pending");
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setState("in");
          io.disconnect();
        }
      },
      { threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);

  const Comp = Tag as React.ElementType;
  return (
    <Comp ref={ref} data-reveal={state} className={className}>
      {children}
    </Comp>
  );
}
