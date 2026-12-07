"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import type { ShopBanner } from "@/lib/commerce/house";

const noop = () => () => {};
const minute = () => Math.floor(Date.now() / 60_000) * 60_000;

/**
 * A banner from Marketing → Banners, shown only between its dates (checked in the browser, so the
 * page itself can stay cached). Full width, the image as hero, the words on a dark scrim (CLAUDE.md §2.2).
 */
export function LiveBanner({ banners }: { banners: ShopBanner[] }) {
  // The time, to the minute, in the browser only (the server renders no banner, so the page stays cacheable)
  const now = useSyncExternalStore(noop, minute, () => null);
  const b = now === null ? null : (banners.find((x) => (!x.startsAt || x.startsAt <= now) && (!x.endsAt || x.endsAt >= now)) ?? null);
  if (!b) return null;
  const words = (
    <div className="relative flex h-full flex-col items-center justify-end px-6 pb-12 text-center md:pb-16">
      <p className="heading-caps text-[clamp(1.8rem,4vw,3.4rem)] text-house-champagne">{b.title}</p>
      {b.subtitle && <p className="mt-3 max-w-xl text-[1rem] text-house-champagne/85">{b.subtitle}</p>}
      {b.link && b.linkLabel && <span className="label-caps mt-7 inline-flex min-h-12 items-center border border-house-champagne/70 px-9 text-[0.66rem] text-house-champagne transition-colors duration-500 group-hover:bg-house-champagne group-hover:text-house-black">{b.linkLabel}</span>}
    </div>
  );
  const body = (
    <>
      <picture>
        {b.mobileImage && <source media="(max-width: 767px)" srcSet={b.mobileImage} />}
        <img src={b.image} alt="" className="absolute inset-0 size-full object-cover transition-transform duration-[1600ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.02]" />
      </picture>
      <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-house-black/75 via-house-black/25 to-transparent" />
      {words}
    </>
  );
  const frame = "group relative block aspect-[4/5] w-full overflow-hidden bg-house-black md:aspect-[16/7]";
  return (
    <section aria-label={b.title} className="motion-safe:animate-rise">
      {b.link ? (
        <Link href={b.link} className={frame}>
          {body}
        </Link>
      ) : (
        <div className={frame}>{body}</div>
      )}
    </section>
  );
}
