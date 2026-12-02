"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useLayoutEffect, useState } from "react";
import { Logo } from "./Logo";
import { MobileMenu } from "./MobileMenu";
import { SearchBar } from "./SearchBar";
import { CartDrawer } from "@/components/commerce/CartDrawer";
import { countOf, openBag, useBag } from "@/lib/bag";
import { isActive, NAV_MAIN } from "./navigation";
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
  const [searchOpen, setSearchOpen] = useState(false);
  const closeSearch = useCallback(() => setSearchOpen(false), []);
  const path = usePathname();
  const { bag, open: bagOpen } = useBag();
  const inBag = countOf(bag);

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

  // While the search is open the nav is solid, so the bar reads as part of it.
  const transparent = overlay && !scrolled && !searchOpen;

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
                  <li key={item.href}>
                    <Link href={item.href} aria-current={isActive(item, path) ? "page" : undefined} className="nav-link">
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          {/* Centre: wordmark */}
          <Logo />

          {/* Right: icons */}
          <div className="flex items-center justify-end gap-1 text-[1.3rem] text-world-text md:gap-3">
            <button
              type="button"
              onClick={() => setSearchOpen((o) => !o)}
              aria-label={searchOpen ? "Close search" : "Search"}
              aria-expanded={searchOpen}
              className="flex size-11 items-center justify-center transition-colors hover:text-world-accent"
            >
              <SearchIcon />
            </button>
            {/* Hidden on phones (it is in the menu) so the wordmark stays centred. */}
            <Link href="/account/login" aria-label="Account" className="hidden size-11 items-center justify-center transition-colors hover:text-world-accent sm:flex">
              <UserIcon />
            </Link>
            <Link href="/account/wishlist" aria-label="Wishlist" className="hidden size-11 items-center justify-center transition-colors hover:text-world-accent sm:flex">
              <HeartIcon />
            </Link>
            <button
              type="button"
              onClick={openBag}
              aria-label={inBag ? `Bag, ${inBag === 1 ? "1 piece" : `${inBag} pieces`}` : "Bag"}
              aria-expanded={bagOpen}
              className="relative -mr-2 flex size-11 items-center justify-center transition-colors hover:text-world-accent"
            >
              <BagIcon />
              {inBag > 0 && (
                <span aria-hidden className="absolute right-0.5 top-1 flex h-[1.1rem] min-w-[1.1rem] items-center justify-center rounded-full bg-house-gold px-1 text-[0.62rem] leading-none text-house-black">
                  {inBag}
                </span>
              )}
            </button>
          </div>
        </div>
        <SearchBar open={searchOpen} onClose={closeSearch} />
      </header>
      {/* Outside the header: its backdrop-filter would otherwise trap this fixed overlay. */}
      <MobileMenu
        open={mobileOpen}
        onClose={closeMobile}
        onBag={() => {
          setMobileOpen(false);
          openBag();
        }}
      />
      <CartDrawer />
    </>
  );
}
