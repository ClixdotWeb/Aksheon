"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";

export type PictureOption<T extends string = string> = {
  id: T;
  label: string;
  hint: string;
  /** The illustration: an inline SVG that tints with --pc-tint (and --pc-fill) as its card is chosen. */
  svg: ReactNode;
  /** A small tag above the label, e.g. "Most popular". */
  badge?: string;
};

type Props<T extends string> = {
  question: string;
  options: PictureOption<T>[];
  value: T | null;
  /** `moveOn` is false when arrows browse the cards: choose, but stay to compare. */
  onChange: (id: T, moveOn: boolean) => void;
  /** "Not sure? Skip" under the cards; calls onSkip. */
  allowSkip?: boolean;
  onSkip?: () => void;
  /** A larger card, for questions that show the piece itself. */
  size?: "md" | "lg";
  /** Above the question: progress within a step, e.g. <SubSteps />. */
  eyebrow?: ReactNode;
};

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * A question answered by tapping one of up to three picture cards: a radio group, arrows move and
 * choose, Enter or Space chooses. The question rises in from a mask, the cards follow one by one and
 * their lines draw in; a chosen card takes a dark edge, a check and a deeper tint.
 */
export function PictureCardGroup<T extends string>({ question, options, value, onChange, allowSkip, onSkip, size = "md", eyebrow }: Props<T>) {
  const id = useId();
  const reduced = useReducedMotion() ?? false;
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const [focused, setFocused] = useState<T | null>(null);
  const current = Math.max(0, options.findIndex((o) => o.id === value));
  const shown = options.find((o) => o.id === (focused ?? value));

  const onKey = (e: KeyboardEvent, i: number) => {
    const to = e.key === "ArrowRight" || e.key === "ArrowDown" ? i + 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? i - 1 : null;
    if (to == null) return;
    e.preventDefault();
    const n = (to + options.length) % options.length;
    refs.current[n]?.focus();
    onChange(options[n].id, false);
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        {eyebrow}
        <h3 id={`${id}-q`} data-step-heading tabIndex={-1} className="overflow-hidden text-[1.15rem] font-medium leading-snug outline-none md:text-[1.2rem]">
          <motion.span className="block" initial={reduced ? false : { y: "105%" }} animate={{ y: 0 }} transition={{ duration: 0.7, ease: EASE }}>
            {question}
          </motion.span>
        </h3>
      </div>

      <div role="radiogroup" aria-labelledby={`${id}-q`} className={`grid grid-cols-3 ${size === "lg" ? "gap-2.5 md:gap-3" : "gap-2 md:gap-3"}`}>
        {options.map((o, i) => {
          const on = o.id === value;
          return (
            <motion.button
              key={o.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={i === current ? 0 : -1}
              onClick={() => onChange(o.id, true)}
              onKeyDown={(e) => onKey(e, i)}
              onFocus={() => setFocused(o.id)}
              onBlur={() => setFocused(null)}
              initial={reduced ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: EASE, delay: reduced ? 0 : 0.12 + i * 0.07 }}
              style={{ "--pc-tint": on ? "var(--picture-sage-deep)" : "var(--picture-sage)", "--pc-fill": on ? 0.24 : 0.13 } as React.CSSProperties}
              className={`group relative flex min-h-11 flex-col rounded-[16px] border bg-picture-cream text-left outline-none transition-[border-color,box-shadow,translate] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-house-ink/40 focus-visible:ring-offset-2 focus-visible:ring-offset-measure-sheet motion-reduce:hover:translate-y-0 ${
                on ? "border-house-ink shadow-[0_0_0_1px_var(--house-ink),0_14px_28px_-20px_rgba(10,8,7,0.55)]" : "border-house-ink/12 hover:border-house-ink/35 hover:shadow-[0_12px_24px_-20px_rgba(10,8,7,0.45)]"
              } ${size === "lg" ? "p-2 pb-3 md:p-2.5 md:pb-3.5" : "p-1.5 pb-2.5 md:p-2 md:pb-3"}`}
            >
              <span aria-hidden className={`absolute right-2 top-2 grid size-5 place-items-center rounded-full bg-house-ink text-house-ivory transition-[opacity,scale] duration-300 ${on ? "scale-100 opacity-100" : "scale-50 opacity-0"}`}>
                <svg viewBox="0 0 24 24" className="size-3" fill="none" stroke="currentColor" strokeWidth="2.6">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              </span>
              <span className={`mx-auto block w-full ${size === "lg" ? "max-w-[9.5rem]" : "max-w-[7.5rem]"} ${options.some((x) => x.badge) ? "mt-4" : ""}`}>{o.svg}</span>
              <span className="mt-1.5 px-1 md:px-1.5">
                {o.badge && <span className="absolute left-2 top-2 whitespace-nowrap rounded-full bg-house-gold-deep px-2 py-0.5 text-[0.56rem] font-medium uppercase tracking-[0.1em] text-house-ivory md:text-[0.6rem]">{o.badge}</span>}
                <span className="block text-[0.86rem] font-medium leading-tight md:text-[0.92rem]">{o.label}</span>
                <span className="mt-0.5 hidden text-[0.74rem] leading-snug text-house-ink/55 sm:block">{o.hint}</span>
              </span>
            </motion.button>
          );
        })}
      </div>

      {/* On phones the hints sit under the cards, for the card chosen or in focus */}
      <p aria-live="polite" className="-mt-2 min-h-[1.1rem] text-center text-[0.78rem] text-house-ink/60 sm:hidden">
        {shown ? `${shown.label}: ${shown.hint}` : "Tap the one nearest you."}
      </p>

      {allowSkip && onSkip && (
        <button type="button" onClick={onSkip} className="-mt-2 self-center rounded-full px-3 py-2 text-[0.82rem] text-house-ink/60 underline decoration-house-ink/25 underline-offset-4 transition-colors hover:text-house-ink hover:decoration-house-ink">
          Not sure? Skip
        </button>
      )}
    </div>
  );
}

/** Progress within a step: ● ○ ○, the current one drawn out long. */
export function SubSteps({ count, at, label }: { count: number; at: number; label: string }) {
  return (
    <p className="mb-2.5 flex items-center gap-2" aria-label={`${label}: question ${at + 1} of ${count}`}>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} aria-hidden className={`h-1.5 rounded-full transition-[width,background-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${i === at ? "w-6 bg-house-ink" : i < at ? "w-1.5 bg-house-ink" : "w-1.5 bg-house-ink/20"}`} />
      ))}
      <span aria-hidden className="ml-1 text-[0.7rem] tabular-nums text-house-ink/45">
        {at + 1} / {count}
      </span>
    </p>
  );
}
