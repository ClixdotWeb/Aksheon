"use client";

import { useMemo, useState, useTransition } from "react";
import { bulkOptions, deleteOption, saveOption, saveTemplate, applyTemplate, setMinMargin, toggleOption } from "@/app/admin/(panel)/custom/studio-actions";
import { breakdown, hiddenReason, runningLow, TYPE_LABEL, TYPE_ORDER, type LibOption, type OptionTypeId } from "@/lib/customize";
import type { Product } from "@/lib/types";
import { PersonaliseFields } from "@/components/commerce/PersonaliseFields";
import { ImagesEditor } from "../editors";
import { CheckIcon, CloseIcon, PlusIcon, SearchIcon } from "../icons";
import { toast } from "../toast";
import { buttonClass } from "../ui";

export type StudioProduct = { id: string; name: string; price: number | null; cost: number | null; image: string | null; category: string | null };
export type StudioMaterial = { id: string; name: string; unit: string; stock: number; lowAt: number };
export type StudioTemplate = { id: string; name: string; description: string | null; optionIds: string[] };

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const rupees = (n: number) => `₹${inr.format(n)}`;
const pct = (m: number | null) => (m === null ? "—" : `${Math.round(m * 100)}%`);
const field = "min-h-10 w-full rounded-[10px] border border-world-text/[0.14] bg-house-white px-3.5 text-[0.9rem] text-world-text outline-none transition-colors hover:border-world-text/25 focus:border-house-gold-deep";
const label = "mb-1.5 block text-[0.8rem] font-medium text-world-text/80";
const toForm = (o: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(o)) fd.append(k, v);
  return fd;
};

/** A switch that saves itself. */
function Switch({ on, onChange, label: l, disabled }: { on: boolean; onChange: (on: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={l}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onChange(!on);
      }}
      className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors duration-200 disabled:opacity-50 ${on ? "bg-house-ink" : "bg-world-text/15"}`}
    >
      <span className={`absolute left-0.5 top-0.5 size-4 rounded-full bg-house-white shadow-[0_1px_3px_rgba(0,0,0,0.25)] transition-transform duration-200 ${on ? "translate-x-4" : ""}`} />
    </button>
  );
}

/** The Options library: every option by kind, the templates, one option's editor, bulk changes. */
export function OptionsStudio({ options, products, materials, templates, minMargin }: { options: LibOption[]; products: StudioProduct[]; materials: StudioMaterial[]; templates: StudioTemplate[]; minMargin: number }) {
  const [q, setQ] = useState("");
  const [type, setType] = useState<OptionTypeId | "">("");
  const [editing, setEditing] = useState<LibOption | "new" | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [template, setTemplate] = useState<{ t: StudioTemplate | null; mode: "edit" | "apply" } | null>(null);
  const [pending, start] = useTransition();

  const shown = options.filter((o) => (!type || o.type === type) && (!q || o.name.toLowerCase().includes(q.toLowerCase())));
  const groups = TYPE_ORDER.map((t) => ({ t, list: shown.filter((o) => o.type === t) })).filter((g) => g.list.length);
  const hidden = options.filter((o) => hiddenReason(o)).length;
  const run = (fn: () => Promise<{ ok: boolean; message: string }>) =>
    start(async () => {
      const r = await fn();
      toast(r.message, r.ok);
    });

  return (
    <div className="flex flex-col gap-6">
      {/* Find, filter, add */}
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-[13rem] flex-1 sm:max-w-xs">
          <span className="sr-only">Find an option</span>
          <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-world-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find an option" className={`${field} pl-10`} />
        </label>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => { setSelecting(!selecting); setPicked(new Set()); }} className={buttonClass(selecting ? "primary" : "outline")}>
            {selecting ? "Done selecting" : "Bulk edit"}
          </button>
          <button type="button" onClick={() => setEditing("new")} className={buttonClass("primary")}>
            <PlusIcon /> New option
          </button>
        </div>
      </div>
      <nav aria-label="Kinds" className="-mt-2 flex gap-1 overflow-x-auto [scrollbar-width:none]">
        {[{ id: "" as const, label: "All", n: options.length }, ...TYPE_ORDER.map((t) => ({ id: t, label: TYPE_LABEL[t], n: options.filter((o) => o.type === t).length }))].map((c) => (
          <button key={c.id || "all"} type="button" onClick={() => setType(c.id)} aria-pressed={type === c.id} className={`flex min-h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[0.8rem] font-medium transition-colors ${type === c.id ? "bg-house-ink text-house-ivory" : "text-world-muted hover:bg-world-text/[0.05] hover:text-world-text"}`}>
            {c.label}
            <span className="tabular-nums opacity-70">{c.n}</span>
          </button>
        ))}
      </nav>

      {/* Templates */}
      <section aria-labelledby="tpl-h">
        <div className="mb-3 flex items-baseline justify-between gap-4">
          <h2 id="tpl-h" className="text-[0.95rem] font-medium">Templates</h2>
          <button type="button" onClick={() => setTemplate({ t: null, mode: "edit" })} className="text-[0.8rem] font-medium text-house-gold-deep hover:underline">
            + New template
          </button>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {templates.map((t) => {
            const on = new Set(options.filter((o) => t.optionIds.includes(o.id)).flatMap((o) => o.productIds)).size;
            return (
              <li key={t.id} className="flex flex-col rounded-[14px] border border-(--admin-line) bg-house-white p-4 shadow-[0_1px_2px_rgba(22,18,14,0.04)]">
                <p className="font-display text-[1.3rem] font-light leading-tight">{t.name}</p>
                {t.description && <p className="mt-1 line-clamp-2 text-[0.8rem] text-world-muted">{t.description}</p>}
                <p className="mt-3 text-[0.78rem] text-world-muted">
                  {t.optionIds.length} options · {on ? `offered on ${on} ${on === 1 ? "product" : "products"}` : "not applied yet"}
                </p>
                <div className="mt-3 flex gap-2">
                  <button type="button" onClick={() => setTemplate({ t, mode: "apply" })} className={buttonClass("primary", true)}>
                    Apply to products
                  </button>
                  <button type="button" onClick={() => setTemplate({ t, mode: "edit" })} className={buttonClass("ghost", true)}>
                    Edit
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Margin floor */}
      <form
        className="flex flex-wrap items-center gap-2 text-[0.84rem] text-world-muted"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => setMinMargin(new FormData(e.currentTarget)));
        }}
      >
        <span>Warn when a piece&rsquo;s margin falls below</span>
        <input name="minMargin" defaultValue={minMargin} inputMode="numeric" aria-label="Minimum margin, in percent" className="min-h-8 w-16 rounded-lg border border-world-text/[0.14] bg-house-white px-2 text-center tabular-nums text-world-text outline-none focus:border-house-gold-deep" />
        <span>%</span>
        <button type="submit" disabled={pending} className={buttonClass("ghost", true)}>
          Save
        </button>
        {hidden > 0 && <span className="ml-auto rounded-md bg-house-oxblood/[0.07] px-2 py-1 text-[0.76rem] font-medium text-house-oxblood">{hidden} hidden from the shop</span>}
      </form>

      {/* The library */}
      {groups.length === 0 ? (
        <p className="rounded-[14px] border border-dashed border-world-text/20 px-6 py-12 text-center text-[0.9rem] text-world-muted">No options match. {q || type ? "Try another search or kind." : "Add the first one."}</p>
      ) : (
        groups.map(({ t, list }) => (
          <section key={t} aria-labelledby={`g-${t}`}>
            <div className="mb-3 flex items-center gap-3">
              <h2 id={`g-${t}`} className="text-[0.95rem] font-medium">
                {TYPE_LABEL[t]}
                <span className="ml-2 text-[0.8rem] font-normal text-world-muted">{list.length}</span>
              </h2>
              {selecting && (
                <button type="button" onClick={() => setPicked((was) => new Set([...was, ...list.map((o) => o.id)]))} className="text-[0.78rem] text-house-gold-deep hover:underline">
                  Select all
                </button>
              )}
            </div>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {list.map((o) => {
                const why = hiddenReason(o);
                const sel = picked.has(o.id);
                return (
                  <li key={o.id}>
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => (selecting ? setPicked((was) => { const n = new Set(was); if (n.has(o.id)) n.delete(o.id); else n.add(o.id); return n; }) : setEditing(o))}
                      onKeyDown={(e) => e.key === "Enter" && (selecting ? null : setEditing(o))}
                      className={`group flex h-full cursor-pointer items-center gap-3 rounded-[12px] border bg-house-white p-3 transition-colors ${sel ? "border-house-gold-deep bg-house-gold/[0.06]" : "border-(--admin-line) hover:border-world-text/20"} ${why ? "opacity-80" : ""}`}
                    >
                      {selecting && (
                        <span className={`flex size-5 shrink-0 items-center justify-center rounded-md border ${sel ? "border-house-ink bg-house-ink text-house-ivory" : "border-world-text/25"}`}>{sel && <CheckIcon className="text-[0.7rem]" />}</span>
                      )}
                      {o.image ? (
                        // eslint-disable-next-line @next/next/no-img-element -- a swatch
                        <img src={o.image} alt="" className="size-11 shrink-0 rounded-lg object-cover" />
                      ) : (
                        <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-(--admin-canvas) font-display text-[1.2rem] text-house-gold-deep">
                          {o.name[0]}
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[0.9rem] font-medium">{o.name}</span>
                        <span className="block text-[0.78rem] tabular-nums text-world-muted">
                          {o.price ? `+ ${rupees(o.price)}` : "Included"}
                          {o.price && o.cost ? ` · margin ${pct((o.price - o.cost) / o.price)}` : ""}
                        </span>
                        <span className={`mt-0.5 block truncate text-[0.74rem] ${why && why !== "Switched off" ? "font-medium text-house-oxblood" : runningLow(o) ? "text-house-gold-deep" : "text-world-muted"}`}>
                          {why && why !== "Switched off" ? why : runningLow(o) ? `Running low: ${o.material!.stock} ${o.material!.unit}` : o.productIds.length ? `On ${o.productIds.length} ${o.productIds.length === 1 ? "product" : "products"}` : "Not on any product yet"}
                        </span>
                      </span>
                      {!selecting && <Switch on={o.available} label={`${o.name} offered`} disabled={pending} onChange={(on) => run(() => toggleOption(toForm({ id: o.id, on: on ? "1" : "0" })))} />}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}

      {selecting && picked.size > 0 && <BulkBar options={options.filter((o) => picked.has(o.id))} onDone={() => { setPicked(new Set()); setSelecting(false); }} />}
      {editing && <OptionEditor key={editing === "new" ? "new" : editing.id} option={editing === "new" ? null : editing} defaultType={type || "FABRIC"} siblings={options} products={products} materials={materials} minMargin={minMargin} onClose={() => setEditing(null)} />}
      {template && <TemplatePanel template={template.t} mode={template.mode} options={options} products={products} onClose={() => setTemplate(null)} />}
    </div>
  );
}

// ── Bulk edit, with before → after ──────────────────────────────────────────

const BULK = [
  ["price_pct", "Change price by %"],
  ["price_add", "Change price by ₹"],
  ["price_set", "Set price to ₹"],
  ["on", "Offer on the shop"],
  ["off", "Switch off"],
] as const;

function BulkBar({ options, onDone }: { options: LibOption[]; onDone: () => void }) {
  const [action, setAction] = useState<(typeof BULK)[number][0]>("price_pct");
  const [value, setValue] = useState("");
  const [preview, setPreview] = useState(false);
  const [pending, start] = useTransition();
  const n = Number(value.replace(/[^\d.-]/g, ""));
  const needsValue = action.startsWith("price");
  const after = (o: LibOption) => {
    if (action === "on" || action === "off") return null;
    const p = action === "price_set" ? n : action === "price_add" ? o.price + n : Math.round((o.price * (100 + n)) / 100);
    return Math.max(0, Math.round(p));
  };
  return (
    <>
      <div className="sticky bottom-4 z-20 flex flex-wrap items-center gap-2 rounded-[14px] border border-(--admin-line) bg-house-white/95 p-3 shadow-[0_18px_40px_-20px_rgba(0,0,0,0.4)] backdrop-blur">
        <span className="mr-1 text-[0.86rem] font-medium">{options.length} selected</span>
        <select value={action} onChange={(e) => setAction(e.target.value as typeof action)} aria-label="Change" className={`${field} w-auto pr-8`}>
          {BULK.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        {needsValue && <input value={value} onChange={(e) => setValue(e.target.value)} inputMode="decimal" placeholder={action === "price_pct" ? "e.g. 10 or -5" : "e.g. 500"} aria-label="By how much" className={`${field} w-36`} />}
        <button type="button" disabled={needsValue && !Number.isFinite(n)} onClick={() => setPreview(true)} className={`${buttonClass("primary")} ml-auto`}>
          Preview changes
        </button>
      </div>
      {preview && (
        <Modal title="Check before saving" onClose={() => setPreview(false)}>
          <div className="max-h-[50vh] overflow-y-auto rounded-[12px] border border-(--admin-line)">
            <table className="w-full text-left text-[0.86rem]">
              <thead className="bg-(--admin-canvas)/60 text-[0.75rem] text-world-muted">
                <tr>
                  <th className="px-3 py-2 font-medium">Option</th>
                  <th className="px-3 py-2 text-right font-medium">Before</th>
                  <th className="px-3 py-2 text-right font-medium">After</th>
                </tr>
              </thead>
              <tbody>
                {options.map((o) => {
                  const a = after(o);
                  return (
                    <tr key={o.id} className="border-t border-(--admin-line)">
                      <td className="px-3 py-2">{o.name}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-world-muted">{a === null ? (o.available ? "Offered" : "Off") : rupees(o.price)}</td>
                      <td className={`px-3 py-2 text-right font-medium tabular-nums ${a !== null && a < o.price ? "text-house-oxblood" : ""}`}>{a === null ? (action === "on" ? "Offered" : "Off") : rupees(a)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={() => setPreview(false)} className={buttonClass("ghost")}>
              Back
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = await bulkOptions(toForm({ ids: JSON.stringify(options.map((o) => o.id)), action, value: String(n) }));
                  toast(r.message, r.ok);
                  if (r.ok) {
                    setPreview(false);
                    onDone();
                  }
                })
              }
              className={buttonClass("primary")}
            >
              Save {options.length} {options.length === 1 ? "change" : "changes"}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}

// ── One option: its editor, with a preview as the shop shows it ─────────────

function OptionEditor({ option, defaultType, siblings, products, materials, minMargin, onClose }: { option: LibOption | null; defaultType: OptionTypeId; siblings: LibOption[]; products: StudioProduct[]; materials: StudioMaterial[]; minMargin: number; onClose: () => void }) {
  const [v, setV] = useState({
    type: option?.type ?? defaultType,
    name: option?.name ?? "",
    image: option?.image ?? "",
    price: option?.price ? String(option.price) : "",
    cost: option?.cost ? String(option.cost) : "",
    available: option?.available ?? true,
    materialId: option?.materialId ?? "",
    usesQty: option?.usesQty ? String(option.usesQty) : "",
  });
  const [linked, setLinked] = useState<Set<string>>(new Set(option?.productIds ?? []));
  const [find, setFind] = useState("");
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [sample, setSample] = useState(option?.productIds[0] ?? products.find((p) => p.price)?.id ?? "");
  const [pending, start] = useTransition();
  const set = (patch: Partial<typeof v>) => setV((was) => ({ ...was, ...patch }));
  const price = Math.max(0, Math.round(Number(v.price) || 0));
  const cost = Math.max(0, Math.round(Number(v.cost) || 0));
  const mat = materials.find((m) => m.id === v.materialId) ?? null;
  const why = hiddenReason({ available: v.available, material: mat, usesQty: Number(v.usesQty) || null });

  // How the shop shows this kind, with this option among its siblings.
  const preview = useMemo(() => {
    const same = siblings.filter((s) => s.type === v.type && s.id !== option?.id && !hiddenReason(s)).slice(0, 5);
    const me = { label: v.name || "Your option", price, ...(v.image && { image: v.image }) };
    const choices = [...same.map((s) => ({ label: s.name, price: s.price, ...(s.image && { image: s.image }) })), me];
    const opt =
      v.type === "MONOGRAM"
        ? { id: "p", name: v.name || "Monogram", kind: "text" as const, required: false, choices: [], maxLength: 12, price, hint: "Up to 12 letters" }
        : v.type === "ADDON"
          ? { id: "p", name: v.name || "Add-on", kind: "choice" as const, required: false, choices: [{ label: "Add", price }] }
          : { id: "p", name: TYPE_LABEL[v.type], kind: "choice" as const, required: false, choices };
    return { name: "Preview", price: 0, customizable: false, personalise: { options: [opt] } } as unknown as Product;
  }, [siblings, v.type, v.name, v.image, price, option?.id]);
  const previewPick = v.type === "MONOGRAM" ? { p: "AN" } : { p: v.type === "ADDON" ? "Add" : v.name || "Your option" };

  const base = products.find((p) => p.id === sample);
  const b = base && base.price !== null ? breakdown({ name: base.name, price: base.price, cost: base.cost }, [{ name: v.name || "This option", price, cost }], minMargin) : null;
  const list = products.filter((p) => !find || p.name.toLowerCase().includes(find.toLowerCase()) || p.category?.toLowerCase().includes(find.toLowerCase()));

  const save = () =>
    start(async () => {
      const r = await saveOption(toForm({ ...(option && { id: option.id }), type: v.type, name: v.name, image: v.image, price: String(price), cost: String(cost), ...(v.available && { available: "on" }), materialId: v.materialId, usesQty: v.usesQty, productIds: JSON.stringify([...linked]) }));
      toast(r.message, r.ok);
      if (r.ok) onClose();
    });

  return (
    <Drawer title={option ? option.name : "New option"} onClose={onClose}>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-2 gap-4">
            <label>
              <span className={label}>Kind</span>
              <select value={v.type} onChange={(e) => set({ type: e.target.value as OptionTypeId })} className={`${field} pr-8`}>
                {TYPE_ORDER.map((t) => (
                  <option key={t} value={t}>
                    {TYPE_LABEL[t]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className={label}>Name</span>
              <input value={v.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Raw silk" className={field} autoFocus={!option} />
            </label>
          </div>
          <ImagesEditor name="image-preview" label="Swatch or photograph" single defaultValue={v.image ? [{ src: v.image }] : []} onChange={(imgs) => set({ image: imgs[0]?.src ?? "" })} />
          <div className="grid grid-cols-2 gap-4">
            <label>
              <span className={label}>Adds to the price (₹)</span>
              <input value={v.price} onChange={(e) => set({ price: e.target.value.replace(/[^\d]/g, "") })} inputMode="numeric" placeholder="0" className={`${field} tabular-nums`} />
            </label>
            <label>
              <span className={label}>Costs the atelier (₹)</span>
              <input value={v.cost} onChange={(e) => set({ cost: e.target.value.replace(/[^\d]/g, "") })} inputMode="numeric" placeholder="0" className={`${field} tabular-nums`} />
            </label>
          </div>
          <div className="flex items-center justify-between gap-4 rounded-[12px] border border-(--admin-line) px-4 py-3">
            <span>
              <span className="block text-[0.9rem] font-medium">Offered on the shop</span>
              <span className={`block text-[0.78rem] ${why && why !== "Switched off" ? "text-house-oxblood" : "text-world-muted"}`}>{why ? (why === "Switched off" ? "Switched off: clients do not see it." : why) : "Clients can choose it on its products."}</span>
            </span>
            <Switch on={v.available} label="Offered on the shop" onChange={(on) => set({ available: on })} />
          </div>
          <div className="rounded-[12px] border border-(--admin-line) p-4">
            <p className="text-[0.9rem] font-medium">Stock link</p>
            <p className="mb-3 text-[0.78rem] text-world-muted">Hide it by itself when the material runs out (Production → Materials).</p>
            <div className="grid grid-cols-[minmax(0,1fr)_8rem] gap-3">
              <select value={v.materialId} onChange={(e) => set({ materialId: e.target.value })} aria-label="Material" className={`${field} pr-8`}>
                <option value="">Not linked</option>
                {materials.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} · {m.stock} {m.unit} left
                  </option>
                ))}
              </select>
              <input value={v.usesQty} onChange={(e) => set({ usesQty: e.target.value.replace(/[^\d.]/g, "") })} disabled={!v.materialId} inputMode="decimal" placeholder={mat ? `${mat.unit} a piece` : "Per piece"} aria-label="How much one piece takes" className={`${field} disabled:opacity-40`} />
            </div>
          </div>
          <div>
            <div className="mb-1.5 flex items-baseline justify-between">
              <span className={label}>Offered on</span>
              <span className="text-[0.76rem] text-world-muted">
                {linked.size} of {products.length} ·{" "}
                <button type="button" onClick={() => setLinked(new Set(list.map((p) => p.id)))} className="text-house-gold-deep hover:underline">
                  all shown
                </button>{" "}
                ·{" "}
                <button type="button" onClick={() => setLinked(new Set())} className="hover:underline">
                  none
                </button>
              </span>
            </div>
            <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find a product or category" className={`${field} mb-2`} />
            <ul className="max-h-56 overflow-y-auto rounded-[12px] border border-(--admin-line)">
              {list.map((p) => (
                <li key={p.id} className="border-b border-(--admin-line) last:border-0">
                  <label className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-house-ivory">
                    <input type="checkbox" checked={linked.has(p.id)} onChange={(e) => setLinked((was) => { const n = new Set(was); if (e.target.checked) n.add(p.id); else n.delete(p.id); return n; })} className="size-4 accent-[var(--house-ink)]" />
                    {p.image ? (
                      // eslint-disable-next-line @next/next/no-img-element -- a thumbnail
                      <img src={p.image} alt="" className="size-8 rounded-md object-cover object-top" />
                    ) : (
                      <span className="size-8 rounded-md bg-world-text/[0.06]" />
                    )}
                    <span className="min-w-0 flex-1 truncate text-[0.86rem]">{p.name}</span>
                    <span className="text-[0.74rem] text-world-muted">{p.category}</span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Preview and price */}
        <div className="flex flex-col gap-5 lg:sticky lg:top-0 lg:self-start">
          <div className="flex items-center justify-between">
            <p className="text-[0.9rem] font-medium">On the shop</p>
            <div className="flex rounded-[10px] border border-(--admin-line) bg-house-white p-0.5" role="group" aria-label="Device">
              {(["desktop", "mobile"] as const).map((d) => (
                <button key={d} type="button" aria-pressed={device === d} onClick={() => setDevice(d)} className={`min-h-7 rounded-lg px-3 text-[0.76rem] font-medium capitalize ${device === d ? "bg-house-ink text-house-ivory" : "text-world-muted"}`}>
                  {d}
                </button>
              ))}
            </div>
          </div>
          <div className="flex justify-center rounded-[14px] bg-(--admin-canvas) p-4">
            <div className={`overflow-hidden rounded-[10px] bg-world-bg shadow-[0_10px_30px_-12px_rgba(0,0,0,0.25)] transition-[width] duration-300 ${device === "mobile" ? "w-[340px]" : "w-full"}`} data-text-static>
              <div className={device === "mobile" ? "p-4" : "p-6"}>
                <p className="font-display text-[1.4rem] font-light leading-tight text-world-text">{base?.name ?? "A piece"}</p>
                <p className="mt-1 text-[0.95rem] text-world-text">{b ? rupees(b.total) : base?.price ? rupees(base.price) : "Price to be confirmed"}</p>
                <div className="mt-5">
                  <PersonaliseFields product={preview} picked={previewPick} missing={[]} onChange={() => {}} />
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-[14px] border border-(--admin-line) bg-house-white p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-[0.9rem] font-medium">Price & margin</p>
              <select value={sample} onChange={(e) => setSample(e.target.value)} aria-label="On which product" className="min-h-8 max-w-[14rem] rounded-lg border border-world-text/[0.14] bg-house-white px-2 text-[0.78rem] outline-none">
                {products
                  .filter((p) => p.price !== null)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
            </div>
            {b ? (
              <>
                <p className="text-[0.9rem] tabular-nums leading-relaxed">
                  Base {rupees(b.lines[0].price)} + {v.name || "this option"} {rupees(price)} = <span className="font-semibold">{rupees(b.total)}</span>
                </p>
                <p className={`mt-1 text-[0.86rem] ${b.low ? "font-medium text-house-oxblood" : b.margin === null ? "text-world-muted" : "text-house-moss"}`}>
                  {b.margin === null ? "Add the product's cost (Products → Price) to see the margin." : `Your margin: ${pct(b.margin)}${b.low ? ` — below your ${minMargin}% minimum` : ""}`}
                </p>
              </>
            ) : (
              <p className="text-[0.84rem] text-world-muted">Choose a priced product to see the total.</p>
            )}
          </div>
        </div>
      </div>

      <div className="sticky bottom-0 -mx-6 mt-8 flex items-center gap-2 border-t border-(--admin-line) bg-house-white px-6 py-4">
        {option && (
          <button
            type="button"
            onClick={() => {
              if (!window.confirm(`Remove ${option.name}? Its rules go with it.`)) return;
              start(async () => {
                const r = await deleteOption(toForm({ id: option.id }));
                toast(r.message, r.ok);
                if (r.ok) onClose();
              });
            }}
            className={buttonClass("danger")}
          >
            Remove
          </button>
        )}
        <button type="button" onClick={onClose} className={`${buttonClass("ghost")} ml-auto`}>
          Cancel
        </button>
        <button type="button" disabled={pending || !v.name.trim()} onClick={save} className={buttonClass("primary")}>
          {option ? "Save option" : "Add option"}
        </button>
      </div>
    </Drawer>
  );
}

// ── Templates: edit one, or apply it to products ────────────────────────────

function TemplatePanel({ template, mode, options, products, onClose }: { template: StudioTemplate | null; mode: "edit" | "apply"; options: LibOption[]; products: StudioProduct[]; onClose: () => void }) {
  const [name, setName] = useState(template?.name ?? "");
  const [description, setDescription] = useState(template?.description ?? "");
  const [chosen, setChosen] = useState<Set<string>>(new Set(template?.optionIds ?? []));
  const [targets, setTargets] = useState<Set<string>>(new Set());
  const [replace, setReplace] = useState(false);
  const [find, setFind] = useState("");
  const [pending, start] = useTransition();
  const flip = (s: Set<string>, id: string) => {
    const n = new Set(s);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    return n;
  };
  const go = () =>
    start(async () => {
      const r =
        mode === "edit"
          ? await saveTemplate(toForm({ ...(template && { id: template.id }), name, description, optionIds: JSON.stringify([...chosen]) }))
          : await applyTemplate(toForm({ templateId: template!.id, productIds: JSON.stringify([...targets]), mode: replace ? "replace" : "add" }));
      toast(r.message, r.ok);
      if (r.ok) onClose();
    });

  return (
    <Drawer title={mode === "apply" ? `Apply ${template?.name}` : template ? `Edit ${template.name}` : "New template"} onClose={onClose} narrow>
      {mode === "edit" ? (
        <div className="flex flex-col gap-5">
          <label>
            <span className={label}>Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Lehenga" className={field} />
          </label>
          <label>
            <span className={label}>A line about it</span>
            <input value={description} onChange={(e) => setDescription(e.target.value)} className={field} />
          </label>
          {TYPE_ORDER.map((t) => {
            const of = options.filter((o) => o.type === t);
            if (!of.length) return null;
            return (
              <fieldset key={t}>
                <legend className="mb-2 text-[0.84rem] font-medium">{TYPE_LABEL[t]}</legend>
                <div className="flex flex-wrap gap-1.5">
                  {of.map((o) => (
                    <button key={o.id} type="button" aria-pressed={chosen.has(o.id)} onClick={() => setChosen((s) => flip(s, o.id))} className={`min-h-8 rounded-lg border px-2.5 text-[0.8rem] transition-colors ${chosen.has(o.id) ? "border-house-ink bg-house-ink text-house-ivory" : "border-(--admin-line) bg-house-white hover:border-world-text/25"}`}>
                      {o.name}
                    </button>
                  ))}
                </div>
              </fieldset>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <p className="text-[0.86rem] leading-relaxed text-world-muted">The template&rsquo;s {template?.optionIds.length} options will be offered on the products you choose.</p>
          <div className="flex flex-col gap-2 rounded-[12px] border border-(--admin-line) p-3 text-[0.86rem]">
            <label className="flex cursor-pointer items-start gap-2.5">
              <input type="radio" checked={!replace} onChange={() => setReplace(false)} className="mt-1 accent-[var(--house-ink)]" />
              <span>
                <span className="font-medium">Add to what they offer</span>
                <span className="block text-[0.78rem] text-world-muted">Options they already have stay.</span>
              </span>
            </label>
            <label className="flex cursor-pointer items-start gap-2.5">
              <input type="radio" checked={replace} onChange={() => setReplace(true)} className="mt-1 accent-[var(--house-ink)]" />
              <span>
                <span className="font-medium">Replace their library options</span>
                <span className="block text-[0.78rem] text-world-muted">They offer exactly this template; options set on the product itself are untouched.</span>
              </span>
            </label>
          </div>
          <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find a product or category" className={field} />
          <ul className="max-h-[45vh] overflow-y-auto rounded-[12px] border border-(--admin-line)">
            {products
              .filter((p) => !find || p.name.toLowerCase().includes(find.toLowerCase()) || p.category?.toLowerCase().includes(find.toLowerCase()))
              .map((p) => (
                <li key={p.id} className="border-b border-(--admin-line) last:border-0">
                  <label className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-house-ivory">
                    <input type="checkbox" checked={targets.has(p.id)} onChange={() => setTargets((s) => flip(s, p.id))} className="size-4 accent-[var(--house-ink)]" />
                    <span className="min-w-0 flex-1 truncate text-[0.86rem]">{p.name}</span>
                    <span className="text-[0.74rem] text-world-muted">{p.category}</span>
                  </label>
                </li>
              ))}
          </ul>
        </div>
      )}
      <div className="sticky bottom-0 -mx-6 mt-8 flex justify-end gap-2 border-t border-(--admin-line) bg-house-white px-6 py-4">
        <button type="button" onClick={onClose} className={buttonClass("ghost")}>
          Cancel
        </button>
        <button type="button" disabled={pending || (mode === "edit" ? !name.trim() : targets.size === 0)} onClick={go} className={buttonClass("primary")}>
          {mode === "apply" ? `Apply to ${targets.size || ""} ${targets.size === 1 ? "product" : "products"}`.replace("  ", " ") : "Save template"}
        </button>
      </div>
    </Drawer>
  );
}

// ── Frames ──────────────────────────────────────────────────────────────────

export function Drawer({ title, onClose, narrow, children }: { title: string; onClose: () => void; narrow?: boolean; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={title} onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-house-black/40 backdrop-blur-[2px]" />
      <div className={`relative flex h-full w-full flex-col bg-house-white shadow-[-20px_0_60px_-20px_rgba(0,0,0,0.4)] ${narrow ? "max-w-xl" : "max-w-6xl"}`}>
        <header className="flex min-h-16 shrink-0 items-center justify-between gap-4 border-b border-(--admin-line) px-6">
          <h2 className="truncate font-display text-[1.5rem] font-light">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="flex size-9 items-center justify-center rounded-[10px] text-world-muted hover:bg-world-text/[0.06] hover:text-world-text">
            <CloseIcon />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pt-6">{children}</div>
      </div>
    </div>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-house-black/40 backdrop-blur-[2px]" />
      <div className="relative w-full max-w-lg rounded-2xl border border-(--admin-line) bg-house-white p-6 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.55)]">
        <p className="mb-4 font-display text-[1.5rem] font-light">{title}</p>
        {children}
      </div>
    </div>
  );
}
