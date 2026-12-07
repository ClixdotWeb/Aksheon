"use client";

import { useState } from "react";
import { deleteBanner, saveBanner } from "@/app/admin/(panel)/marketing/actions";
import { ImagesEditor } from "../editors";
import { ActionForm, SubmitButton } from "../forms";
import { DateField } from "../DateField";
import { card } from "../ui";

export type BannerValues = { id?: string; title: string; subtitle: string; image: string; mobileImage: string; link: string; linkLabel: string; placement: "HOME" | "CATEGORY"; target: string; startsAt: string; endsAt: string; active: boolean };

const field = "min-h-10 w-full rounded-[10px] border border-world-text/[0.14] bg-house-white px-3.5 text-[0.9rem] text-world-text outline-none transition-colors focus:border-house-gold-deep";
const label = "mb-1.5 block text-[0.8rem] font-medium text-world-text/80";

/** A banner with its dates, and how it will look on a computer and on a phone. */
export function BannerEditor({ banner, targets }: { banner: BannerValues; targets: { value: string; label: string }[] }) {
  const [b, setB] = useState(banner);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const set = (patch: Partial<BannerValues>) => setB((was) => ({ ...was, ...patch }));
  const img = device === "mobile" && b.mobileImage ? b.mobileImage : b.image;

  return (
    <section className={`${card} p-5 md:p-6`}>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <ActionForm action={saveBanner} className="flex flex-col gap-4">
          {b.id && <input type="hidden" name="id" value={b.id} />}
          <input type="hidden" name="image" value={b.image} />
          <input type="hidden" name="mobileImage" value={b.mobileImage} />
          {b.id && b.active && <input type="hidden" name="active" value="on" />}
          <label>
            <span className={label}>Title</span>
            <input name="title" value={b.title} onChange={(e) => set({ title: e.target.value })} placeholder="e.g. The Festive Edit" className={field} />
          </label>
          <label>
            <span className={label}>A line under it</span>
            <input name="subtitle" value={b.subtitle} onChange={(e) => set({ subtitle: e.target.value })} className={field} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <ImagesEditor name="banner-desktop" label="Image (computer)" single defaultValue={b.image ? [{ src: b.image }] : []} onChange={(x) => set({ image: x[0]?.src ?? "" })} />
            <ImagesEditor name="banner-mobile" label="Image (phone, optional)" single defaultValue={b.mobileImage ? [{ src: b.mobileImage }] : []} onChange={(x) => set({ mobileImage: x[0]?.src ?? "" })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className={label}>Button</span>
              <input name="linkLabel" value={b.linkLabel} onChange={(e) => set({ linkLabel: e.target.value })} placeholder="Discover the edit" className={field} />
            </label>
            <label>
              <span className={label}>Goes to</span>
              <input name="link" value={b.link} onChange={(e) => set({ link: e.target.value })} placeholder="/elements/couture" className={field} />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className={label}>Shown on</span>
              <select name="placement" value={b.placement} onChange={(e) => set({ placement: e.target.value as BannerValues["placement"] })} className={`${field} pr-8`}>
                <option value="HOME">The home page</option>
                <option value="CATEGORY">A collection&rsquo;s page</option>
              </select>
            </label>
            {b.placement === "CATEGORY" && (
              <label>
                <span className={label}>Which</span>
                <select name="target" value={b.target} onChange={(e) => set({ target: e.target.value })} className={`${field} pr-8`}>
                  <option value="">Choose…</option>
                  {targets.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </label>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className={label}>From</span>
              <DateField name="startsAt" label="From" placeholder="From now" value={b.startsAt} onChange={(v) => set({ startsAt: v })} />
            </label>
            <label>
              <span className={label}>Until</span>
              <DateField name="endsAt" label="Until" placeholder="No end" value={b.endsAt} onChange={(v) => set({ endsAt: v })} />
            </label>
          </div>
          <p className="text-[0.76rem] text-world-muted">Empty dates: shown from now, with no end. It appears on the shop between its dates, then takes itself down.</p>
          <div>
            <SubmitButton disabled={!b.title || !b.image}>{b.id ? "Save banner" : "Add banner"}</SubmitButton>
          </div>
        </ActionForm>

        <div className="flex flex-col gap-3">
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
            <div className={`relative overflow-hidden rounded-[10px] bg-house-black shadow-[0_10px_30px_-12px_rgba(0,0,0,0.35)] transition-[width] duration-300 ${device === "mobile" ? "aspect-[4/5] w-[300px]" : "aspect-[16/7] w-full"}`}>
              {img ? (
                // eslint-disable-next-line @next/next/no-img-element -- the banner as uploaded
                <img src={img} alt="" className="absolute inset-0 size-full object-cover" />
              ) : (
                <span className="absolute inset-0 flex items-center justify-center text-[0.8rem] text-house-champagne/50">Add an image</span>
              )}
              <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-house-black/75 via-house-black/20 to-transparent" />
              <div className={`absolute inset-x-0 bottom-0 flex flex-col items-center text-center ${device === "mobile" ? "p-5" : "p-8"}`}>
                <p className={`font-display font-light uppercase tracking-[0.14em] text-house-champagne ${device === "mobile" ? "text-[1.5rem]" : "text-[2.2rem]"}`}>{b.title || "The title"}</p>
                {b.subtitle && <p className="mt-1 text-[0.84rem] text-house-champagne/80">{b.subtitle}</p>}
                {b.linkLabel && <span className="mt-4 border border-house-champagne/70 px-5 py-2 text-[0.66rem] uppercase tracking-[0.3em] text-house-champagne">{b.linkLabel}</span>}
              </div>
            </div>
          </div>
          {b.id && (
            <ActionForm action={deleteBanner} confirm={{ title: `Remove “${b.title}”?`, label: "Remove", danger: true }}>
              <input type="hidden" name="id" value={b.id} />
              <SubmitButton variant="ghost" small>
                Remove banner
              </SubmitButton>
            </ActionForm>
          )}
        </div>
      </div>
    </section>
  );
}
