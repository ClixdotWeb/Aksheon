"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CHEVRON } from "./forms";
import { CloseIcon, SearchIcon } from "./icons";

export type Filter = { name: string; label: string; options: readonly (readonly [string, string])[] };

/**
 * Search, filters and an optional date range above a table: each writes itself into the address
 * (and starts again from page 1), so the server lists accordingly.
 */
export function TableToolbar({ search = "Search", filters = [], dates, children }: { search?: string | false; filters?: Filter[]; dates?: boolean; children?: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const first = useRef(true);

  const go = (change: Record<string, string>) => {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(change)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    next.delete("page");
    const s = next.toString();
    router.replace(s ? `${path}?${s}` : path, { scroll: false });
  };

  // Search as you type, after a short pause.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => {
      if ((sp.get("q") ?? "") !== q.trim()) go({ q: q.trim() });
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the typed text starts a search
  }, [q]);

  const active = filters.some((f) => sp.get(f.name)) || sp.get("from") || sp.get("to") || sp.get("q");
  const control = "min-h-10 rounded-full border border-world-text/15 bg-house-white/60 px-4 text-[0.86rem] text-world-text outline-none transition-colors focus:border-world-text";

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      {search !== false && (
        <label className="relative min-w-[13rem] flex-1 sm:max-w-xs">
          <span className="sr-only">{search}</span>
          <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-world-muted" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={search} className={`${control} w-full pl-10 [&::-webkit-search-cancel-button]:appearance-none`} />
        </label>
      )}
      {filters.map((f) => (
        <label key={f.name} className="relative">
          <span className="sr-only">{f.label}</span>
          <select value={sp.get(f.name) ?? ""} onChange={(e) => go({ [f.name]: e.target.value })} className={`${control} appearance-none bg-[length:0.65rem] bg-[right_0.9rem_center] bg-no-repeat pr-9`} style={{ backgroundImage: CHEVRON }}>
            <option value="">{f.label}: all</option>
            {f.options.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
      ))}
      {dates && (
        <div className="flex items-center gap-1.5">
          <label>
            <span className="sr-only">From</span>
            <input type="date" value={sp.get("from") ?? ""} onChange={(e) => go({ from: e.target.value })} className={`${control} px-3`} />
          </label>
          <span className="text-world-muted">–</span>
          <label>
            <span className="sr-only">To</span>
            <input type="date" value={sp.get("to") ?? ""} onChange={(e) => go({ to: e.target.value })} className={`${control} px-3`} />
          </label>
        </div>
      )}
      {active && (
        <button
          type="button"
          onClick={() => {
            setQ("");
            const next = new URLSearchParams();
            for (const k of ["sort", "dir", "size", "view", "tab"]) if (sp.get(k)) next.set(k, sp.get(k)!);
            router.replace(next.toString() ? `${path}?${next}` : path, { scroll: false });
          }}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-[0.84rem] text-world-muted hover:text-world-text"
        >
          <CloseIcon className="text-[0.8rem]" /> Clear
        </button>
      )}
      {children && <div className="ml-auto flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}
