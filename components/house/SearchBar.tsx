"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { swarnamayuraProducts } from "@/lib/seed/swarnamayura";
import { worldProducts } from "@/lib/seed/worlds";
import { houseVars, worlds } from "@/themes";
import { matches } from "@/lib/search";
import { formatINR } from "@/lib/format";
import { CloseIcon, SearchIcon } from "@/components/ui/Icons";

const ALL = [...swarnamayuraProducts, ...worldProducts];
const SUGGESTIONS = ["Sarees", "Lehengas", "Gowns", "Jackets", "Silk", "Hand embroidery"];

/**
 * The search, opened in place under the nav (no new page): one large field, a few suggestions
 * before you type, then the matching pieces as you type — picture, name, collection and price.
 * Searches names, categories, fabrics, techniques, collections and tags (lib/search.ts). Esc or × closes it.
 * Always on the house's ivory, whatever the nav floats over.
 */
export function SearchBar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState("");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => input.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  const term = q.trim().toLowerCase();
  const results = useMemo(
    () =>
      term
        ? ALL.filter((p) => matches(p, term, worlds[p.element].shortName)).slice(0, 6)
        : [],
    [term],
  );

  return (
    <div
      role="search"
      aria-hidden={!open}
      inert={!open}
      style={houseVars()}
      className={`font-sans absolute inset-x-0 top-full origin-top border-b border-[var(--house-border)] bg-house-ivory text-house-ink shadow-[0_30px_60px_-40px_color-mix(in_srgb,var(--house-black)_45%,transparent)] transition-[opacity,transform,visibility] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        open ? "visible translate-y-0 opacity-100" : "invisible -translate-y-2 opacity-0"
      }`}
    >
      <div className="mx-auto max-w-[1200px] px-5 pb-10 pt-8 md:px-10">
        <div className="flex items-center gap-4 border-b border-house-ink/70 pb-3">
          <SearchIcon className="shrink-0 text-[1.3rem] text-house-ink/70" />
          <input
            ref={input}
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search the house"
            aria-label="Search the house"
            className="shop-search min-w-0 flex-1 appearance-none bg-transparent font-display text-[clamp(1.4rem,2.4vw,2rem)] font-light text-house-ink outline-none placeholder:text-house-ink/40 [&::-webkit-search-cancel-button]:appearance-none"
          />
          <button type="button" onClick={onClose} aria-label="Close search" className="flex size-11 shrink-0 items-center justify-center text-lg text-house-ink">
            <CloseIcon />
          </button>
        </div>

        {!term && (
          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            <span className="label-caps mr-2 text-[0.6rem] text-house-ink/55">Try</span>
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setQ(s)}
                className="label-caps rounded-full border border-house-ink/55 px-4 py-2 text-[0.6rem] transition-colors duration-300 hover:border-house-ink"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {term && (
          <div className="mt-7" aria-live="polite">
            {results.length ? (
              <ul className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
                {results.map((p) => (
                  <li key={p.id}>
                    <Link href={`/product/${p.slug}`} onClick={onClose} className="group flex items-center gap-4">
                      <span className="relative aspect-[3/4] w-16 shrink-0 overflow-hidden rounded-lg bg-house-parchment">
                        {p.images.front && <Image src={p.images.front.src} alt="" fill sizes="64px" className="object-cover transition-transform duration-500 group-hover:scale-105" />}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-[0.95rem] text-house-ink">{p.name}</span>
                        <span className="label-caps mt-1 block text-[0.56rem] text-house-ink/55">{worlds[p.element].shortName}</span>
                        <span className="mt-1 block text-[0.82rem] text-house-ink/70">{formatINR(p.price)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="font-display text-[1.2rem] italic text-house-ink/60">Nothing found for “{q.trim()}”. Try another word.</p>
            )}
            <Link href="/shop" onClick={onClose} className="nav-link mt-8 inline-flex text-house-ink">
              See every piece in the shop
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
