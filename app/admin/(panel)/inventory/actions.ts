"use server";

import { refresh } from "next/cache";
import { db } from "@/lib/db";
import { adminFor } from "@/lib/admin/auth";
import { STOCK_REASON } from "@/lib/admin/constants";
import { logActivity, notify, setSetting } from "@/lib/admin/log";
import { attempt, FormReader, ok, fail } from "@/lib/admin/result";
import { lowStockThreshold } from "@/lib/admin/stock";
import { refreshStorefront } from "@/lib/admin/storefront";

/** Sets one variant's stock, recording why. Used by inline editing and adjustments. */
export async function adjustStock(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("inventory");
    const f = new FormReader(form);
    const variantId = f.text("variantId", { required: "Missing size." });
    const mode = f.oneOf("mode", ["set", "add"] as const, "set");
    const amount = f.int("amount", { required: "Please give a number.", min: mode === "set" ? 0 : -9999, max: 9999 });
    const reason = f.oneOf("reason", Object.keys(STOCK_REASON) as (keyof typeof STOCK_REASON)[], "MANUAL");
    const note = f.optional("note");
    if (f.failed || amount === null) return f.failure();
    const v = await db.variant.findUnique({ where: { id: variantId }, include: { product: true } });
    if (!v) return fail("That size no longer exists.");
    const after = Math.max(0, mode === "set" ? amount : v.stock + amount);
    const change = after - v.stock;
    if (change === 0) return ok("No change to save.");
    await db.$transaction([
      db.variant.update({ where: { id: v.id }, data: { stock: after } }),
      db.stockMovement.create({ data: { productId: v.productId, variantId: v.id, change, stockAfter: after, reason, note, adminName: admin.name } }),
    ]);
    const threshold = await lowStockThreshold();
    if (!v.product.madeToOrder && after <= threshold && v.stock > threshold) await notify("STOCK", `Low stock: ${v.product.name}`, `${v.size ?? "One size"} has ${after} left`, `/admin/inventory?state=LOW`);
    await logActivity(admin, "Adjusted stock", "product", v.productId, `${v.product.name} ${v.size ?? ""}: ${v.stock} → ${after} (${STOCK_REASON[reason]})`);
    refreshStorefront();
    refresh();
    return ok(`${v.product.name}${v.size ? `, ${v.size}` : ""}: ${after} in stock.`);
  });
}

/** "Mark in stock": every sold-out size of a product back to one (or the amount given). */
export async function markInStock(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("inventory");
    const productId = String(form.get("productId") ?? "");
    const amount = Math.max(1, Number(form.get("amount")) || 1);
    const p = await db.product.findUnique({ where: { id: productId }, include: { variants: true } });
    if (!p) return fail("That product no longer exists.");
    const empty = p.variants.filter((v) => v.stock <= 0);
    if (!empty.length) return ok(`${p.name} is already in stock.`);
    await db.$transaction(
      empty.flatMap((v) => [
        db.variant.update({ where: { id: v.id }, data: { stock: amount } }),
        db.stockMovement.create({ data: { productId: p.id, variantId: v.id, change: amount, stockAfter: amount, reason: "RESTOCK", note: "Marked in stock", adminName: admin.name } }),
      ]),
    );
    await logActivity(admin, "Marked in stock", "product", p.id, p.name);
    refreshStorefront();
    refresh();
    return ok(`${p.name} is back in stock.`);
  });
}

export async function saveThreshold(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("inventory");
    const f = new FormReader(form);
    const n = f.int("lowStockThreshold", { required: "Please give a number.", min: 0, max: 999 });
    if (f.failed || n === null) return f.failure();
    await setSetting("inventory", { lowStockThreshold: n });
    await logActivity(admin, "Changed low-stock threshold", "settings", null, String(n));
    refresh();
    return ok(`Low stock now means ${n} or fewer.`);
  });
}

/** Marks back-in-stock requests as told (the email itself is sent by the mail service, once connected). */
export async function markNotified(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("inventory");
    const ids = form.getAll("ids").map(String);
    if (!ids.length) return fail("Nothing selected.");
    await db.restockRequest.updateMany({ where: { id: { in: ids } }, data: { notifiedAt: new Date() } });
    await logActivity(admin, "Marked restock requests notified", "restock", null, `${ids.length}`);
    refresh();
    return ok(`${ids.length} marked as told.`);
  });
}
