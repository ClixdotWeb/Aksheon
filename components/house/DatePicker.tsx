"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ArrowIcon } from "@/components/ui/Icons";

const WEEK = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const parse = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T12:00:00`) : null);
const write = (v: string) => parse(v)?.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) ?? "";
const monthOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);

/**
 * A date, chosen from a calendar in the house's own hand (the browser's picker ignores the site):
 * an underlined field reading "Friday, 18 December 2026"; beneath it, a quiet calendar card, weeks
 * from Monday, today marked with the diamond, the choice in ink. Dates outside min/max (and, with
 * `fromToday`, past days) cannot be chosen. Arrow keys move a day or a week, Enter chooses, Escape
 * closes. With a `name`, sends YYYY-MM-DD in its form, and empties when the form is reset.
 */
export function DatePicker({
  id,
  name,
  label,
  value: given,
  defaultValue = "",
  onChange,
  min,
  max,
  fromToday,
  placeholder = "Choose a date",
  invalid,
  describedBy,
  className = "",
}: {
  id: string;
  name?: string;
  label: string;
  value?: string;
  defaultValue?: string;
  onChange?: (v: string) => void;
  min?: string;
  max?: string;
  /** Past days greyed out, worked out when the calendar opens (so it stays today's). */
  fromToday?: boolean;
  placeholder?: string;
  invalid?: boolean;
  describedBy?: string;
  className?: string;
}) {
  const [own, setOwn] = useState(defaultValue);
  const value = given ?? own;
  const [open, setOpen] = useState(false);
  const [today, setToday] = useState("");
  const [view, setView] = useState<Date>(() => monthOf(parse(value) ?? parse(min) ?? new Date(2026, 0, 1)));
  const [focus, setFocus] = useState<Date>(() => parse(value) ?? new Date(2026, 0, 1));
  const box = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const hidden = useRef<HTMLInputElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const uid = useId();

  const floor = [min, fromToday ? today : undefined].filter(Boolean).sort().pop();
  const allowed = (k: string) => (!floor || k >= floor) && (!max || k <= max);

  // Closes on a click elsewhere; empties with its form's reset.
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [open]);
  useEffect(() => {
    const form = hidden.current?.form;
    if (!form || given !== undefined) return;
    const reset = () => setOwn(defaultValue);
    form.addEventListener("reset", reset);
    return () => form.removeEventListener("reset", reset);
  }, [given, defaultValue]);
  useEffect(() => {
    if (open) grid.current?.querySelector<HTMLButtonElement>(`[data-day="${iso(focus)}"]`)?.focus({ preventScroll: true });
  }, [open, focus]);

  const set = (v: string) => {
    if (given === undefined) setOwn(v);
    onChange?.(v);
  };
  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };
  const show = () => {
    const now = iso(new Date());
    setToday(now);
    const start = [min, fromToday ? now : undefined].filter(Boolean).sort().pop();
    const d = parse(value) ?? parse(start && start > now ? start : now)!;
    setView(monthOf(d));
    setFocus(d);
    setOpen(true);
  };
  const choose = (d: Date) => {
    if (!allowed(iso(d))) return;
    set(iso(d));
    close();
  };
  const move = (days: number) => {
    const d = new Date(focus);
    d.setDate(d.getDate() + days);
    if (!allowed(iso(d))) return;
    setFocus(d);
    if (d.getMonth() !== view.getMonth() || d.getFullYear() !== view.getFullYear()) setView(monthOf(d));
  };
  const shift = (n: number) => setView((v) => new Date(v.getFullYear(), v.getMonth() + n, 1));

  // The month's days, weeks from Monday; the neighbouring months' days only hold the shape
  const lead = (view.getDay() + 6) % 7;
  const days = Array.from({ length: 42 }, (_, i) => new Date(view.getFullYear(), view.getMonth(), 1 - lead + i));
  const lastOfPrev = iso(new Date(view.getFullYear(), view.getMonth(), 0));
  const firstOfNext = iso(new Date(view.getFullYear(), view.getMonth() + 1, 1));
  const canBack = !floor || lastOfPrev >= floor;
  const canOn = !max || firstOfNext <= max;

  const nav =
    "flex size-10 items-center justify-center rounded-full border border-world-text/25 text-world-text transition-colors duration-300 hover:border-world-text disabled:pointer-events-none disabled:opacity-25";

  return (
    <div ref={box} className={`relative ${className}`}>
      <input ref={hidden} type="hidden" name={name} value={value} />
      <button
        ref={trigger}
        type="button"
        id={id}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-describedby={describedBy}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={(e) => e.key === "ArrowDown" && (e.preventDefault(), show())}
        className={`group flex min-h-12 w-full items-center justify-between gap-4 border-0 border-b bg-transparent px-0 text-left text-[1rem] outline-none transition-colors duration-300 focus-visible:border-world-text ${
          open ? "border-world-text" : invalid ? "border-world-accent" : "border-world-text/35 hover:border-world-text"
        }`}
      >
        <span className={value ? "text-world-text" : "text-world-muted/70"}>
          {value ? write(value) : placeholder}
          <span className="sr-only">, {label}</span>
        </span>
        <span aria-hidden className={`mr-1 size-[7px] shrink-0 rotate-45 border transition-colors duration-300 ${value ? "border-world-accent bg-world-accent" : "border-world-text/50 group-hover:border-world-text"}`} />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={label}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              close();
            }
          }}
          className="absolute left-0 top-[calc(100%+0.75rem)] z-40 w-[21rem] max-w-[calc(100vw-2.5rem)] border border-world-border bg-world-bg p-5 shadow-[0_28px_60px_-28px_rgba(10,8,7,0.45)] motion-safe:animate-[rise_0.5s_cubic-bezier(0.22,1,0.36,1)_both]"
        >
          <div className="flex items-center justify-between gap-3">
            <button type="button" onClick={() => shift(-1)} disabled={!canBack} aria-label="Previous month" className={nav}>
              <ArrowIcon className="rotate-180 text-[0.95rem]" />
            </button>
            <p id={`${uid}-m`} aria-live="polite" className="font-display text-[1.4rem] font-light leading-none">
              {view.toLocaleDateString("en-IN", { month: "long" })} <span className="italic text-world-muted">{view.getFullYear()}</span>
            </p>
            <button type="button" onClick={() => shift(1)} disabled={!canOn} aria-label="Next month" className={nav}>
              <ArrowIcon className="text-[0.95rem]" />
            </button>
          </div>

          <div aria-hidden className="mt-5 grid grid-cols-7 border-b border-world-border pb-2 text-center">
            {WEEK.map((w) => (
              <span key={w} className="label-caps text-[0.55rem] text-world-muted">
                {w}
              </span>
            ))}
          </div>

          <div
            ref={grid}
            role="grid"
            aria-labelledby={`${uid}-m`}
            className="mt-2 grid grid-cols-7 gap-y-1"
            onKeyDown={(e) => {
              const k = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 } as Record<string, number>)[e.key];
              if (k) {
                e.preventDefault();
                move(k);
              }
            }}
          >
            {days.map((d) => {
              const key = iso(d);
              const inMonth = d.getMonth() === view.getMonth();
              const ok = allowed(key);
              const on = key === value;
              const isToday = key === today;
              return (
                <button
                  key={key}
                  type="button"
                  data-day={key}
                  tabIndex={key === iso(focus) ? 0 : -1}
                  disabled={!ok}
                  aria-pressed={on}
                  aria-label={d.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                  onClick={() => choose(d)}
                  className={`relative flex aspect-square items-center justify-center font-display text-[1.05rem] tabular-nums outline-none transition-colors duration-300 focus-visible:ring-1 focus-visible:ring-world-accent disabled:cursor-not-allowed ${
                    on
                      ? "bg-world-text text-world-bg"
                      : !ok
                        ? "text-world-muted/30"
                        : inMonth
                          ? "text-world-text hover:bg-world-surface"
                          : "text-world-muted/55 hover:bg-world-surface"
                  }`}
                >
                  {d.getDate()}
                  {isToday && <span aria-hidden className={`absolute bottom-[18%] size-[4px] rotate-45 ${on ? "bg-world-bg" : "bg-world-accent"}`} />}
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-world-border pt-4">
            <button type="button" onClick={() => (set(""), close())} className="label-caps min-h-9 text-[0.58rem] text-world-muted transition-colors hover:text-world-text">
              Clear
            </button>
            <button type="button" onClick={close} className="label-caps min-h-9 text-[0.58rem] text-world-text underline decoration-world-text/40 underline-offset-[6px] transition-colors hover:decoration-world-text">
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
