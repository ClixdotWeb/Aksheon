"use client";

import { useEffect, useState } from "react";
import { saveHero } from "@/app/admin/(panel)/contents/actions";
import type { HeroPicture } from "@/lib/commerce/house";
import { ImagesEditor } from "./editors";
import { ActionForm, SubmitButton } from "./forms";
import { card } from "./ui";

const HOUSE = { photo: "/assets/hero/veil-arches.jpg", arch: "/assets/hero/haveli-night.jpg" };
const ARCH_RADIUS = "50% 50% 0% 0% / 35.7% 35.7% 0% 0%";

/** The point of a picture kept in view: shown as a gold ring, moved by a click (or the arrow keys). */
function FocusPicker({ src, x, y, onPick, label }: { src: string; x: number; y: number; onPick: (x: number, y: number) => void; label: string }) {
  return (
    <div className="flex justify-center overflow-hidden rounded-[12px] bg-house-black/90">
      <div className="relative">
      {/* eslint-disable-next-line @next/next/no-img-element -- the picture as uploaded */}
      <img
        src={src}
        alt=""
        draggable={false}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          onPick(Math.round(((e.clientX - r.left) / r.width) * 100), Math.round(((e.clientY - r.top) / r.height) * 100));
        }}
        className="mx-auto block max-h-[26rem] w-auto max-w-full cursor-crosshair select-none"
      />
      <button
        type="button"
        aria-label={`${label}: ${x}% across, ${y}% down. Move it with the arrow keys.`}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 10 : 2;
          const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
          if (d) {
            e.preventDefault();
            onPick(Math.max(0, Math.min(100, x + d[0])), Math.max(0, Math.min(100, y + d[1])));
          }
        }}
        className="pointer-events-auto absolute size-9 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-house-gold bg-house-gold/20 shadow-[0_0_0_3px_rgba(0,0,0,0.35)] outline-none focus-visible:ring-4 focus-visible:ring-house-gold/40"
        style={{ left: `${x}%`, top: `${y}%` }}
      >
        <span className="absolute left-1/2 top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-house-gold" />
      </button>
      </div>
    </div>
  );
}

/** Whether a picture suits its place: big enough, and the right way round. */
function useQuality(src: string, want: "landscape" | "portrait") {
  const [size, setSize] = useState<{ src: string; w: number; h: number } | null>(null);
  useEffect(() => {
    const img = new Image();
    img.onload = () => setSize({ src, w: img.naturalWidth, h: img.naturalHeight });
    img.src = src;
  }, [src]);
  if (!size || size.src !== src) return null;
  const notes: { tone: "good" | "warn"; text: string }[] = [];
  const min = want === "landscape" ? 1800 : 900;
  if (size.w < min) notes.push({ tone: "warn", text: `${size.w} × ${size.h} px: it may look soft on large screens. ${want === "landscape" ? "2400 px wide" : "1200 px wide"} or more is best.` });
  if (want === "landscape" && size.h > size.w) notes.push({ tone: "warn", text: "This one stands upright: on a computer its top and bottom are cut away. Set the point to keep the face, or choose a landscape photograph." });
  if (want === "portrait" && size.w > size.h * 1.1) notes.push({ tone: "warn", text: "This one lies wide: the arch is tall, so its sides are cut away. Set the point to keep what matters." });
  if (!notes.length) notes.push({ tone: "good", text: `${size.w} × ${size.h} px: a fine size and shape for this place.` });
  return notes;
}

function Notes({ notes }: { notes: { tone: "good" | "warn"; text: string }[] | null }) {
  if (!notes) return null;
  return (
    <ul className="flex flex-col gap-1">
      {notes.map((n) => (
        <li key={n.text} className={`flex items-start gap-2 text-[0.8rem] leading-relaxed ${n.tone === "warn" ? "text-house-gold-deep" : "text-house-moss"}`}>
          <span aria-hidden className="mt-[0.45rem] size-1.5 shrink-0 rounded-full bg-current" />
          {n.text}
        </li>
      ))}
    </ul>
  );
}

/**
 * The home page's opening: the full-screen photograph, and the one revealed in the arch as the page
 * scrolls. Upload, choose the point to keep in view, see it as a computer and a phone will. The
 * animation itself never changes: only the pictures.
 */
export function HeroEditor({ current }: { current: { photo: HeroPicture | null; arch: HeroPicture | null } }) {
  const [photo, setPhoto] = useState<HeroPicture | null>(current.photo);
  const [arch, setArch] = useState<HeroPicture | null>(current.arch);
  const [device, setDevice] = useState<"desktop" | "phone">("desktop");
  const photoSrc = photo?.src ?? HOUSE.photo;
  const archSrc = arch?.src ?? HOUSE.arch;
  const px = photo?.x ?? 50;
  const py = photo?.y ?? 50;
  const pmx = photo?.mx ?? (photo ? px : 30);
  const pmy = photo?.my ?? (photo ? py : 50);
  const ax = arch?.x ?? 50;
  const ay = arch?.y ?? 62;
  const photoNotes = useQuality(photoSrc, "landscape");
  const archNotes = useQuality(archSrc, "portrait");
  const setPhotoPoint = (x: number, y: number) => setPhoto((p) => ({ ...(p ?? { src: HOUSE.photo, alt: "" }), ...(device === "phone" ? { mx: x, my: y, x: p?.x ?? 50, y: p?.y ?? 50 } : { x, y, mx: p?.mx ?? x, my: p?.my ?? y }) }));

  return (
    <ActionForm action={saveHero} className="flex flex-col gap-6">
      <input type="hidden" name="photo" value={JSON.stringify(photo)} />
      <input type="hidden" name="arch" value={JSON.stringify(arch)} />

      {/* 1 · The full-screen photograph */}
      <section className={`${card} p-5 md:p-6`}>
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[1rem] font-medium">The opening photograph</h2>
            <p className="text-[0.82rem] text-world-muted">Fills the screen as the page opens, under “Woven in light”. Best: a landscape photograph, 2400 px wide or more.</p>
          </div>
          <div className="flex rounded-[10px] border border-(--admin-line) bg-house-white p-0.5" role="group" aria-label="Preview on">
            {(["desktop", "phone"] as const).map((d) => (
              <button key={d} type="button" aria-pressed={device === d} onClick={() => setDevice(d)} className={`min-h-8 rounded-lg px-3 text-[0.78rem] font-medium ${device === d ? "bg-house-ink text-house-ivory" : "text-world-muted"}`}>
                {d === "desktop" ? "Computer" : "Phone"}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-6 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <div className="flex flex-col gap-4">
            <ImagesEditor key={photo ? "photo" : "house-photo"} name="hero-photo-upload" label="" single defaultValue={photo ? [{ src: photo.src }] : []} onChange={(imgs) => setPhoto(imgs[0] ? { src: imgs[0].src, alt: "", x: 50, y: 45, mx: 50, my: 45 } : null)} />
            <div>
              <p className="mb-2 text-[0.8rem] font-medium text-world-text/80">Click what must stay in view {device === "phone" ? "on a phone" : "on a computer"}</p>
              <FocusPicker src={photoSrc} x={device === "phone" ? pmx : px} y={device === "phone" ? pmy : py} onPick={setPhotoPoint} label="Point kept in view" />
            </div>
            <Notes notes={photoNotes} />
          </div>

          {/* As the hero shows it: the same crop, the same shading, the same words */}
          <div className="flex items-start justify-center rounded-[14px] bg-(--admin-canvas) p-4">
            <div className={`relative overflow-hidden rounded-[10px] bg-house-black shadow-[0_14px_40px_-16px_rgba(0,0,0,0.45)] ${device === "phone" ? "aspect-[9/19] w-[230px]" : "aspect-[16/9] w-full"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- the preview */}
              <img src={photoSrc} alt="" className="absolute inset-x-0 top-0 h-[116%] w-full object-cover" style={{ objectPosition: device === "phone" ? `${pmx}% ${pmy}%` : `${px}% ${py}%` }} />
              <span aria-hidden className="absolute inset-x-0 top-0 h-1/5 bg-gradient-to-b from-house-black/55 to-transparent" />
              <span aria-hidden className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-house-black/80 via-house-black/30 to-transparent" />
              <div className={`absolute inset-x-0 flex flex-col items-center px-4 text-center text-house-ivory ${device === "phone" ? "bottom-[11%]" : "bottom-[13%]"}`}>
                <p className={`label-caps text-house-gold-light ${device === "phone" ? "text-[0.4rem]" : "text-[0.5rem]"}`}>The House of Akshat Nair</p>
                <p className={`mt-1.5 font-display tracking-[0.08em] ${device === "phone" ? "text-[0.95rem]" : "text-[1.4rem]"}`}>WOVEN IN LIGHT</p>
                <p className={`mt-1 max-w-[80%] text-house-ivory/80 ${device === "phone" ? "text-[0.45rem]" : "text-[0.55rem]"}`}>The new collection, cut and embroidered by hand in the atelier.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2 · The arch */}
      <section className={`${card} p-5 md:p-6`}>
        <div className="mb-5">
          <h2 className="text-[1rem] font-medium">The arch photograph</h2>
          <p className="text-[0.82rem] text-world-muted">Revealed inside the ivory arch as the page scrolls, then grows to fill the screen. Best: an upright photograph, 1200 px wide or more.</p>
        </div>
        <div className="grid gap-6 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <div className="flex flex-col gap-4">
            <ImagesEditor key={arch ? "arch" : "house-arch"} name="hero-arch-upload" label="" single defaultValue={arch ? [{ src: arch.src }] : []} onChange={(imgs) => setArch(imgs[0] ? { src: imgs[0].src, alt: "", x: 50, y: 50 } : null)} />
            <div>
              <p className="mb-2 text-[0.8rem] font-medium text-world-text/80">Click what must stay in view</p>
              <FocusPicker src={archSrc} x={ax} y={ay} onPick={(x, y) => setArch((a) => ({ ...(a ?? { src: HOUSE.arch, alt: "" }), x, y }))} label="Point kept in view" />
            </div>
            <Notes notes={archNotes} />
          </div>
          <div className="flex items-center justify-center rounded-[14px] bg-house-ivory p-6">
            <div className="relative aspect-[3/4.2] w-[min(60%,260px)] overflow-hidden ring-1 ring-house-gold/50" style={{ borderRadius: ARCH_RADIUS }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- the preview */}
              <img src={archSrc} alt="" className="absolute inset-0 size-full object-cover" style={{ objectPosition: `${ax}% ${ay}%` }} />
            </div>
          </div>
        </div>
      </section>

      <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-(--admin-line) bg-house-white/95 p-3 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.4)] backdrop-blur">
        <p className="px-2 text-[0.8rem] text-world-muted">The animation stays as it is; only the pictures change.</p>
        <div className="flex gap-2">
          {(photo || arch) && (
            <button
              type="button"
              onClick={() => {
                setPhoto(null);
                setArch(null);
              }}
              className="min-h-[2.375rem] rounded-[10px] px-4 text-[0.84rem] font-medium text-world-muted hover:bg-world-text/[0.05] hover:text-world-text"
            >
              Use the house&rsquo;s own pictures
            </button>
          )}
          <SubmitButton>Save the home page</SubmitButton>
        </div>
      </div>
    </ActionForm>
  );
}
