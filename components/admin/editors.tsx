"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { markdownToHtml } from "@/lib/markdown";
import { OPTION_TEMPLATES, optionId, type PersonaliseOption } from "@/lib/personalise";
import { uploadImages } from "@/app/admin/upload-action";
import { Field, inputClass } from "./forms";
import { ArrowDownIcon, ArrowUpIcon, ChevronLeftIcon, ChevronRightIcon, CloseIcon, DragIcon, ImageIcon, PlusIcon, SearchIcon, StarIcon, TrashIcon, UploadIcon } from "./icons";
import { toast } from "./toast";
import { buttonClass } from "./ui";

// The admin's richer inputs. Each keeps its value in a hidden field (JSON where it is a list), so it
// travels with the form like any other.

// ── Rich text (Markdown, with a toolbar and a preview) ──────────────────────

export function RichText({ label, name, defaultValue = "", rows = 8, hint }: { label: string; name: string; defaultValue?: string; rows?: number; hint?: string }) {
  const [value, setValue] = useState(defaultValue);
  const [preview, setPreview] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const html = useMemo(() => (preview ? markdownToHtml(value) : ""), [preview, value]);

  const wrap = (before: string, after = before, placeholder = "text") => {
    const el = area.current;
    if (!el) return;
    const { selectionStart: a, selectionEnd: b } = el;
    const chosen = value.slice(a, b) || placeholder;
    const next = value.slice(0, a) + before + chosen + after + value.slice(b);
    setValue(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(a + before.length, a + before.length + chosen.length);
    });
  };
  const line = (prefix: string) => {
    const el = area.current;
    if (!el) return;
    const start = value.lastIndexOf("\n", el.selectionStart - 1) + 1;
    setValue(value.slice(0, start) + prefix + value.slice(start));
    requestAnimationFrame(() => el.focus());
  };
  const tool = "flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-[0.84rem] text-world-text hover:bg-world-text/8";

  return (
    <Field label={label} name={name} hint={hint ?? "Markdown: **bold**, *italic*, # heading, - list, [link](/path)."}>
      <div className="overflow-hidden rounded-[10px] border border-world-text/[0.14] bg-house-white focus-within:border-house-gold-deep">
        <div className="flex flex-wrap items-center gap-0.5 border-b border-world-text/10 px-1.5 py-1" role="toolbar" aria-label="Formatting">
          <button type="button" className={`${tool} font-bold`} onClick={() => wrap("**")} aria-label="Bold" disabled={preview}>
            B
          </button>
          <button type="button" className={`${tool} italic`} onClick={() => wrap("*")} aria-label="Italic" disabled={preview}>
            I
          </button>
          <button type="button" className={tool} onClick={() => line("## ")} aria-label="Heading" disabled={preview}>
            H
          </button>
          <button type="button" className={tool} onClick={() => line("- ")} aria-label="List" disabled={preview}>
            • List
          </button>
          <button type="button" className={tool} onClick={() => wrap("[", "](/)", "link text")} aria-label="Link" disabled={preview}>
            Link
          </button>
          <button type="button" className={`${tool} ml-auto`} onClick={() => setPreview(!preview)} aria-pressed={preview}>
            {preview ? "Edit" : "Preview"}
          </button>
        </div>
        {preview ? (
          <div className="admin-prose min-h-40 px-4 py-3 text-[0.94rem] leading-relaxed" dangerouslySetInnerHTML={{ __html: html || "<p><em>Nothing written yet.</em></p>" }} />
        ) : null}
        <textarea id={`f-${name}`} ref={area} name={name} rows={rows} value={value} onChange={(e) => setValue(e.target.value)} className={`block w-full resize-y bg-transparent px-4 py-3 text-[0.94rem] leading-relaxed text-world-text outline-none ${preview ? "hidden" : ""}`} />
      </div>
    </Field>
  );
}

// ── Images: drop, paste or choose; reorder; make the cover; preview; describe ─

export type Img = { src: string; alt?: string };

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const MAX_MB = 12;

/**
 * Photographs for a piece (or one image, single). Drop files anywhere on it, paste one (Ctrl+V), or
 * choose several: each uploads on its own and shows at once. Drag to reorder; the first is the cover.
 * Each has a description (alt text), which `suggestAlt` (the title) can fill where empty.
 */
export function ImagesEditor({
  name,
  label = "Photographs",
  defaultValue = [],
  single,
  onChange,
  suggestAlt,
  describe = true,
}: {
  name: string;
  label?: string;
  defaultValue?: Img[];
  single?: boolean;
  onChange?: (images: Img[]) => void;
  suggestAlt?: string;
  /** false: no description field under each photograph (they are written from the title when saved) */
  describe?: boolean;
}) {
  const [images, setImages] = useState<Img[]>(defaultValue);
  const [pending, setPending] = useState<{ key: string; url: string; name: string }[]>([]);
  const [dragging, setDragging] = useState<number | null>(null);
  const [over, setOver] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);
  const [linking, setLinking] = useState(false);
  const [link, setLink] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const id = useId();
  const reported = useRef(JSON.stringify(defaultValue));

  // Tell the form (its preview and checklist) whenever the photographs really change.
  useEffect(() => {
    const now = JSON.stringify(images);
    if (now === reported.current) return;
    reported.current = now;
    onChange?.(images);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the images matter
  }, [images]);

  const upload = async (list: File[]) => {
    const ok = list.filter((f) => IMAGE_TYPES.includes(f.type) && f.size <= MAX_MB * 1024 * 1024);
    const refused = list.length - ok.length;
    if (refused) toast(`${refused} ${refused === 1 ? "file was" : "files were"} left out: use JPEG, PNG, WebP or AVIF, up to ${MAX_MB} MB.`, false);
    const chosen = single ? ok.slice(0, 1) : ok.slice(0, 20);
    if (!chosen.length) return;
    const tiles = chosen.map((f, i) => ({ key: `${Date.now()}-${i}-${f.name}`, url: URL.createObjectURL(f), name: f.name }));
    setPending((was) => [...was, ...tiles]);
    let added = 0;
    await Promise.all(
      chosen.map(async (f, i) => {
        const fd = new FormData();
        fd.append("files", f);
        try {
          const r = await uploadImages(fd);
          if (r.ok) {
            const src = (r.data as string[])[0];
            added++;
            setImages((was) => (single ? [{ src, alt: "" }] : [...was, { src, alt: "" }]));
          } else toast(`${f.name}: ${r.message}`, false);
        } catch {
          toast(`${f.name} could not be uploaded.`, false);
        } finally {
          URL.revokeObjectURL(tiles[i].url);
          setPending((was) => was.filter((t) => t.key !== tiles[i].key));
        }
      }),
    );
    if (added) toast(added === 1 ? "Photograph added." : `${added} photographs added.`);
    if (file.current) file.current.value = "";
  };

  // Paste a photograph from the clipboard (a screenshot, or one copied from a folder).
  useEffect(() => {
    if (single) return;
    const paste = (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.files ?? []).filter((f) => f.type.startsWith("image/"));
      if (!files.length) return;
      e.preventDefault();
      void upload(files);
    };
    document.addEventListener("paste", paste);
    return () => document.removeEventListener("paste", paste);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- upload reads only setters
  }, [single]);

  const move = (from: number, to: number) =>
    setImages((was) => {
      if (to < 0 || to >= was.length) return was;
      const next = [...was];
      const [x] = next.splice(from, 1);
      next.splice(to, 0, x);
      return next;
    });
  const describeAll = () =>
    setImages((was) => was.map((x, i) => (x.alt?.trim() ? x : { ...x, alt: i === 0 ? `${suggestAlt}, front view` : `${suggestAlt}, view ${i + 1}` })));
  const addLink = () => {
    const src = link.trim();
    if (!/^\/[^\s]+\.(jpe?g|png|webp|avif)$/i.test(src)) {
      toast("Use an address on this site, e.g. /assets/products/piece-1.jpg", false);
      return;
    }
    setImages((was) => (single ? [{ src, alt: "" }] : [...was, { src, alt: "" }]));
    setLink("");
    setLinking(false);
  };

  const hasFiles = (e: React.DragEvent) => Array.from(e.dataTransfer.types).includes("Files");
  const missingAlt = images.filter((x) => !x.alt?.trim()).length;
  const tileBtn = "flex size-7 items-center justify-center rounded-lg bg-house-white/90 text-world-text shadow-sm backdrop-blur transition-colors hover:bg-house-white";

  return (
    <div
      className="relative"
      onDragEnter={(e) => hasFiles(e) && setOver(true)}
      onDragOver={(e) => {
        if (hasFiles(e)) {
          e.preventDefault();
          setOver(true);
        }
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(false)}
      onDrop={(e) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        setOver(false);
        void upload(Array.from(e.dataTransfer.files));
      }}
    >
      {label && <p className="mb-1.5 text-[0.8rem] font-medium text-world-text/80">{label}</p>}
      {/* A single image travels as its address; a list as JSON */}
      <input type="hidden" name={name} value={single ? (images[0]?.src ?? "") : JSON.stringify(images)} />

      {!single && images.length === 0 && pending.length === 0 ? (
        // Nothing yet: one wide, inviting drop zone.
        <label htmlFor={id} className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-[12px] border border-dashed border-world-text/20 bg-(--admin-canvas)/50 px-6 py-12 text-center transition-colors hover:border-house-gold-deep hover:bg-house-gold/[0.05]">
          <span className="flex size-12 items-center justify-center rounded-xl bg-house-gold/12 text-[1.4rem] text-house-gold-deep">
            <UploadIcon />
          </span>
          <span className="text-[0.95rem] font-medium text-world-text">Drop photographs here, or click to choose</span>
          <span className="max-w-sm text-[0.8rem] leading-relaxed text-world-muted">Several at once. You can also paste one (Ctrl+V). JPEG, PNG, WebP or AVIF, up to {MAX_MB} MB; best at 3:4, front, back and detail.</span>
        </label>
      ) : (
        <ul className={`grid gap-3 ${single ? "grid-cols-1 sm:max-w-xs" : "grid-cols-2 sm:grid-cols-4"}`}>
          {images.map((img, i) => {
            const cover = i === 0 && !single && images.length > 1;
            return (
              <li
                key={`${img.src}-${i}`}
                draggable={!single}
                onDragStart={() => setDragging(i)}
                onDragOver={(e) => dragging !== null && e.preventDefault()}
                onDrop={(e) => {
                  if (dragging === null) return;
                  e.preventDefault();
                  e.stopPropagation();
                  move(dragging, i);
                  setDragging(null);
                }}
                onDragEnd={() => setDragging(null)}
                className={`group relative flex flex-col overflow-hidden rounded-[12px] border bg-house-white transition-[opacity,border-color] ${cover ? "col-span-2 row-span-2" : ""} ${dragging === i ? "border-house-gold-deep opacity-50" : "border-(--admin-line)"}`}
              >
                <button type="button" onClick={() => setViewing(i)} className="relative block min-h-0 flex-1 cursor-zoom-in bg-(--admin-canvas)" aria-label={`View photograph ${i + 1} larger`}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- previews of any upload */}
                  <img src={img.src} alt={img.alt ?? ""} className={single ? "aspect-[4/3] w-full object-contain p-3" : `w-full object-cover object-top ${cover ? "aspect-[3/4] h-full" : "aspect-[3/4]"}`} />
                </button>
                {i === 0 && !single && <span className="absolute left-2 top-2 rounded-md bg-house-ink/80 px-2 py-1 text-[0.68rem] font-medium text-house-ivory backdrop-blur">Cover</span>}
                <div className="absolute right-2 top-2 flex gap-1 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                  {!single && i > 0 && (
                    <button type="button" onClick={() => move(i, 0)} title="Make the cover" aria-label={`Make photograph ${i + 1} the cover`} className={tileBtn}>
                      <StarIcon className="text-[0.8rem]" />
                    </button>
                  )}
                  {!single && (
                    <span title="Drag to reorder" className={`${tileBtn} hidden cursor-grab sm:flex`}>
                      <DragIcon />
                    </span>
                  )}
                  <button type="button" onClick={() => setImages((was) => was.filter((_, j) => j !== i))} aria-label={`Remove photograph ${i + 1}`} className={`${tileBtn} text-house-oxblood`}>
                    <TrashIcon className="text-[0.85rem]" />
                  </button>
                </div>
                {describe && <div className="flex items-center gap-1 border-t border-(--admin-line) p-1.5">
                  <input
                    value={img.alt ?? ""}
                    onChange={(e) => setImages((was) => was.map((x, j) => (j === i ? { ...x, alt: e.target.value } : x)))}
                    placeholder="Describe it (alt text)"
                    aria-label={`Description of photograph ${i + 1}`}
                    className={`min-w-0 flex-1 rounded-md bg-transparent px-1.5 py-1 text-[0.78rem] outline-none placeholder:text-world-muted/70 focus:bg-(--admin-canvas)/60 ${img.alt?.trim() ? "" : "placeholder:text-house-gold-deep/80"}`}
                  />
                  {!single && (
                    <>
                      <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label="Move earlier" className="flex size-6 items-center justify-center rounded text-world-muted hover:text-world-text disabled:opacity-30">
                        <ArrowUpIcon className="-rotate-90 text-[0.8rem]" />
                      </button>
                      <button type="button" onClick={() => move(i, i + 1)} disabled={i === images.length - 1} aria-label="Move later" className="flex size-6 items-center justify-center rounded text-world-muted hover:text-world-text disabled:opacity-30">
                        <ArrowDownIcon className="-rotate-90 text-[0.8rem]" />
                      </button>
                    </>
                  )}
                </div>}
              </li>
            );
          })}
          {pending.map((t) => (
            <li key={t.key} className="relative overflow-hidden rounded-[12px] border border-(--admin-line) bg-house-white" aria-label={`Uploading ${t.name}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- the file on its way */}
              <img src={t.url} alt="" className="aspect-[3/4] w-full object-cover object-top opacity-45" />
              <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-[0.75rem] font-medium text-world-text">
                <span className="size-6 animate-spin rounded-full border-2 border-house-gold-deep border-t-transparent" />
                Uploading
              </span>
            </li>
          ))}
          {(!single || images.length + pending.length === 0) && (
            <li>
              <label
                htmlFor={id}
                className={`flex ${single ? "aspect-[4/3]" : "aspect-[3/4]"} cursor-pointer flex-col items-center justify-center gap-2 rounded-[12px] border border-dashed border-world-text/20 bg-(--admin-canvas)/40 text-center text-[0.8rem] text-world-muted transition-colors hover:border-house-gold-deep hover:text-world-text`}
              >
                {images.length ? <PlusIcon className="text-[1.3rem]" /> : <ImageIcon className="text-[1.5rem]" />}
                <span className="font-medium">{single ? "Add an image" : "Add more"}</span>
                <span className="text-[0.72rem]">or drop them here</span>
              </label>
            </li>
          )}
        </ul>
      )}
      <input ref={file} id={id} type="file" accept={IMAGE_TYPES.join(",")} multiple={!single} className="sr-only" onChange={(e) => void upload(Array.from(e.target.files ?? []))} />

      {!single && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[0.78rem] text-world-muted">
          {images.length > 0 && (
            <span>
              {images.length} {images.length === 1 ? "photograph" : "photographs"}
              {images.length > 1 ? " · drag to reorder, the first is the cover" : ""}
            </span>
          )}
          {describe && suggestAlt && missingAlt > 0 && (
            <button type="button" onClick={describeAll} className="font-medium text-house-gold-deep underline-offset-4 hover:underline">
              Describe {missingAlt === 1 ? "the 1 without a description" : `the ${missingAlt} without descriptions`}
            </button>
          )}
          {linking ? (
            <span className="flex items-center gap-1.5">
              <input
                autoFocus
                value={link}
                onChange={(e) => setLink(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addLink();
                  }
                  if (e.key === "Escape") setLinking(false);
                }}
                placeholder="/assets/products/…"
                aria-label="Address of an image on this site"
                className="min-h-8 w-56 rounded-lg border border-world-text/[0.14] bg-house-white px-2.5 text-[0.8rem] text-world-text outline-none focus:border-house-gold-deep"
              />
              <button type="button" onClick={addLink} className={buttonClass("outline", true)}>
                Add
              </button>
            </span>
          ) : (
            <button type="button" onClick={() => setLinking(true)} className="ml-auto underline-offset-4 hover:text-world-text hover:underline">
              Add from an address on the site
            </button>
          )}
        </div>
      )}

      {over && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-[12px] border-2 border-dashed border-house-gold-deep bg-house-ivory/90 text-[0.95rem] font-medium text-house-gold-deep">
          Drop to add {single ? "the image" : "the photographs"}
        </div>
      )}

      <Lightbox images={images} index={viewing} onIndex={setViewing} />
    </div>
  );
}

/** A photograph seen large, with the others a step away (arrows, or the keyboard). */
function Lightbox({ images, index, onIndex }: { images: Img[]; index: number | null; onIndex: (i: number | null) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (index !== null && !d.open) d.showModal();
    if (index === null && d.open) d.close();
  }, [index]);
  const img = index !== null ? images[index] : undefined;
  const step = (by: number) => index !== null && images.length && onIndex((index + by + images.length) % images.length);
  const nav = "flex size-11 items-center justify-center rounded-full bg-house-white/10 text-house-ivory transition-colors hover:bg-house-white/20";
  return (
    <dialog
      ref={ref}
      aria-label="Photograph"
      onClose={() => onIndex(null)}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") step(1);
        if (e.key === "ArrowLeft") step(-1);
      }}
      onClick={(e) => e.target === ref.current && onIndex(null)}
      className="m-0 h-svh max-h-none w-screen max-w-none bg-house-black/92 p-0 text-house-ivory backdrop:bg-transparent"
    >
      {img && (
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between px-5 py-4 text-[0.84rem]">
            <span className="text-house-champagne/70">
              {index! + 1} of {images.length}
              {index === 0 && images.length > 1 ? " · cover" : ""}
            </span>
            <button type="button" onClick={() => onIndex(null)} aria-label="Close" className={nav}>
              <CloseIcon />
            </button>
          </div>
          <div className="flex min-h-0 flex-1 items-center gap-3 px-3 pb-3 sm:px-6">
            {images.length > 1 && (
              <button type="button" onClick={() => step(-1)} aria-label="Previous photograph" className={nav}>
                <ChevronLeftIcon />
              </button>
            )}
            {/* eslint-disable-next-line @next/next/no-img-element -- a preview at full size */}
            <img src={img.src} alt={img.alt ?? ""} className="mx-auto max-h-full min-w-0 flex-1 object-contain" />
            {images.length > 1 && (
              <button type="button" onClick={() => step(1)} aria-label="Next photograph" className={nav}>
                <ChevronRightIcon />
              </button>
            )}
          </div>
          <p className="px-5 pb-5 text-center text-[0.84rem] text-house-champagne/70">{img.alt?.trim() || "No description yet."}</p>
        </div>
      )}
    </dialog>
  );
}

/** One image chosen by uploading (a category banner, a content image): sent as its address. */
export function ImageField({ name, label, defaultValue }: { name: string; label: string; defaultValue?: string | null }) {
  return <ImagesEditor name={name} label={label} defaultValue={defaultValue ? [{ src: defaultValue }] : []} single />;
}

// ── Highlights: a short title and a sentence each, in order ─────────────────

/** Sent as lines of "Title: what it means", as the product's saving reads them. */
export function HighlightsEditor({ name, label, defaultValue, onChange }: { name: string; label: string; defaultValue: string; onChange?: (count: number) => void }) {
  const parse = (text: string) =>
    text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        const at = l.indexOf(":");
        return at > 0 ? { title: l.slice(0, at).trim(), body: l.slice(at + 1).trim() } : { title: l, body: "" };
      });
  const [rows, setRows] = useState(() => parse(defaultValue));
  const set = (next: { title: string; body: string }[]) => {
    setRows(next);
    onChange?.(next.filter((r) => r.title.trim()).length);
  };
  const value = rows
    .filter((r) => r.title.trim() || r.body.trim())
    .map((r) => (r.body.trim() ? `${r.title.trim().replace(/:/g, " ")}: ${r.body.trim()}` : r.title.trim()))
    .join("\n");
  const cell = "min-h-10 w-full rounded-[10px] border border-world-text/[0.14] bg-house-white px-3 text-[0.88rem] outline-none transition-colors hover:border-world-text/25 focus:border-house-gold-deep";

  return (
    <div>
      <p className="mb-1.5 text-[0.8rem] font-medium text-world-text/80">{label}</p>
      <input type="hidden" name={name} value={value} />
      {rows.length > 0 && (
        <ol className="flex flex-col gap-2">
          {rows.map((r, i) => (
            <li key={i} className="grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-start gap-2 sm:grid-cols-[1.5rem_minmax(0,0.8fr)_minmax(0,1.6fr)_auto]">
              <span className="pt-2.5 text-center font-display text-[1rem] text-house-gold-deep tabular-nums">{i + 1}</span>
              <input aria-label={`Highlight ${i + 1}, title`} value={r.title} onChange={(e) => set(rows.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} placeholder="e.g. Artisan crafted" className={cell} />
              <input aria-label={`Highlight ${i + 1}, what it means`} value={r.body} onChange={(e) => set(rows.map((x, j) => (j === i ? { ...x, body: e.target.value } : x)))} placeholder="e.g. Hand-painted leaf motifs" className={`${cell} col-start-2 sm:col-start-auto`} />
              <span className="row-start-1 flex gap-0.5 pt-1 sm:row-start-auto">
                <button type="button" onClick={() => i > 0 && set(rows.map((x, j) => (j === i - 1 ? rows[i] : j === i ? rows[i - 1] : x)))} disabled={i === 0} aria-label="Move up" className="flex size-8 items-center justify-center rounded-lg text-world-muted hover:bg-world-text/[0.05] hover:text-world-text disabled:opacity-30">
                  <ArrowUpIcon className="text-[0.8rem]" />
                </button>
                <button type="button" onClick={() => set(rows.filter((_, j) => j !== i))} aria-label={`Remove highlight ${i + 1}`} className="flex size-8 items-center justify-center rounded-lg text-world-muted hover:bg-house-oxblood/[0.06] hover:text-house-oxblood">
                  <TrashIcon className="text-[0.85rem]" />
                </button>
              </span>
            </li>
          ))}
        </ol>
      )}
      <button type="button" onClick={() => set([...rows, { title: "", body: "" }])} disabled={rows.length >= 8} className={`${buttonClass("outline", true)} ${rows.length ? "mt-3" : ""}`}>
        <PlusIcon /> Add a highlight
      </button>
      <p className="mt-2 text-[0.78rem] text-world-muted">What sets the piece apart: a short title and a sentence each, shown on the product page.</p>
    </div>
  );
}

// ── Variants: size, colour, material, each with its own price, stock and SKU ─

export type VariantRow = { id?: string; size: string; color: string; material: string; sku: string; price: string; stock: string; tryOnImage?: string };
const blank: VariantRow = { size: "", color: "", material: "", sku: "", price: "", stock: "0" };

/** A variant's own garment photograph for the virtual try-on: a small square to upload into, or to clear. */
function GarmentImage({ value, onChange, label }: { value?: string; onChange: (src: string | undefined) => void; label: string }) {
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const upload = async (file: File) => {
    setBusy(true);
    const fd = new FormData();
    fd.append("files", file);
    const r = await uploadImages(fd);
    setBusy(false);
    if (r.ok && Array.isArray(r.data) && typeof r.data[0] === "string") onChange(r.data[0]);
    else toast(r.message, false);
  };
  return (
    <span className="flex items-center gap-1.5">
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
      <button
        type="button"
        onClick={() => input.current?.click()}
        aria-label={value ? `Change the try-on image for ${label}` : `Add a try-on image for ${label}`}
        className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg border border-dashed border-world-text/25 bg-house-white/70 text-world-muted hover:border-world-text/50"
      >
        {busy ? (
          <span className="size-3 animate-spin rounded-full border-2 border-world-text/20 border-t-world-text" />
        ) : value ? (
          // eslint-disable-next-line @next/next/no-img-element -- a thumbnail
          <img src={value} alt="" className="size-full object-contain" />
        ) : (
          <PlusIcon />
        )}
      </button>
      {value && (
        <button type="button" onClick={() => onChange(undefined)} aria-label={`Remove the try-on image for ${label}`} className="text-[0.74rem] text-world-muted hover:text-house-oxblood">
          Clear
        </button>
      )}
    </span>
  );
}

export function VariantsEditor({ name, defaultValue, tryOn = false }: { name: string; defaultValue: VariantRow[]; /** Show each variant's try-on garment image */ tryOn?: boolean }) {
  const [rows, setRows] = useState<VariantRow[]>(defaultValue.length ? defaultValue : [{ ...blank, size: "One size" }]);
  const set = (i: number, k: keyof VariantRow, v: string) => setRows((was) => was.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const cell = "min-h-10 w-full rounded-lg border border-world-text/12 bg-house-white/70 px-2.5 text-[0.88rem] outline-none focus:border-world-text";
  const sizes = ["XS", "S", "M", "L", "XL", "XXL"];
  // Most pieces need only a size and its stock; colour, material, a price of its own and SKU on request
  const [full, setFull] = useState(() => defaultValue.some((r) => r.color || r.material || r.sku || r.price));
  const cols = [...(full ? ["Size", "Colour", "Material", "SKU", "Price (₹)", "Stock"] : ["Size", "Stock"]), ...(tryOn ? ["Try-on image"] : []), ""];

  return (
    <div>
      <input type="hidden" name={name} value={JSON.stringify(rows)} />
      <div className="overflow-x-auto">
        <table className={`w-full text-left text-[0.86rem] ${full ? "min-w-[40rem]" : "max-w-md"}`}>
          <thead>
            <tr className="text-[0.7rem] font-medium uppercase tracking-[0.1em] text-world-muted">
              {cols.map((h) => (
                <th key={h} className="px-1 pb-2 font-normal">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id ?? `new-${i}`}>
                <td className="w-24 p-1"><input aria-label="Size" value={r.size} onChange={(e) => set(i, "size", e.target.value)} className={cell} /></td>
                {full && (
                  <>
                    <td className="p-1"><input aria-label="Colour" value={r.color} onChange={(e) => set(i, "color", e.target.value)} className={cell} /></td>
                    <td className="p-1"><input aria-label="Material" value={r.material} onChange={(e) => set(i, "material", e.target.value)} className={cell} /></td>
                    <td className="p-1"><input aria-label="SKU" value={r.sku} onChange={(e) => set(i, "sku", e.target.value)} className={cell} /></td>
                    <td className="w-28 p-1"><input aria-label="Price" inputMode="numeric" placeholder="Same" value={r.price} onChange={(e) => set(i, "price", e.target.value)} className={cell} /></td>
                  </>
                )}
                <td className="w-20 p-1"><input aria-label="Stock" inputMode="numeric" value={r.stock} onChange={(e) => set(i, "stock", e.target.value)} className={cell} /></td>
                {tryOn && (
                  <td className="p-1">
                    <GarmentImage value={r.tryOnImage} label={[r.size, r.color].filter(Boolean).join(" ") || `variant ${i + 1}`} onChange={(src) => setRows((was) => was.map((x, j) => (j === i ? { ...x, tryOnImage: src } : x)))} />
                  </td>
                )}
                <td className="w-10 p-1 text-right">
                  <button type="button" onClick={() => setRows((was) => was.filter((_, j) => j !== i))} disabled={rows.length === 1} aria-label="Remove this variant" className="flex size-9 items-center justify-center rounded-full text-world-muted hover:text-house-oxblood disabled:opacity-30">
                    <TrashIcon />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => setRows((was) => [...was, { ...blank }])} className={buttonClass("outline", true)}>
          <PlusIcon /> Add variant
        </button>
        <button
          type="button"
          onClick={() => setRows((was) => [...was.filter((r) => r.size && r.size !== "One size"), ...sizes.filter((s) => !was.some((r) => r.size === s)).map((s) => ({ ...blank, size: s }))])}
          className={buttonClass("ghost", true)}
        >
          Add sizes XS–XXL
        </button>
        <button type="button" onClick={() => setFull(!full)} className={`${buttonClass("ghost", true)} ml-auto`}>
          {full ? "Fewer columns" : "Colour, material, price or SKU per size"}
        </button>
      </div>
      <p className="mt-2 text-[0.78rem] text-world-muted">
        {full ? "Leave a price empty to use the product’s price. " : ""}Made-to-order pieces need no stock.
        {tryOn ? " Try-on image: the variant alone (flat-lay, ghost mannequin or a plain background); empty uses the first photograph." : ""}
      </p>
    </div>
  );
}

// ── Choose products (related pieces) ────────────────────────────────────────

export function ProductPicker({ name, label, options, defaultValue = [] }: { name: string; label: string; options: { id: string; name: string }[]; defaultValue?: string[] }) {
  const [picked, setPicked] = useState<string[]>(defaultValue);
  const [q, setQ] = useState("");
  const shown = options.filter((o) => !picked.includes(o.id) && o.name.toLowerCase().includes(q.toLowerCase())).slice(0, 8);
  return (
    <div>
      <p className="mb-1.5 text-[0.8rem] font-medium text-world-text/80">{label}</p>
      <input type="hidden" name={name} value={JSON.stringify(picked)} />
      {picked.length > 0 && (
        <ul className="mb-3 flex flex-wrap gap-2">
          {picked.map((id) => (
            <li key={id} className="flex items-center gap-1 rounded-lg border border-(--admin-line) bg-house-white py-1 pl-3 pr-1 text-[0.84rem]">
              {options.find((o) => o.id === id)?.name ?? id}
              <button type="button" onClick={() => setPicked((was) => was.filter((x) => x !== id))} aria-label="Remove" className="flex size-6 items-center justify-center rounded-full hover:bg-world-text/8">
                <CloseIcon className="text-[0.7rem]" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <label className="relative block">
        <span className="sr-only">Find a product</span>
        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-world-muted" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a product to add" className={`${inputClass} pl-9`} />
      </label>
      {q && (
        <ul className="mt-1 overflow-hidden rounded-[12px] border border-(--admin-line) bg-house-white shadow-[0_12px_30px_-16px_rgba(22,18,14,0.25)]">
          {shown.length === 0 && <li className="px-3 py-2.5 text-[0.86rem] text-world-muted">No match.</li>}
          {shown.map((o) => (
            <li key={o.id}>
              <button
                type="button"
                onClick={() => {
                  setPicked((was) => [...was, o.id]);
                  setQ("");
                }}
                className="block w-full px-3 py-2.5 text-left text-[0.88rem] hover:bg-world-text/5"
              >
                {o.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** A file chooser that submits its file with the form (CSV import). */
export function FileInput({ name, label, accept }: { name: string; label: string; accept: string }) {
  const [file, setFile] = useState("");
  return (
    <Field label={label} name={name}>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-dashed border-world-text/25 px-4 text-[0.9rem] text-world-muted hover:border-world-text hover:text-world-text">
        <UploadIcon />
        <span className="truncate">{file || "Choose a file"}</span>
        <input type="file" name={name} accept={accept} className="sr-only" onChange={(e) => setFile(e.target.files?.[0]?.name ?? "")} />
      </label>
    </Field>
  );
}

// ── Customisation: the options a client may choose on a piece ───────────────

/**
 * The piece's customisation options: each a name, then either choices to pick one of (each may add to
 * the price) or a line for the client's own words (a monogram). Start from a ready-made option or a
 * blank one; reorder, mark required, remove. Sent as JSON; the server cleans it (lib/personalise).
 */
export function PersonaliseEditor({ name, defaultValue, onChange }: { name: string; defaultValue: PersonaliseOption[]; onChange?: () => void }) {
  const [options, setOptions] = useState<PersonaliseOption[]>(defaultValue);
  const set = (next: PersonaliseOption[]) => {
    setOptions(next);
    onChange?.();
  };
  const edit = (i: number, patch: Partial<PersonaliseOption>) => set(options.map((o, j) => (j === i ? { ...o, ...patch } : o)));
  const add = (t: Omit<PersonaliseOption, "id">) => set([...options, { ...t, choices: t.choices.map((c) => ({ ...c })), id: optionId(t.name, options.map((o) => o.id)) }]);
  const unused = OPTION_TEMPLATES.filter((t) => !options.some((o) => o.name.toLowerCase() === t.name.toLowerCase()));
  const cell = "min-h-9 w-full rounded-lg border border-world-text/[0.14] bg-house-white px-2.5 text-[0.86rem] outline-none transition-colors hover:border-world-text/25 focus:border-house-gold-deep";
  const icon = "flex size-8 shrink-0 items-center justify-center rounded-lg text-world-muted transition-colors hover:bg-world-text/[0.05] hover:text-world-text disabled:opacity-30";
  const rupees = (v: number | undefined) => (v ? String(v) : "");
  const toRupees = (s: string) => Math.max(0, Math.round(Number(s.replace(/[^\d]/g, "")) || 0));

  return (
    <div>
      <input type="hidden" name={name} value={JSON.stringify(options)} />
      {options.length === 0 && (
        <p className="mb-4 rounded-[12px] bg-(--admin-canvas)/60 px-4 py-3.5 text-[0.86rem] leading-relaxed text-world-muted">
          No options yet. Add what a client may change on this piece (sleeves, neckline, embroidery, a monogram), each with what it adds to the price.
        </p>
      )}
      <ol className="flex flex-col gap-3">
        {options.map((o, i) => (
          <li key={o.id} className="rounded-[12px] border border-(--admin-line) bg-(--admin-canvas)/35 p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-5 text-center font-display text-[1.05rem] text-house-gold-deep tabular-nums">{i + 1}</span>
              <input aria-label={`Option ${i + 1}, name`} value={o.name} onChange={(e) => edit(i, { name: e.target.value })} placeholder="e.g. Sleeve length" className={`${cell.replace("w-full ", "")} min-w-0 flex-1 basis-48 font-medium`} />
              <select
                aria-label={`Option ${i + 1}, kind`}
                value={o.kind}
                onChange={(e) => {
                  const kind = e.target.value as PersonaliseOption["kind"];
                  edit(i, kind === "text" ? { kind, maxLength: o.maxLength ?? 20, price: o.price ?? 0 } : { kind, choices: o.choices.length ? o.choices : [{ label: "", price: 0 }] });
                }}
                className={`${cell.replace("w-full ", "")} pr-8`}
              >
                <option value="choice">Choose one</option>
                <option value="text">Their own words</option>
              </select>
              <label className="flex min-h-9 cursor-pointer items-center gap-2 px-1 text-[0.84rem] text-world-text">
                <input type="checkbox" checked={o.required} onChange={(e) => edit(i, { required: e.target.checked })} className="size-4 rounded accent-[var(--house-ink)]" />
                Required
              </label>
              <span className="ml-auto flex">
                <button type="button" onClick={() => i > 0 && set(options.map((x, j) => (j === i - 1 ? options[i] : j === i ? options[i - 1] : x)))} disabled={i === 0} aria-label="Move up" className={icon}>
                  <ArrowUpIcon className="text-[0.8rem]" />
                </button>
                <button type="button" onClick={() => set(options.filter((_, j) => j !== i))} aria-label={`Remove ${o.name || "this option"}`} className={`${icon} hover:bg-house-oxblood/[0.06] hover:text-house-oxblood`}>
                  <TrashIcon className="text-[0.85rem]" />
                </button>
              </span>
            </div>

            {o.kind === "choice" ? (
              <div className="mt-3 pl-7">
                <ul className="flex flex-col gap-1.5">
                  {o.choices.map((c, k) => (
                    <li key={k} className="flex items-center gap-2">
                      <input aria-label={`${o.name || "Option"}, choice ${k + 1}`} value={c.label} onChange={(e) => edit(i, { choices: o.choices.map((x, m) => (m === k ? { ...x, label: e.target.value } : x)) })} placeholder={k === 0 ? "e.g. As shown" : "Another choice"} className={`${cell} flex-1`} />
                      <span className="relative w-32 shrink-0">
                        <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[0.8rem] text-world-muted">+ ₹</span>
                        <input aria-label={`What ${c.label || `choice ${k + 1}`} adds, in rupees`} inputMode="numeric" value={rupees(c.price)} onChange={(e) => edit(i, { choices: o.choices.map((x, m) => (m === k ? { ...x, price: toRupees(e.target.value) } : x)) })} placeholder="0" className={`${cell} pl-9 tabular-nums`} />
                      </span>
                      <button type="button" onClick={() => edit(i, { choices: o.choices.filter((_, m) => m !== k) })} disabled={o.choices.length === 1} aria-label={`Remove ${c.label || "this choice"}`} className={icon}>
                        <CloseIcon className="text-[0.7rem]" />
                      </button>
                    </li>
                  ))}
                </ul>
                <button type="button" onClick={() => edit(i, { choices: [...o.choices, { label: "", price: 0 }] })} disabled={o.choices.length >= 16} className="mt-2 inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2 text-[0.8rem] font-medium text-house-gold-deep hover:bg-house-gold/10">
                  <PlusIcon /> Add a choice
                </button>
              </div>
            ) : (
              <div className="mt-3 grid gap-2 pl-7 sm:grid-cols-[8rem_9rem_minmax(0,1fr)]">
                <label className="text-[0.75rem] text-world-muted">
                  Most characters
                  <input inputMode="numeric" value={o.maxLength ?? ""} onChange={(e) => edit(i, { maxLength: Math.min(60, toRupees(e.target.value)) || undefined })} className={`${cell} mt-1 tabular-nums`} />
                </label>
                <label className="text-[0.75rem] text-world-muted">
                  Adds (₹)
                  <input inputMode="numeric" value={rupees(o.price)} onChange={(e) => edit(i, { price: toRupees(e.target.value) })} placeholder="0" className={`${cell} mt-1 tabular-nums`} />
                </label>
                <label className="text-[0.75rem] text-world-muted">
                  A line for the client
                  <input value={o.hint ?? ""} onChange={(e) => edit(i, { hint: e.target.value })} placeholder="e.g. Embroidered by hand inside the collar" className={`${cell} mt-1`} />
                </label>
              </div>
            )}
          </li>
        ))}
      </ol>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="mr-1 text-[0.78rem] text-world-muted">Add an option:</span>
        {unused.map((t) => (
          <button key={t.name} type="button" onClick={() => add(t)} disabled={options.length >= 10} className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-(--admin-line) bg-house-white px-2.5 text-[0.8rem] text-world-text shadow-[0_1px_2px_rgba(22,18,14,0.05)] transition-colors hover:border-house-gold-deep/40 hover:bg-house-gold/[0.06]">
            <PlusIcon className="text-[0.75rem] text-house-gold-deep" /> {t.name}
          </button>
        ))}
        <button type="button" onClick={() => add({ name: "", kind: "choice", required: false, choices: [{ label: "", price: 0 }] })} disabled={options.length >= 10} className={buttonClass("ghost", true)}>
          <PlusIcon /> Your own
        </button>
      </div>
    </div>
  );
}
