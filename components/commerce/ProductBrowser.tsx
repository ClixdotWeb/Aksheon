"use client";

import { useEffect, useMemo, useState } from "react";
import type { Gender, Product } from "@/lib/types";
import { Container } from "@/components/ui/Section";
import { countChosen, Filters, passes, type Chosen } from "./Filters";
import { FilterSheet } from "./FilterSheet";
import { ProductCard } from "./ProductCard";
import { SortMenu } from "./SortMenu";

/** A chip: a label and the pieces it shows, by category, by who they are for (a unisex piece is for both), or by both. */
export type ChipGroup = { label: string; categories?: string[]; genders?: Gender[] };
const inGroup = (p: Product, g: ChipGroup) =>
  (!g.categories || g.categories.includes(p.category)) && (!g.genders || p.gender === "unisex" || g.genders.includes(p.gender));

/** Looks shown at first, and added by each "View more" (a multiple of 2, 3 and 4 columns). */
const PAGE = 12;

type Sort = "curated" | "newest" | "price-asc" | "price-desc";
const SORTS: { value: Sort; label: string }[] = [
  { value: "curated", label: "Curated" },
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price, low to high" },
  { value: "price-desc", label: "Price, high to low" },
];

/**
 * The browsable part of a listing: category chips that filter the grid, a toolbar with
 * Show filter · looks count · Sort by · view toggle, and the product grid.
 * Grid: four across (or two large); the filters open on demand, beside it on desktop and in a panel
 * of their own on smaller screens (FilterSheet).
 */
export function ProductBrowser({ products, chips }: { products: Product[]; chips: ChipGroup[] }) {
  const [chip, setChip] = useState<string>("All");
  const [sort, setSort] = useState<Sort>("curated");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [chosen, setChosen] = useState<Chosen>({});
  const picked = countChosen(chosen);
  const clear = () => setChosen({});
  const [view, setView] = useState<"grid" | "large">("grid");

  // Leaving by the back button closes the filters: this page is kept for a return, and on a phone
  // they would be lying over it.
  useEffect(() => () => setFiltersOpen(false), []);

  const shown = useMemo(() => {
    const group = chips.find((c) => c.label === chip);
    const list = products.filter((p) => (!group || inGroup(p, group)) && passes(p, chosen));
    if (sort === "newest") list.reverse();
    if (sort === "price-asc") list.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity) || 0);
    if (sort === "price-desc") list.sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
    return list;
  }, [products, chips, chip, sort, chosen]);

  // "View more": 12 looks at first (full rows of 2, 3 or 4), 12 more per click, added in
  // place. Any change of chip, sort, filter or view starts again from the first 12.
  const key = `${chip}|${sort}|${view}|${JSON.stringify(chosen)}`;
  const [paging, setPaging] = useState({ key, limit: PAGE, from: PAGE });
  // Reset as soon as the key changes (React's "adjust state while rendering" pattern), so
  // returning to an earlier chip also starts from 12.
  if (paging.key !== key) setPaging({ key, limit: PAGE, from: PAGE });
  const limit = paging.key === key ? paging.limit : PAGE;
  const from = paging.key === key ? paging.from : PAGE; // the first newly added look
  const visible = shown.slice(0, limit);
  const more = () => setPaging({ key, limit: limit + PAGE, from: limit });

  const cols =
    view === "large"
      ? "grid-cols-1 sm:grid-cols-2"
      : filtersOpen
        ? "grid-cols-2 lg:grid-cols-3"
        : "grid-cols-2 lg:grid-cols-4";

  return (
    <>
      {chips.length > 0 && (
        <Container className="-mt-2 pb-10 text-center">
          <div role="group" aria-label="Show a category" className="flex flex-wrap justify-center gap-2">
            {["All", ...chips.map((c) => c.label)].map((label) => {
              const on = chip === label;
              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setChip(label)}
                  className={`inline-flex min-h-11 items-center rounded-full border px-6 text-sm transition-colors duration-300 ${
                    on
                      ? "border-world-text bg-world-text text-world-bg"
                      : "border-world-text/55 text-world-text hover:border-world-text"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </Container>
      )}

      {/* Toolbar: a soft ivory bar with a hairline edge, rounded like the cards */}
      <Container>
        <div className="flex min-h-[4.5rem] items-center justify-between gap-4 rounded-2xl border border-world-text/12 bg-world-bg/85 px-3 shadow-[0_10px_30px_-22px_color-mix(in_srgb,var(--house-black)_40%,transparent)] md:px-5">
          <button
            type="button"
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((o) => !o)}
            className="flex min-h-11 items-center gap-3 rounded-full px-3 text-[0.95rem] uppercase tracking-[0.06em] text-world-text transition-colors duration-300 hover:bg-world-text/5"
          >
            <FilterIcon />
            {filtersOpen ? "Hide filter" : "Show filter"}
            {picked > 0 && ` (${picked})`}
          </button>

          <div className="flex items-center gap-5 md:gap-7">
            <span className="hidden text-[0.95rem] uppercase tracking-[0.06em] text-world-muted sm:inline" aria-live="polite">
              {shown.length} {shown.length === 1 ? "look" : "looks"}
            </span>
            <SortMenu options={SORTS} value={sort} onChange={setSort} />
            <div className="hidden items-center gap-1 sm:flex" role="group" aria-label="Grid view">
              <button
                type="button"
                aria-label="Large view"
                aria-pressed={view === "large"}
                onClick={() => setView("large")}
                className="flex size-9 items-center justify-center"
              >
                <span className={`block size-[18px] border ${view === "large" ? "border-world-text bg-world-text" : "border-world-text"}`} />
              </button>
              <button
                type="button"
                aria-label="Grid view"
                aria-pressed={view === "grid"}
                onClick={() => setView("grid")}
                className="flex size-9 items-center justify-center"
              >
                <span className="grid size-[18px] grid-cols-2 gap-[2px]">
                  {[0, 1, 2, 3].map((i) => (
                    <span key={i} className={`block border ${view === "grid" ? "border-world-text bg-world-text" : "border-world-text"}`} />
                  ))}
                </span>
              </button>
            </div>
          </div>
        </div>
      </Container>

      <Container className="flex gap-10 pb-24 pt-12">
        {filtersOpen && (
          <aside aria-label="Filters" className="hidden w-60 shrink-0 lg:block">
            <Filters products={products} chosen={chosen} onChange={setChosen} />
            {picked > 0 && (
              <button type="button" onClick={clear} className="mt-4 min-h-11 text-sm underline underline-offset-4">
                Clear all
              </button>
            )}
          </aside>
        )}
        <FilterSheet
          open={filtersOpen}
          result={shown.length ? `Show ${shown.length} ${shown.length === 1 ? "look" : "looks"}` : "No looks match"}
          chosen={picked}
          onClear={clear}
          onClose={() => setFiltersOpen(false)}
        >
          <Filters products={products} chosen={chosen} onChange={setChosen} />
        </FilterSheet>
        {shown.length ? (
          <div className="flex flex-1 flex-col">
            <ul className={`grid gap-x-3 gap-y-12 ${cols}`}>
              {visible.map((p, i) => (
                <li
                  key={p.id}
                  // Newly added looks rise in, one after another.
                  className={i >= from ? "motion-safe:animate-rise" : undefined}
                  style={i >= from ? { animationDelay: `${(i - from) * 70}ms` } : undefined}
                >
                  <ProductCard product={p} />
                </li>
              ))}
            </ul>

            {/* How far through the edit you are, and the invitation to see more */}
            <div className="mt-16 flex flex-col items-center gap-5">
              <p className="text-[0.85rem] uppercase tracking-[0.12em] text-world-muted" aria-live="polite">
                {visible.length} of {shown.length} {shown.length === 1 ? "look" : "looks"}
              </p>
              <span aria-hidden className="block h-px w-48 bg-world-text/15">
                <span
                  className="block h-full origin-left bg-world-accent transition-transform duration-700 ease-world"
                  style={{ transform: `scaleX(${visible.length / shown.length})` }}
                />
              </span>
              {visible.length < shown.length && (
                <button
                  type="button"
                  onClick={more}
                  className="label-caps mt-2 inline-flex min-h-14 items-center justify-center rounded-full border border-world-text px-12 text-world-text transition-colors duration-500 hover:bg-world-text hover:text-world-bg"
                >
                  View more
                </button>
              )}
            </div>
          </div>
        ) : picked > 0 ? (
          <div className="flex-1 py-16 text-center">
            <p className="font-display text-2xl text-world-muted">No piece matches these filters.</p>
            <button type="button" onClick={clear} className="mt-4 min-h-11 text-sm underline underline-offset-4">
              Clear all
            </button>
          </div>
        ) : (
          <p className="flex-1 py-16 text-center font-display text-2xl text-world-muted">The first pieces of this edit are in the atelier.</p>
        )}
      </Container>
    </>
  );
}

function FilterIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
      <path d="M3 6h11M18 6h3M3 12h4M11 12h10M3 18h9M16 18h5" />
      <circle cx="16" cy="6" r="2" />
      <circle cx="9" cy="12" r="2" />
      <circle cx="14" cy="18" r="2" />
    </svg>
  );
}
