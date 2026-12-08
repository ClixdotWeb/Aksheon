"use server";

import { refresh } from "next/cache";
import { db, readJson } from "@/lib/db";
import { adminFor } from "@/lib/admin/auth";
import { ELEMENTS } from "@/lib/admin/constants";
import { logActivity } from "@/lib/admin/log";
import { attempt, fail, FormReader, ok } from "@/lib/admin/result";
import { refreshStorefront } from "@/lib/admin/storefront";
import { cleanOptions } from "@/lib/personalise";
import { cleanSizeChart } from "@/lib/size-chart";
type Img = { src: string; alt?: string };
type VariantRow = { id?: string; size: string; color: string; material: string; sku: string; price: string; stock: string; tryOnImage?: unknown };

const ELEMENT_IDS = Object.keys(ELEMENTS) as (keyof typeof ELEMENTS)[];
const toInt = (s: string) => (s.trim() === "" ? null : Number(s.replace(/[₹,\s]/g, "")));

export async function saveProduct(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("products");
    const f = new FormReader(form);
    const id = f.optional("id");
    const name = f.text("name", { required: "Please give the product a name.", max: 160 });
    const slug = f.slug("slug", name);
    const description = f.text("description", { max: 8000 });
    const element = f.oneOf("element", ELEMENT_IDS, "couture");
    const gender = f.oneOf("gender", ["women", "men", "unisex"] as const, "women");
    const categoryId = f.optional("categoryId");
    // A typed price always wins; "Price on request" only speaks when the price box is empty
    const price = f.int("price", { min: 0 });
    const compareAtPrice = f.int("compareAtPrice", { min: 0 });
    const costPrice = f.int("costPrice", { min: 0 });
    const sku = f.optional("sku");
    const barcode = f.optional("barcode");
    // "Publish to the shop" makes it live, whatever the Status field said
    const status = form.get("publish") === "1" ? "ACTIVE" : f.oneOf("status", ["ACTIVE", "DRAFT", "ARCHIVED"] as const, "DRAFT");
    const madeToOrder = f.bool("madeToOrder");
    const leadTimeDays = f.int("leadTimeDays", { min: 1, max: 365 });
    const weightGrams = f.int("weightGrams", { min: 0 });
    const lengthCm = f.int("lengthCm", { min: 0 });
    const widthCm = f.int("widthCm", { min: 0 });
    const heightCm = f.int("heightCm", { min: 0 });
    const tags = f.text("tags").split(",").map((t) => t.trim().toLowerCase()).filter(Boolean);
    // Each photograph described from the title (for screen readers and search engines), so no one has to
    const images = readJson<Img[]>(f.text("images"), [])
      .filter((i) => typeof i.src === "string" && i.src)
      .map((i, n, all) => ({ src: i.src, alt: `${name}, ${n === 0 ? "front view" : all.length > 2 && n === all.length - 1 ? "back view" : n === 1 && all.length === 2 ? "back view" : `detail ${n}`}` }));
    const relatedIds = readJson<string[]>(f.text("relatedIds"), []).filter((x) => x !== id);
    const rows = readJson<VariantRow[]>(f.text("variants"), []);
    if (compareAtPrice !== null && price !== null && compareAtPrice <= price) f.errors.compareAtPrice = "A compare-at price is higher than the price.";
    if (status === "ACTIVE" && price === null && !f.bool("priceOnRequest")) f.errors.price = "To be on the shop it needs a price, or tick Price on request.";
    if (madeToOrder && !leadTimeDays) f.errors.leadTimeDays = "How many days does it take to make?";
    const early = madeToOrder ? f.oneOf("early", ["NONE", "OPEN", "PAUSED"] as const, "NONE") : "NONE";
    const earlySoonest = early === "NONE" ? null : f.int("earlySoonest", { required: "How soon can it be made at the earliest?", min: 1, max: 365 });
    if (earlySoonest && leadTimeDays && earlySoonest >= Math.min(leadTimeDays, 14)) f.errors.earlySoonest = `Sooner than the usual time (${Math.min(leadTimeDays, 14)} days).`;
    const highlights = f
      .text("highlights", { max: 3000 })
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        const at = l.indexOf(":");
        return at > 0 ? { title: l.slice(0, at).trim(), body: l.slice(at + 1).trim() } : { title: l, body: "" };
      });

    const customizable = f.bool("customizable");
    const personaliseOptions = cleanOptions(readJson<unknown>(f.text("personalise"), []));
    const sizeSurcharge = customizable ? f.int("sizeSurcharge", { min: 0, max: 1000000 }) : null;
    const sizeExtraDays = customizable ? f.int("sizeExtraDays", { min: 0, max: 180 }) : null;
    const personalise = personaliseOptions.length || sizeSurcharge || sizeExtraDays ? { options: personaliseOptions, ...(sizeSurcharge ? { sizeSurcharge } : {}), ...(sizeExtraDays ? { sizeExtraDays } : {}) } : undefined;

    const variants = rows.map((r, i) => {
      const p = toInt(r.price);
      const stock = toInt(r.stock) ?? 0;
      if (p !== null && (!Number.isInteger(p) || p < 0)) f.errors.variants = `Variant ${i + 1}: the price must be a whole number.`;
      if (!Number.isInteger(stock) || stock < 0) f.errors.variants = `Variant ${i + 1}: the stock must be a whole number.`;
      const tryOnImage = typeof r.tryOnImage === "string" && /^\/(media|assets)\/[\w./-]+$/.test(r.tryOnImage) && !r.tryOnImage.includes("..") ? r.tryOnImage : null;
      return { id: r.id, size: r.size.trim() || null, color: r.color.trim() || null, material: r.material.trim() || null, sku: r.sku.trim() || null, price: p, stock, sortOrder: i, tryOnImage };
    });
    if (!variants.length) f.errors.variants = "Add at least one variant (One size is fine).";
    const skus = variants.map((v) => v.sku).filter(Boolean);
    if (new Set(skus).size !== skus.length) f.errors.variants = "Two variants share a SKU.";
    if (f.failed) return f.failure();

    if (await db.product.findFirst({ where: { slug, NOT: id ? { id } : undefined } })) return fail("Another product already uses that address.", { slug: "Already in use: choose another." });
    if (sku && (await db.product.findFirst({ where: { sku, NOT: id ? { id } : undefined } }))) return fail("Another product already uses that SKU.", { sku: "Already in use." });

    const existing = id ? await db.product.findUnique({ where: { id }, include: { variants: true } }) : null;
    if (id && !existing) return fail("That product no longer exists.");
    const extra = readJson<Record<string, unknown>>(existing?.extra, {});
    // Price on request: the storefront shows "Price to be confirmed".
    const data = {
      name,
      slug,
      description,
      element,
      gender,
      categoryId,
      price,
      compareAtPrice,
      costPrice,
      sku,
      barcode,
      status,
      featured: f.bool("featured"),
      isNew: f.bool("isNew"),
      madeToOrder,
      leadTimeDays: madeToOrder ? leadTimeDays : null,
      fabric: f.optional("fabric"),
      technique: f.optional("technique"),
      care: f.optional("care"),
      weightGrams,
      lengthCm,
      widthCm,
      heightCm,
      seoTitle: f.optional("seoTitle"),
      seoDescription: f.optional("seoDescription"),
      tags: JSON.stringify(tags),
      images: JSON.stringify(images),
      relatedIds: JSON.stringify(relatedIds),
      extra: JSON.stringify({
        ...extra,
        completeTheLookIds: relatedIds,
        customizable,
        personalise,
        tryOn: f.bool("tryOnEnabled") ? undefined : { enabled: false },
        sizeChart: cleanSizeChart(readJson<unknown>(f.text("sizeChart", { max: 20000 }), null)),
        subtitle: f.optional("subtitle") ?? undefined,
        stylingTip: f.optional("stylingTip") ?? undefined,
        highlights: highlights.length ? highlights : undefined,
        availability: f.optional("availability") ?? undefined,
        earlyOrder: early === "NONE" ? undefined : { open: early === "OPEN", soonestDays: earlySoonest },
      }),
    };

    let productId = id;
    if (existing) {
      await db.product.update({ where: { id: existing.id }, data });
      const keep = new Set(variants.map((v) => v.id).filter(Boolean));
      const gone = existing.variants.filter((v) => !keep.has(v.id));
      if (gone.length) await db.variant.deleteMany({ where: { id: { in: gone.map((v) => v.id) } } });
      for (const v of variants) {
        const was = existing.variants.find((x) => x.id === v.id);
        const { id: vid, ...vdata } = v;
        if (was) {
          await db.variant.update({ where: { id: was.id }, data: vdata });
          if (was.stock !== v.stock) await db.stockMovement.create({ data: { productId: existing.id, variantId: was.id, change: v.stock - was.stock, stockAfter: v.stock, reason: "MANUAL", note: "Edited on the product", adminName: admin.name } });
        } else {
          void vid;
          const created = await db.variant.create({ data: { ...vdata, productId: existing.id } });
          if (v.stock) await db.stockMovement.create({ data: { productId: existing.id, variantId: created.id, change: v.stock, stockAfter: v.stock, reason: "RESTOCK", note: "New variant", adminName: admin.name } });
        }
      }
    } else {
      // A new piece leads its collection (the newest first), as the house has placed its new pieces so far
      const first = await db.product.aggregate({ _min: { sortOrder: true } });
      const created = await db.product.create({ data: { ...data, sortOrder: (first._min.sortOrder ?? 1) - 1, variants: { create: variants.map(({ id: _drop, ...v }) => (void _drop, v)) } } });
      productId = created.id;
    }
    await logActivity(admin, existing ? "Updated product" : "Created product", "product", productId, name);
    refreshStorefront();
    refresh();
    const where = status === "ACTIVE" ? " It is on the shop." : status === "DRAFT" ? " It is a draft: not on the shop until published." : " It is archived: not on the shop.";
    return ok((existing ? `${name} saved.` : `${name} created.`) + where, existing ? {} : { redirect: `/admin/products/${productId}` });
  });
}

export async function duplicateProduct(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("products");
    const p = await db.product.findUnique({ where: { id: String(form.get("id")) }, include: { variants: true } });
    if (!p) return fail("That product no longer exists.");
    let slug = `${p.slug}-copy`;
    for (let n = 2; await db.product.findUnique({ where: { slug } }); n++) slug = `${p.slug}-copy-${n}`;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars -- left out of the copy
    const { id: _id, createdAt: _c, updatedAt: _u, variants, ...rest } = p;
    const copy = await db.product.create({
      data: { ...rest, name: `${p.name} (copy)`, slug, sku: null, status: "DRAFT", featured: false, sortOrder: p.sortOrder + 1, variants: { create: variants.map((v) => ({ size: v.size, color: v.color, material: v.material, price: v.price, stock: 0, sortOrder: v.sortOrder, tryOnImage: v.tryOnImage })) } },
    });
    await logActivity(admin, "Duplicated product", "product", copy.id, p.name);
    refresh();
    return ok(`A draft copy of ${p.name} is ready.`, { redirect: `/admin/products/${copy.id}` });
  });
}

export async function deleteProduct(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("products");
    const p = await db.product.findUnique({ where: { id: String(form.get("id")) } });
    if (!p) return fail("That product no longer exists.");
    await db.product.delete({ where: { id: p.id } });
    await logActivity(admin, "Deleted product", "product", p.id, p.name);
    refreshStorefront();
    return ok(`${p.name} deleted.`, { redirect: "/admin/products" });
  });
}

// ── Bulk ────────────────────────────────────────────────────────────────────

const ids = (form: FormData) => form.getAll("ids").map(String);
async function bulk(form: FormData, label: string, data: Record<string, unknown>) {
  return attempt(async () => {
    const admin = await adminFor("products");
    const list = ids(form);
    if (!list.length) return fail("Nothing selected.");
    if (data.status === "ACTIVE") {
      const unpriced = await db.product.count({ where: { id: { in: list }, price: null } });
      if (unpriced) return fail(`${unpriced} of these have no price yet; give them one before publishing.`);
    }
    const r = await db.product.updateMany({ where: { id: { in: list } }, data });
    await logActivity(admin, label, "product", null, `${r.count} products`);
    refreshStorefront();
    refresh();
    return ok(`${label}: ${r.count} ${r.count === 1 ? "product" : "products"}.`);
  });
}
export async function bulkPublish(form: FormData) {
  return bulk(form, "Published", { status: "ACTIVE" });
}
export async function bulkUnpublish(form: FormData) {
  return bulk(form, "Unpublished", { status: "DRAFT" });
}
export async function bulkArchive(form: FormData) {
  return bulk(form, "Archived", { status: "ARCHIVED" });
}
export async function bulkFeature(form: FormData) {
  return bulk(form, "Marked featured", { featured: true });
}
export async function bulkUnfeature(form: FormData) {
  return bulk(form, "No longer featured", { featured: false });
}
export async function bulkCategory(form: FormData) {
  const categoryId = String(form.get("categoryId") ?? "");
  if (!categoryId) return fail("Choose a category first.");
  return bulk(form, "Category changed", { categoryId: categoryId === "none" ? null : categoryId });
}
export async function bulkDelete(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("products");
    const list = ids(form);
    const r = await db.product.deleteMany({ where: { id: { in: list } } });
    await logActivity(admin, "Deleted products", "product", null, `${r.count}`);
    refreshStorefront();
    refresh();
    return ok(`${r.count} deleted.`);
  });
}

// ── CSV import ──────────────────────────────────────────────────────────────

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim()));
}

/** Creates or updates products from a CSV laid out like the export (matched by slug). */
export async function importProducts(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("products");
    const file = form.get("file");
    if (!(file instanceof File) || !file.size) return fail("Choose a CSV file.", { file: "Choose a CSV file." });
    if (file.size > 5 * 1024 * 1024) return fail("That file is over 5 MB.");
    const [head, ...rows] = parseCsv((await file.text()).replace(/^﻿/, ""));
    if (!head) return fail("That file is empty.");
    const col = (n: string) => head.findIndex((h) => h.trim().toLowerCase() === n.toLowerCase());
    const at = (r: string[], n: string) => (col(n) >= 0 ? (r[col(n)] ?? "").trim() : "");
    if (col("Name") < 0) return fail('The first row needs a "Name" column (export the products to see the layout).');
    const categories = await db.category.findMany();
    let created = 0,
      updated = 0;
    const problems: string[] = [];
    for (const [i, r] of rows.entries()) {
      const name = at(r, "Name");
      if (!name) continue;
      const slug = (at(r, "Slug") || name).toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      const num = (n: string) => (at(r, n) ? Number(at(r, n).replace(/[₹,\s]/g, "")) : null);
      const price = num("Price");
      if (price !== null && !Number.isInteger(price)) {
        problems.push(`Row ${i + 2}: price`);
        continue;
      }
      const element = (ELEMENT_IDS as string[]).includes(at(r, "Collection").toLowerCase()) ? at(r, "Collection").toLowerCase() : "couture";
      const cat = categories.find((c) => c.name.toLowerCase() === at(r, "Category").toLowerCase());
      const yes = (n: string) => /^(yes|true|1)$/i.test(at(r, n));
      const data = {
        name,
        slug,
        element,
        gender: ["women", "men", "unisex"].includes(at(r, "Gender").toLowerCase()) ? at(r, "Gender").toLowerCase() : "women",
        categoryId: cat?.id ?? null,
        price,
        compareAtPrice: num("Compare at"),
        costPrice: num("Cost"),
        sku: at(r, "SKU") || null,
        status: ["ACTIVE", "DRAFT", "ARCHIVED"].includes(at(r, "Status").toUpperCase()) ? at(r, "Status").toUpperCase() : "DRAFT",
        featured: yes("Featured"),
        isNew: yes("New"),
        madeToOrder: yes("Made to order"),
        leadTimeDays: num("Lead time (days)"),
        fabric: at(r, "Fabric") || null,
        tags: JSON.stringify(at(r, "Tags").split(";").map((t) => t.trim().toLowerCase()).filter(Boolean)),
        ...(at(r, "Images") && { images: JSON.stringify(at(r, "Images").split(";").map((src) => ({ src: src.trim(), alt: "" })).filter((x) => x.src)) }),
      };
      const was = await db.product.findUnique({ where: { slug } });
      try {
        if (was) {
          await db.product.update({ where: { id: was.id }, data });
          updated++;
        } else {
          const stock = num("Stock") ?? 0;
          await db.product.create({ data: { ...data, variants: { create: [{ size: "One size", stock }] } } });
          created++;
        }
      } catch {
        problems.push(`Row ${i + 2}: ${name} (SKU or address already used)`);
      }
    }
    await logActivity(admin, "Imported products", "product", null, `${created} new, ${updated} updated`);
    refreshStorefront();
    refresh();
    return ok(`${created} added, ${updated} updated${problems.length ? `; ${problems.length} skipped (${problems.slice(0, 3).join("; ")})` : ""}.`, { redirect: "/admin/products" });
  });
}
