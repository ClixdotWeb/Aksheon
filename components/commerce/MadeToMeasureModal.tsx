"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import { CloseIcon } from "@/components/ui/Icons";
import { useBag } from "@/lib/bag";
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
  type PartOfDay,
  type Unit,
} from "@/lib/measures";
import { Media } from "@/components/ui/Media";
import type { Product } from "@/lib/types";
import { closestSize, inRange, modelFor, POSE_SIZE, SIZE_KEYS, type GuideId, type Model, type SizeKey } from "@/lib/made-to-measure";
import { ModelTurnaround, type Turnaround } from "./ModelTurnaround";

const HINTS: Record<MeasureId, string> = {
  bust: "Around the fullest part",
  waist: "Around the narrowest part",
  hips: "Around the fullest part",
  height: "Without shoes",
};

const GUIDE_IDS: GuideId[] = ["bust", "waist", "hips"];
const GUIDE_END = 96; // % across the photograph, where the lines stop and the names begin
const TYPING = 350; // ms without a key before she turns

const CAPS = "label-caps text-[0.64rem]";
const FOCUS = "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-house-gold-deep";

export type MeasureChoice =
  | { size: SizeKey }
  | {
      /** In `unit`. A measure left empty takes the size's own, as its box shows. Bust: not for trousers. */
      custom: { bust?: number; waist: number; hips: number; height: number; unit: Unit; fit: Fit };
    };

export type MadeToMeasureModalProps = {
  product: Product;
  open: boolean;
  qty?: number;
  /** The size chosen on the page, to open on. */
  size?: string | null;
  onClose: () => void;
  /** Continue, from My measures. A custom choice, once kept (saveMeasures), goes on to its review here. */
  onContinue: (choice: MeasureChoice) => void;
  /** Continue, from Atelier fitting: the appointment asked for, to be kept in the same way. */
  onFitting: (fitting: Fitting) => void;
  onBuy: () => void;
  onAdd: () => void;
  /** Once it has slid away. */
  onClosed?: () => void;
};

/**
 * Made to measure, sliding in over the piece as the bag does. Beside the form stands a model: choosing
 * a size turns her round and she lands on it (ModelTurnaround): a man for men's pieces, a woman for
 * every other. The boxes show that size's own measures, for that model;
 * typing over any of them makes it a custom size. Or the customer asks for a fitting (a second step).
 * Custom sizes and fittings end on a review, from which the piece is ordered. Esc, the × or a click
 * outside leaves.
 * World: the house. Motion: the turn is the one signature; everything else fades.
 * TODO: send the fitting request with the order (lib/booking.ts) once it is connected.
 * TODO: keep measures with the account (CLAUDE.md §7, saved measurements) once accounts are connected.
 */
export function MadeToMeasureModal({ open, onClosed, ...panel }: MadeToMeasureModalProps) {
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
type Cm = Partial<Record<MeasureId, number>>;
type Selected = SizeKey | "custom";

function Panel({ product, qty = 1, size, onClose, onContinue, onFitting, onBuy, onAdd }: Omit<MadeToMeasureModalProps, "open" | "onClosed">) {
  const { measures: saved } = useBag();
  const ids = measuresNeeded(product);
  // The sizes measure a woman: a man gives all his own measures, and none is filled in for him.
  const men = product.gender === "men";
  const [model] = useState(() => modelFor(product.gender));
  const isCut = (s: SizeKey) => product.variants.some((v) => v.size === s && v.available);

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
  // Measures given before are offered again; otherwise it opens on the size chosen, or M.
  const [before] = useState<Cm>(() => Object.fromEntries(ids.flatMap((id) => (saved?.by === "self" && saved.cm[id] !== undefined ? [[id, saved.cm[id]]] : []))));
  const [opening] = useState<SizeKey>(() => {
    const chosen = SIZE_KEYS.find((s) => s === size) ?? "M";
    return closestSize(before, chosen, model.defaults) ?? chosen;
  });
  const [selected, setSelected] = useState<Selected>(Object.keys(before).length ? "custom" : opening);
  /** The standard size whose measures the empty boxes show. */
  const [base, setBase] = useState<SizeKey>(opening);
  /** The size the model's body is, for the guides. */
  const [body, setBody] = useState<SizeKey>(opening);
  const turnaround = useRef<Turnaround>(null);
  const typing = useRef<ReturnType<typeof setTimeout>>(undefined);
  const turnOwed = useRef(false); // custom was just begun: she turns even if she lands on the same size
  const [typed, setTyped] = useState<Record<string, string>>(() => written(before, saved?.unit ?? "cm"));
  // What each box stands for exactly, until it is typed in: changing cm to in and back loses nothing.
  const [exact, setExact] = useState<Cm>(before);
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
      clearTimeout(typing.current);
      window.removeEventListener("keydown", onKey);
      opener?.focus({ preventScroll: true });
    };
  }, []);

  // Tab stays within the panel.
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Tab") return;
    const all = [...panel.current!.querySelectorAll<HTMLElement>("button, input")].filter((el) => el.tabIndex >= 0 && el.checkVisibility({ visibilityProperty: true }) && !(el instanceof HTMLInputElement && el.type === "radio" && !el.checked));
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

  const valueOf = (id: MeasureId, boxes = typed) => exact[id] ?? read(boxes, id, unit);
  const given: Cm = Object.fromEntries(ids.flatMap((id) => (valueOf(id) === null ? [] : [[id, valueOf(id)]])));
  const closest = selected === "custom" ? closestSize(given, base, model.defaults) : null;

  const pick = (to: Selected) => {
    if (to === selected) return;
    clearTimeout(typing.current);
    turnOwed.current = false;
    setErrors({});
    setSelected(to);
    if (to === "custom") return turnaround.current?.turnTo(base, true);
    setBase(to);
    setTyped({});
    setExact({});
    // From custom she may already be this size: choosing it still turns her.
    turnaround.current?.turnTo(to, selected === "custom");
  };
  const onSizeKey = (e: KeyboardEvent) => {
    const by = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[e.key];
    if (!by) return;
    e.preventDefault();
    const all: Selected[] = [...SIZE_KEYS, "custom"];
    const to = all[(all.indexOf(selected) + by + all.length) % all.length];
    pick(to);
    e.currentTarget.querySelector<HTMLButtonElement>(`[data-size="${to}"]`)?.focus();
  };

  const changeUnit = (to: Unit) => {
    if (to === unit) return;
    setExact(given);
    setTyped(written(given, to));
    setUnit(to);
    setErrors({});
  };

  const type = (id: MeasureId, raw: string) => {
    const value = raw.replace(",", ".").replace(/[^\d.]/g, "").slice(0, 5);
    const boxes = { ...typed, [id]: value };
    setTyped(boxes);
    setExact((was) => ({ ...was, [id]: undefined }));
    if (errors[id]) setErrors((was) => ({ ...was, [id]: undefined }));
    if (selected !== "custom") {
      setSelected("custom");
      turnOwed.current = true;
    }
    // She turns once the typing rests, and only for a number that could be a measure.
    const cm: Cm = {};
    for (const other of ids) {
      const n = other === id ? read(boxes, id, unit) : valueOf(other, boxes);
      if (n !== null) cm[other] = n;
    }
    clearTimeout(typing.current);
    typing.current = setTimeout(() => {
      const to = closestSize(cm, base, model.defaults);
      if (!to) return;
      turnaround.current?.turnTo(to, turnOwed.current);
      turnOwed.current = false;
    }, TYPING);
  };

  const go = (to: Step) => {
    setStep(to);
    panel.current?.querySelector("[data-scroll]")?.scrollTo({ top: 0 });
    panel.current?.focus({ preventScroll: true });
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
      onFitting({ mode, city: mode === "person" ? city : "", day: day!, time: time! });
      return go("review");
    }
    if (by === "atelier") return go("fitting");
    if (selected !== "custom" && (!men || isCut(selected))) return onContinue({ size: selected });
    if (selected !== "custom") setSelected("custom");
    const custom: Cm = {};
    const wrong: typeof errors = {};
    // At least one measure is the customer's own; for men, all of them.
    const none = !Object.keys(given).length;
    for (const id of ids) {
      const n = given[id];
      const [min, max] = RANGE[id];
      if (n === undefined) {
        if (men || (none && id === ids[0])) wrong[id] = "Please add this measure";
        else custom[id] = fromCm(model.defaults[base][id], unit);
      } else if (!inRange(id, n)) wrong[id] = `Between ${Math.ceil(fromCm(min, unit))} and ${Math.floor(fromCm(max, unit))} ${unit}`;
      else custom[id] = fromCm(n, unit);
    }
    setErrors(wrong);
    const first = ids.find((id) => wrong[id]);
    if (first) return panel.current?.querySelector<HTMLInputElement>(`#mm-${first}`)?.focus();
    onContinue({ custom: { bust: custom.bust, waist: custom.waist!, hips: custom.hips!, height: custom.height!, unit, fit } });
    go("review");
  };
  const ask = (next: Partial<Asked>) => {
    setFitting((was) => ({ ...was, ...next }));
    setMissing({});
  };

  const steps: Step[] = ["measure", "fitting", "review"];
  const title = { measure: "Made to measure", fitting: "Your fitting", review: "Your custom piece" }[step];
  const order = step === "review" ? saved : null;
  const pill = `${CAPS} ${FOCUS} flex min-h-11 items-center rounded-full border border-house-ink/55 px-5 transition-colors duration-300 hover:border-house-ink peer-checked:border-house-ink peer-checked:bg-house-ink peer-checked:text-house-ivory`;
  const need = (show: boolean | undefined, text: string) =>
    show && (
      <p role="alert" className="mt-2 text-[0.84rem] text-house-gold-deep">
        {text}
      </p>
    );

  const box = (id: MeasureId) => (
    <span
      className={`flex min-h-12 min-w-0 flex-1 items-center border bg-house-white/60 px-3 transition-colors duration-300 focus-within:border-house-ink focus-within:ring-1 focus-within:ring-house-ink sm:px-4 ${
        errors[id] ? "border-house-gold-deep" : "border-house-ink/25"
      }`}
    >
      <input
        id={`mm-${id}`}
        aria-invalid={Boolean(errors[id])}
        aria-describedby={`mm-${id}-note`}
        inputMode="decimal"
        autoComplete="off"
        placeholder={String(fromCm(model.defaults[base][id], unit))}
        value={typed[id] ?? ""}
        onChange={(e) => type(id, e.target.value)}
        onFocus={() => setActive(id)}
        onBlur={() => setActive(null)}
        className="min-h-12 w-full min-w-0 bg-transparent text-[1.05rem] tabular-nums text-house-ink !outline-none placeholder:text-house-ink placeholder:opacity-30"
      />
      <span aria-hidden className="text-[0.86rem] text-house-ink/65">
        {unit}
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
        className="absolute inset-y-0 right-0 w-full max-w-[36rem] bg-measure-sheet text-house-ink shadow-[-30px_0_60px_-30px_rgba(0,0,0,0.5)] outline-none lg:max-w-[64rem]"
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
      >
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-4 top-3 z-20 flex size-11 items-center justify-center text-lg md:right-8 md:top-8">
          <CloseIcon />
        </button>
        {/* Small screens scroll as one, the model on top; from lg only the middle of the form scrolls */}
        <div data-scroll className="flex h-full w-full flex-col overflow-y-auto overscroll-contain lg:flex-row lg:overflow-hidden">
          <div className={`relative shrink-0 flex-col items-center overflow-hidden bg-measure-panel pb-10 pt-14 [--figure:clamp(21rem,62svh,33rem)] lg:flex lg:h-full lg:w-[28rem] lg:justify-center lg:pb-6 lg:pt-6 lg:[--figure:min(100svh-10.5rem,43.75rem)] ${step === "measure" ? "flex" : "hidden"}`}>
            <div
              role="radiogroup"
              aria-label="Size"
              onKeyDown={onSizeKey}
              className={`relative z-10 flex items-start justify-center gap-1.5 min-[400px]:gap-2.5 sm:gap-3.5 ${step === "measure" ? "" : "invisible"}`}
            >
              {([...SIZE_KEYS, "custom"] as const).map((s) => {
                const on = selected === s;
                return (
                  <button
                    key={s}
                    type="button"
                    role="radio"
                    data-size={s}
                    aria-checked={on}
                    tabIndex={on ? 0 : -1}
                    onClick={() => pick(s)}
                    className="group flex flex-col items-center !outline-none"
                  >
                    <span
                      className={`label-caps flex h-11 items-center justify-center rounded-full border text-[0.64rem] !tracking-[0.2em] text-measure-ink transition-colors duration-300 group-hover:border-measure-ink group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-house-gold-deep ${
                        s === "custom" ? "pl-[calc(1rem+0.2em)] pr-4" : "w-11 pl-[0.2em]"
                      } ${on ? "border-measure-ink" : "border-measure-ink/40"}`}
                    >
                      {s}
                    </span>
                    <span aria-hidden className={`mt-2.5 size-[7px] rotate-45 bg-measure-gold transition-opacity duration-300 ${on ? "opacity-100" : "opacity-0"}`} />
                  </button>
                );
              })}
            </div>
            <div className="relative mt-5 h-[var(--figure)] max-w-full lg:mt-3" style={{ aspectRatio: `${POSE_SIZE.width} / ${POSE_SIZE.height}` }}>
              <ModelTurnaround ref={turnaround} model={model} initial={opening} onSizeShown={setBody} label={`Model in ${model.wearing}, size ${body}`} />
              <span aria-hidden className="pointer-events-none absolute left-1/2 top-[96.2%] h-[3.4%] w-[58%] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--house-umber-deep)_32%,transparent),transparent)] mix-blend-multiply" />
              <Guides model={model} size={body} gender={product.gender} ids={ids} active={step === "measure" && by === "self" ? active : null} />
              {/* Sits just under her feet, taking no room from the figure */}
              <p aria-hidden className="label-caps pointer-events-none absolute left-1/2 top-[calc(100%+0.25rem)] z-10 flex -translate-x-1/2 items-center gap-2.5 whitespace-nowrap text-[0.58rem] !tracking-[0.28em] text-measure-ink/70">
                <span className="size-[5px] rotate-45 bg-measure-gold" />
                Tap the model to view {model.pronoun === "him" ? "his" : "her"} side and back
                <span className="size-[5px] rotate-45 bg-measure-gold" />
              </p>
            </div>
          </div>

        <form noValidate onSubmit={submit} className="flex min-w-0 flex-1 flex-col lg:min-h-0">
          <div className="px-6 pr-16 pt-6 md:px-10 md:pr-24 md:pt-9">
            <div>
              <h2 id="mm-title" className="heading-caps text-[1.6rem] leading-tight !tracking-[0.12em] text-house-ink md:text-[1.9rem]">
                {title}
              </h2>
              <p className="mt-1 text-[0.95rem] text-house-ink/70">{product.name}</p>
              <p className="sr-only" role="status">
                Step {steps.indexOf(step) + 1} of {steps.length}
              </p>
            </div>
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
            className="flex-1 px-6 pb-8 pt-7 md:px-10 lg:overflow-y-auto lg:overscroll-contain"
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

            {order && (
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
                  {(order.by === "self"
                    ? [
                        ...ids.map((id) => [
                          measureName(id, product.gender),
                          order.cm[id] === undefined ? "" : id === "height" ? writeHeight(order.cm[id], order.unit) : `${fromCm(order.cm[id], order.unit)} ${order.unit}`,
                        ]),
                        ["Fit", order.fit],
                      ]
                    : order.fitting
                      ? [
                          ["Fitting", order.fitting.mode === "video" ? "By video" : `In person, ${order.fitting.city}`],
                          ["Day", writeDay(order.fitting.day, { weekday: "long", day: "numeric", month: "long" })],
                          ["Time", order.fitting.time],
                        ]
                      : []
                  ).map(([k, v]) => (
                    <div key={k} className="flex items-baseline justify-between gap-6 border-t border-[var(--house-border)] py-3.5">
                      <dt className={`${CAPS} text-house-ink/70`}>{k}</dt>
                      <dd className="min-w-0 break-words text-right">{v}</dd>
                    </div>
                  ))}
                </dl>
                {order.by === "atelier" && <p className="mt-5 text-[0.9rem] leading-relaxed text-house-ink/70">This is a request. The atelier confirms the day and time with you once the piece is ordered.</p>}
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
                      <div className="mt-2.5 flex">{box(id)}</div>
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

                  <p role="status" className="mt-5 min-h-6 text-[0.95rem] text-house-ink/80">
                    {closest && `Closest standard size: ${closest}`}
                  </p>

                <fieldset className={`mt-5 ${selected === "custom" ? "" : "hidden"}`}>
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

          <div className="sticky bottom-0 z-10 border-t border-[var(--house-border)] bg-measure-sheet px-6 pb-5 pt-4 md:px-10 lg:static lg:pb-7 lg:pt-5">
            <button
              type="submit"
              className={`label-caps flex min-h-14 w-full items-center justify-center rounded-full border border-house-ink px-6 transition-colors duration-500 ${step === "review" ? "bg-house-ink text-house-ivory hover:bg-transparent hover:text-house-ink" : "text-house-ink hover:bg-house-ink hover:text-house-ivory"}`}
            >
              {step === "review" ? "Buy now" : step === "fitting" ? "Review" : "Continue"}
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
            {step === "measure" && by === "self" && selected === "custom" && <p className="mt-3 text-center text-[0.84rem] text-house-ink/65">Kept in this browser for your next piece.</p>}
          </div>
        </form>
        </div>
      </motion.aside>
    </div>
  );
}

/** The gold lines over the model: one for each measure, the one being typed in full. */
function Guides({ model, size, gender, ids, active }: { model: Model; size: SizeKey; gender: Product["gender"]; ids: MeasureId[]; active: MeasureId | null }) {
  const state = (on: boolean) => `transition-opacity duration-500 ${active === null || on ? "opacity-100" : "opacity-20"}`;
  const move = "transition-transform duration-300 ease-[ease] motion-reduce:transition-none";
  const tall = model.height[size];
  const name = "label-caps text-[0.58rem] !tracking-[0.2em] text-house-umber-deep lg:text-[0.62rem] lg:!tracking-[0.26em]";
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-[3]">
      {GUIDE_IDS.filter((id) => ids.includes(id)).map((id) => {
        const { x, y } = model.guides[size][id];
        return (
          // As tall as the photograph, so moving it by a % moves the line by that much of her.
          <div key={id} data-guide={id} className={`absolute inset-0 ${move}`} style={{ transform: `translateY(${y}%)` }}>
            <div className={state(active === id)}>
              <span className={`absolute left-0 top-0 h-px origin-right bg-measure-gold ${move}`} style={{ width: `${GUIDE_END}%`, transform: `scaleX(${(GUIDE_END - x) / GUIDE_END})` }} />
              <span className={`absolute left-0 top-0 w-full ${move}`} style={{ transform: `translateX(${x}%)` }}>
                <span className="absolute -left-[3px] -top-[3px] size-[7px] rotate-45 bg-measure-gold" />
              </span>
              <span className={`absolute top-0 -translate-y-1/2 pl-2 ${name}`} style={{ left: `${GUIDE_END}%` }}>
                {measureName(id, gender)}
              </span>
            </div>
          </div>
        );
      })}
      {/* Height: down the other side, crown to sole */}
      <div className={state(active === "height")}>
        <div className="absolute left-[4%] w-px bg-measure-gold" style={{ top: `${tall.top}%`, height: `${tall.bottom - tall.top}%` }}>
          <span className="absolute -left-1.5 top-0 h-px w-[13px] bg-measure-gold" />
          <span className="absolute -left-1.5 bottom-0 h-px w-[13px] bg-measure-gold" />
          <span className={`absolute right-full top-1/2 mr-2 -translate-y-1/2 rotate-180 [writing-mode:vertical-rl] ${name}`}>Height</span>
        </div>
      </div>
    </div>
  );
}

/** What is in a box, read as cm; null if empty or not a number. */
function read(typed: Record<string, string>, id: MeasureId, unit: Unit): number | null {
  const s = typed[id]?.trim();
  return s && Number.isFinite(Number(s)) ? toCm(Number(s), unit) : null;
}

function written(cm: Cm, unit: Unit): Record<string, string> {
  return Object.fromEntries(MEASURE_IDS.flatMap((id) => (cm[id] === undefined ? [] : [[id, String(fromCm(cm[id], unit))]])));
}
