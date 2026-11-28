import type { Product } from "@/lib/types";

// Filter sidebar (CLAUDE.md §4.2.5). Values come from the products shown.
// TODO: wire to URL search params once filtering is implemented server-side.
export function Filters({ products }: { products: Product[] }) {
  const groups: { title: string; values: string[]; open?: boolean }[] = [
    { title: "Category", values: [...new Set(products.map((p) => p.category))], open: true },
    { title: "Gender", values: [...new Set(products.map((p) => p.gender))].map(cap) },
    { title: "Occasion", values: ["Bridal", "Reception", "Sangeet", "Cocktail", "Festive"] },
    { title: "Fabric", values: [...new Set(products.map((p) => p.fabric).filter(Boolean) as string[])] },
    { title: "Availability", values: ["Ready to ship", "Made to order"] },
  ];

  return (
    <div className="border-b border-world-border">
      {groups.map((g) => (
        <details key={g.title} open={g.open} className="group border-t border-world-border">
          <summary className="label-caps flex min-h-13 cursor-pointer list-none items-center justify-between [&::-webkit-details-marker]:hidden">
            {g.title}
            <span aria-hidden className="text-base transition-transform group-open:rotate-45">
              +
            </span>
          </summary>
          <ul className="pb-5">
            {g.values.map((v) => (
              <li key={v}>
                <label className="flex min-h-9 cursor-pointer items-center gap-3 text-sm text-world-muted hover:text-world-text">
                  <input type="checkbox" className="size-4 accent-[var(--world-accent)]" />
                  {v}
                </label>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
