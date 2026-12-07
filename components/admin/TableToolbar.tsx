"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Dropdown } from "./Dropdown";
import { DateField } from "./DateField";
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
  const control = "min-h-[2.375rem] rounded-[10px] border border-world-text/[0.14] bg-house-white px-3.5 text-[0.84rem] text-world-text shadow-[0_1px_1px_rgba(22,18,14,0.03)] outline-none transition-[border-color,box-shadow] duration-200 hover:border-world-text/25 focus:border-house-gold-deep focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--house-gold)_24%,transparent)]";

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
        <Dropdown
          key={f.name}
          label={f.label}
          value={sp.get(f.name) ?? ""}
          onChange={(v) => go({ [f.name]: v })}
          className="min-w-40"
          options={[{ value: "", label: `${f.label}: all` }, ...f.options.map(([v, l]) => ({ value: v, label: l }))]}
        />
      ))}
      {dates && (
        <div className="flex items-center gap-1.5">
          <label>
            <span className="sr-only">From</span>
            <DateField label="From" placeholder="From" value={sp.get("from") ?? ""} onChange={(v) => go({ from: v })} className="w-40" />
          </label>
          <span className="text-world-muted">–</span>
          <label>
            <span className="sr-only">To</span>
            <DateField label="To" placeholder="To" value={sp.get("to") ?? ""} onChange={(v) => go({ to: v })} className="w-40" />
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
          className="inline-flex min-h-[2.375rem] items-center gap-1.5 rounded-[10px] px-3 text-[0.84rem] text-world-muted hover:bg-world-text/[0.05] hover:text-world-text"
        >
          <CloseIcon className="text-[0.8rem]" /> Clear
        </button>
      )}
      {children && <div className="ml-auto flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}
