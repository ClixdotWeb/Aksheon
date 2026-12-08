"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from "framer-motion";
import { CloseIcon } from "@/components/ui/Icons";
import type { Product } from "@/lib/types";
import { saveSizeProfile, useSizeProfile, type SizeProfile } from "@/lib/size-profile";
import { track } from "@/lib/track";
import { cmToFtIn, kgToLb, SIZE_ENGINE, type FitPreference, type Sex } from "@/lib/size-engine";
import { alternativeFor, estimateFitBody, explainFit, outsideChart, type BodyAnswers, type GarmentRow } from "@/lib/fit-map/fit";
import { pieceFit, productFit } from "@/lib/fit-map/product";
import { garmentFor } from "@/lib/garment";
import { FigureStage } from "./FigureStage";
import type { FigureState } from "./figure-scene";
import { FitRegular, FitRelaxed, FitSnug, HipsAverage, HipsCurvy, HipsStraight, ShouldersAverage, ShouldersBroad, ShouldersNarrow, StomachAverage, StomachFlat, StomachRounded } from "./illustrations";
import { PictureCardGroup, SubSteps, type PictureOption } from "./PictureCardGroup";

type Props = {
  product: Product;
  open: boolean;
  /** Open on this step (1 for "Edit my measurements"). */
  start?: 1 | 4;
  onClose: () => void;
  /** The size chosen from the result: selected on the page. */
  onApply: (size: string) => void;
  /** Beyond the chart, on a piece made to measure: the measures panel. */
  onMadeToMeasure?: () => void;
};

/**
 * "Find your size": height and weight, three body-shape picture questions, the fit liked, then the
 * size, beside a 3D mannequin (FigureStage, bare: no piece on it) that takes the shape of every answer.
 * The size itself comes from the fit logic (lib/fit-map). A centred dialog on larger screens, a sheet
 * from the bottom on phones. World: the house. Motion: the mannequin is the one signature; steps cross-fade.
 */
export function SizeFinderModal({ open, ...props }: Props) {
  if (typeof document === "undefined") return null;
  return createPortal(
    <MotionConfig reducedMotion="user">
      <AnimatePresence>{open && <Dialog key="size-finder" {...props} />}</AnimatePresence>
    </MotionConfig>,
    document.body,
  );
}

const TITLES = { 1: "Enter your height and weight", 4: "Your size" } as const;
/** How long a chosen card shows its check before the next question. */
const ADVANCE_MS = 250;

/** Step 2: three quick picture questions, one at a time. */
const SHAPE_QUESTIONS = [
  {
    key: "shoulders",
    question: "Your shoulders are…",
    options: [
      { id: "narrow", label: "Narrow", hint: "Sloping, narrower than hips", svg: <ShouldersNarrow /> },
      { id: "average", label: "Average", hint: "In line with hips", svg: <ShouldersAverage /> },
      { id: "broad", label: "Broad", hint: "Wider than hips", svg: <ShouldersBroad /> },
    ],
  },
  {
    key: "stomach",
    question: "Your stomach is…",
    options: [
      { id: "flat", label: "Flat", hint: "Little or no curve", svg: <StomachFlat /> },
      { id: "average", label: "Average", hint: "A slight curve", svg: <StomachAverage /> },
      { id: "rounded", label: "Rounded", hint: "Fuller around the middle", svg: <StomachRounded /> },
    ],
  },
  {
    key: "hips",
    question: "Your hips are…",
    options: [
      { id: "straight", label: "Straight", hint: "Similar width to waist", svg: <HipsStraight /> },
      { id: "average", label: "Average", hint: "Gently curved", svg: <HipsAverage /> },
      { id: "curvy", label: "Curvy", hint: "Noticeably wider than waist", svg: <HipsCurvy /> },
    ],
  },
] as const satisfies readonly { key: keyof BodyAnswers; question: string; options: readonly PictureOption[] }[];

/** The value, once it has stopped changing for `ms` (the Fit Map follows the sliders without jitter). */
function useSettled<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  const key = JSON.stringify(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the value's contents
  }, [key, ms]);
  return settled;
}

function Dialog({ product, start = 1, onClose, onApply, onMadeToMeasure }: Omit<Props, "open">) {
  const saved = useSizeProfile();
  const reduced = useReducedMotion() ?? false;
  const unisex = product.gender === "unisex";
  // A piece cut for men or for women is sized as such; only a unisex piece asks
  const [sex, setSex] = useState<Sex>(unisex ? (saved?.sex ?? "women") : product.gender === "men" ? "men" : "women");
  const [heightCm, setHeight] = useState(saved?.heightCm ?? (sex === "men" ? 175 : 162));
  const [weightKg, setWeight] = useState(saved?.weightKg ?? (sex === "men" ? 72 : 58));
  const [units, setUnits] = useState<SizeProfile["units"]>(saved?.units ?? { height: "cm", weight: "kg" });
  // The picture answers: null until chosen (the Fit Map reads "average" / "regular" meanwhile)
  const [answers, setAnswers] = useState<{ [K in keyof BodyAnswers]: BodyAnswers[K] | null }>({ shoulders: saved?.shoulders ?? null, stomach: saved?.stomach ?? null, hips: saved?.hips ?? null });
  const [fitChoice, setFitChoice] = useState<FitPreference | null>(saved?.fit ?? null);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(saved && start === 4 ? 4 : 1);
  /** Which of step 2's three questions. */
  const [q, setQ] = useState(0);
  const [dir, setDir] = useState(1);
  const [picked, setPicked] = useState<string | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const leave = useRef(onClose);
  const advance = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    leave.current = onClose;
  });
  useEffect(() => () => clearTimeout(advance.current ?? undefined), []);

  const body: BodyAnswers = { shoulders: answers.shoulders ?? "average", stomach: answers.stomach ?? "average", hips: answers.hips ?? "average" };
  const fit: FitPreference = fitChoice ?? "regular";
  const input = { heightCm, weightKg, sex, fit, ...body };
  // The Fit Map: every size of the piece on the body as told so far, a moment after each change
  const piece = useMemo(() => pieceFit(product, sex), [product, sex]);
  const live = useSettled(input, reduced ? 0 : 100);
  const fitted = useMemo(() => productFit(piece, live), [piece, live]);
  const recommended = fitted?.result.recommendedSize ?? null;
  const shown = fitted ? (picked && fitted.result.sizes.some((s) => s.size === picked) ? picked : recommended) : null;
  const recFit = fitted?.result.sizes.find((s) => s.size === recommended);
  const rec =
    step === 4 && fitted && recFit
      ? { recommendedSize: recFit.size, score: recFit.score, explain: explainFit(recFit), alternative: alternativeFor(fitted.result), outside: outsideChart(fitted.result) }
      : null;

  // Opening: the steps are counted once a visit; the page stays still behind
  useEffect(() => {
    track("SIZE_OPENED", product.slug);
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
  }, [product.slug]);

  // Tab stays within the dialog
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Tab" || !panel.current) return;
    const all = [...panel.current.querySelectorAll<HTMLElement>("button, input, [href]")].filter((el) => !el.hasAttribute("disabled") && el.tabIndex >= 0 && el.checkVisibility() && !(el instanceof HTMLInputElement && el.type === "radio" && !el.checked));
    const first = all[0];
    const last = all[all.length - 1];
    if (!first) return;
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const focusHeading = () => requestAnimationFrame(() => panel.current?.querySelector<HTMLElement>("[data-step-heading]")?.focus({ preventScroll: true }));
  /** To a step; `final` carries answers chosen this instant, before their state has landed. */
  const go = (to: 1 | 2 | 3 | 4, final?: { fit?: FitPreference }) => {
    clearTimeout(advance.current ?? undefined);
    setDir(to > step ? 1 : -1);
    if (to === 2) setQ(step === 3 ? 2 : 0);
    setStep(to);
    if (to === 4) {
      setPicked(null);
      track("SIZE_COMPLETED", product.slug);
      saveSizeProfile({ heightCm, weightKg, sex, units, ...body, fit: final?.fit ?? fit });
    }
    focusHeading();
  };
  const toQuestion = (n: number) => {
    clearTimeout(advance.current ?? undefined);
    setDir(n > q ? 1 : -1);
    setQ(n);
    focusHeading();
  };
  /** Back: a question, then a step. */
  const back = () => (step === 2 && q > 0 ? toQuestion(q - 1) : go((step - 1) as 1 | 2 | 3));
  /** A card chosen (or skipped, as average): shown chosen for a moment, then on to the next question. */
  const answer = (key: keyof BodyAnswers, value: string, wait: number | null = ADVANCE_MS) => {
    setAnswers((a) => ({ ...a, [key]: value }));
    clearTimeout(advance.current ?? undefined);
    if (wait != null) advance.current = setTimeout(() => (q < SHAPE_QUESTIONS.length - 1 ? toQuestion(q + 1) : go(3)), wait);
  };
  const chooseFit = (value: FitPreference, wait: number | null = ADVANCE_MS) => {
    setFitChoice(value);
    clearTimeout(advance.current ?? undefined);
    if (wait != null) advance.current = setTimeout(() => go(4, { fit: value }), wait);
  };

  const row = shown ? piece?.chart.find((r) => r.size === shown) : undefined;
  const shownFit = fitted?.result.sizes.find((s) => s.size === shown);
  // The mannequin: the body as told so far (it glides to each new shape by itself)
  const garment = useMemo(() => garmentFor(product), [product]);
  const figureBody = estimateFitBody(input);
  const figureState: FigureState = useMemo(
    () => ({ sex, body: { heightCm: figureBody.heightCm, chest: figureBody.chest, waist: figureBody.waist, hip: figureBody.hip }, fit: null }),
    [sex, figureBody.heightCm, figureBody.chest, figureBody.waist, figureBody.hip],
  );
  const measures = `${units.height === "cm" ? `${heightCm} cm` : cmToFtIn(heightCm)} · ${units.weight === "kg" ? `${weightKg} kg` : `${kgToLb(weightKg)} lb`}`;

  const available = (s: string) => product.variants.some((v) => v.size?.trim().toUpperCase() === s.trim().toUpperCase() && v.available);
  const sizeOnPage = (s: string) => product.variants.find((v) => v.size?.trim().toUpperCase() === s.trim().toUpperCase())?.size ?? s;

  const ink = "bg-house-ink text-house-ivory hover:bg-house-black";
  const primary = `flex min-h-13 w-full items-center justify-center rounded-[12px] px-6 text-[0.95rem] font-medium shadow-[0_10px_24px_-14px_rgba(10,8,7,0.6)] transition-colors duration-300 disabled:cursor-not-allowed disabled:opacity-35 ${ink}`;
  const toggle = (on: boolean) => `min-h-8 rounded-[8px] px-2.5 text-[0.78rem] font-medium transition-colors ${on ? "bg-house-ink text-house-ivory" : "text-house-ink/60 hover:text-house-ink"}`;

  return (
    <div className="fixed inset-0 z-[80]" data-lenis-prevent>
      <motion.div aria-hidden onClick={onClose} className="absolute inset-0 bg-house-black/55 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }} />
      <motion.div
        ref={panel}
        style={{ outline: "none" }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sf-title"
        tabIndex={-1}
        onKeyDown={onKeyDown}
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 40 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="absolute inset-x-0 bottom-0 flex max-h-[94dvh] flex-col overflow-hidden rounded-t-[18px] bg-measure-sheet text-house-ink shadow-[0_-20px_60px_-20px_rgba(0,0,0,0.5)] outline-none md:inset-auto md:left-1/2 md:top-1/2 md:grid md:h-[min(42rem,calc(100dvh-3rem))] md:max-h-none md:w-[min(62rem,calc(100vw-3rem))] md:-translate-x-1/2 md:-translate-y-1/2 md:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] md:rounded-[12px] md:shadow-[0_40px_90px_-30px_rgba(0,0,0,0.6)]"
      >
        {/* The figure: the mannequin alone, taking the shape of every answer */}
        <div className="relative h-[36dvh] shrink-0 bg-[radial-gradient(ellipse_at_50%_38%,#fffaf0_0%,#efe5d3_58%,#e4d6bf_100%)] md:h-full">
          <FigureStage
            bare
            state={figureState}
            garment={garment}
            reduced={reduced}
            className="size-full"
            label={`A mannequin of your build, ${heightCm} cm tall${shownFit ? `; size ${shownFit.size} is a ${shownFit.verdict.toLowerCase()}` : ""}`}
          />
          <p className="pointer-events-none absolute left-4 top-4 rounded-full bg-house-white/80 px-3 py-1 text-[0.74rem] font-medium tabular-nums shadow-sm backdrop-blur md:left-5 md:top-5">{measures}</p>
          {step === 4 && shownFit && (
            <p aria-live="polite" className="pointer-events-none absolute inset-x-0 bottom-4 text-center text-[0.8rem] md:bottom-6">
              <span className="rounded-full bg-house-ink px-3 py-1.5 font-medium text-house-ivory">
                Size {shownFit.size} · {shownFit.verdict}
              </span>
            </p>
          )}
        </div>

        {/* The steps */}
        <div className="flex min-h-0 flex-1 flex-col">
          <header className="flex items-center gap-3 border-b border-house-ink/10 px-5 py-3.5 md:px-7 md:py-5">
            <button type="button" onClick={back} aria-label="Back" disabled={step === 1} className="grid size-9 place-items-center rounded-full transition-colors hover:bg-house-ink/[0.06] disabled:invisible">
              <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M15 5l-7 7 7 7" />
              </svg>
            </button>
            <div className="min-w-0 flex-1">
              <h2 id="sf-title" className="font-display text-[1.35rem] leading-tight">
                Find your size
              </h2>
              <ol aria-label={`Step ${step} of 4`} className="mt-1.5 flex items-center gap-1.5">
                {[1, 2, 3, 4].map((n) => (
                  <li key={n} className="flex items-center gap-1.5">
                    <span aria-hidden className={`grid size-5 place-items-center rounded-full text-[0.66rem] font-medium tabular-nums transition-colors duration-300 ${n <= step ? "bg-house-ink text-house-ivory" : "border border-house-ink/25 text-house-ink/50"}`}>
                      {n}
                    </span>
                    {n < 4 && <span aria-hidden className={`h-px w-5 transition-colors duration-300 ${n < step ? "bg-house-ink" : "bg-house-ink/20"}`} />}
                  </li>
                ))}
              </ol>
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="grid size-9 place-items-center rounded-full transition-colors hover:bg-house-ink/[0.06]">
              <CloseIcon className="size-5" />
            </button>
          </header>

          <div className="relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-5 py-5 md:px-7 md:py-6">
            <AnimatePresence mode="wait" initial={false} custom={dir}>
              <motion.div
                key={step === 2 ? `2-${q}` : step}
                custom={dir}
                initial={{ opacity: 0, y: 14 * dir, filter: "blur(6px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -10 * dir, filter: "blur(4px)" }}
                transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col gap-6"
              >
                {(step === 1 || step === 4) && (
                  <h3 data-step-heading tabIndex={-1} className="overflow-hidden text-[1.15rem] font-medium leading-snug outline-none">
                    <motion.span className="block" initial={reduced ? false : { y: "105%" }} animate={{ y: 0 }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}>
                      {TITLES[step]}
                    </motion.span>
                  </h3>
                )}

                {step === 1 && (
                  <>
                    {unisex && (
                      <div>
                        <p id="sf-sex" className="label-caps mb-2 text-[0.62rem] text-house-ink/60">
                          Size me as
                        </p>
                        <div role="radiogroup" aria-labelledby="sf-sex" className="grid grid-cols-2 gap-1 rounded-[12px] bg-house-ink/[0.05] p-1">
                          {(["women", "men"] as Sex[]).map((s) => (
                            <button key={s} type="button" role="radio" aria-checked={sex === s} onClick={() => setSex(s)} className={`min-h-10 rounded-[9px] text-[0.88rem] font-medium transition-colors ${sex === s ? "bg-house-white shadow-sm" : "text-house-ink/60"}`}>
                              {s === "women" ? "Women's sizes" : "Men's sizes"}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    <Slider
                      id="sf-height"
                      label="Height"
                      min={SIZE_ENGINE.height.min}
                      max={SIZE_ENGINE.height.max}
                      value={heightCm}
                      onChange={setHeight}
                      shown={units.height === "cm" ? `${heightCm} cm` : cmToFtIn(heightCm)}
                      units={
                        <span className="flex rounded-[10px] bg-house-ink/[0.05] p-0.5">
                          <button type="button" aria-pressed={units.height === "cm"} onClick={() => setUnits((u) => ({ ...u, height: "cm" }))} className={toggle(units.height === "cm")}>
                            cm
                          </button>
                          <button type="button" aria-pressed={units.height === "ftin"} onClick={() => setUnits((u) => ({ ...u, height: "ftin" }))} className={toggle(units.height === "ftin")}>
                            ft/in
                          </button>
                        </span>
                      }
                    />
                    <Slider
                      id="sf-weight"
                      label="Weight"
                      min={SIZE_ENGINE.weight.min}
                      max={SIZE_ENGINE.weight.max}
                      value={weightKg}
                      onChange={setWeight}
                      shown={units.weight === "kg" ? `${weightKg} kg` : `${kgToLb(weightKg)} lb`}
                      units={
                        <span className="flex rounded-[10px] bg-house-ink/[0.05] p-0.5">
                          <button type="button" aria-pressed={units.weight === "kg"} onClick={() => setUnits((u) => ({ ...u, weight: "kg" }))} className={toggle(units.weight === "kg")}>
                            kg
                          </button>
                          <button type="button" aria-pressed={units.weight === "lb"} onClick={() => setUnits((u) => ({ ...u, weight: "lb" }))} className={toggle(units.weight === "lb")}>
                            lbs
                          </button>
                        </span>
                      }
                    />
                    <button type="button" onClick={() => go(2)} className={primary}>
                      Continue
                    </button>
                  </>
                )}

                {step === 2 &&
                  (() => {
                    const sq = SHAPE_QUESTIONS[q];
                    return (
                      <>
                        <PictureCardGroup
                          question={sq.question}
                          options={sq.options as readonly PictureOption[] as PictureOption[]}
                          value={answers[sq.key]}
                          onChange={(id, moveOn) => answer(sq.key, id, moveOn ? ADVANCE_MS : null)}
                          allowSkip
                          onSkip={() => answer(sq.key, "average", 0)}
                          eyebrow={<SubSteps count={SHAPE_QUESTIONS.length} at={q} label="Body shape" />}
                        />
                        <BackLink onClick={back} />
                      </>
                    );
                  })()}

                {step === 3 && piece && (
                  <>
                    <PictureCardGroup<FitPreference>
                      question="How do you like this to fit?"
                      size="lg"
                      value={fitChoice}
                      onChange={(id, moveOn) => chooseFit(id, moveOn ? ADVANCE_MS : null)}
                      allowSkip
                      onSkip={() => chooseFit("regular", 0)}
                      options={[
                        { id: "snug", label: "Snug", hint: "Close to the body, tailored look", svg: <FitSnug family={piece.family} sleeves={piece.rules.sleeveRatio > 0} /> },
                        { id: "regular", label: "Regular", hint: "Comfortable, true to size", badge: "Most popular", svg: <FitRegular family={piece.family} sleeves={piece.rules.sleeveRatio > 0} /> },
                        { id: "relaxed", label: "Relaxed", hint: "Loose and easy, extra room", svg: <FitRelaxed family={piece.family} sleeves={piece.rules.sleeveRatio > 0} /> },
                      ]}
                    />
                    <BackLink onClick={back} />
                  </>
                )}

                {step === 4 && rec && (
                  <>
                    <div className="flex items-center gap-5">
                      <span className="grid size-24 shrink-0 place-items-center rounded-full border border-house-gold-deep/50 bg-house-white font-display text-[2.4rem] leading-none shadow-[0_14px_30px_-18px_rgba(10,8,7,0.55)]">
                        {rec.recommendedSize}
                      </span>
                      <div>
                        <p className="text-[0.95rem] font-medium">{rec.score}% fit match for your measurements</p>
                        <p className="mt-1 text-[0.86rem] leading-relaxed text-house-ink/70">{rec.explain}</p>
                      </div>
                    </div>
                    {rec.outside && (
                      <p className="rounded-[12px] bg-house-gold/12 px-4 py-3 text-[0.86rem] leading-relaxed">
                        Your measurements sit {rec.outside === "above" ? "beyond our largest" : "below our smallest"} size for this piece.
                        {product.customizable ? " The atelier can make it to your measure." : ""}
                      </p>
                    )}
                    {rec.alternative && <p className="-mt-2 text-[0.86rem] text-house-ink/70">{rec.alternative.note}.</p>}

                    <div>
                      <p className="label-caps mb-2 text-[0.62rem] text-house-ink/60">Compare the sizes</p>
                      <div className="flex flex-wrap gap-2">
                        {fitted!.result.sizes.map((s) => (
                          <button
                            key={s.size}
                            type="button"
                            aria-pressed={shown === s.size}
                            onClick={() => setPicked(s.size)}
                            className={`relative min-h-11 min-w-12 rounded-[10px] border px-3 text-[0.86rem] font-medium transition-colors ${shown === s.size ? "border-house-ink bg-house-ink text-house-ivory" : "border-house-ink/20 bg-house-white hover:border-house-ink/50"} ${available(s.size) ? "" : "opacity-45"}`}
                          >
                            {s.size}
                            {s.size === rec.recommendedSize && <span aria-label="(best fit)" className="absolute -right-1 -top-1 size-2.5 rounded-full border-2 border-measure-sheet bg-house-gold-deep" />}
                          </button>
                        ))}
                      </div>
                      {shownFit && shownFit.size !== rec.recommendedSize && (
                        <p className="mt-2 text-[0.84rem] text-house-ink/70">
                          {shownFit.size}: {shownFit.verdict.toLowerCase()}, {shownFit.score}% match.
                        </p>
                      )}
                      {shown && row && <SizeMeasures row={row} />}
                    </div>

                    <div className="flex flex-col gap-2.5">
                      {rec.outside && product.customizable && onMadeToMeasure ? (
                        <button type="button" onClick={onMadeToMeasure} className={primary}>
                          Have it made to measure
                        </button>
                      ) : shown && available(shown) ? (
                        <button type="button" onClick={() => onApply(sizeOnPage(shown))} className={primary}>
                          Select size {shown}
                        </button>
                      ) : (
                        <>
                          <button type="button" disabled className={primary}>
                            Size {shown} is sold out
                          </button>
                          {product.customizable && onMadeToMeasure && (
                            <button type="button" onClick={onMadeToMeasure} className="min-h-10 text-[0.88rem] underline underline-offset-4">
                              Have it made to your measure instead
                            </button>
                          )}
                        </>
                      )}
                      <button type="button" onClick={() => go(1)} className="min-h-10 text-[0.88rem] text-house-ink/70 underline underline-offset-4 hover:text-house-ink">
                        Recalculate
                      </button>
                    </div>
                  </>
                )}
              </motion.div>
            </AnimatePresence>
            {step < 4 && (
              <p className="mt-7 flex items-center justify-center gap-2 text-[0.76rem] text-house-ink/50">
                <svg aria-hidden viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.6">
                  <rect x="5" y="11" width="14" height="9" rx="2" />
                  <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                </svg>
                Your data stays private and secure, kept only on this device.
              </p>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}

function Slider({ id, label, min, max, value, onChange, shown, units }: { id: string; label: string; min: number; max: number; value: number; onChange: (n: number) => void; shown: string; units: React.ReactNode }) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-[0.92rem] font-medium">
          {label}
        </label>
        <span className="flex items-center gap-2">
          {units}
          <output htmlFor={id} className="min-w-[4.6rem] rounded-full bg-house-white px-3 py-1 text-center text-[0.86rem] font-medium tabular-nums shadow-[0_1px_3px_rgba(10,8,7,0.12)]">
            {shown}
          </output>
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        aria-valuetext={shown}
        onChange={(e) => onChange(Number(e.target.value))}
        className="size-finder-range w-full"
        style={{ "--fill": `${pct}%` } as React.CSSProperties}
      />
      <div aria-hidden className="mt-1 flex justify-between text-[0.7rem] tabular-nums text-house-ink/40">
        <span>{min}</span>
        <span>{max}</span>
      </div>
    </div>
  );
}

/** What the size shown measures, as a garment, in a quiet line. */
function SizeMeasures({ row }: { row: GarmentRow }) {
  const NAMES = { chest: "Chest", shoulder: "Shoulder", waist: "Waist", hip: "Hips", sleeve: "Sleeve", length: "Length" } as const;
  const parts = (Object.keys(NAMES) as (keyof typeof NAMES)[]).flatMap((k) => (row[k] != null ? [`${NAMES[k]} ${row[k]}`] : []));
  if (!parts.length) return null;
  return <p className="mt-1.5 text-[0.78rem] tabular-nums text-house-ink/55">Garment {parts.join(" · ")} cm</p>;
}


/** The quiet way back, under a picture question. */
function BackLink({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="-mt-3 flex min-h-11 items-center gap-1.5 self-start rounded-full pr-3 text-[0.82rem] text-house-ink/60 transition-colors hover:text-house-ink">
      <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6">
        <path d="M15 5l-7 7 7 7" />
      </svg>
      Back
    </button>
  );
}
