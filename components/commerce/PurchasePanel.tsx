"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Product } from "@/lib/types";
import { addToBag, CUSTOM_SIZE, saveMeasures, useBag } from "@/lib/bag";
import { measuresFor, measuresNeeded, toCm, writeMeasures, type Fit, type MeasureId, type Unit } from "@/lib/measures";
import { SIZE_DEFAULTS } from "@/lib/made-to-measure";
import { MadeToMeasureModal, type MeasureChoice } from "./MadeToMeasureModal";
import { QtyStepper } from "./BagParts";
import { EarlyOrder } from "./EarlyOrder";
import { PersonaliseFields } from "./PersonaliseFields";
import { track } from "@/lib/track";
import { formatINR } from "@/lib/format";
import { blockedBy, missingChoices, ruleProblems, unitPrice, type Picked } from "@/lib/personalise";
import { useSize } from "./SizeChoice";
import { SizeFinderButton, useSizeFinder } from "./size-finder/SizeFinder";
import { SizeFinderModal } from "./size-finder/SizeFinderModal";
import { TryOnButton } from "./try-on/TryOnButton";
import { TryOnModal } from "./try-on/TryOnModal";

/**
 * Size, quantity, then the two ways on: Buy now goes straight to the one-page checkout with just
 * this piece; Add to bag keeps looking. Custom size opens the measures (MadeToMeasureModal), and is only
 * chosen once they are given.
 */
export function PurchasePanel({ product }: { product: Product }) {
  const router = useRouter();
  const { size, setSize, measuring, setMeasuring, askCustom } = useSize();
  const [qty, setQuantity] = useState(1);
  const [asked, setAsked] = useState(false); // a size was needed and not chosen
  const [picked, setPicked] = useState<Picked>({}); // the customisation chosen
  const [missing, setMissing] = useState<string[]>([]); // required choices not yet made
  const sizes = useRef<HTMLFieldSetElement>(null);
  const afterPanel = useRef<(() => void) | null>(null);
  const saved = useBag().measures;
  // The size finder: open (and on which step), the size it recommends here, the ring drawn round a size it chose
  const [finder, setFinder] = useState<1 | 4 | null>(null);
  const finding = useSizeFinder(product);
  const [ring, setRing] = useState<{ size: string; n: number } | null>(null);
  const [tryingOn, setTryingOn] = useState(false);
  const applyFound = (s: string) => {
    setAsked(false);
    setSize(s);
    setFinder(null);
    setRing((was) => ({ size: s, n: (was?.n ?? 0) + 1 }));
  };
  const measures = measuresFor(product, saved);

  // The customizer's funnel: a piece that can be made to one's wish was seen; its panel was opened.
  const customisable = product.customizable || (product.personalise?.options.length ?? 0) > 0;
  useEffect(() => {
    if (customisable) track("VIEW", product.slug);
  }, [customisable, product.slug]);
  useEffect(() => {
    if (measuring) track("MEASURE", product.slug);
  }, [measuring, product.slug]);

  // Leaving by the back button closes the panel: this page is kept for a return.
  useEffect(() => () => setMeasuring(false), [setMeasuring]);

  const withSize = (then: (size: string) => void) => {
    if (size === CUSTOM_SIZE && !measures) return setMeasuring(true);
    if (size) return then(size);
    setAsked(true);
    sizes.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
  };

  // The choices made (empty ones left out), and whether every required one is made.
  const chosen = Object.fromEntries(Object.entries(picked).filter(([, v]) => v.trim())) as Picked;
  const options = Object.keys(chosen).length ? chosen : undefined;
  const problems = ruleProblems(product, options);
  const [showProblem, setShowProblem] = useState(false);
  const choicesReady = () => {
    const need = missingChoices(product, picked).map((o) => o.id);
    setMissing(need);
    if (need.length) document.getElementById(`opt-${need[0]}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    setShowProblem(problems.length > 0);
    return need.length === 0 && problems.length === 0;
  };
  const buy = (s: string) => {
    if (!choicesReady()) return;
    if (customisable && (options || s === CUSTOM_SIZE)) track("BAG", product.slug);
    if (finding.size && s === finding.size) track("SIZE_ADDED", product.slug);
    const q = new URLSearchParams({ buy: product.slug, size: s, qty: String(qty) });
    if (options) q.set("opt", JSON.stringify(options));
    router.push(`/checkout?${q}`);
  };
  const add = (s: string) => {
    if (!choicesReady()) return;
    if (customisable && (options || s === CUSTOM_SIZE)) track("BAG", product.slug);
    if (finding.size && s === finding.size) track("SIZE_ADDED", product.slug);
    addToBag({ slug: product.slug, size: s, qty, measures: s === CUSTOM_SIZE ? (measures ?? undefined) : undefined, options });
  };
  const yours = unitPrice(product, size ?? "", options);
  const custom = product.personalise;

  const keepMeasures = (cm: Partial<Record<MeasureId, number>>, unit: Unit, fit: Fit) => {
    saveMeasures({ by: "self", unit, fit, cm: { ...saved?.cm, ...cm }, extra: saved?.extra, fitting: saved?.fitting });
    setSize(CUSTOM_SIZE);
  };
  const onMeasured = (choice: MeasureChoice) => {
    if ("custom" in choice) {
      const { unit, fit, ...given } = choice.custom;
      return keepMeasures(Object.fromEntries(Object.entries(given).flatMap(([id, n]) => (n === undefined ? [] : [[id, toCm(n, unit)]]))), unit, fit);
    }
    // A piece not cut in this size (a free size, or sold out) is made to that size's measures.
    if (product.variants.some((v) => v.size === choice.size && v.available)) setSize(choice.size);
    else keepMeasures(Object.fromEntries(measuresNeeded(product).map((id) => [id, SIZE_DEFAULTS[choice.size][id]])), "cm", "Regular");
    setMeasuring(false);
  };

  const sizeButton = (value: string, available = true) => (
    <button
      key={value}
      type="button"
      disabled={!available}
      aria-pressed={size === value}
      aria-haspopup={value === CUSTOM_SIZE ? "dialog" : undefined}
      onClick={() => {
        setAsked(false);
        if (value === CUSTOM_SIZE) {
          track("CUSTOMISE", product.slug);
          askCustom();
        }
        else setSize(value);
      }}
      className={`relative min-h-11 min-w-13 border px-4 text-[0.86rem] uppercase tracking-[0.08em] transition-colors duration-300 disabled:opacity-35 ${
        size === value ? "border-world-text bg-world-text text-world-bg" : "border-world-text/35 text-world-text hover:border-world-text"
      }`}
    >
      {value}
      {ring?.size === value && <span key={ring.n} aria-hidden className="size-ring pointer-events-none absolute -inset-[5px] border border-house-gold-deep" />}
    </button>
  );

  return (
    <div className="flex flex-col gap-8">
      <fieldset ref={sizes} aria-describedby={asked ? "size-note" : undefined}>
        <div className="flex items-center justify-between gap-4">
          <legend className="label-caps text-[0.68rem]">Size</legend>
          <Link href="/bespoke#measure" className="text-[0.86rem] text-world-muted underline underline-offset-4 hover:text-world-text">
            How to measure
          </Link>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          {product.variants.map((v) => v.size && sizeButton(v.size, v.available))}
          {product.customizable && sizeButton(CUSTOM_SIZE)}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
          <SizeFinderButton product={product} onOpen={setFinder} onApply={applyFound} />
          <TryOnButton product={product} onOpen={() => setTryingOn(true)} />
        </div>
        <p id="size-note" role="status" className="mt-3 min-h-6 text-[0.86rem] leading-relaxed text-world-muted">
          {asked ? "Please choose a size." : size === CUSTOM_SIZE && measures ? writeMeasures(measures, product.gender) : ""}
        </p>
        {size === CUSTOM_SIZE && measures && (
          <button type="button" onClick={() => setMeasuring(true)} className="mt-1 min-h-9 text-[0.86rem] text-world-text underline underline-offset-4">
            {measures.by === "self" ? "Edit measures" : "Edit fitting"}
          </button>
        )}
        {product.customizable && size === CUSTOM_SIZE && (custom?.sizeSurcharge || custom?.sizeExtraDays) ? (
          <p className="mt-2 text-[0.84rem] text-world-muted">
            Made to measure adds {[custom.sizeSurcharge ? formatINR(custom.sizeSurcharge) : "", custom.sizeExtraDays ? `about ${custom.sizeExtraDays} days to the making` : ""].filter(Boolean).join(" and ")}.
          </p>
        ) : null}
      </fieldset>

      <PersonaliseFields
        product={product}
        picked={picked}
        missing={missing}
        blocked={blockedBy(product, picked)}
        problem={showProblem ? problems[0] : undefined}
        onChange={(id, value) => {
          track("CUSTOMISE", product.slug);
          setPicked((was) => ({ ...was, [id]: value }));
          if (value.trim()) setMissing((was) => was.filter((x) => x !== id));
        }}
      />

      <TryOnModal
        product={product}
        open={tryingOn}
        onClose={() => setTryingOn(false)}
        // The variant chosen on the page: the size picked (the first variant until then)
        variant={product.variants.find((v) => v.size === size) ?? product.variants[0] ?? null}
        size={finding.size && finding.available ? finding.size : size && size !== CUSTOM_SIZE ? size : null}
        onAdd={(s) => {
          setTryingOn(false);
          applyFound(s);
          add(s);
        }}
      />

      <SizeFinderModal
        product={product}
        open={finder !== null}
        start={finder ?? 1}
        onClose={() => setFinder(null)}
        onApply={applyFound}
        onMadeToMeasure={
          product.customizable
            ? () => {
                setFinder(null);
                askCustom();
              }
            : undefined
        }
      />

      {product.customizable && (
        <MadeToMeasureModal
          product={product}
          qty={qty}
          open={measuring}
          onClose={() => setMeasuring(false)}
          size={size}
          onContinue={onMeasured}
          onFitting={(fitting) => {
            saveMeasures({ by: "atelier", unit: saved?.unit ?? "cm", fit: saved?.fit ?? "Regular", cm: saved?.cm ?? {}, extra: saved?.extra, fitting });
            setSize(CUSTOM_SIZE);
          }}
          onBuy={() => {
            setMeasuring(false);
            buy(CUSTOM_SIZE);
          }}
          onAdd={() => {
            // The bag opens once this has slid away: one panel at a time holds the page still.
            afterPanel.current = () => add(CUSTOM_SIZE);
            setMeasuring(false);
          }}
          onClosed={() => {
            afterPanel.current?.();
            afterPanel.current = null;
          }}
        />
      )}

      <div className="-mt-4 flex flex-wrap items-center gap-x-8 gap-y-3">
        <span className="label-caps text-[0.68rem]">Quantity</span>
        <QtyStepper qty={qty} onChange={setQuantity} label={product.name} />
        {yours !== null && product.price !== null && yours !== product.price && (
          <p className="ml-auto text-right" role="status">
            <span className="label-caps block text-[0.6rem] text-world-muted">Your piece</span>
            <span className="text-[1.05rem] tabular-nums">{formatINR(yours * qty)}</span>
          </p>
        )}
      </div>

      <div>
        {/* Dispatch: easy to miss and important to know before buying, so it stands out */}
        <p className="flex items-start gap-3 border-y border-world-text/20 py-3.5 text-[1rem] font-medium text-world-text">
          <span aria-hidden className="mt-[0.6rem] size-1.5 shrink-0 rotate-45 bg-world-text" />
          <span>
            <span className="label-caps mr-2 text-[0.66rem] font-normal text-world-muted">Dispatch</span>
            {product.availability ? product.availability : product.madeToOrder ? `Made to order: ready in about ${product.leadTimeDays} days` : "Ready to ship"}
          </span>
        </p>
        <div className="mt-4 flex flex-col gap-3">
          <button
            type="button"
            onClick={() => withSize(buy)}
            className="label-caps min-h-14 border border-world-text bg-world-text text-world-bg transition-colors duration-500 hover:bg-transparent hover:text-world-text"
          >
            Buy now
          </button>
          <button
            type="button"
            onClick={() => withSize(add)}
            className="label-caps min-h-14 border border-world-text text-world-text transition-colors duration-500 hover:bg-world-text hover:text-world-bg"
          >
            Add to bag
          </button>
          {finding.offered && (
            <p className="text-center text-[0.84rem] text-world-muted">
              Not sure about your size?{" "}
              <button type="button" aria-haspopup="dialog" onClick={() => setFinder(1)} className="underline underline-offset-4 hover:text-world-text">
                Get a personalised recommendation in 30 seconds.
              </button>
            </p>
          )}
        </div>
      </div>

      <EarlyOrder product={product} qty={qty} />
    </div>
  );
}
