"use client";

import { useEffect, useId, useRef, useState } from "react";

export type SortOption<T extends string> = { value: T; label: string };

/**
 * The house's sort dropdown: a caps trigger with a chevron, and an ivory panel of options
 * (hairline border, soft shadow, a gold tick on the current one). Listbox semantics:
 * ↑ ↓ Home End move, Enter / Space choose, Esc or a click outside closes.
 * Opens with a short fade-and-rise (opacity + transform only).
 */
export function SortMenu<T extends string>({
  options,
  value,
  onChange,
  placeholder = "Sort by",
}: {
  options: SortOption<T>[];
  value: T;
  onChange: (v: T) => void;
  /** Shown on the trigger while the first (default) option is selected. */
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();
  const current = options.findIndex((o) => o.value === value);
  const triggerLabel = current <= 0 ? placeholder : options[current].label;

  // Close on a click outside.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  // Focus the list when it opens, so the keys work straight away.
  useEffect(() => {
    if (open) list.current?.focus();
  }, [open]);

  const openMenu = () => {
    setActive(Math.max(0, current));
    setOpen(true);
  };
  const choose = (i: number) => {
    onChange(options[i].value);
    setOpen(false);
    button.current?.focus();
  };

  const onListKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") setActive((a) => Math.min(options.length - 1, a + 1));
    else if (e.key === "ArrowUp") setActive((a) => Math.max(0, a - 1));
    else if (e.key === "Home") setActive(0);
    else if (e.key === "End") setActive(options.length - 1);
    else if (e.key === "Enter" || e.key === " ") choose(active);
    else if (e.key === "Escape" || e.key === "Tab") {
      setOpen(false);
      if (e.key === "Escape") button.current?.focus();
      return;
    } else return;
    e.preventDefault();
  };

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            openMenu();
          }
        }}
        className="flex min-h-11 items-center gap-2 rounded-full px-3 text-[0.95rem] uppercase tracking-[0.06em] text-world-text transition-colors duration-300 hover:bg-world-text/5 focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-world-text/40"
      >
        <span className="sr-only">Sort by: </span>
        {triggerLabel}
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          className={`size-4 transition-transform duration-300 ${open ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      <ul
        ref={list}
        id={`${id}-list`}
        role="listbox"
        tabIndex={-1}
        aria-label="Sort by"
        aria-activedescendant={open ? `${id}-opt-${active}` : undefined}
        onKeyDown={onListKey}
        className={`absolute right-0 top-[calc(100%+0.6rem)] z-40 min-w-[15rem] origin-top-right overflow-hidden rounded-2xl border border-world-text/15 bg-world-bg py-2 shadow-[0_18px_40px_-18px_color-mix(in_srgb,var(--house-black)_45%,transparent)] outline-none transition-[opacity,transform] duration-300 ease-world ${
          open ? "visible translate-y-0 scale-100 opacity-100" : "invisible -translate-y-1 scale-[0.98] opacity-0"
        }`}
      >
        <li aria-hidden className="label-caps px-5 pb-2 pt-1 text-[0.6rem] text-world-muted">
          Sort by
        </li>
        {options.map((o, i) => {
          const selected = i === current;
          return (
            <li
              key={o.value}
              id={`${id}-opt-${i}`}
              role="option"
              aria-selected={selected}
              onPointerEnter={() => setActive(i)}
              onClick={() => choose(i)}
              className={`mx-2 flex min-h-11 cursor-pointer items-center justify-between gap-6 rounded-xl px-3 text-[0.85rem] uppercase tracking-[0.08em] transition-colors duration-200 ${
                i === active ? "bg-world-text/[0.06]" : ""
              } ${selected ? "text-world-text" : "text-world-muted"}`}
            >
              {o.label}
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                className={`size-4 text-world-accent transition-opacity ${selected ? "opacity-100" : "opacity-0"}`}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
