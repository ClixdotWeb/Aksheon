"use client";

import { useMemo, useRef, useState } from "react";
import type { Product } from "@/lib/types";
import type { ElementId } from "@/themes/types";
import { SearchIcon } from "@/components/ui/Icons";
import { matches } from "@/lib/search";
import { ProductBrowser } from "./ProductBrowser";

export type ShopCollection = { id: ElementId; name: string };

/**
 * The Shop, as the house's catalogue: a quiet title, the collections in a row (All, The Couture,
 * The Fit …) and a search, then the pieces in the same listing as The Couture (toolbar and cards).
 * Choosing a collection shows only its pieces (The Couture's appear only when it is chosen, or
 * searched for); the search looks through names, categories,
 * fabrics, techniques and collections, within the chosen collection. Both start the grid from
 * its first row again.
 */
export function ShopCatalogue({ products, collections }: { products: Product[]; collections: ShopCollection[] }) {
  const [active, setActive] = useState<ElementId | "all">("all");
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const nameOf = useMemo(() => Object.fromEntries(collections.map((c) => [c.id, c.name])), [collections]);
  const q = query.trim().toLowerCase();
  const list = products.filter(
    (p) =>
      (active === "all" ? q !== "" || p.element !== "couture" : p.element === active) &&
      (!q || matches(p, q, nameOf[p.element])),
  );

  const openSearch = () => {
    setSearching(true);
    requestAnimationFrame(() => input.current?.focus());
  };
  const closeSearch = () => {
    setQuery("");
    setSearching(false);
  };

  const tab = (id: ElementId | "all", label: string) => {
    const on = active === id;
    return (
      <li key={id}>
        <button
          type="button"
          aria-pressed={on}
          onClick={(e) => {
            setActive(id);
            // Phones: bring the chosen one fully into the row
            e.currentTarget.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
          }}
          className={`label-caps flex min-h-11 items-center whitespace-nowrap rounded-full border px-5 text-[0.68rem] transition-colors duration-300 ${on ? "border-world-text bg-world-text text-world-bg" : "border-world-text/55 text-world-muted hover:border-world-text hover:text-world-text"}`}
        >
          {label}
        </button>
      </li>
    );
  };

  return (
    <section id="shop" aria-labelledby="shop-title" className="bg-world-bg pb-24 pt-[calc(5.5rem+4svh)] md:pb-32">
      <div className="mx-auto max-w-[1180px] px-5 md:px-10">
        <h1 id="shop-title" className="heading-caps text-center text-[clamp(2.2rem,4vw,3.4rem)] text-world-text">
          Shop
        </h1>
        <p className="mx-auto mt-4 max-w-md text-center text-[0.95rem] leading-relaxed text-world-muted">Every piece of the house, across its five collections.</p>

        {/* The collections, and the search */}
        <div className="mt-12 flex items-center gap-6 border-b border-world-border pb-4 transition-colors duration-500 has-[input:focus]:border-world-text md:mt-16">
          {searching ? (
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <SearchIcon className="shrink-0 text-[1.05rem] text-world-muted" />
              <input
                ref={input}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Escape" && closeSearch()}
                placeholder="Search the pieces"
                aria-label="Search the pieces"
                className="shop-search min-w-0 flex-1 appearance-none bg-transparent py-2 text-[0.95rem] text-world-text outline-none placeholder:text-world-muted focus-visible:outline-none [&::-webkit-search-cancel-button]:appearance-none"
              />
            </div>
          ) : (
            <ul className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto pr-16 [mask-image:linear-gradient(90deg,black_80%,transparent)] [scrollbar-width:none] md:justify-center md:pr-0 md:[mask-image:none] md:gap-2 [&::-webkit-scrollbar]:hidden" aria-label="Collections">
              {tab("all", "All")}
              {collections.map((c) => tab(c.id, c.name))}
            </ul>
          )}
          <button
            type="button"
            onClick={searching ? closeSearch : openSearch}
            aria-label={searching ? "Close search" : "Search the pieces"}
            className="flex size-11 shrink-0 items-center justify-center rounded-full border border-world-border text-world-text transition-colors duration-500 hover:border-world-text"
          >
            {searching ? <span aria-hidden className="text-[1.1rem] leading-none">×</span> : <SearchIcon className="text-[1.05rem]" />}
          </button>
        </div>
        {(searching || active !== "all") && (
          <p className="mt-4 text-center text-[0.78rem] text-world-muted" aria-live="polite">
            {list.length} {list.length === 1 ? "piece" : "pieces"}
            {active !== "all" && ` in ${nameOf[active]}`}
            {q && ` for “${query.trim()}”`}
          </p>
        )}
      </div>

      <div className="mt-16 md:mt-20">
        {list.length ? (
          <ProductBrowser key={`${active}|${q}`} products={list} chips={[]} />
        ) : (
          <p className="px-5 py-16 text-center font-display text-[1.3rem] italic text-world-muted">Nothing here yet. Try another word, or another collection.</p>
        )}
      </div>
    </section>
  );
}
