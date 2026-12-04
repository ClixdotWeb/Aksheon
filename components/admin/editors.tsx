"use client";

import { useId, useMemo, useRef, useState, useTransition } from "react";
import { markdownToHtml } from "@/lib/markdown";
import { uploadImages } from "@/app/admin/upload-action";
import { Field, inputClass } from "./forms";
import { ArrowDownIcon, ArrowUpIcon, CloseIcon, DragIcon, ImageIcon, PlusIcon, SearchIcon, TrashIcon, UploadIcon } from "./icons";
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
      <div className="overflow-hidden rounded-xl border border-world-text/15 bg-house-white/70 focus-within:border-world-text">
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

// ── Images: upload, reorder (drag, or the arrows), describe, remove ─────────

export type Img = { src: string; alt?: string };

export function ImagesEditor({ name, label = "Photographs", defaultValue = [], single }: { name: string; label?: string; defaultValue?: Img[]; single?: boolean }) {
  const [images, setImages] = useState<Img[]>(defaultValue);
  const [uploading, start] = useTransition();
  const [dragging, setDragging] = useState<number | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const id = useId();

  const upload = (files: FileList | null) => {
    if (!files?.length) return;
    const fd = new FormData();
    for (const f of Array.from(files)) fd.append("files", f);
    start(async () => {
      const r = await uploadImages(fd);
      toast(r.message, r.ok);
      if (r.ok) {
        const added = (r.data as string[]).map((src) => ({ src, alt: "" }));
        setImages((was) => (single ? added.slice(0, 1) : [...was, ...added]));
      }
      if (file.current) file.current.value = "";
    });
  };
  const move = (from: number, to: number) =>
    setImages((was) => {
      if (to < 0 || to >= was.length) return was;
      const next = [...was];
      const [x] = next.splice(from, 1);
      next.splice(to, 0, x);
      return next;
    });

  return (
    <div>
      {label && <p className="label-caps mb-2 text-[0.6rem] text-world-muted">{label}</p>}
      {/* A single image travels as its address; a list as JSON */}
      <input type="hidden" name={name} value={single ? (images[0]?.src ?? "") : JSON.stringify(images)} />
      <ul className={`grid gap-3 ${single ? "grid-cols-1 sm:max-w-xs" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4"}`}>
        {images.map((img, i) => (
          <li
            key={`${img.src}-${i}`}
            draggable={!single}
            onDragStart={() => setDragging(i)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragging !== null) move(dragging, i);
              setDragging(null);
            }}
            onDragEnd={() => setDragging(null)}
            className={`group relative overflow-hidden rounded-xl border bg-house-white/70 ${dragging === i ? "border-world-text opacity-50" : "border-world-text/12"}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- previews of any upload */}
            <img src={img.src} alt={img.alt ?? ""} className={single ? "aspect-[4/3] w-full bg-world-text/8 object-contain p-3" : "aspect-[3/4] w-full object-cover object-top"} />
            {i === 0 && !single && <span className="label-caps absolute left-2 top-2 rounded-full bg-house-black/75 px-2 py-1 text-[0.5rem] text-house-champagne">Cover</span>}
            <div className="absolute right-1.5 top-1.5 flex gap-1">
              {!single && <span title="Drag to reorder" className="hidden size-7 cursor-grab items-center justify-center rounded-full bg-house-white/85 text-world-text sm:flex"><DragIcon /></span>}
              <button type="button" onClick={() => setImages((was) => was.filter((_, j) => j !== i))} aria-label={`Remove image ${i + 1}`} className="flex size-7 items-center justify-center rounded-full bg-house-white/85 text-house-oxblood hover:bg-house-white">
                <TrashIcon className="text-[0.85rem]" />
              </button>
            </div>
            <div className="flex items-center gap-1 border-t border-world-text/10 p-1.5">
              <input
                value={img.alt ?? ""}
                onChange={(e) => setImages((was) => was.map((x, j) => (j === i ? { ...x, alt: e.target.value } : x)))}
                placeholder="Describe it (alt text)"
                aria-label={`Description of image ${i + 1}`}
                className="min-w-0 flex-1 bg-transparent px-1.5 py-1 text-[0.78rem] outline-none placeholder:text-world-muted/70"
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
            </div>
          </li>
        ))}
        {(!single || images.length === 0) && (
          <li>
            <label
              htmlFor={id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (dragging === null) upload(e.dataTransfer.files);
              }}
              className={`flex ${single ? "aspect-[4/3]" : "aspect-[3/4]"} cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-world-text/25 text-center text-[0.82rem] text-world-muted transition-colors hover:border-world-text hover:text-world-text`}
            >
              {uploading ? <span className="size-5 animate-spin rounded-full border border-current border-t-transparent" /> : images.length ? <PlusIcon className="text-[1.3rem]" /> : <ImageIcon className="text-[1.5rem]" />}
              <span>{uploading ? "Uploading" : "Add photographs"}</span>
              <span className="text-[0.72rem]">or drop them here</span>
            </label>
            <input ref={file} id={id} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple={!single} className="sr-only" onChange={(e) => upload(e.target.files)} />
          </li>
        )}
      </ul>
      {!single && images.length > 1 && <p className="mt-2 text-[0.78rem] text-world-muted">Drag to reorder (or use the arrows). The first is the cover.</p>}
    </div>
  );
}

/** One image chosen by uploading (a category banner, a content image): sent as its address. */
export function ImageField({ name, label, defaultValue }: { name: string; label: string; defaultValue?: string | null }) {
  return <ImagesEditor name={name} label={label} defaultValue={defaultValue ? [{ src: defaultValue }] : []} single />;
}

// ── Variants: size, colour, material, each with its own price, stock and SKU ─

export type VariantRow = { id?: string; size: string; color: string; material: string; sku: string; price: string; stock: string };
const blank: VariantRow = { size: "", color: "", material: "", sku: "", price: "", stock: "0" };

export function VariantsEditor({ name, defaultValue }: { name: string; defaultValue: VariantRow[] }) {
  const [rows, setRows] = useState<VariantRow[]>(defaultValue.length ? defaultValue : [{ ...blank, size: "One size" }]);
  const set = (i: number, k: keyof VariantRow, v: string) => setRows((was) => was.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const cell = "min-h-10 w-full rounded-lg border border-world-text/12 bg-house-white/70 px-2.5 text-[0.88rem] outline-none focus:border-world-text";
  const sizes = ["XS", "S", "M", "L", "XL", "XXL"];

  return (
    <div>
      <input type="hidden" name={name} value={JSON.stringify(rows)} />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] text-left text-[0.86rem]">
          <thead>
            <tr className="label-caps text-[0.55rem] text-world-muted">
              {["Size", "Colour", "Material", "SKU", "Price (₹)", "Stock", ""].map((h) => (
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
                <td className="p-1"><input aria-label="Colour" value={r.color} onChange={(e) => set(i, "color", e.target.value)} className={cell} /></td>
                <td className="p-1"><input aria-label="Material" value={r.material} onChange={(e) => set(i, "material", e.target.value)} className={cell} /></td>
                <td className="p-1"><input aria-label="SKU" value={r.sku} onChange={(e) => set(i, "sku", e.target.value)} className={cell} /></td>
                <td className="w-28 p-1"><input aria-label="Price" inputMode="numeric" placeholder="Same" value={r.price} onChange={(e) => set(i, "price", e.target.value)} className={cell} /></td>
                <td className="w-20 p-1"><input aria-label="Stock" inputMode="numeric" value={r.stock} onChange={(e) => set(i, "stock", e.target.value)} className={cell} /></td>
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
      </div>
      <p className="mt-2 text-[0.78rem] text-world-muted">Leave a price empty to use the product&rsquo;s price. Made-to-order pieces need no stock.</p>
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
      <p className="label-caps mb-2 text-[0.6rem] text-world-muted">{label}</p>
      <input type="hidden" name={name} value={JSON.stringify(picked)} />
      {picked.length > 0 && (
        <ul className="mb-3 flex flex-wrap gap-2">
          {picked.map((id) => (
            <li key={id} className="flex items-center gap-1 rounded-full border border-world-text/15 py-1 pl-3 pr-1 text-[0.84rem]">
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
        <ul className="mt-1 overflow-hidden rounded-xl border border-world-text/12 bg-world-bg">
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
