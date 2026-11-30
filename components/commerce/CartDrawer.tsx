"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { CloseIcon } from "@/components/ui/Icons";
import { closeBag, lineKey, setQty, totalOf, useBag } from "@/lib/bag";
import { formatINR } from "@/lib/format";
import { houseVars } from "@/themes";
import { BagItem } from "./BagParts";

/**
 * The bag, as a panel sliding in from the right over the page (no new page). Opens from the nav
 * and whenever a piece is added. Esc, the × or a click outside closes it; the page behind stops
 * scrolling while it is open.
 */
export function CartDrawer() {
  const { bag, open } = useBag();
  const close = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = setTimeout(() => close.current?.focus({ focusVisible: false } as FocusOptions), 60);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeBag();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div style={houseVars()} className={`font-sans fixed inset-0 z-[70] ${open ? "visible" : "invisible"}`} inert={!open} data-lenis-prevent>
      {/* The page behind, dimmed; a click here closes the bag */}
      <div aria-hidden onClick={closeBag} className={`absolute inset-0 bg-house-black/55 transition-opacity duration-500 ${open ? "opacity-100" : "opacity-0"}`} />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="bag-title"
        className={`absolute inset-y-0 right-0 flex w-full max-w-[30rem] flex-col bg-house-ivory text-house-ink shadow-[-30px_0_60px_-30px_rgba(0,0,0,0.5)] transition-transform duration-[650ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-[var(--house-border)] px-6 py-6 md:px-8">
          <h2 id="bag-title" className="heading-caps text-[1.6rem] text-house-ink">
            Your bag
          </h2>
          <button ref={close} type="button" onClick={closeBag} aria-label="Close bag" className="-mr-2 flex size-11 items-center justify-center text-lg">
            <CloseIcon />
          </button>
        </div>

        {bag.length > 0 ? (
          <>
            <ul className="flex-1 overflow-y-auto overscroll-contain px-6 md:px-8">
              {bag.map((l) => (
                <BagItem key={lineKey(l)} line={l} onQty={(q) => setQty(l, q)} onRemove={() => setQty(l, 0)} onNavigate={closeBag} />
              ))}
            </ul>
            <div className="border-t border-[var(--house-border)] px-6 pb-8 pt-6 md:px-8">
              <p className="flex items-baseline justify-between">
                <span className="label-caps text-[0.66rem]">Subtotal</span>
                <span className="text-[1.15rem] tabular-nums">{formatINR(totalOf(bag))}</span>
              </p>
              <Link
                href="/checkout"
                onClick={closeBag}
                className="label-caps mt-6 flex min-h-14 items-center justify-center rounded-full bg-house-ink px-10 text-house-ivory transition-colors duration-500 hover:bg-house-gold-deep"
              >
                Checkout
              </Link>
              <button type="button" onClick={closeBag} className="label-caps mt-3 flex min-h-11 w-full items-center justify-center text-[0.64rem]">
                Continue shopping
              </button>
            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
            <span aria-hidden className="flex items-center gap-3 text-house-gold">
              <span className="h-px w-10 bg-current" />
              <span className="size-1.5 rotate-45 bg-current" />
              <span className="h-px w-10 bg-current" />
            </span>
            <p className="mt-7 font-display text-[1.9rem] font-light leading-tight">Your bag is empty</p>
            <p className="mt-3 max-w-[18rem] text-[0.92rem] leading-relaxed text-house-ink/65">Pieces you add will wait for you here.</p>
            <Link
              href="/shop"
              onClick={closeBag}
              className="label-caps mt-9 inline-flex min-h-14 items-center justify-center rounded-full bg-house-ink px-10 text-house-ivory transition-colors duration-500 hover:bg-house-gold-deep"
            >
              Continue shopping
            </Link>
            <div className="mt-14 border-t border-[var(--house-border)] pt-8">
              <p className="font-display text-[1.3rem]">Have an account?</p>
              <p className="mt-2 text-[0.9rem] text-house-ink/70">
                <Link href="/account/login" onClick={closeBag} className="underline decoration-house-gold underline-offset-4 hover:text-house-gold-deep">
                  Sign in
                </Link>{" "}
                to check out faster.
              </p>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
