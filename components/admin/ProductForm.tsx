"use client";

import { useEffect, useRef, useState } from "react";
import { formatINR } from "@/lib/format";
import type { Action } from "./forms";
import { ActionForm, FieldGrid, Input, Select, SubmitButton, Textarea, Toggle } from "./forms";
import type { PersonaliseOption } from "@/lib/personalise";
import { HighlightsEditor, ImagesEditor, PersonaliseEditor, ProductPicker, RichText, VariantsEditor, type Img, type VariantRow } from "./editors";
import { CheckIcon, ChevronDownIcon } from "./icons";
import { Card } from "./ui";
import { SizeChartEditor } from "./SizeChartEditor";
import type { SizeChart } from "@/lib/size-engine";

export type ProductFormValues = {
  id?: string;
  name: string;
  slug: string;
  description: string;
  element: string;
  gender: string;
  categoryId: string;
  price: string;
  compareAtPrice: string;
  costPrice: string;
  sku: string;
  barcode: string;
  status: string;
  featured: boolean;
  isNew: boolean;
  madeToOrder: boolean;
  leadTimeDays: string;
  fabric: string;
  technique: string;
  care: string;
  weightGrams: string;
  lengthCm: string;
  widthCm: string;
  heightCm: string;
  seoTitle: string;
  seoDescription: string;
  tags: string;
  images: Img[];
  variants: VariantRow[];
  relatedIds: string[];
  customizable: boolean;
  subtitle: string;
  stylingTip: string;
  /** One a line: "Title: what it means" */
  highlights: string;
  availability: string;
  /** NONE: no early requests; OPEN: taking them; PAUSED: shown as paused (atelier full) */
  early: "NONE" | "OPEN" | "PAUSED";
  earlySoonest: string;
  /** Customisation: the options a client may choose, and what made to measure adds. */
  personalise: PersonaliseOption[];
  sizeSurcharge: string;
  sizeExtraDays: string;
  /** The size finder: on or off, and the piece's own chart (none: the house chart). */
  sizeChart: SizeChart | null;
  /** Virtual try-on offered on this piece. */
  tryOn: boolean;
};

/**
 * Add or edit a product: the story and photographs on the left; price, organisation and
 * visibility on the right; then sizes and stock, shipping and search. One Save for all of it.
 */
export function ProductForm({
  values,
  action,
  categories,
  elements,
  products,
  footer,
}: {
  values: ProductFormValues;
  action: Action;
  categories: readonly (readonly [string, string])[];
  elements: readonly (readonly [string, string])[];
  products: { id: string; name: string }[];
  footer?: React.ReactNode;
}) {
  const [mto, setMto] = useState(values.madeToOrder);
  const [measured, setMeasured] = useState(values.customizable);
  const [tryOn, setTryOn] = useState(values.tryOn);
  const [title, setTitle] = useState(values.name);
  const [slug, setSlug] = useState(values.slug);
  const autoSlug = title.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const [images, setImages] = useState<Img[]>(values.images);
  // The rest of the form as it stands, read as it is typed: for the preview, the checklist and the hints.
  const [snap, setSnap] = useState<Record<string, string>>(() => ({
    subtitle: values.subtitle,
    description: values.description,
    price: values.price,
    priceOnRequest: values.id !== undefined && values.price === "" ? "on" : "",
    compareAtPrice: values.compareAtPrice,
    costPrice: values.costPrice,
    categoryId: values.categoryId,
    seoTitle: values.seoTitle,
    seoDescription: values.seoDescription,
    status: values.status,
    isNew: values.isNew ? "on" : "",
  }));
  const [dirty, setDirty] = useState(false);
  // Ticked only while there is no price: typing a price unticks it
  const [onRequestBox, setOnRequest] = useState(values.id !== undefined && values.price === "");
  const box = useRef<HTMLDivElement>(null);
  const read = () => requestAnimationFrame(readNow);
  const readNow = () => {
    const form = box.current?.closest("form");
    if (!form) return;
    const next: Record<string, string> = {};
    new FormData(form).forEach((v, k) => {
      if (typeof v === "string" && !(k in next)) next[k] = v;
    });
    setSnap(next);
    setDirty(true);
  };

  // Ctrl+S (⌘S) saves; leaving with unsaved changes asks first.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        box.current?.closest("form")?.requestSubmit();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const leave = (e: BeforeUnloadEvent) => e.preventDefault();
    const click = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest("a");
      if (!a || !a.href || a.href.startsWith("javascript")) return;
      const question = a.target === "_blank" ? "You have changes that are not saved, so the shop will not show them yet. Open it anyway?" : "You have changes that are not saved. Leave without saving?";
      if (!window.confirm(question)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", leave);
    document.addEventListener("click", click, true);
    return () => {
      window.removeEventListener("beforeunload", leave);
      document.removeEventListener("click", click, true);
    };
  }, [dirty]);

  const num = (k: string) => {
    const n = Number(String(snap[k] ?? "").replace(/[,\s₹]/g, ""));
    return snap[k] && Number.isFinite(n) && n > 0 ? Math.round(n) : null;
  };
  const price = num("price");
  const cost = num("costPrice");
  const compare = num("compareAtPrice");
  const onRequest = Boolean(snap.priceOnRequest);
  const priceHint = onRequest
    ? "The shop shows “Price to be confirmed”."
    : price
      ? `Shown as ${formatINR(price)}${cost ? ` · margin ${formatINR(price - cost)} (${Math.round(((price - cost) / price) * 100)}%)` : ""}`
      : "Whole rupees, tax included.";
  const plain = (snap.description ?? "").replace(/[#*_[\]()>-]/g, "").replace(/\s+/g, " ").trim();
  const seoTitle = (snap.seoTitle ?? "").trim() || title || "The piece's name";
  const seoDesc = (snap.seoDescription ?? "").trim() || plain.slice(0, 155) || "A line about the piece, as search engines show it.";

  // Ready-to-ship pieces sell what is in stock: every size at 0 shows as sold out on the shop
  const inStock = readJsonSafe<{ stock?: string }[]>(snap.variants, values.variants).reduce((n, v) => n + (Number(v.stock) || 0), 0);
  const checks: { label: string; done: boolean; note?: string; href: string }[] = [
    { label: "Title", done: Boolean(title.trim()), href: "#p-piece" },
    // One photograph is enough to publish; three (front, back, a detail) show a piece best: a tip, not a blocker
    { label: "Photographs", done: images.length >= 1, note: images.length === 0 ? "Add one" : images.length < 3 ? "Tip: a back view helps" : undefined, href: "#p-photos" },
    { label: "Description", done: plain.length >= 40, href: "#p-piece" },
    { label: "Price, or price on request", done: Boolean(price || onRequest), href: "#p-price" },
    { label: "Category", done: Boolean(snap.categoryId), href: "#p-where" },
    {
      label: mto ? "Sizes (made to order)" : "Stock",
      done: mto || inStock > 0,
      note: mto ? undefined : inStock > 0 ? `${inStock} in stock` : "All sizes at 0: shown sold out",
      href: "#p-stock",
    },
  ];
  const done = checks.filter((c) => c.done).length;
  const live = snap.status === "ACTIVE";

  return (
    <ActionForm id="product-form" action={action} onDone={(res) => {
        if (res.ok) return setDirty(false);
        requestAnimationFrame(() => box.current?.closest("form")?.querySelectorAll("details").forEach((d) => d.querySelector('[aria-invalid="true"]') && (d.open = true)));
      }} className="grid gap-6 xl:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <div ref={box} className="contents" onInput={read} onChange={read}>
      <div className="flex min-w-0 flex-col gap-6">
        {!live && (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[12px] border border-house-gold/40 bg-house-gold/[0.08] px-4 py-3 text-[0.88rem]">
            <span className="font-medium">{snap.status === "ARCHIVED" ? "Archived: not on the shop." : values.id ? "This piece is a draft: it is not on the shop." : "A new piece is a draft until you publish it."}</span>
            <span className="text-world-muted">“Publish to the shop” below puts it on the website.</span>
          </p>
        )}
        <Card id="p-piece" title="The piece">
          <div className="flex flex-col gap-5">
            <Input label="Title" name="name" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Pure Khadi Cotton Co-ord Set" />
            <RichText label="Description" name="description" defaultValue={values.description} rows={6} hint="What it is, how it feels, how to wear it." />
          </div>
        </Card>

        <Card id="p-photos" title="Photographs" action={<span className="text-[0.78rem] text-world-muted">Drop, paste or choose</span>}>
          <ImagesEditor
            name="images"
            label=""
            defaultValue={values.images}
            describe={false}
            onChange={(next) => {
              setImages(next);
              setDirty(true);
            }}
          />
        </Card>

        <Card id="p-price" title="Price">
          <div className="flex flex-col gap-4">
            <Input label="Price (₹)" name="price" inputMode="numeric" defaultValue={values.price} placeholder="e.g. 28000" hint={priceHint} onChange={(e) => e.target.value.trim() && setOnRequest(false)} />
            <label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-[0.9rem] text-world-text">
              <input type="checkbox" name="priceOnRequest" checked={onRequestBox} onChange={(e) => setOnRequest(e.target.checked)} className="size-4 rounded accent-[var(--house-ink)]" />
              Price on request (shows “Price to be confirmed”)
            </label>
          </div>
        </Card>

        <Card id="p-stock" title="Sizes, variants & stock">
          <VariantsEditor name="variants" defaultValue={values.variants} tryOn={tryOn} />
        </Card>

        <section aria-labelledby="more-h" className="flex flex-col gap-3">
          <div>
            <h2 id="more-h" className="text-[0.95rem] font-medium">More options</h2>
            <p className="text-[0.8rem] text-world-muted">Optional. Open one only when you need it.</p>
          </div>
          <Fold title="Made to order & dispatch" hint={mto ? "Made when ordered" : "Ready to ship"}>
          <div className="flex flex-col gap-4">
            <Toggle label="Made to order" name="madeToOrder" defaultChecked={values.madeToOrder} onChange={setMto} hint="Made when ordered: never sold out." />
            {mto && <Input label="Making time (days)" name="leadTimeDays" inputMode="numeric" defaultValue={values.leadTimeDays} />}
            <Input label="Dispatch line" name="availability" defaultValue={values.availability} placeholder={mto ? "Made to order: ready in about … days" : "Ready to ship"} hint="Shown above the buttons. Empty: written from the making time." />
            {mto && (
              <>
                <Select
                  label="Request early order"
                  name="early"
                  defaultValue={values.early}
                  options={[
                    ["NONE", "Not offered"],
                    ["OPEN", "Open: clients may ask for it sooner"],
                    ["PAUSED", "Paused: the atelier is full"],
                  ]}
                />
                <Input label="Soonest it can be made (days)" name="earlySoonest" inputMode="numeric" defaultValue={values.earlySoonest} hint="The earliest date a client may ask for. Requests arrive in Custom orders → Early orders." />
              </>
            )}
          </div>
          </Fold>
          <Fold id="p-custom" title="Customisation" hint="Made to measure, and choices like sleeves or a monogram">
          <div className="flex flex-col gap-6">
            <div className="rounded-[12px] border border-(--admin-line) p-4">
              <Toggle label="Made to measure" name="customizable" defaultChecked={values.customizable} onChange={setMeasured} hint="Adds Custom size on the product page: the client gives their measures, or books a fitting." />
              {measured && (
                <div className="mt-4 grid gap-4 border-t border-(--admin-line) pt-4 sm:grid-cols-2">
                  <Input label="Adds to the price (₹)" name="sizeSurcharge" inputMode="numeric" defaultValue={values.sizeSurcharge} placeholder="0" hint="Empty: made to measure at the same price." />
                  <Input label="Adds to the making time (days)" name="sizeExtraDays" inputMode="numeric" defaultValue={values.sizeExtraDays} placeholder="0" hint="Told to the client when they choose it." />
                </div>
              )}
            </div>
            <div>
              <p className="mb-1 text-[0.9rem] font-medium text-world-text">Options to choose</p>
              <p className="mb-3 text-[0.8rem] leading-relaxed text-world-muted">Shown on the product page under the size. What each choice adds goes into the price in the bag and at checkout; the atelier sees every choice with the order, in Custom orders.</p>
              <PersonaliseEditor name="personalise" defaultValue={values.personalise} onChange={() => setDirty(true)} />
            </div>
          </div>
          </Fold>
          <Fold id="p-size" title="Size finder" hint={values.sizeChart?.enabled === false ? "Off for this piece" : values.sizeChart?.rows.length ? "Its own size chart" : "On, with the house chart"}>
            <SizeChartEditor name="sizeChart" defaultValue={values.sizeChart} gender={values.gender} onChange={() => setDirty(true)} />
          </Fold>
          <Fold id="p-tryon" title="Virtual try-on" hint={tryOn ? "On: shoppers can see it on a model or themselves" : "Off for this piece"}>
            <div className="flex flex-col gap-3">
              <Toggle label="Enable try-on" name="tryOnEnabled" defaultChecked={values.tryOn} onChange={(on) => { setTryOn(on); setDirty(true); }} hint="Adds “Try it on” beside the size finder: the piece, exactly as photographed, on one of the house’s models or on the shopper’s own photograph." />
              {tryOn && <p className="text-[0.8rem] leading-relaxed text-world-muted">For the truest result, give each variant its own try-on image in <strong className="font-medium text-world-text">Sizes &amp; stock</strong> above: the garment alone, flat-lay or on a ghost mannequin, on a plain background. The house’s model photographs are in Contents → Try-on models.</p>}
            </div>
          </Fold>
          <Fold title="Text on the product page" hint="Line under the name, highlights, styling note, page address">
            <div className="flex flex-col gap-6">
            <Input label="Line under the name" name="subtitle" defaultValue={values.subtitle} placeholder="e.g. Hand-painted leaf print wide-leg pants & V-neck kimono top" />
            <HighlightsEditor label="Highlights" name="highlights" defaultValue={values.highlights} onChange={() => setDirty(true)} />
            <Textarea label="Styling note" name="stylingTip" rows={2} defaultValue={values.stylingTip} hint="How the house would wear it." />
            <Input label="Address" name="slug" value={slug} placeholder={autoSlug || "made-from-the-title"} onChange={(e) => setSlug(e.target.value)} hint={`The page: /product/${slug || autoSlug || "…"}`} />
          </div>
          </Fold>
          <Fold title="Fabric, care & parcel" hint="Shown in the product details; weight for shipping">
          <div className="flex flex-col gap-5">
            <FieldGrid cols={3}>
              <Input label="Fabric" name="fabric" defaultValue={values.fabric} />
              <Input label="Technique" name="technique" defaultValue={values.technique} />
              <Input label="Care" name="care" defaultValue={values.care} />
            </FieldGrid>
            <p className="-mb-2 text-[0.7rem] font-medium uppercase tracking-[0.1em] text-world-muted">Weight & parcel</p>
            <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
              <Input label="Weight (g)" name="weightGrams" inputMode="numeric" defaultValue={values.weightGrams} />
              <Input label="Length (cm)" name="lengthCm" inputMode="numeric" defaultValue={values.lengthCm} />
              <Input label="Width (cm)" name="widthCm" inputMode="numeric" defaultValue={values.widthCm} />
              <Input label="Height (cm)" name="heightCm" inputMode="numeric" defaultValue={values.heightCm} />
            </div>
          </div>
          </Fold>
          <Fold title="Cost, compare-at price & codes" hint="Your cost for the margin, SKU, barcode">
            <div className="flex flex-col gap-5">
            <FieldGrid>
              <Input label="Compare-at (₹)" name="compareAtPrice" inputMode="numeric" defaultValue={values.compareAtPrice} hint={compare && price && compare <= price ? "Should be higher than the price, or empty." : "The earlier price, if any."} />
              <Input label="Cost (₹)" name="costPrice" inputMode="numeric" defaultValue={values.costPrice} hint="Never shown: gives you the margin." />
            </FieldGrid>
            <FieldGrid>
              <Input label="SKU" name="sku" defaultValue={values.sku} />
              <Input label="Barcode" name="barcode" defaultValue={values.barcode} />
            </FieldGrid>
          </div>
          </Fold>
          <Fold title="Complete the look" hint="Pieces shown with this one">
          <ProductPicker name="relatedIds" label="Related pieces" options={products.filter((p) => p.id !== values.id)} defaultValue={values.relatedIds} />
          </Fold>
          <Fold id="p-search" title="Search" hint="Tags, and how it reads on Google">
          <div className="flex flex-col gap-5">
            <Input label="SEO title" name="seoTitle" defaultValue={values.seoTitle} placeholder={title} hint={count((snap.seoTitle ?? "").length, 60)} />
            <Input label="Tags" name="tags" defaultValue={values.tags} hint="Separated by commas: words the shop's search should find it by." />
            <Input label="SEO description" name="seoDescription" defaultValue={values.seoDescription} hint={count((snap.seoDescription ?? "").length, 155)} />
            <div className="rounded-[12px] bg-(--admin-canvas)/60 p-4">
              <p className="mb-2 text-[0.7rem] font-medium uppercase tracking-[0.1em] text-world-muted">As a search result</p>
              <p className="truncate text-[0.78rem] text-world-muted">aksheon.com › product › {slug || autoSlug || "…"}</p>
              <p className="mt-0.5 truncate text-[1.05rem] text-world-text">{seoTitle} · Akshéon</p>
              <p className="mt-0.5 line-clamp-2 text-[0.84rem] leading-snug text-world-text/75">{seoDesc}</p>
            </div>
          </div>
          </Fold>
          <Fold title="Status" hint={live ? "On the shop" : snap.status === "ARCHIVED" ? "Archived" : "Draft"}>
            <Select
            label="Status"
            name="status"
            defaultValue={values.status}
            options={[
              ["ACTIVE", "On the shop"],
              ["DRAFT", "Draft: hidden"],
              ["ARCHIVED", "Archived: hidden, kept for records"],
            ]}
            hint="Archive a piece you no longer sell: its orders keep it."
          />
          </Fold>
        </section>






      </div>

      <div className="flex min-w-0 flex-col gap-6">
        <Card title="Ready for the shop" action={<span className="text-[0.8rem] font-medium tabular-nums text-world-muted">{done} of {checks.length}</span>}>
          {/* How it will look among the others */}
          <div className="flex gap-4">
            <div className="relative aspect-[3/4] w-24 shrink-0 overflow-hidden rounded-[10px] bg-(--admin-canvas)">
              {images[0] ? (
                // eslint-disable-next-line @next/next/no-img-element -- the cover as chosen
                <img src={images[0].src} alt="" className="size-full object-cover object-top" />
              ) : (
                <span className="flex size-full items-center justify-center px-2 text-center text-[0.7rem] text-world-muted">No cover yet</span>
              )}
              {snap.isNew && <span className="absolute left-1.5 top-1.5 rounded bg-house-white/90 px-1.5 py-0.5 text-[0.6rem] font-medium uppercase tracking-[0.08em] text-world-text">New</span>}
            </div>
            <div className="min-w-0 pt-1">
              <p className="line-clamp-2 font-display text-[1.25rem] font-light leading-tight">{title.trim() || "The piece's name"}</p>
              {snap.subtitle?.trim() && <p className="mt-1 line-clamp-2 text-[0.78rem] text-world-muted">{snap.subtitle}</p>}
              <p className="mt-2 text-[0.88rem] tabular-nums">{onRequest || !price ? "Price to be confirmed" : formatINR(price)}</p>
              <p className={`mt-2 inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[0.72rem] font-medium ${live ? "bg-house-moss/10 text-house-moss" : "bg-world-text/[0.05] text-world-muted"}`}>
                <span className="size-1.5 rounded-full bg-current" />
                {live ? "On the shop" : snap.status === "ARCHIVED" ? "Archived" : "Draft: hidden"}
              </p>
            </div>
          </div>
          <div className="mt-5 h-1.5 rounded-full bg-world-text/[0.07]">
            <div className="h-1.5 rounded-full bg-gradient-to-r from-house-gold-deep to-house-gold transition-[width] duration-500" style={{ width: `${(done / checks.length) * 100}%` }} />
          </div>
          <ul className="mt-4 flex flex-col">
            {checks.map((c) => (
              <li key={c.label}>
                <a href={c.href} className="-mx-2 flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[0.84rem] transition-colors hover:bg-house-ivory">
                  <span className={`flex size-4.5 shrink-0 items-center justify-center rounded-full ${c.done ? "bg-house-moss text-house-ivory" : "border border-world-text/25"}`}>{c.done && <CheckIcon className="text-[0.62rem]" />}</span>
                  <span className={c.done ? "text-world-muted line-through decoration-world-text/20" : "text-world-text"}>{c.label}</span>
                  {c.note && <span className={`ml-auto text-[0.75rem] ${c.done ? "text-world-muted" : "text-house-gold-deep"}`}>{c.note}</span>}
                </a>
              </li>
            ))}
          </ul>
        </Card>

        <Card id="p-where" title="Where it shows">
          <div className="flex flex-col gap-4">
            <Select label="Collection" name="element" defaultValue={values.element} options={elements} />
            <Select label="Category" name="categoryId" defaultValue={values.categoryId} placeholder="No category" options={categories} />
            <Select label="For" name="gender" defaultValue={values.gender} options={[["women", "Women"], ["men", "Men"], ["unisex", "Everyone"]]} />
            <Toggle label="Featured" name="featured" defaultChecked={values.featured} hint="Among the featured pieces." />
            <Toggle label="Marked new" name="isNew" defaultChecked={values.isNew} />
          </div>
        </Card>






        <div className="sticky bottom-4 z-10 flex flex-wrap items-center gap-2 rounded-[14px] border border-(--admin-line) bg-house-white/95 p-3 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.4)] backdrop-blur">
          <span className={`flex w-full items-center gap-2 px-1 text-[0.76rem] ${dirty ? "text-house-gold-deep" : "text-world-muted"}`}>
            <span className={`size-1.5 rounded-full ${dirty ? "bg-house-gold-deep" : "bg-house-moss"}`} />
            {dirty ? "Unsaved changes" : values.id ? "All changes saved" : "Not saved yet"}
            <kbd className="ml-auto rounded border border-(--admin-line) bg-(--admin-canvas) px-1.5 font-sans text-[0.7rem] text-world-muted">Ctrl S</kbd>
          </span>
          {live ? (
            <SubmitButton className="flex-1">{values.id ? "Save changes" : "Create product"}</SubmitButton>
          ) : (
            <>
              <SubmitButton name="publish" value="1" className="flex-1">
                Publish to the shop
              </SubmitButton>
              <SubmitButton variant="outline">{values.id ? "Save draft" : "Save as draft"}</SubmitButton>
            </>
          )}
          {footer}
        </div>
      </div>
      </div>
      {dirty && (
        // Unsaved changes: a bar that stays in view wherever you are on the page
        <div role="status" className="fixed inset-x-0 bottom-5 z-40 flex justify-center px-4 md:left-[4.5rem] lg:left-60">
          <div className="flex items-center gap-4 rounded-[14px] bg-house-ink py-2.5 pl-5 pr-2.5 text-house-ivory shadow-[0_18px_40px_-12px_rgba(0,0,0,0.5)] motion-safe:animate-[admin-toast-in_0.2s_ease-out]">
            <span className="flex items-center gap-2 text-[0.88rem]">
              <span className="size-2 rounded-full bg-house-gold" />
              Unsaved changes: the shop does not show them yet
            </span>
            <button type="submit" form="product-form" {...(!live && { name: "publish", value: "1" })} className="min-h-9 rounded-[10px] bg-house-gold px-4 text-[0.84rem] font-medium text-house-black transition-colors hover:bg-house-gold-light">
              {live ? "Save changes" : "Save & publish"}
            </button>
          </div>
        </div>
      )}
    </ActionForm>
  );
}

/** "42 / 60 characters", warning past the limit. */
const count = (n: number, max: number) => (n > max ? `${n} / ${max} characters: a little long, search engines may cut it` : `${n} / ${max} characters`);

/** An optional part of the form, folded until opened (its fields are sent all the same). */
function Fold({ id, title, hint, children }: { id?: string; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <details id={id} className="group scroll-mt-24 rounded-[14px] border border-(--admin-line) bg-house-white shadow-[0_1px_2px_rgba(22,18,14,0.04)]">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-3 md:px-6 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block text-[0.92rem] font-medium">{title}</span>
          {hint && <span className="block truncate text-[0.78rem] text-world-muted">{hint}</span>}
        </span>
        <ChevronDownIcon className="shrink-0 text-[0.85rem] text-world-muted transition-transform duration-200 group-open:rotate-180" />
      </summary>
      <div className="border-t border-(--admin-line) p-5 md:p-6">{children}</div>
    </details>
  );
}

function readJsonSafe<T>(text: string | undefined, fallback: T): T {
  try {
    return text ? (JSON.parse(text) as T) : fallback;
  } catch {
    return fallback;
  }
}
