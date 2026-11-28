"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Logo } from "./Logo";
import { NAV_MAIN, NAV_SECONDARY } from "./navigation";
import { BagIcon, CloseIcon, HeartIcon, UserIcon } from "@/components/ui/Icons";

export function MobileMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Menu"
      data-lenis-prevent
      inert={!open}
      className={`fixed inset-0 z-[60] flex flex-col bg-world-bg text-world-text transition duration-(--world-duration) ease-world xl:hidden ${
        open ? "visible opacity-100" : "invisible opacity-0"
      }`}
    >
      <div className="grid h-[4.5rem] grid-cols-[1fr_auto_1fr] items-center border-b border-world-border px-4 md:h-[5.25rem] md:px-10">
        <button type="button" onClick={onClose} aria-label="Close menu" className="-ml-2 flex size-11 items-center justify-center text-lg">
          <CloseIcon />
        </button>
        <Logo onNavigate={onClose} />
        <span />
      </div>

      <nav aria-label="Main" className="flex-1 overflow-y-auto px-6 pb-8 md:px-10">
        <ul>
          {NAV_MAIN.map((item, i) => (
            <li key={item.href} className="border-b border-world-border">
              <Link href={item.href} onClick={onClose} className="flex items-baseline justify-between py-5">
                <span className="font-display text-[2.5rem] font-light leading-none">{item.label}</span>
                <span className="label-caps text-world-accent">{String(i + 1).padStart(2, "0")}</span>
              </Link>
              {item.children && (
                <ul className="-mt-2 flex flex-wrap gap-x-6 gap-y-1 pb-5">
                  {item.children.map((c) => (
                    <li key={c.href + c.label}>
                      <Link href={c.href} onClick={onClose} className="label-caps flex min-h-11 items-center text-[0.68rem] text-world-muted">
                        {c.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
        <ul className="mt-8 grid grid-cols-2 gap-x-6 gap-y-1">
          {NAV_SECONDARY.map((item) => (
            <li key={item.href}>
              <Link href={item.href} onClick={onClose} className="flex min-h-11 items-center text-sm text-world-muted">
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="grid grid-cols-3 border-t border-world-border">
        <Link href="/account" onClick={onClose} className="label-caps flex min-h-14 items-center justify-center gap-2 border-r border-world-border px-2 text-[0.62rem]">
          <UserIcon className="text-base" /> Account
        </Link>
        <Link href="/account/wishlist" onClick={onClose} className="label-caps flex min-h-14 items-center justify-center gap-2 border-r border-world-border px-2 text-[0.62rem]">
          <HeartIcon className="text-base" /> Wishlist
        </Link>
        <Link href="/cart" onClick={onClose} className="label-caps flex min-h-14 items-center justify-center gap-2 px-2 text-[0.62rem]">
          <BagIcon className="text-base" /> Bag
        </Link>
      </div>
    </div>
  );
}
