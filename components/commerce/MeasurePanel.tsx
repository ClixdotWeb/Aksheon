"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import { CloseIcon } from "@/components/ui/Icons";
import { saveMeasures, useBag } from "@/lib/bag";
import { formatINR } from "@/lib/format";
import {
  FITS,
  fittingDays,
  fromCm,
  MEASURE_IDS,
  measureName,
  measuresNeeded,
  RANGE,
  TIMES,
  toCm,
  writeDay,
  writeHeight,
  type Fit,
  type Fitting,
  type MeasureId,
  type Measures,
  type PartOfDay,
  type Unit,
} from "@/lib/measures";
import { Media } from "@/components/ui/Media";
import type { Product } from "@/lib/types";
import figure from "@/public/assets/collections/customfit-measure.webp";

const HINTS: Record<MeasureId, string> = {
  bust: "Around the fullest part",
  waist: "Around the narrowest part",
  hips: "Around the fullest part",
  height: "Without shoes",
};

/** Where each line crosses the figure, as shares of the figure's height (as in MeasureGuide). */
const LINES: { id: MeasureId; at: number; from: number }[] = [
  { id: "bust", at: 0.2506, from: -0.069 },
  { id: "waist", at: 0.3411, from: -0.069 },
  { id: "hips", at: 0.4227, from: -0.08 },
];
const h = (share: number) => `calc(var(--figure) * ${share})`;

const CAPS = "label-caps text-[0.64rem]";
const FOCUS = "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-house-gold-deep";

/**
 * Made to measure, sliding in over the piece as the bag does. The customer gives their measures, or
 * asks for a fitting (a second step); both end on a review, from which the piece is ordered. What
 * was given is kept in this browser and offered again on the next piece. Esc, the × or a click
 * outside leaves; before the review, nothing has changed.
 * TODO: send the fitting request with the order (lib/booking.ts) once it is connected.
 * TODO: keep them with the account (CLAUDE.md §7, saved measurements) once accounts are connected.
 */
type Props = {
  product: Product;
  qty: number;
  onClose: () => void;
  /** Measures or a fitting were given: the custom size is now chosen. */
  onSaved: () => void;
  onBuy: () => void;
  onAdd: () => void;
};

export function MeasurePanel({ open, onClosed, ...panel }: Props & { open: boolean; /** Once it has slid away. */ onClosed: () => void }) {
  if (typeof document === "undefined") return null;
  return createPortal(
    <MotionConfig reducedMotion="user">
      <AnimatePresence onExitComplete={onClosed}>{open && <Panel key="measure" {...panel} />}</AnimatePresence>
    </MotionConfig>,
    document.body,
  );
}

type Step = "measure" | "fitting" | "review";
type Asked = Omit<Fitting, "time" | "day"> & { day: string | null; time: PartOfDay | null };

function Panel({ product, qty, onClose, onSaved, onBuy, onAdd }: Props) {
  const { measures: saved } = useBag();
  const ids = measuresNeeded(product);
  const women = product.gender === "women";

  const [step, setStep] = useState<Step>("measure");
  const [days] = useState(fittingDays);
  const [fitting, setFitting] = useState<Asked>(() => {
    const f = saved?.fitting;
    return { mode: f?.mode ?? "video", city: f?.city ?? "", day: f && days.includes(f.day) ? f.day : null, time: f?.time ?? null };
  });
  const [missing, setMissing] = useState<Partial<Record<"city" | "day" | "time", boolean>>>({});
  const [by, setBy] = useState<"self" | "atelier">(saved?.by ?? "self");
  const [unit, setUnit] = useState<Unit>(saved?.unit ?? "cm");
  const [fit, setFit] = useState<Fit>(saved?.fit ?? "Regular");
  const [typed, setTyped] = useState(() => written(saved?.cm ?? {}, saved?.unit ?? "cm"));
  // What each box stands for exactly, until it is typed in: changing cm to in and back loses nothing.
  const [exact, setExact] = useState<Partial<Record<MeasureId, number>>>(saved?.cm ?? {});
  const [errors, setErrors] = useState<Partial<Record<MeasureId, string>>>({});
  const [active, setActive] = useState<MeasureId | null>(null);
  const panel = useRef<HTMLElement>(null);
  const leave = useRef(onClose);

  useEffect(() => {
    leave.current = onClose;
  });

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = setTimeout(() => panel.current?.focus({ preventScroll: true }), 60);
    const onKey = (e: globalThis.KeyboardEvent) => e.key === "Escape" && leave.current();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
      opener?.focus({ preventScroll: true });
    };
  }, []);

  // Tab stays within the panel.
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Tab") return;
    const all = [...panel.current!.querySelectorAll<HTMLElement>("button, input")].filter((el) => !(el instanceof HTMLInputElement && el.type === "radio" && !el.checked));
    const first = all[0];
    const last = all[all.length - 1];
    const at = document.activeElement;
    if (e.shiftKey && (at === first || at === panel.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && at === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const changeUnit = (to: Unit) => {
    if (to === unit) return;
    const cm: Partial<Record<MeasureId, number>> = {};
    for (const id of MEASURE_IDS) {
      const n = exact[id] ?? read(typed, id, unit);
      if (n !== null) cm[id] = n;
    }
    setExact(cm);
    setTyped(written(cm, to));
    setUnit(to);
    setErrors({});
  };

  const type = (key: string, value: string, id: MeasureId) => {
    setTyped((t) => ({ ...t, [key]: value.replace(",", ".").replace(/[^\d.]/g, "").slice(0, 5) }));
    setExact((was) => ({ ...was, [id]: undefined }));
    if (errors[id]) setErrors((was) => ({ ...was, [id]: undefined }));
  };

  const go = (to: Step) => {
    setStep(to);
    panel.current?.focus({ preventScroll: true });
  };
  const keep = (m: Measures) => {
    saveMeasures(m);
    onSaved();
    go("review");
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (step === "review") return onBuy();
    if (step === "fitting") {
      const { mode, day, time } = fitting;
      const city = fitting.city.trim();
      const gaps = { city: mode === "person" && !city, day: !day, time: !time };
      setMissing(gaps);
      const first = gaps.city ? "#mm-city" : gaps.day ? "[name=mm-day]" : gaps.time ? "[name=mm-time]" : null;
      if (first) return panel.current?.querySelector<HTMLInputElement>(first)?.focus();
      return keep({ by, unit, fit, cm: saved?.cm ?? {}, fitting: { mode, city: mode === "person" ? city : "", day: day!, time: time! } });
    }
    if (by === "atelier") return go("fitting");
    const cm = { ...saved?.cm };
    const wrong: typeof errors = {};
    for (const id of ids) {
      const n = exact[id] ?? read(typed, id, unit);
      const [min, max] = RANGE[id];
      if (n === null) wrong[id] = "Please add this measure";
      else if (n < min || n > max)
        wrong[id] =
          id === "height" ? `Between ${writeHeight(min, unit)} and ${writeHeight(max, unit)}` : `Between ${Math.ceil(fromCm(min, unit))} and ${Math.floor(fromCm(max, unit))} ${unit}`;
      else cm[id] = n;
    }
    setErrors(wrong);
    const first = ids.find((id) => wrong[id]);
    if (first) return panel.current?.querySelector<HTMLInputElement>(`#mm-${first}`)?.focus();
    keep({ by, unit, fit, cm, fitting: saved?.fitting });
  };
  const ask = (next: Partial<Asked>) => {
    setFitting((was) => ({ ...was, ...next }));
    setMissing({});
  };

  const steps: Step[] = by === "self" ? ["measure", "review"] : ["measure", "fitting", "review"];
  const title = { measure: "Made to measure", fitting: "Your fitting", review: "Your custom piece" }[step];
  const given = step === "review" ? saved : null;
  const pill = `${CAPS} ${FOCUS} flex min-h-11 items-center rounded-full border border-house-ink/55 px-5 transition-colors duration-300 hover:border-house-ink peer-checked:border-house-ink peer-checked:bg-house-ink peer-checked:text-house-ivory`;
  const need = (show: boolean | undefined, text: string) =>
    show && (
      <p role="alert" className="mt-2 text-[0.84rem] text-house-gold-deep">
        {text}
      </p>
    );

  const box = (key: string, id: MeasureId, suffix: string, label?: string) => (
    <span
      className={`flex min-h-12 min-w-0 flex-1 items-center border bg-house-white/60 px-3 transition-colors duration-300 focus-within:border-house-ink focus-within:ring-1 focus-within:ring-house-ink sm:px-4 ${
        errors[id] ? "border-house-gold-deep" : "border-house-ink/25"
      }`}
    >
      <input
        id={`mm-${key}`}
        aria-label={label}
        aria-invalid={Boolean(errors[id])}
        aria-describedby={`mm-${id}-note`}
        inputMode="decimal"
        autoComplete="off"
        value={typed[key] ?? ""}
        onChange={(e) => type(key, e.target.value, id)}
        onFocus={() => setActive(id)}
        onBlur={() => setActive(null)}
        className="min-h-12 w-full min-w-0 bg-transparent text-[1.05rem] tabular-nums text-house-ink !outline-none"
      />
      <span aria-hidden className="text-[0.86rem] text-house-ink/65">
        {suffix}
      </span>
    </span>
  );

  return (
    <div className="fixed inset-0 z-[75]" data-lenis-prevent>
      <motion.div
        aria-hidden
        onClick={onClose}
        className="absolute inset-0 bg-house-black/55"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.5 }}
      />
      <motion.aside
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="mm-title"
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className={`absolute inset-y-0 right-0 flex w-full max-w-[36rem] bg-house-ivory text-house-ink shadow-[-30px_0_60px_-30px_rgba(0,0,0,0.5)] outline-none ${women ? "lg:max-w-[60rem]" : ""}`}
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
      >
        {women && <Figure ids={ids} active={step === "measure" && by === "self" ? active : null} />}

        <form noValidate onSubmit={submit} className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-start justify-between gap-4 px-6 pt-6 md:px-10 md:pt-9">
            <div>
              <h2 id="mm-title" className="heading-caps text-[1.6rem] leading-tight text-house-ink md:text-[1.9rem]">
                {title}
              </h2>
              <p className="mt-1 text-[0.95rem] text-house-ink/70">{product.name}</p>
              <p className="sr-only" role="status">
                Step {steps.indexOf(step) + 1} of {steps.length}
              </p>
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 flex size-11 shrink-0 items-center justify-center text-lg">
              <CloseIcon />
            </button>
          </div>

          <div aria-hidden className="mt-5 flex items-center px-6 md:px-10">
            {steps.map((s, i) => {
              const reached = i <= steps.indexOf(step);
              return (
                <span key={s} className={`flex items-center ${i ? "flex-1" : ""}`}>
                  {i > 0 && (
                    <span className="relative mx-3 h-px flex-1 bg-house-ink/20">
                      <span className={`absolute inset-0 origin-left bg-house-gold transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${reached ? "scale-x-100" : "scale-x-0"}`} />
                    </span>
                  )}
                  <span className={`size-[9px] rotate-45 border transition-colors duration-500 ${reached ? "border-house-gold bg-house-gold" : "border-house-ink/40"}`} />
                </span>
              );
            })}
          </div>

          <motion.div
            key={step}
            initial={step === "measure" ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.45 }}
            className="flex-1 overflow-y-auto overscroll-contain px-6 pb-8 pt-7 md:px-10"
          >
            {step === "fitting" && (
              <>
                <fieldset>
                  <legend className={CAPS}>Where</legend>
                  <div className="mt-3 flex flex-wrap gap-2.5">
                    {(
                      [
                        ["video", "By video"],
                        ["person", "In person"],
                      ] as const
                    ).map(([value, label]) => (
                      <label key={value} className="relative cursor-pointer">
                        <input type="radio" name="mm-mode" checked={fitting.mode === value} onChange={() => ask({ mode: value })} className="peer sr-only" />
                        <span className={pill}>{label}</span>
                      </label>
                    ))}
                  </div>
                  {fitting.mode === "person" && (
                    <div className="mt-5">
                      <label htmlFor="mm-city" className={`${CAPS} block`}>
                        Your city
                      </label>
                      <input
                        id="mm-city"
                        autoComplete="address-level2"
                        maxLength={60}
                        value={fitting.city}
                        aria-invalid={Boolean(missing.city)}
                        onChange={(e) => ask({ city: e.target.value })}
                        className={`mt-2.5 min-h-12 w-full border bg-house-white/60 px-4 text-[1.05rem] text-house-ink !outline-none transition-colors duration-300 focus:border-house-ink focus:ring-1 focus:ring-house-ink ${missing.city ? "border-house-gold-deep" : "border-house-ink/25"}`}
                      />
                      {need(missing.city, "Please add your city")}
                    </div>
                  )}
                </fieldset>

                <fieldset className="mt-8">
                  <legend className={CAPS}>Preferred day</legend>
                  <div className="mt-3 grid grid-cols-7 gap-1 sm:gap-2">
                    {days.map((d) => (
                      <label key={d} className="relative cursor-pointer">
                        <input type="radio" name="mm-day" aria-label={writeDay(d, { weekday: "long", day: "numeric", month: "long" })} checked={fitting.day === d} onChange={() => ask({ day: d })} className="peer sr-only" />
                        <span
                          aria-hidden
                          className={`${FOCUS} flex min-h-[4.25rem] flex-col items-center justify-center border border-house-ink/20 transition-colors duration-300 hover:border-house-ink peer-checked:border-house-ink peer-checked:bg-house-ink peer-checked:text-house-ivory`}
                        >
                          <span className="text-[0.74rem] opacity-75">{writeDay(d, { weekday: "short" })}</span>
                          <span className="text-[1.1rem] leading-tight tabular-nums">{writeDay(d, { day: "numeric" })}</span>
                          <span className="text-[0.7rem] opacity-75">{writeDay(d, { month: "short" })}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                  {need(missing.day, "Please choose a day")}
                </fieldset>

                <fieldset className="mt-8">
                  <legend className={CAPS}>Time of day</legend>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {TIMES.map((t) => (
                      <label key={t} className="relative cursor-pointer">
                        <input type="radio" name="mm-time" checked={fitting.time === t} onChange={() => ask({ time: t })} className="peer sr-only" />
                        <span className={`${pill} justify-center !px-1 max-sm:!tracking-[0.14em]`}>{t}</span>
                      </label>
                    ))}
                  </div>
                  {need(missing.time, "Please choose a time of day")}
                </fieldset>
              </>
            )}

            {given && (
              <>
                <div className="flex gap-5">
                  <Media label="" src={product.images.front} position="top" sizes="112px" className="aspect-[3/4] w-28 shrink-0" />
                  <div className="min-w-0">
                    <p className="font-display text-[1.5rem] leading-tight">{product.name}</p>
                    <p className="mt-2 text-[0.95rem] text-house-ink/70">Custom size{qty > 1 && `, ${qty} pieces`}</p>
                    <p className="mt-3 text-[1.1rem] tabular-nums">{formatINR(product.price === null ? null : product.price * qty)}</p>
                  </div>
                </div>
                <dl className="mt-8 border-b border-[var(--house-border)]">
                  {(given.by === "self"
                    ? [
                        ...ids.map((id) => [
                          measureName(id, product.gender),
                          given.cm[id] === undefined ? "" : id === "height" ? writeHeight(given.cm[id], given.unit) : `${fromCm(given.cm[id], given.unit)} ${given.unit}`,
                        ]),
                        ["Fit", given.fit],
                      ]
                    : given.fitting
                      ? [
                          ["Fitting", given.fitting.mode === "video" ? "By video" : `In person, ${given.fitting.city}`],
                          ["Day", writeDay(given.fitting.day, { weekday: "long", day: "numeric", month: "long" })],
                          ["Time", given.fitting.time],
                        ]
                      : []
                  ).map(([k, v]) => (
                    <div key={k} className="flex items-baseline justify-between gap-6 border-t border-[var(--house-border)] py-3.5">
                      <dt className={`${CAPS} text-house-ink/70`}>{k}</dt>
                      <dd className="min-w-0 break-words text-right">{v}</dd>
                    </div>
                  ))}
                </dl>
                {given.by === "atelier" && <p className="mt-5 text-[0.9rem] leading-relaxed text-house-ink/70">This is a request. The atelier confirms the day and time with you once the piece is ordered.</p>}
              </>
            )}

            {step === "measure" && (
            <>
            <fieldset>
              <legend className="sr-only">Who takes the measures</legend>
              <div className="grid grid-cols-2 border border-house-ink/25">
                {(
                  [
                    ["self", "My measures"],
                    ["atelier", "Atelier fitting"],
                  ] as const
                ).map(([value, label]) => (
                  <label key={value} className="relative cursor-pointer">
                    <input type="radio" name="mm-by" checked={by === value} onChange={() => setBy(value)} className="peer sr-only" />
                    <span className={`${CAPS} ${FOCUS} flex min-h-12 items-center justify-center px-3 text-center transition-colors duration-300 peer-checked:bg-house-ink peer-checked:text-house-ivory`}>
                      {label}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            {by === "self" ? (
              <>
                <div className="mt-8 flex items-center justify-between gap-4">
                  <p className="text-[0.95rem] text-house-ink/70">Measure over light clothing.</p>
                  <div role="group" aria-label="Unit" className="flex gap-1">
                    {(["cm", "in"] as const).map((u) => (
                      <button
                        key={u}
                        type="button"
                        aria-pressed={unit === u}
                        onClick={() => changeUnit(u)}
                        className={`min-h-11 min-w-11 border-b text-[0.9rem] transition-colors duration-300 ${unit === u ? "border-house-ink text-house-ink" : "border-transparent text-house-ink/65 hover:text-house-ink"}`}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-6 sm:gap-x-6">
                  {ids.map((id) => (
                    <div key={id} className="min-w-0">
                      <label htmlFor={`mm-${id}`} className={`${CAPS} block`}>
                        {measureName(id, product.gender)}
                      </label>
                      <div className="mt-2.5 flex gap-2">
                        {id === "height" && unit === "in" ? (
                          <>
                            {box("height", id, "ft", "Height, feet")}
                            {box("inches", id, "in", "Height, inches")}
                          </>
                        ) : (
                          box(id, id, unit)
                        )}
                      </div>
                      <p
                        id={`mm-${id}-note`}
                        role={errors[id] ? "alert" : undefined}
                        className={`mt-2 text-[0.84rem] leading-snug ${errors[id] ? "text-house-gold-deep" : "text-house-ink/65"}`}
                      >
                        {errors[id] ?? HINTS[id]}
                      </p>
                    </div>
                  ))}
                </div>

                <fieldset className="mt-8">
                  <legend className={CAPS}>How it should sit</legend>
                  <div className="mt-3 flex flex-wrap gap-2.5">
                    {FITS.map((f) => (
                      <label key={f} className="relative cursor-pointer">
                        <input type="radio" name="mm-fit" checked={fit === f} onChange={() => setFit(f)} className="peer sr-only" />
                        <span className={pill}>{f}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              </>
            ) : (
              <div className="mt-12 max-w-[26rem]">
                <p className="font-display text-[1.8rem] font-light leading-snug">Leave the tape to the atelier</p>
                <ol className="mt-7">
                  {["Choose a day, in person or by video", "Order your piece", "The atelier confirms, and takes your measure"].map((line, i) => (
                    <li key={line} className="flex items-baseline gap-5 border-t border-[var(--house-border)] py-4 text-house-ink/80">
                      <span className="w-4 font-display text-[1.3rem] lining-nums text-house-gold-deep">{i + 1}</span>
                      {line}
                    </li>
                  ))}
                </ol>
              </div>
            )}
            </>
            )}
          </motion.div>

          <div className="border-t border-[var(--house-border)] px-6 pb-7 pt-5 md:px-10">
            <button
              type="submit"
              className={`label-caps flex min-h-14 w-full items-center justify-center rounded-full border border-house-ink px-6 transition-colors duration-500 ${step === "review" ? "bg-house-ink text-house-ivory hover:bg-transparent hover:text-house-ink" : "text-house-ink hover:bg-house-ink hover:text-house-ivory"}`}
            >
              {step === "review" ? "Buy now" : step === "fitting" ? "Review" : by === "self" ? "Save my measures" : "Continue"}
            </button>
            {step === "review" && (
              <button
                type="button"
                onClick={onAdd}
                className="label-caps mt-3 flex min-h-14 w-full items-center justify-center rounded-full border border-house-ink px-6 text-house-ink transition-colors duration-500 hover:bg-house-ink hover:text-house-ivory"
              >
                Add to bag
              </button>
            )}
            {step !== "measure" && (
              <button type="button" onClick={() => go(step === "review" && by === "atelier" ? "fitting" : "measure")} className="mt-2 flex min-h-11 w-full items-center justify-center text-[0.88rem] underline underline-offset-4">
                {step === "fitting" ? "Back" : by === "self" ? "Change my measures" : "Change the fitting"}
              </button>
            )}
            {step === "measure" && by === "self" && <p className="mt-3 text-center text-[0.84rem] text-house-ink/65">Kept in this browser for your next piece.</p>}
          </div>
        </form>
      </motion.aside>
    </div>
  );
}

/** The figure beside the form (desktop): a gold line for each measure, the one being typed in full. */
function Figure({ ids, active }: { ids: MeasureId[]; active: MeasureId | null }) {
  const state = (on: boolean) => `transition-opacity duration-500 ${active === null || on ? "opacity-100" : "opacity-20"}`;
  return (
    <div aria-hidden className="relative hidden w-[24rem] shrink-0 items-center justify-center overflow-hidden bg-house-parchment [--figure:min(78svh,44rem)] lg:flex">
      <div className="relative h-[var(--figure)] w-[calc(var(--figure)*0.237)]">
        <span className="absolute bottom-[-0.6rem] left-1/2 h-5 w-[calc(var(--figure)*0.3)] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--house-umber-deep)_30%,transparent),transparent)]" />
        <Image src={figure} alt="" fill sizes="11rem" className="object-contain" />
        {LINES.filter((l) => ids.includes(l.id)).map((l) => (
          <div key={l.id} className={state(active === l.id)}>
            <span className="absolute h-px bg-house-gold" style={{ top: h(l.at), left: `calc(50% + ${h(l.from)})`, width: `calc(${h(-l.from)} + 6rem)` }} />
            <span className="absolute size-[7px] -translate-x-1/2 -translate-y-[3px] rotate-45 bg-house-gold" style={{ top: h(l.at), left: `calc(50% + ${h(l.from)})` }} />
            <span className="label-caps absolute -translate-y-1/2 text-[0.62rem] text-house-umber-deep" style={{ top: h(l.at), left: "calc(50% + 6.6rem)" }}>
              {measureName(l.id, "women")}
            </span>
          </div>
        ))}
        {/* Height: down the other side, head to heel */}
        <div className={state(active === "height")}>
          <span className="absolute inset-y-0 w-px bg-house-gold" style={{ left: "calc(50% - 7.2rem)" }} />
          <span className="absolute top-0 h-px w-3 bg-house-gold" style={{ left: "calc(50% - 7.55rem)" }} />
          <span className="absolute bottom-0 h-px w-3 bg-house-gold" style={{ left: "calc(50% - 7.55rem)" }} />
          <span className="label-caps absolute top-1/2 -translate-y-1/2 rotate-180 text-[0.62rem] text-house-umber-deep [writing-mode:vertical-rl]" style={{ left: "calc(50% - 8.9rem)" }}>
            Height
          </span>
        </div>
      </div>
    </div>
  );
}

/** What is in the boxes, read as cm; null if empty or not a number. */
function read(typed: Record<string, string>, id: MeasureId, unit: Unit): number | null {
  const num = (s?: string) => (s?.trim() && Number.isFinite(Number(s)) ? Number(s) : null);
  const n = num(typed[id]);
  if (n === null) return null;
  return toCm(id === "height" && unit === "in" ? n * 12 + (num(typed.inches) ?? 0) : n, unit);
}

function written(cm: Partial<Record<MeasureId, number>>, unit: Unit): Record<string, string> {
  const out: Record<string, string> = {};
  for (const id of MEASURE_IDS) {
    const n = cm[id];
    if (n === undefined) continue;
    if (id === "height" && unit === "in") {
      const inches = Math.round(n / 2.54);
      out.height = String(Math.floor(inches / 12));
      out.inches = String(inches % 12);
    } else out[id] = String(fromCm(n, unit));
  }
  return out;
}
