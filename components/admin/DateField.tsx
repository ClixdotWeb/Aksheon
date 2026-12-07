"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon } from "./icons";

const WEEK = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const parse = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T12:00:00`) : null);
const pretty = (v: string) => parse(v)?.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) ?? "";

/**
 * A date, chosen from a calendar in the admin's own style (the browser's own ignores it): the field
 * shows "7 Dec 2026"; the calendar opens under it, weeks from Monday, today ringed, the choice in ink.
 * Arrow keys move a day (or a week), Enter chooses, Escape closes. Sends YYYY-MM-DD when given a name.
 */
export function DateField({
  value: given,
  defaultValue = "",
  onChange,
  name,
  label,
  placeholder = "Choose a date",
  id,
  className = "",
  invalid,
}: {
  value?: string;
  defaultValue?: string;
  onChange?: (v: string) => void;
  name?: string;
  label: string;
  placeholder?: string;
  id?: string;
  className?: string;
  invalid?: boolean;
}) {
  const [own, setOwn] = useState(defaultValue);
  const value = given ?? own;
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => parse(value) ?? new Date());
  const [focus, setFocus] = useState(() => parse(value) ?? new Date());
  const box = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const uid = useId();

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [open]);
  useEffect(() => {
    if (open) grid.current?.querySelector<HTMLButtonElement>(`[data-day="${iso(focus)}"]`)?.focus();
  }, [open, focus]);

  const set = (v: string) => {
    if (given === undefined) setOwn(v);
    onChange?.(v);
  };
  const show = () => {
    const d = parse(value) ?? new Date();
    setView(d);
    setFocus(d);
    setOpen(true);
  };
  const choose = (d: Date) => {
    set(iso(d));
    setOpen(false);
  };
  const move = (days: number) => {
    const d = new Date(focus);
    d.setDate(d.getDate() + days);
    setFocus(d);
    if (d.getMonth() !== view.getMonth() || d.getFullYear() !== view.getFullYear()) setView(d);
  };
  const shiftMonth = (n: number) => setView((v) => new Date(v.getFullYear(), v.getMonth() + n, 1));

  // The month's days, weeks starting on Monday, with the neighbouring months' days greyed
  const first = new Date(view.getFullYear(), view.getMonth(), 1);
  const lead = (first.getDay() + 6) % 7;
  const days = Array.from({ length: 42 }, (_, i) => new Date(view.getFullYear(), view.getMonth(), 1 - lead + i));
  const today = iso(new Date());

  return (
    <div ref={box} className={`relative ${className}`}>
      {name && <input type="hidden" name={name} value={value} />}
      <button
        type="button"
        id={id}
        aria-label={value ? `${label}: ${pretty(value)}` : label}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={(e) => e.key === "ArrowDown" && (e.preventDefault(), show())}
        className={`flex min-h-[2.375rem] w-full items-center gap-2.5 rounded-[10px] border bg-house-white px-3.5 text-left text-[0.86rem] shadow-[0_1px_1px_rgba(22,18,14,0.03)] outline-none transition-[border-color,box-shadow] duration-200 hover:border-world-text/25 focus-visible:border-house-gold-deep focus-visible:shadow-[0_0_0_3px_color-mix(in_srgb,var(--house-gold)_24%,transparent)] ${open ? "border-house-gold-deep" : invalid ? "border-house-oxblood" : "border-world-text/[0.14]"}`}
      >
        <CalendarIcon className="shrink-0 text-[0.95rem] text-world-muted" />
        <span className={`flex-1 truncate ${value ? "text-world-text" : "text-world-muted/70"}`}>{value ? pretty(value) : placeholder}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={label}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              setOpen(false);
            }
          }}
          className="absolute left-0 top-[calc(100%+6px)] z-40 w-[18.5rem] rounded-[14px] border border-(--admin-line) bg-house-white p-3 shadow-[0_18px_40px_-16px_rgba(22,18,14,0.3)] motion-safe:animate-[admin-toast-in_0.15s_ease-out]"
        >
          <div className="mb-2 flex items-center justify-between">
            <button type="button" onClick={() => shiftMonth(-1)} aria-label="Previous month" className="flex size-8 items-center justify-center rounded-lg text-world-muted hover:bg-world-text/[0.05] hover:text-world-text">
              <ChevronLeftIcon />
            </button>
            <p id={`${uid}-m`} className="font-display text-[1.15rem] font-light" aria-live="polite">
              {view.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
            </p>
            <button type="button" onClick={() => shiftMonth(1)} aria-label="Next month" className="flex size-8 items-center justify-center rounded-lg text-world-muted hover:bg-world-text/[0.05] hover:text-world-text">
              <ChevronRightIcon />
            </button>
          </div>
          <div className="grid grid-cols-7 text-center text-[0.68rem] font-medium uppercase tracking-[0.06em] text-world-muted">
            {WEEK.map((w) => (
              <span key={w} className="py-1.5">
                {w}
              </span>
            ))}
          </div>
          <div
            ref={grid}
            role="grid"
            aria-labelledby={`${uid}-m`}
            className="grid grid-cols-7 gap-0.5"
            onKeyDown={(e) => {
              const k = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
              if (k) {
                e.preventDefault();
                move(k);
              }
            }}
          >
            {days.map((d) => {
              const key = iso(d);
              const inMonth = d.getMonth() === view.getMonth();
              const on = key === value;
              const isToday = key === today;
              return (
                <button
                  key={key}
                  type="button"
                  data-day={key}
                  tabIndex={key === iso(focus) ? 0 : -1}
                  aria-label={d.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                  aria-pressed={on}
                  onClick={() => choose(d)}
                  className={`flex aspect-square items-center justify-center rounded-lg text-[0.84rem] tabular-nums outline-none transition-colors focus-visible:ring-2 focus-visible:ring-house-gold-deep ${
                    on ? "bg-house-ink font-medium text-house-ivory" : isToday ? "font-semibold text-house-gold-deep ring-1 ring-inset ring-house-gold/60 hover:bg-house-gold/10" : inMonth ? "text-world-text hover:bg-house-gold/10" : "text-world-muted/45 hover:bg-world-text/[0.04]"
                  }`}
                >
                  {d.getDate()}
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-(--admin-line) pt-2">
            <button type="button" onClick={() => (set(""), setOpen(false))} className="min-h-8 rounded-lg px-2.5 text-[0.8rem] text-world-muted hover:bg-world-text/[0.05] hover:text-world-text">
              Clear
            </button>
            <button type="button" onClick={() => choose(new Date())} className="min-h-8 rounded-lg px-2.5 text-[0.8rem] font-medium text-house-gold-deep hover:bg-house-gold/10">
              Today
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
