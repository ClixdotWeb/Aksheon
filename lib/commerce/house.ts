import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db, readJson } from "@/lib/db";

// What the shop shows from the house's own hands: approved reviews of a piece, and the banners
// running now. Cached, and refreshed the moment the admin approves a review or changes a banner.

export type ShopReview = { id: string; name: string; rating: number; title: string | null; body: string; photos: string[]; reply: string | null; date: string };

export async function loadReviews(productId: string): Promise<ShopReview[]> {
  "use cache";
  cacheTag("reviews");
  cacheLife("hours");
  try {
    const rows = await db.review.findMany({ where: { productId, status: "APPROVED" }, orderBy: { createdAt: "desc" }, take: 30 });
    return rows.map((r) => ({ id: r.id, name: r.name, rating: r.rating, title: r.title, body: r.body, photos: readJson<string[]>(r.photos, []), reply: r.reply, date: r.createdAt.toISOString() }));
  } catch {
    return [];
  }
}

export type ShopBanner = { id: string; title: string; subtitle: string | null; image: string; mobileImage: string | null; link: string | null; linkLabel: string | null; startsAt: number | null; endsAt: number | null };

/** Banners for a place (the home page, or a collection), with their dates: the page shows those live now. */
export async function loadBanners(placement: "HOME" | "CATEGORY", target?: string): Promise<ShopBanner[]> {
  "use cache";
  cacheTag("banners");
  cacheLife("hours");
  try {
    const rows = await db.banner.findMany({ where: { active: true, placement, ...(target && { target }) }, orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] });
    return rows.map((b) => ({ id: b.id, title: b.title, subtitle: b.subtitle, image: b.image, mobileImage: b.mobileImage, link: b.link, linkLabel: b.linkLabel, startsAt: b.startsAt?.getTime() ?? null, endsAt: b.endsAt?.getTime() ?? null }));
  } catch {
    return [];
  }
}

/** The home hero's photographs, as chosen in Admin → Contents → Home page (null: the house's own). */
export type HeroPicture = { src: string; alt: string; x: number; y: number; mx?: number; my?: number };
export type HeroPictures = { photo: HeroPicture | null; arch: HeroPicture | null };

export async function loadHero(): Promise<HeroPictures> {
  "use cache";
  cacheTag("content");
  cacheLife("hours");
  try {
    const row = await db.setting.findUnique({ where: { key: "homeHero" } });
    const v = readJson<Partial<HeroPictures>>(row?.value, {});
    const ok = (p: unknown): p is HeroPicture => !!p && typeof (p as HeroPicture).src === "string" && (p as HeroPicture).src.length > 0;
    return { photo: ok(v.photo) ? v.photo : null, arch: ok(v.arch) ? v.arch : null };
  } catch {
    return { photo: null, arch: null };
  }
}
