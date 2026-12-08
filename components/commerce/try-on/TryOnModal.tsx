"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import { CloseIcon } from "@/components/ui/Icons";
import type { Product, ProductVariant } from "@/lib/types";
import { useSizeProfile } from "@/lib/size-profile";
import { cmToFtIn, kgToLb } from "@/lib/size-engine";
import { track } from "@/lib/track";
import { tryOnStatus, type TryOnStatus } from "./status";

type Props = {
  product: Product;
  open: boolean;
  /** The variant chosen on the page (size, and colour where there are colours). */
  variant: ProductVariant | null;
  /** The size to add from the result: the size finder's, or the one chosen. null: ask for one. */
  size: string | null;
  onClose: () => void;
  /** Add to the bag in this size (and this variant's colour). */
  onAdd: (size: string, variant: ProductVariant | null) => void;
};

/**
 * "Try it on": the piece chosen, exactly as photographed (its variant's try-on image, or its first
 * photograph), on one of the house's models or on the shopper's own photograph, made by the try-on
 * service (/api/tryon). The result slides between before and after, zooms, downloads, and adds to the bag.
 * World: the house. Motion: the reveal of the result is the one signature.
 */
export function TryOnModal({ open, ...props }: Props) {
  if (typeof document === "undefined") return null;
  return createPortal(
    <MotionConfig reducedMotion="user">
      <AnimatePresence>{open && <Dialog key="try-on" {...props} />}</AnimatePresence>
    </MotionConfig>,
    document.body,
  );
}

type Phase = { at: "choose" } | { at: "making"; since: number } | { at: "done"; image: string; cached: boolean } | { at: "error"; message: string };
const TIPS = ["Stand straight, facing the camera, from head to toe", "Good, even light", "A plain background", "Fitted clothes, so the piece is drawn on your outline"];

function Dialog({ product, variant: chosen, size, onClose, onAdd }: Omit<Props, "open">) {
  const profile = useSizeProfile();
  const [status, setStatus] = useState<TryOnStatus | null>(null);
  const [mode, setMode] = useState<"model" | "me">("model");
  const [modelId, setModelId] = useState<string | null>(null);
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [variant, setVariant] = useState(chosen);
  const [phase, setPhase] = useState<Phase>({ at: "choose" });
  const panel = useRef<HTMLDivElement>(null);
  const leave = useRef(onClose);
  useEffect(() => {
    leave.current = onClose;
  });

  useEffect(() => {
    track("TRYON_OPENED", product.slug);
    tryOnStatus(true).then((s) => {
      setStatus(s);
      if (!s.models.length) setMode("me");
      setModelId((was) => was ?? s.models[0]?.id ?? null);
    });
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
  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.url);
  }, [photo]);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Tab" || !panel.current) return;
    const all = [...panel.current.querySelectorAll<HTMLElement>("button, input, a[href]")].filter((el) => !el.hasAttribute("disabled") && el.tabIndex >= 0 && el.checkVisibility());
    if (!all.length) return;
    const [first, last] = [all[0], all[all.length - 1]];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const model = status?.models.find((m) => m.id === modelId) ?? null;
  const before = mode === "model" ? model?.src : photo?.url;
  const garment = variant?.tryOnImage ?? product.images.front?.src;
  const colours = [...new Set(product.variants.flatMap((v) => (v.colour ? [v.colour] : [])))];
  const canMake = Boolean(status?.ready && (mode === "model" ? model : photo) && status.left > 0);

  const pick = (file: File | undefined) => {
    setPhotoError(null);
    if (!file) return;
    if (!["image/jpeg", "image/png"].includes(file.type)) return setPhotoError("Please choose a JPG or PNG photograph.");
    if (file.size > 10 * 1024 * 1024) return setPhotoError("That photograph is over 10 MB. Please choose a smaller one.");
    setPhoto({ file, url: URL.createObjectURL(file) });
  };

  const make = async (withVariant = variant) => {
    if (!canMake) return;
    setPhase({ at: "making", since: Date.now() });
    const fd = new FormData();
    fd.append("productId", product.id);
    if (withVariant) fd.append("variantId", withVariant.id);
    if (mode === "model" && model) fd.append("modelId", model.id);
    else if (photo) fd.append("photo", photo.file);
    try {
      const res = await fetch("/api/tryon", { method: "POST", body: fd });
      const body = (await res.json()) as { image?: string; cached?: boolean; error?: string; left?: number };
      if (typeof body.left === "number") setStatus((s) => (s ? { ...s, left: body.left! } : s));
      if (!res.ok || !body.image) return setPhase({ at: "error", message: body.error ?? "The try-on did not work this time. Please try again." });
      track("TRYON_GENERATED", product.slug);
      setPhase({ at: "done", image: body.image, cached: Boolean(body.cached) });
    } catch {
      setPhase({ at: "error", message: "The connection was lost. Please try again." });
    }
  };

  const otherColour = (colour: string) => {
    const next = product.variants.find((v) => v.colour === colour && v.size === variant?.size) ?? product.variants.find((v) => v.colour === colour) ?? null;
    setVariant(next);
    void make(next);
  };

  const primary = "flex min-h-13 w-full items-center justify-center rounded-[12px] bg-house-ink px-6 text-[0.95rem] font-medium text-house-ivory shadow-[0_10px_24px_-14px_rgba(10,8,7,0.6)] transition-colors duration-300 hover:bg-house-black disabled:cursor-not-allowed disabled:opacity-35";
  const tab = (on: boolean) => `min-h-10 rounded-[9px] text-[0.88rem] font-medium transition-colors ${on ? "bg-house-white shadow-sm" : "text-house-ink/60 hover:text-house-ink"}`;
  const variantLabel = [variant?.colour, variant?.size && `size ${variant.size}`].filter(Boolean).join(", ");

  return (
    <div className="fixed inset-0 z-[80]" data-lenis-prevent>
      <motion.div aria-hidden onClick={onClose} className="absolute inset-0 bg-house-black/55 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }} />
      <motion.div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="to-title"
        tabIndex={-1}
        onKeyDown={onKeyDown}
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 40 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="absolute inset-x-0 bottom-0 flex max-h-[94dvh] flex-col overflow-hidden rounded-t-[18px] bg-measure-sheet text-house-ink shadow-[0_-20px_60px_-20px_rgba(0,0,0,0.5)] outline-none md:inset-auto md:left-1/2 md:top-1/2 md:h-[min(44rem,calc(100dvh-3rem))] md:max-h-none md:w-[min(64rem,calc(100vw-3rem))] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[12px] md:shadow-[0_40px_90px_-30px_rgba(0,0,0,0.6)]"
      >
        <header className="flex shrink-0 items-center gap-3 border-b border-house-ink/10 px-5 py-3.5 md:px-7 md:py-4">
          {phase.at !== "choose" && phase.at !== "making" && (
            <button type="button" onClick={() => setPhase({ at: "choose" })} aria-label="Back to the choice" className="grid size-9 place-items-center rounded-full hover:bg-house-ink/[0.06]">
              <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M15 5l-7 7 7 7" />
              </svg>
            </button>
          )}
          <div className="min-w-0 flex-1">
            <h2 id="to-title" className="font-display text-[1.35rem] leading-tight">
              Try it on
            </h2>
            <p className="truncate text-[0.8rem] text-house-ink/60">
              {product.name}
              {variantLabel ? ` · ${variantLabel}` : ""}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-9 place-items-center rounded-full hover:bg-house-ink/[0.06]">
            <CloseIcon className="size-5" />
          </button>
        </header>

        <div className="grid min-h-0 flex-1 overflow-y-auto md:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] md:overflow-hidden">
          {/* The picture: the person chosen, the making, or the result */}
          <div className="relative min-h-[46dvh] bg-[radial-gradient(ellipse_at_50%_38%,#fffaf0_0%,#efe5d3_62%,#e4d6bf_100%)] md:min-h-0">
            {phase.at === "done" && before ? (
              <BeforeAfter before={before} after={phase.image} />
            ) : before ? (
              // eslint-disable-next-line @next/next/no-img-element -- a shopper's own photograph, or the house's model
              <img src={before} alt={mode === "model" ? `Model: ${model?.label}` : "Your photograph"} className={`absolute inset-0 size-full object-contain transition-[filter,opacity] duration-700 ${phase.at === "making" ? "opacity-60 blur-[2px]" : ""}`} />
            ) : (
              <p className="absolute inset-0 grid place-items-center px-10 text-center text-[0.9rem] text-house-ink/55">{mode === "me" ? "Your photograph appears here." : "Choose a model."}</p>
            )}
            {phase.at === "making" && <Making since={phase.since} />}
            {garment && phase.at !== "done" && (
              <figure className="absolute bottom-4 right-4 w-20 overflow-hidden rounded-[10px] border border-house-white bg-house-white shadow-[0_10px_24px_-12px_rgba(10,8,7,0.5)]">
                {/* eslint-disable-next-line @next/next/no-img-element -- the garment sent */}
                <img src={garment} alt={`The piece: ${product.name}`} className="aspect-[3/4] w-full object-cover object-top" />
                <figcaption className="px-1.5 py-1 text-center text-[0.62rem] font-medium uppercase tracking-[0.08em]">The piece</figcaption>
              </figure>
            )}
          </div>

          {/* The controls */}
          <div className="flex min-h-0 flex-col gap-5 px-5 py-5 md:overflow-y-auto md:px-7 md:py-6">
            {!status ? (
              <p className="text-[0.9rem] text-house-ink/60">One moment…</p>
            ) : !status.ready ? (
              <p className="rounded-[12px] bg-house-gold/12 px-4 py-3 text-[0.9rem] leading-relaxed">The try-on is being prepared by the house. Please come back soon.</p>
            ) : phase.at === "done" ? (
              <Result
                image={phase.image}
                cached={phase.cached}
                colours={colours}
                colour={variant?.colour}
                onColour={otherColour}
                size={size}
                onAdd={() => {
                  track("TRYON_ADDED", product.slug);
                  if (size) onAdd(size, variant);
                }}
                onAgain={() => setPhase({ at: "choose" })}
                primary={primary}
                product={product}
              />
            ) : (
              <>
                <div role="tablist" aria-label="Who wears it" className="grid grid-cols-2 gap-1 rounded-[12px] bg-house-ink/[0.05] p-1">
                  <button type="button" role="tab" aria-selected={mode === "model"} onClick={() => setMode("model")} disabled={!status.models.length || phase.at === "making"} className={`${tab(mode === "model")} disabled:opacity-40`}>
                    See it on a model
                  </button>
                  <button type="button" role="tab" aria-selected={mode === "me"} onClick={() => setMode("me")} disabled={phase.at === "making"} className={tab(mode === "me")}>
                    See it on me
                  </button>
                </div>

                {mode === "model" ? (
                  <div role="radiogroup" aria-label="Models" className="grid grid-cols-3 gap-2.5">
                    {status.models.map((m) => (
                      <button key={m.id} type="button" role="radio" aria-checked={modelId === m.id} onClick={() => setModelId(m.id)} disabled={phase.at === "making"} className={`overflow-hidden rounded-[12px] border bg-house-white text-left transition-[border-color,box-shadow] ${modelId === m.id ? "border-house-ink shadow-[0_0_0_1px_var(--house-ink)]" : "border-house-ink/15 hover:border-house-ink/45"}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element -- the house's model */}
                        <img src={m.src} alt="" className="aspect-[3/4] w-full object-cover object-top" />
                        <span className="block px-2 py-1.5 text-[0.72rem] leading-snug">{m.label}</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    <label
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        pick(e.dataTransfer.files[0]);
                      }}
                      className="flex cursor-pointer flex-col items-center gap-1.5 rounded-[12px] border border-dashed border-house-ink/30 bg-house-white px-4 py-5 text-center transition-colors hover:border-house-ink/60 focus-within:border-house-ink"
                    >
                      <input type="file" accept="image/jpeg,image/png" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} disabled={phase.at === "making"} />
                      <span className="text-[0.92rem] font-medium">{photo ? "Choose another photograph" : "Upload a full-length photograph"}</span>
                      <span className="text-[0.78rem] text-house-ink/55">JPG or PNG, up to 10 MB · or drop it here</span>
                    </label>
                    {photoError && (
                      <p role="alert" className="text-[0.84rem] text-house-oxblood">
                        {photoError}
                      </p>
                    )}
                    <ul className="grid gap-1 text-[0.8rem] text-house-ink/70 sm:grid-cols-2">
                      {TIPS.map((t) => (
                        <li key={t} className="flex gap-2">
                          <span aria-hidden className="mt-[0.45rem] size-1 shrink-0 rotate-45 bg-house-gold-deep" />
                          {t}
                        </li>
                      ))}
                    </ul>
                    <p className="flex gap-2 text-[0.76rem] leading-relaxed text-house-ink/55">
                      <svg aria-hidden viewBox="0 0 24 24" className="mt-0.5 size-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6">
                        <rect x="5" y="11" width="14" height="9" rx="2" />
                        <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                      </svg>
                      Your photograph is used only to make this picture. The picture is deleted after 24 hours, and neither is used for anything else.
                    </p>
                  </div>
                )}

                {profile && (
                  <p className="rounded-[10px] bg-house-white px-3.5 py-2.5 text-[0.8rem] leading-relaxed text-house-ink/70">
                    From your size finder: {profile.units.height === "cm" ? `${profile.heightCm} cm` : cmToFtIn(profile.heightCm)} · {profile.units.weight === "kg" ? `${profile.weightKg} kg` : `${kgToLb(profile.weightKg)} lb`} · {profile.fit} fit
                    {size ? `. We will add it in size ${size}.` : "."}
                  </p>
                )}

                {phase.at === "error" && (
                  <p role="alert" className="rounded-[12px] bg-house-oxblood/[0.07] px-4 py-3 text-[0.86rem] leading-relaxed text-house-oxblood">
                    {phase.message}
                  </p>
                )}

                <div className="mt-auto flex flex-col gap-2">
                  <button type="button" onClick={() => make()} disabled={!canMake || phase.at === "making"} className={primary}>
                    {phase.at === "making" ? "Dressing you up…" : "Generate"}
                  </button>
                  <p className="text-center text-[0.74rem] text-house-ink/50">
                    {status.left > 0 ? `${status.left} of ${status.limit} try-ons left today` : "You have used today’s try-ons. Please come back tomorrow."}
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}

/** "Dressing you up… ~15 sec", with a line that fills in that time and waits at the end. */
function Making({ since }: { since: number }) {
  const [now, setNow] = useState(since);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  const s = (now - since) / 1000;
  const pct = Math.min(94, (1 - Math.exp(-s / 9)) * 100);
  return (
    <div role="status" className="absolute inset-0 grid place-items-center">
      <div className="w-56 text-center">
        <p className="font-display text-[1.4rem]">Dressing you up…</p>
        <p className="mt-1 text-[0.8rem] text-house-ink/60">{s < 25 ? "About 15 seconds" : "Nearly there"}</p>
        <span className="mt-4 block h-px w-full overflow-hidden bg-house-ink/15">
          <span className="block h-full bg-house-gold-deep transition-[width] duration-300" style={{ width: `${pct}%` }} />
        </span>
      </div>
    </div>
  );
}

/** Before and after: drag the line (or use the arrow keys) to see the photograph and the try-on. Zoom on a tap. */
function BeforeAfter({ before, after }: { before: string; after: string }) {
  const [at, setAt] = useState(100);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    // The result arrives by wiping across the photograph, once
    const t = setTimeout(() => setAt(50), 400);
    return () => clearTimeout(t);
  }, []);
  const box = useRef<HTMLDivElement>(null);
  const where = (e: { clientX: number; clientY: number }) => {
    const r = box.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 };
  };
  const layer = { transformOrigin: zoom ? `${zoom.x}% ${zoom.y}%` : "50% 50%", transform: zoom ? "scale(2.2)" : "none" };
  return (
    <div className="absolute inset-0 flex flex-col">
      <div
        ref={box}
        className={`relative flex-1 overflow-hidden ${zoom ? "cursor-zoom-out" : "cursor-zoom-in"}`}
        onClick={(e) => setZoom(zoom ? null : where(e))}
        onPointerMove={(e) => zoom && setZoom(where(e))}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- the photograph */}
        <img src={before} alt="Before" className="absolute inset-0 size-full object-contain transition-transform duration-300" style={layer} />
        {/* eslint-disable-next-line @next/next/no-img-element -- the try-on */}
        <img src={after} alt="After: wearing the piece" className="absolute inset-0 size-full object-contain transition-[clip-path,transform] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]" style={{ ...layer, clipPath: `inset(0 0 0 ${100 - at}%)` }} />
        {!zoom && (
          <span aria-hidden className="pointer-events-none absolute inset-y-0 w-px bg-house-white shadow-[0_0_0_1px_rgba(10,8,7,0.15)] transition-[left] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]" style={{ left: `${100 - at}%` }}>
            <span className="absolute left-1/2 top-1/2 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-house-white text-[0.7rem] shadow-md">⟷</span>
          </span>
        )}
        <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-house-white/85 px-2.5 py-1 text-[0.7rem] font-medium">Before</span>
        <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-house-ink px-2.5 py-1 text-[0.7rem] font-medium text-house-ivory">After</span>
      </div>
      <label className="flex shrink-0 items-center gap-3 px-4 py-2.5">
        <span className="sr-only">Before and after</span>
        <input type="range" min={0} max={100} value={at} onChange={(e) => setAt(Number(e.target.value))} aria-valuetext={`${at}% of the try-on shown`} className="size-finder-range flex-1" style={{ "--fill": `${at}%` } as React.CSSProperties} />
      </label>
    </div>
  );
}

function Result({
  image,
  cached,
  colours,
  colour,
  onColour,
  size,
  onAdd,
  onAgain,
  primary,
  product,
}: {
  image: string;
  cached: boolean;
  colours: string[];
  colour?: string;
  onColour: (c: string) => void;
  size: string | null;
  onAdd: () => void;
  onAgain: () => void;
  primary: string;
  product: Product;
}) {
  return (
    <>
      <div>
        <p className="text-[1.05rem] font-medium">Your try-on</p>
        <p className="mt-1 text-[0.84rem] leading-relaxed text-house-ink/65">Drag the line to compare. Tap the picture to look closer.{cached ? " (Shown again from before: no try-on used.)" : ""}</p>
      </div>
      {colours.length > 1 && (
        <div>
          <p className="label-caps mb-2 text-[0.62rem] text-house-ink/60">Try another colour</p>
          <div className="flex flex-wrap gap-2">
            {colours.map((c) => (
              <button key={c} type="button" aria-pressed={c === colour} onClick={() => c !== colour && onColour(c)} className={`min-h-9 rounded-full border px-3.5 text-[0.82rem] transition-colors ${c === colour ? "border-house-ink bg-house-ink text-house-ivory" : "border-house-ink/20 bg-house-white hover:border-house-ink/50"}`}>
                {c}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="mt-auto flex flex-col gap-2.5">
        {product.price === null ? null : size ? (
          <button type="button" onClick={onAdd} className={primary}>
            Add to bag in size {size}
          </button>
        ) : (
          <p className="text-center text-[0.84rem] text-house-ink/65">Choose your size on the page, or use “Find my ideal size”, to add it to your bag.</p>
        )}
        <div className="flex gap-2.5">
          <a href={image} download="aksheon-try-on.jpg" className="flex min-h-11 flex-1 items-center justify-center rounded-[12px] border border-house-ink/20 bg-house-white text-[0.88rem] font-medium hover:border-house-ink/50">
            Download
          </a>
          <button type="button" onClick={onAgain} className="flex min-h-11 flex-1 items-center justify-center rounded-[12px] border border-house-ink/20 bg-house-white text-[0.88rem] font-medium hover:border-house-ink/50">
            Try another photo
          </button>
        </div>
        <p className="text-center text-[0.74rem] text-house-ink/50">AI preview. Actual fit may vary slightly.</p>
      </div>
    </>
  );
}
