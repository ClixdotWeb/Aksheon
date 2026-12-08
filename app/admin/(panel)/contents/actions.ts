"use server";

import { refresh } from "next/cache";
import { db, readJson } from "@/lib/db";
import { adminFor } from "@/lib/admin/auth";
import { CONTENT_KINDS, type ContentKind } from "@/lib/admin/constants";
import { logActivity, setSetting } from "@/lib/admin/log";
import { attempt, fail, FormReader, ok } from "@/lib/admin/result";
import { refreshStorefront } from "@/lib/admin/storefront";

const KINDS = Object.keys(CONTENT_KINDS) as ContentKind[];

export async function saveContent(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("contents");
    const f = new FormReader(form);
    const id = f.optional("id");
    const kind = f.oneOf("kind", KINDS, "PAGE");
    const title = f.text("title", { required: "Please give it a title.", max: 200 });
    const slug = ["PAGE", "POST"].includes(kind) ? f.slug("slug", title) : f.text("slug") || title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const status = f.oneOf("status", ["DRAFT", "PUBLISHED", "SCHEDULED"] as const, "DRAFT");
    const publishAt = f.date("publishAt");
    const link = f.optional("link");
    if (status === "SCHEDULED" && !publishAt) f.errors.publishAt = "When should it be published?";
    if (status === "SCHEDULED" && publishAt && publishAt < new Date()) f.errors.publishAt = "Choose a time still to come.";
    if (link && !/^(\/|https?:\/\/|mailto:)/.test(link)) f.errors.link = "Start with / for a page of the site, or https:// for elsewhere.";
    if (f.failed) return f.failure();
    if (await db.contentEntry.findFirst({ where: { kind, slug, NOT: id ? { id } : undefined } })) return fail("Another entry of this kind uses that address.", { slug: "Already in use." });
    const data = {
      kind,
      title,
      slug,
      body: f.text("body", { max: 50_000 }),
      image: f.optional("image"),
      link,
      data: JSON.stringify({ column: f.text("column") || undefined, subtitle: f.text("subtitle") || undefined, cta: f.text("cta") || undefined }),
      status,
      publishAt: status === "SCHEDULED" ? publishAt : status === "PUBLISHED" ? (publishAt ?? new Date()) : null,
    };
    let entryId = id;
    if (id) await db.contentEntry.update({ where: { id }, data });
    else {
      const last = await db.contentEntry.aggregate({ where: { kind }, _max: { sortOrder: true } });
      entryId = (await db.contentEntry.create({ data: { ...data, sortOrder: (last._max.sortOrder ?? -1) + 1 } })).id;
    }
    await logActivity(admin, id ? "Updated content" : "Created content", "content", entryId, `${CONTENT_KINDS[kind]}: ${title}`);
    refreshStorefront("content");
    refresh();
    return ok(`${title} ${status === "PUBLISHED" ? "published" : status === "SCHEDULED" ? "scheduled" : "saved as a draft"}.`, id ? {} : { redirect: `/admin/contents/${entryId}` });
  });
}

export async function reorderContent(ids: string[]) {
  return attempt(async () => {
    await adminFor("contents");
    await db.$transaction(ids.map((id, i) => db.contentEntry.update({ where: { id }, data: { sortOrder: i } })));
    refreshStorefront("content");
    refresh();
    return ok("Order saved.");
  });
}

export async function deleteContent(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("contents");
    const c = await db.contentEntry.findUnique({ where: { id: String(form.get("id")) } });
    if (!c) return fail("That entry no longer exists.");
    await db.contentEntry.delete({ where: { id: c.id } });
    await logActivity(admin, "Deleted content", "content", c.id, c.title);
    refreshStorefront("content");
    return ok(`${c.title} deleted.`, { redirect: `/admin/contents?kind=${c.kind}` });
  });
}

/** The home hero's two photographs and the point of each kept in view (or back to the house's own). */
export async function saveHero(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("contents");
    const pic = (k: string) => {
      const v = readJson<{ src?: string; alt?: string; x?: number; y?: number; mx?: number; my?: number } | null>(String(form.get(k) ?? "null"), null);
      if (!v?.src || !/^\/(media|assets)\//.test(v.src)) return null;
      const pct = (n: unknown, d: number) => Math.max(0, Math.min(100, Math.round(Number(n ?? d))));
      return { src: v.src, alt: String(v.alt ?? "").slice(0, 200) || "A photograph from the house's latest campaign", x: pct(v.x, 50), y: pct(v.y, 50), mx: pct(v.mx ?? v.x, 50), my: pct(v.my ?? v.y, 50) };
    };
    const value = { photo: pic("photo"), arch: pic("arch") };
    await setSetting("homeHero", value);
    await logActivity(admin, "Changed the home page pictures", "setting", "homeHero", [value.photo ? "photo" : "house photo", value.arch ? "arch" : "house arch"].join(", "));
    refreshStorefront("content");
    return ok("The home page shows the new pictures.");
  });
}

/** The virtual try-on's model photographs (Contents → Try-on models): up to eight, each with its line. */
export async function saveTryOnModels(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("contents");
    const list = readJson<{ src?: string; alt?: string }[]>(String(form.get("models") ?? "[]"), [])
      .filter((m) => typeof m?.src === "string" && /^\/(media|assets)\/[\w./-]+$/.test(m.src) && !m.src.includes(".."))
      .slice(0, 8)
      .map((m) => ({ src: m.src!, alt: String(m.alt ?? "").trim().slice(0, 80) }));
    await setSetting("tryOnModels", list);
    await logActivity(admin, "Changed the try-on models", "setting", "tryOnModels", `${list.length} ${list.length === 1 ? "model" : "models"}`);
    return ok(list.length ? `${list.length} ${list.length === 1 ? "model is" : "models are"} offered for try-on.` : "No models: shoppers can still use their own photograph.");
  });
}
