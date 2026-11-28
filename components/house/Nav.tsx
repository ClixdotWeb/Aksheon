"use client";

import Link from "next/link";
import { useCallback, useLayoutEffect, useState } from "react";
import { Logo } from "./Logo";
import { MobileMenu } from "./MobileMenu";
import { NAV_MAIN } from "./navigation";
import { BagIcon, HeartIcon, MenuIcon, SearchIcon, UserIcon } from "@/components/ui/Icons";

// While floating over a photograph the nav uses light house tokens, not the page's.
const OVER_IMAGE = {
  "--world-text": "var(--house-ivory)",
  "--world-accent": "var(--house-gold-light)",
} as React.CSSProperties;

/**
 * House navigation: links on the left, wordmark centred, icons on the right.
 * The 1fr · auto · 1fr grid keeps the logo optically centred whatever the sides hold.
 * `overlay`: the page opens on a full-screen image, so the nav floats over it,
 * transparent, until the visitor scrolls.
 */
export function Nav({ overlay = false }: { overlay?: boolean }) {
  const [scrolled, setScrolled] = useState(false);
  // Transitions switch on only after the first measurement, so a page reloaded
  // mid-scroll does not fade the nav from transparent to solid on open.
  const [ready, setReady] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const closeMobile = useCallback(() => setMobileOpen(false), []);

  useLayoutEffect(() => {
    if (!overlay) return;
    // A page can keep the nav floating over a long immersive block by marking it with
    // data-nav-overlay-end; otherwise the nav turns solid after the first few pixels.
    // Looked up on every scroll: the marked block may be replaced after the nav mounts.
    const onScroll = () => {
      const end = document.querySelector<HTMLElement>("[data-nav-overlay-end]");
      setScrolled(end ? end.getBoundingClientRect().bottom <= 90 : window.scrollY > 24);
    };
    onScroll();
    const raf = requestAnimationFrame(() => setReady(true));
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
  }, [overlay]);

  const transparent = overlay && !scrolled;

  return (
    <>
      <header
        data-nav-solid={!transparent}
        style={transparent ? OVER_IMAGE : undefined}
        className={`top-0 z-50 w-full border-b ${ready ? "transition-[background-color,border-color,backdrop-filter] duration-500 ease-world" : ""} ${
          overlay ? "fixed inset-x-0" : "sticky"
        } ${transparent ? "border-transparent bg-transparent" : "border-world-border bg-world-bg/95 backdrop-blur-md"}`}
      >
        <div className="mx-auto grid h-[4.5rem] max-w-[1600px] grid-cols-[1fr_auto_1fr] items-center px-4 md:h-[5.25rem] md:px-10">
          {/* Left: menu links (desktop) or menu button (mobile, tablet) */}
          <div className="flex items-center text-world-text">
            <button
              type="button"
              className="-ml-2 flex size-11 items-center justify-center text-xl xl:hidden"
              aria-label="Open menu"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
            >
              <MenuIcon />
            </button>
            <nav aria-label="Main" className="hidden xl:block">
              <ul className="flex items-center gap-8 2xl:gap-10">
                {NAV_MAIN.map((item) => (
                  <li key={item.href} className={item.children ? "group relative" : undefined}>
                    <Link href={item.href} className="nav-link" aria-haspopup={item.children ? "true" : undefined}>
                      {item.label}
                    </Link>
                    {/* A small menu under the item (Styling → Personal styling, Beauty): on hover or keyboard focus */}
                    {item.children && (
                      <div className="invisible absolute left-1/2 top-full z-10 -translate-x-1/2 pt-5 opacity-0 transition-[opacity,visibility] duration-300 group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
                        <ul className="min-w-[13rem] rounded-2xl border border-[var(--house-border)] bg-house-ivory p-2 text-house-ink shadow-[0_24px_48px_-24px_color-mix(in_srgb,var(--house-black)_45%,transparent)]">
                          {item.children.map((c) => (
                            <li key={c.href + c.label}>
                              <Link href={c.href} className="label-caps flex min-h-11 items-center rounded-xl px-4 text-[0.66rem] transition-colors duration-300 hover:bg-house-parchment">
                                {c.label}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          {/* Centre: wordmark */}
          <Logo />

          {/* Right: icons */}
          <div className="flex items-center justify-end gap-1 text-[1.3rem] text-world-text md:gap-3">
            <Link href="/shop" aria-label="Search" className="flex size-11 items-center justify-center transition-colors hover:text-world-accent">
              <SearchIcon />
            </Link>
            {/* Hidden on phones (it is in the menu) so the wordmark stays centred. */}
            <Link href="/account" aria-label="Account" className="hidden size-11 items-center justify-center transition-colors hover:text-world-accent sm:flex">
              <UserIcon />
            </Link>
            <Link href="/account/wishlist" aria-label="Wishlist" className="hidden size-11 items-center justify-center transition-colors hover:text-world-accent sm:flex">
              <HeartIcon />
            </Link>
            <Link href="/cart" aria-label="Bag" className="-mr-2 flex size-11 items-center justify-center transition-colors hover:text-world-accent">
              <BagIcon />
            </Link>
          </div>
        </div>
      </header>
      {/* Outside the header: its backdrop-filter would otherwise trap this fixed overlay. */}
      <MobileMenu open={mobileOpen} onClose={closeMobile} />
    </>
  );
}
