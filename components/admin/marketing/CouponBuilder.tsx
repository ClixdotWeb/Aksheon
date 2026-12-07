"use client";

import { useState } from "react";
import { deleteCoupon, saveCoupon } from "@/app/admin/(panel)/marketing/actions";
import { couponSummary, overlaps, type CouponLike } from "@/lib/marketing";
import { ActionForm, SubmitButton } from "../forms";
import { DateField } from "../DateField";
import { card } from "../ui";

export type BuilderCoupon = CouponLike & { id?: string; categoryId?: string | null; owner?: string | null; ownerKind?: string | null; active?: boolean; note?: string | null };
type Prod = { id: string; name: string; price: number | null; cost: number | null; category: string | null; customizable: boolean };

const field = "min-h-10 w-full rounded-[10px] border border-world-text/[0.14] bg-house-white px-3.5 text-[0.9rem] text-world-text outline-none transition-colors focus:border-house-gold-deep";
const label = "mb-1.5 block text-[0.8rem] font-medium text-world-text/80";
const day = (d: Date | string | null | undefined) => (d ? new Date(d).toISOString().slice(0, 10) : "");

/** A coupon, built with its meaning in words underneath, and warnings before it costs the house. */
export function CouponBuilder({ coupon, others, categories, products }: { coupon: BuilderCoupon | null; others: (CouponLike & { id: string; active: boolean })[]; categories: { id: string; name: string }[]; products: Prod[] }) {
  const [c, setC] = useState<BuilderCoupon>(coupon ?? { code: "", type: "PERCENT", value: 10, appliesTo: "ALL", combinable: false, perCustomer: 1 });
  const [showLoss, setShowLoss] = useState(false);
  const set = (patch: Partial<BuilderCoupon>) => setC((was) => ({ ...was, ...patch }));
  const categoryName = categories.find((x) => x.id === c.categoryId)?.name ?? null;
  const live = { ...c, categoryName };
  const clashes = others.filter((o) => o.active && o.id !== c.id && !(c.combinable && o.combinable) && overlaps(live, o));
  // Pieces that would sell below their cost at this discount
  const inScope = products.filter((p) => p.price !== null && (c.appliesTo === "ALL" || (c.appliesTo === "CUSTOM" ? p.customizable : p.category === categoryName)));
  const after = (price: number) => (c.type === "PERCENT" ? price * (1 - Math.min(90, c.value) / 100) : c.type === "FLAT" ? price - c.value : price);
  const losses = inScope.filter((p) => p.cost !== null && after(p.price!) < p.cost!);
  const unknown = inScope.filter((p) => p.cost === null).length;

  return (
    <section className={`${card} p-5 md:p-6`}>
      <ActionForm action={saveCoupon} className="flex flex-col gap-5">
        {c.id && <input type="hidden" name="id" value={c.id} />}
        {c.id && c.active && <input type="hidden" name="active" value="on" />}
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            <span className={label}>Code</span>
            <input name="code" value={c.code} onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "") })} placeholder="e.g. DIWALI20" className={`${field} font-medium tracking-[0.08em]`} />
          </label>
          <label>
            <span className={label}>Gives</span>
            <select name="type" value={c.type} onChange={(e) => set({ type: e.target.value as CouponLike["type"] })} className={`${field} pr-8`}>
              <option value="PERCENT">% off</option>
              <option value="FLAT">₹ off</option>
              <option value="FREE_ADDON">A free add-on</option>
            </select>
          </label>
          {c.type === "FREE_ADDON" ? (
            <label className="sm:col-span-2">
              <span className={label}>Which add-on</span>
              <input name="addon" value={c.addon ?? ""} onChange={(e) => set({ addon: e.target.value })} placeholder="Hand-embroidered monogram" className={field} />
            </label>
          ) : (
            <label>
              <span className={label}>{c.type === "PERCENT" ? "Percent off" : "Rupees off"}</span>
              <input name="value" value={c.value || ""} onChange={(e) => set({ value: Number(e.target.value.replace(/[^\d]/g, "")) || 0 })} inputMode="numeric" className={`${field} tabular-nums`} />
            </label>
          )}
          <label>
            <span className={label}>On</span>
            <select name="appliesTo" value={c.appliesTo} onChange={(e) => set({ appliesTo: e.target.value as CouponLike["appliesTo"] })} className={`${field} pr-8`}>
              <option value="ALL">Everything</option>
              <option value="CATEGORY">One category</option>
              <option value="CUSTOM">Custom pieces only</option>
            </select>
          </label>
          {c.appliesTo === "CATEGORY" && (
            <label>
              <span className={label}>Category</span>
              <select name="categoryId" value={c.categoryId ?? ""} onChange={(e) => set({ categoryId: e.target.value })} className={`${field} pr-8`}>
                <option value="">Choose…</option>
                {categories.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
            </label>
          )}
          <label>
            <span className={label}>Minimum order (₹)</span>
            <input name="minOrder" value={c.minOrder ?? ""} onChange={(e) => set({ minOrder: Number(e.target.value.replace(/[^\d]/g, "")) || null })} inputMode="numeric" placeholder="None" className={field} />
          </label>
          <label>
            <span className={label}>Uses per customer</span>
            <input name="perCustomer" value={c.perCustomer ?? ""} onChange={(e) => set({ perCustomer: Number(e.target.value.replace(/[^\d]/g, "")) || null })} inputMode="numeric" placeholder="No limit" className={field} />
          </label>
          <label>
            <span className={label}>Uses in all</span>
            <input name="usageLimit" value={c.usageLimit ?? ""} onChange={(e) => set({ usageLimit: Number(e.target.value.replace(/[^\d]/g, "")) || null })} inputMode="numeric" placeholder="No limit" className={field} />
          </label>
          <label>
            <span className={label}>From</span>
            <DateField name="startsAt" label="From" placeholder="From now" value={day(c.startsAt)} onChange={(v) => set({ startsAt: v || null })} />
          </label>
          <label>
            <span className={label}>Until</span>
            <DateField name="endsAt" label="Until" placeholder="No end" value={day(c.endsAt)} onChange={(v) => set({ endsAt: v || null })} />
          </label>
          <label className="flex items-center gap-2.5 text-[0.88rem] sm:col-span-2">
            <input type="checkbox" name="combinable" checked={Boolean(c.combinable)} onChange={(e) => set({ combinable: e.target.checked })} className="size-4 accent-[var(--house-ink)]" />
            Can be used together with other coupons
          </label>
        </div>

        <details className="rounded-[12px] border border-(--admin-line) p-4" open={Boolean(c.ownerKind)}>
          <summary className="cursor-pointer text-[0.88rem] font-medium">An influencer&rsquo;s or affiliate&rsquo;s code</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <select name="ownerKind" value={c.ownerKind ?? ""} onChange={(e) => set({ ownerKind: e.target.value || null })} aria-label="Whose" className={`${field} pr-8`}>
              <option value="">The house&rsquo;s own</option>
              <option value="INFLUENCER">An influencer&rsquo;s</option>
              <option value="AFFILIATE">An affiliate&rsquo;s</option>
            </select>
            <input name="owner" value={c.owner ?? ""} onChange={(e) => set({ owner: e.target.value })} disabled={!c.ownerKind} placeholder="Their name or handle" className={`${field} disabled:opacity-40`} />
          </div>
          <p className="mt-2 text-[0.76rem] text-world-muted">Sales and revenue by their code show in Coupons and Results.</p>
        </details>

        {/* What it means, and what to watch */}
        <div className="flex flex-col gap-2" role="status">
          <p className="rounded-[12px] bg-house-gold/[0.08] px-4 py-3 text-[0.92rem] leading-relaxed">
            <span className="font-medium">{c.code || "This coupon"}</span> {couponSummary(live).replace(/^Gives/, "gives")}
          </p>
          {clashes.length > 0 && (
            <p className="rounded-[12px] border border-house-gold/50 bg-house-gold/[0.05] px-4 py-3 text-[0.86rem]">
              Overlaps {clashes.map((x) => x.code).join(", ")}, live at the same time on the same pieces. Can they be used together? Tick “Can be used together” on both if so; otherwise a client gets only the larger one.
            </p>
          )}
          {losses.length > 0 && (
            <div className="rounded-[12px] border border-house-oxblood/25 bg-house-oxblood/[0.05] px-4 py-3 text-[0.86rem] text-house-oxblood">
              At this discount, {losses.length} {losses.length === 1 ? "product would sell" : "products would sell"} at a loss.{" "}
              <button type="button" onClick={() => setShowLoss(!showLoss)} className="font-medium underline underline-offset-4">
                {showLoss ? "Hide them" : "View them"}
              </button>
              {showLoss && (
                <ul className="mt-2 text-world-text">
                  {losses.map((p) => (
                    <li key={p.id} className="flex justify-between gap-3 py-0.5">
                      <span>{p.name}</span>
                      <span className="tabular-nums text-world-muted">₹{Math.round(after(p.price!)).toLocaleString("en-IN")} vs cost ₹{p.cost!.toLocaleString("en-IN")}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {unknown > 0 && c.type !== "FREE_ADDON" && <p className="text-[0.76rem] text-world-muted">{unknown} of the {inScope.length} pieces have no cost recorded, so their margin cannot be checked.</p>}
        </div>

        <div className="flex flex-wrap gap-2">
          <SubmitButton disabled={!c.code}>{c.id ? "Save coupon" : "Create coupon"}</SubmitButton>
        </div>
      </ActionForm>
      {c.id && (
        <ActionForm action={deleteCoupon} confirm={{ title: `Remove ${c.code}?`, body: "Orders that used it keep their discount.", label: "Remove", danger: true }} className="mt-4 border-t border-(--admin-line) pt-4">
          <input type="hidden" name="id" value={c.id} />
          <SubmitButton variant="ghost" small>
            Remove coupon
          </SubmitButton>
        </ActionForm>
      )}
    </section>
  );
}
