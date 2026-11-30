"use client";

import { useEffect, useRef, useSyncExternalStore, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import { CloseIcon } from "@/components/ui/Icons";

const SMALL = "(max-width: 1023px)";
const watch = (changed: () => void) => {
  const m = window.matchMedia(SMALL);
  m.addEventListener("change", changed);
  return () => m.removeEventListener("change", changed);
};

type Props = { children: ReactNode; result: string; chosen: number; onClear: () => void; onClose: () => void };

/**
 * The filters on phones and tablets, where there is no room for them beside the grid: a panel
 * sliding in over the page, as the bag does. Desktop keeps its column (ProductBrowser).
 */
export function FilterSheet({ open, ...sheet }: Props & { open: boolean }) {
  const small = useSyncExternalStore(
    watch,
    () => window.matchMedia(SMALL).matches,
    () => false,
  );
  if (!small) return null;
  return createPortal(
    <MotionConfig reducedMotion="user">
      <AnimatePresence>{open && <Sheet key="filters" {...sheet} />}</AnimatePresence>
    </MotionConfig>,
    document.body,
  );
}

function Sheet({ children, result, chosen, onClear, onClose }: Props) {
  const panel = useRef<HTMLElement>(null);
  const leave = useRef(onClose);
  useEffect(() => {
    leave.current = onClose;
  });

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = setTimeout(() => panel.current?.focus({ preventScroll: true }), 60);
    const onKey = (e: globalThis.KeyboardEvent) => e.key === "Escape" && leave.current();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
      opener?.focus({ preventScroll: true });
    };
  }, []);

  // Tab stays within the panel.
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Tab") return;
    const all = [...panel.current!.querySelectorAll<HTMLElement>("button, input, summary")].filter((el) => el.checkVisibility());
    const at = document.activeElement;
    const last = all[all.length - 1];
    if (e.shiftKey && (at === all[0] || at === panel.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && at === last) {
      e.preventDefault();
      all[0].focus();
    }
  };

  return (
    <div className="fixed inset-0 z-[70]" data-lenis-prevent>
      <motion.div
        aria-hidden
        onClick={onClose}
        className="absolute inset-0 bg-house-black/55"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.45 }}
      />
      <motion.aside
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="filter-title"
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className="absolute inset-y-0 left-0 flex w-[88%] max-w-[26rem] flex-col bg-world-bg text-world-text outline-none"
        initial={{ x: "-100%" }}
        animate={{ x: 0 }}
        exit={{ x: "-100%" }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="flex items-center justify-between px-6 py-5">
          <h2 id="filter-title" className="heading-caps text-[1.6rem]">
            Filters
          </h2>
          <button type="button" onClick={onClose} aria-label="Close filters" className="-mr-2 flex size-11 items-center justify-center text-lg">
            <CloseIcon />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-6 pb-6">{children}</div>
        <div className="border-t border-world-border px-6 pb-7 pt-5">
          <button
            type="button"
            onClick={onClose}
            className="label-caps flex min-h-14 w-full items-center justify-center rounded-full border border-world-text px-6 text-world-text transition-colors duration-500 hover:bg-world-text hover:text-world-bg"
          >
            <span aria-live="polite">{result}</span>
          </button>
          {chosen > 0 && (
            <button type="button" onClick={onClear} className="mt-2 flex min-h-11 w-full items-center justify-center text-[0.88rem] underline underline-offset-4">
              Clear all
            </button>
          )}
        </div>
      </motion.aside>
    </div>
  );
}
