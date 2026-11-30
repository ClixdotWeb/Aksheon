"use client";

import type { Product } from "@/lib/types";

// The filters of a listing (CLAUDE.md §4.2.5). Values come from the products shown.
// TODO: wire to URL search params once filtering is implemented server-side.

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

const GROUPS: { title: string; of: (p: Product) => string | undefined }[] = [
  { title: "Category", of: (p) => p.category },
  { title: "Gender", of: (p) => cap(p.gender) },
  { title: "Fabric", of: (p) => p.fabric },
  { title: "Availability", of: (p) => (p.madeToOrder ? "Made to order" : "Ready to ship") },
];

/** What is ticked, by group. */
export type Chosen = Record<string, string[]>;

export const countChosen = (chosen: Chosen) => Object.values(chosen).reduce((n, v) => n + v.length, 0);

/** Any of the values within a group, and every group that has one. */
export const passes = (p: Product, chosen: Chosen) =>
  GROUPS.every(({ title, of }) => {
    const wanted = chosen[title];
    return !wanted?.length || wanted.includes(of(p) ?? "");
  });

export function Filters({ products, chosen, onChange }: { products: Product[]; chosen: Chosen; onChange: (next: Chosen) => void }) {
  const toggle = (title: string, value: string) => {
    const was = chosen[title] ?? [];
    onChange({ ...chosen, [title]: was.includes(value) ? was.filter((v) => v !== value) : [...was, value] });
  };

  return (
    <div className="border-b border-world-border">
      {GROUPS.map(({ title, of }, i) => {
        const values = [...new Set(products.map(of).filter((v): v is string => Boolean(v)))];
        if (!values.length) return null;
        return (
          <details key={title} open={i === 0} className="group border-t border-world-border">
            <summary className="label-caps flex min-h-13 cursor-pointer list-none items-center justify-between [&::-webkit-details-marker]:hidden">
              {title}
              <span aria-hidden className="text-base transition-transform group-open:rotate-45">
                +
              </span>
            </summary>
            <ul className="pb-5">
              {values.map((v) => (
                <li key={v}>
                  <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-world-muted hover:text-world-text lg:min-h-9">
                    <input type="checkbox" checked={chosen[title]?.includes(v) ?? false} onChange={() => toggle(title, v)} className="size-4 accent-[var(--world-accent)]" />
                    {v}
                  </label>
                </li>
              ))}
            </ul>
          </details>
        );
      })}
    </div>
  );
}
