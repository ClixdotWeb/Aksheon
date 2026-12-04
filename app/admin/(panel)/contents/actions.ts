"use server";

import { refresh } from "next/cache";
import { db } from "@/lib/db";
import { adminFor } from "@/lib/admin/auth";
import { CONTENT_KINDS, type ContentKind } from "@/lib/admin/constants";
import { logActivity } from "@/lib/admin/log";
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
