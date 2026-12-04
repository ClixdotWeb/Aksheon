"use server";

import { refresh } from "next/cache";
import { db } from "@/lib/db";
import { adminFor } from "@/lib/admin/auth";
import { logActivity } from "@/lib/admin/log";
import { attempt, fail, FormReader, ok } from "@/lib/admin/result";
import { refreshStorefront } from "@/lib/admin/storefront";

export async function saveCategory(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("categories");
    const f = new FormReader(form);
    const id = f.optional("id");
    const name = f.text("name", { required: "Please name the category.", max: 80 });
    const slug = f.slug("slug", name);
    const parentId = f.optional("parentId");
    if (f.failed) return f.failure();
    if (parentId && parentId === id) return fail("A category cannot sit inside itself.", { parentId: "Choose another parent." });
    if (parentId) {
      const parent = await db.category.findUnique({ where: { id: parentId } });
      if (parent?.parentId) return fail("Categories go two levels deep: choose a top-level parent.", { parentId: "Choose a top-level category." });
      if (id && (await db.category.count({ where: { parentId: id } }))) return fail("This category has its own sub-categories, so it stays at the top level.", { parentId: "Leave empty." });
    }
    if (await db.category.findFirst({ where: { slug, NOT: id ? { id } : undefined } })) return fail("Another category uses that address.", { slug: "Already in use." });
    const data = {
      name,
      slug,
      parentId,
      description: f.optional("description"),
      image: f.optional("image"),
      visible: f.bool("visible"),
      seoTitle: f.optional("seoTitle"),
      seoDescription: f.optional("seoDescription"),
    };
    if (id) await db.category.update({ where: { id }, data });
    else {
      const last = await db.category.aggregate({ where: { parentId }, _max: { sortOrder: true } });
      await db.category.create({ data: { ...data, sortOrder: (last._max.sortOrder ?? -1) + 1 } });
    }
    await logActivity(admin, id ? "Updated category" : "Created category", "category", id, name);
    refreshStorefront();
    refresh();
    return ok(id ? `${name} saved.` : `${name} added.`, { redirect: "/admin/categories" });
  });
}

/** The new order of one level (the ids in order), after a drag. */
export async function reorderCategories(ids: string[]) {
  return attempt(async () => {
    const admin = await adminFor("categories");
    await db.$transaction(ids.map((id, i) => db.category.update({ where: { id }, data: { sortOrder: i } })));
    await logActivity(admin, "Reordered categories", "category");
    refreshStorefront();
    refresh();
    return ok("Order saved.");
  });
}

export async function toggleCategory(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("categories");
    const c = await db.category.findUnique({ where: { id: String(form.get("id")) } });
    if (!c) return fail("That category no longer exists.");
    await db.category.update({ where: { id: c.id }, data: { visible: !c.visible } });
    await logActivity(admin, c.visible ? "Hid category" : "Showed category", "category", c.id, c.name);
    refreshStorefront();
    refresh();
    return ok(`${c.name} is now ${c.visible ? "hidden" : "shown"}.`);
  });
}

export async function deleteCategory(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("categories");
    const c = await db.category.findUnique({ where: { id: String(form.get("id")) }, include: { _count: { select: { products: true, children: true } } } });
    if (!c) return fail("That category no longer exists.");
    await db.category.updateMany({ where: { parentId: c.id }, data: { parentId: c.parentId } });
    await db.category.delete({ where: { id: c.id } });
    await logActivity(admin, "Deleted category", "category", c.id, `${c.name} (${c._count.products} products left without a category)`);
    refreshStorefront();
    refresh();
    return ok(`${c.name} deleted${c._count.products ? `; ${c._count.products} products now have no category` : ""}.`, { redirect: "/admin/categories" });
  });
}
