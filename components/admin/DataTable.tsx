"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { PAGE_SIZES } from "@/lib/admin/list";
import { ActionForm, SubmitButton, type Action } from "./forms";
import { ArrowDownIcon, ArrowUpIcon, ChevronLeftIcon, ChevronRightIcon, SortIcon } from "./icons";
import { card } from "./ui";

export type Column = {
  key: string;
  label: string;
  sortable?: boolean;
  align?: "left" | "right" | "center";
  /** Hidden on small screens (shown from md or lg up). */
  from?: "sm" | "md" | "lg" | "xl";
  className?: string;
};
export type Row = { id: string; cells: Record<string, React.ReactNode>; href?: string };
export type BulkAction = {
  label: string;
  action: Action;
  variant?: "outline" | "danger" | "primary";
  confirm?: { title: string; body?: string; label?: string; danger?: boolean };
  /** A choice sent along (e.g. which category): a select named for the action to read. */
  choose?: { name: string; label: string; options: readonly (readonly [string, string])[] };
  /** A typed value sent along (e.g. a new tag). */
  input?: { name: string; label: string; placeholder?: string };
};

const SHOW = { sm: "hidden sm:table-cell", md: "hidden md:table-cell", lg: "hidden lg:table-cell", xl: "hidden xl:table-cell" };

/**
 * A table whose sorting and paging live in the address (the server does the work). Tick rows to act
 * on several at once (bulk actions receive the ticked ids as "ids").
 */
export function DataTable({
  columns,
  rows,
  total,
  page,
  pageSize,
  bulk = [],
  empty,
  caption,
}: {
  columns: Column[];
  rows: Row[];
  total: number;
  page: number;
  pageSize: number;
  bulk?: BulkAction[];
  empty: React.ReactNode;
  caption: string;
}) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const ids = rows.map((r) => r.id);
  const allOn = ids.length > 0 && ids.every((id) => picked.has(id));
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const sort = sp.get("sort");
  const dir = sp.get("dir");

  const href = (change: Record<string, string | null>) => {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(change)) {
      if (v === null) next.delete(k);
      else next.set(k, v);
    }
    const q = next.toString();
    return q ? `${path}?${q}` : path;
  };

  const toggle = (id: string) =>
    setPicked((was) => {
      const n = new Set(was);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const selectable = bulk.length > 0;

  return (
    <div className={`${card} overflow-hidden`}>
      {selectable && picked.size > 0 && (
        // The actions for the ticked rows: a bar that stays in view at the foot of the screen
        <div role="toolbar" aria-label={`${picked.size} selected`} className="fixed inset-x-0 bottom-5 z-40 flex justify-center px-4 md:left-[4.5rem] lg:left-60">
        <div className="flex max-w-[min(100%,72rem)] flex-wrap items-center gap-2 rounded-[14px] bg-house-ink py-2 pl-4 pr-2 text-house-ivory shadow-[0_18px_40px_-12px_rgba(0,0,0,0.5)] motion-safe:animate-[admin-toast-in_0.2s_ease-out] [&_button]:min-h-8">
          <span className="mr-2 flex items-center gap-2 text-[0.84rem] font-medium">
            <span className="flex min-w-6 items-center justify-center rounded-md bg-house-gold px-1.5 text-[0.78rem] font-semibold text-house-black tabular-nums">{picked.size}</span>
            selected
          </span>
          {bulk.map((b) => (
            <ActionForm key={b.label} action={b.action} confirm={b.confirm} onDone={(r) => r.ok && setPicked(new Set())} className="inline-flex items-center gap-1.5">
              {[...picked].map((id) => (
                <input key={id} type="hidden" name="ids" value={id} />
              ))}
              {b.choose && (
                <label>
                  <span className="sr-only">{b.choose.label}</span>
                  <select name={b.choose.name} required className="min-h-8 rounded-lg border border-house-ivory/25 bg-house-ivory/10 px-2.5 text-[0.8rem] text-house-ivory [&_option]:text-world-text">
                    <option value="">{b.choose.label}</option>
                    {b.choose.options.map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {b.input && (
                <label>
                  <span className="sr-only">{b.input.label}</span>
                  <input name={b.input.name} required placeholder={b.input.placeholder ?? b.input.label} className="min-h-8 w-36 rounded-lg border border-world-text/[0.14] bg-house-white px-2.5 text-[0.8rem] outline-none focus:border-house-gold-deep" />
                </label>
              )}
              <SubmitButton variant={b.variant === "danger" ? "danger" : "ghost"} small className={b.variant === "danger" ? "" : "!text-house-ivory hover:!bg-house-ivory/10"}>
                {b.label}
              </SubmitButton>
            </ActionForm>
          ))}
          <button type="button" onClick={() => setPicked(new Set())} aria-label="Clear the selection" className="ml-1 flex size-8 items-center justify-center rounded-lg text-house-ivory/70 hover:bg-house-ivory/10 hover:text-house-ivory">
            ✕
          </button>
        </div>
        </div>
      )}

      {rows.length === 0 ? (
        empty
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[0.875rem]">
            <caption className="sr-only">{caption}</caption>
            <thead>
              <tr className="border-b border-(--admin-line) bg-(--admin-canvas)/55">
                {selectable && (
                  <th scope="col" className="w-11 py-2.5 pl-4">
                    <input
                      type="checkbox"
                      aria-label="Select all on this page"
                      checked={allOn}
                      onChange={() => setPicked(allOn ? new Set() : new Set(ids))}
                      className="size-4 rounded accent-[var(--house-ink)]"
                    />
                  </th>
                )}
                {columns.map((c) => {
                  const on = sort === c.key;
                  const nextDir = on && dir === "desc" ? "asc" : "desc";
                  return (
                    <th
                      key={c.key}
                      scope="col"
                      aria-sort={on ? (dir === "asc" ? "ascending" : "descending") : undefined}
                      className={`whitespace-nowrap px-4 py-2.5 text-[0.75rem] font-medium text-world-muted ${c.align === "right" ? "text-right" : c.align === "center" ? "text-center" : ""} ${c.from ? SHOW[c.from] : ""}`}
                    >
                      {c.sortable ? (
                        <Link href={href({ sort: c.key, dir: nextDir, page: null })} scroll={false} className={`inline-flex items-center gap-1 hover:text-world-text ${on ? "text-world-text" : ""}`}>
                          {c.label}
                          {on ? dir === "asc" ? <ArrowUpIcon className="text-[0.75rem]" /> : <ArrowDownIcon className="text-[0.75rem]" /> : <SortIcon className="text-[0.75rem] opacity-50" />}
                        </Link>
                      ) : (
                        c.label
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={r.id}
                  onClick={r.href ? (e) => !(e.target as HTMLElement).closest("a,button,input,label,select") && router.push(r.href!) : undefined}
                  className={`border-b border-(--admin-line) transition-colors duration-150 last:border-0 ${picked.has(r.id) ? "bg-house-gold/[0.07]" : "hover:bg-house-ivory"} ${r.href ? "cursor-pointer" : ""}`}
                >
                  {selectable && (
                    <td className="py-3.5 pl-4">
                      <input type="checkbox" aria-label="Select row" checked={picked.has(r.id)} onChange={() => toggle(r.id)} className="size-4 rounded accent-[var(--house-ink)]" />
                    </td>
                  )}
                  {columns.map((c) => (
                    <td key={c.key} className={`whitespace-nowrap px-4 py-3.5 align-middle ${c.align === "right" ? "text-right tabular-nums" : c.align === "center" ? "text-center" : ""} ${c.from ? SHOW[c.from] : ""} ${c.className ?? ""}`}>
                      {r.cells[c.key] ?? "—"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {total > 0 && (
        <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3 border-t border-(--admin-line) px-4 py-3 text-[0.8rem] text-world-muted">
          <span>
            {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total.toLocaleString("en-IN")}
          </span>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-2">
              <span className="hidden sm:inline">Rows</span>
              <select value={pageSize} onChange={(e) => router.push(href({ size: e.target.value, page: null }), { scroll: false })} className="min-h-8 rounded-lg border border-world-text/[0.14] bg-house-white px-2 text-world-text">
                {PAGE_SIZES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <PageLink href={page > 1 ? href({ page: String(page - 1) }) : null} label="Previous page">
              <ChevronLeftIcon />
            </PageLink>
            <span className="min-w-14 text-center text-world-text">
              {page} / {pages}
            </span>
            <PageLink href={page < pages ? href({ page: String(page + 1) }) : null} label="Next page">
              <ChevronRightIcon />
            </PageLink>
          </div>
        </nav>
      )}
    </div>
  );
}

function PageLink({ href, label, children }: { href: string | null; label: string; children: React.ReactNode }) {
  const cls = "flex size-8 items-center justify-center rounded-lg border border-world-text/[0.14] bg-house-white";
  return href ? (
    <Link href={href} scroll={false} aria-label={label} className={`${cls} text-world-text hover:border-world-text/30`}>
      {children}
    </Link>
  ) : (
    <span aria-hidden className={`${cls} opacity-35`}>
      {children}
    </span>
  );
}
