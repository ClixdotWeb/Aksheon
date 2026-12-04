"use server";

import { refresh } from "next/cache";
import { db } from "@/lib/db";
import { adminFor } from "@/lib/admin/auth";
import { RETURN_STATUS } from "@/lib/admin/constants";
import { date, money } from "@/lib/admin/format";
import { logActivity, setSetting } from "@/lib/admin/log";
import { attempt, FormReader, fail, ok } from "@/lib/admin/result";
import { refreshStorefront } from "@/lib/admin/storefront";

async function load(id: string) {
  return db.returnRequest.findUnique({ where: { id }, include: { order: true, orderItem: { include: { product: { include: { variants: true } } } } } });
}
const event = (orderId: string, message: string, adminName: string) => db.orderEvent.create({ data: { orderId, kind: "STATUS", message, adminName } });

/** Approve or reject, with a note the customer can be told. */
export async function decideReturn(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("returns");
    const f = new FormReader(form);
    const r = await load(f.text("id"));
    if (!r) return fail("That request no longer exists.");
    const decision = f.oneOf("decision", ["APPROVED", "REJECTED"] as const, "APPROVED");
    const note = f.text("note", { required: decision === "REJECTED" ? "Please say why, for the customer." : undefined, max: 500 });
    if (f.failed) return f.failure();
    if (r.status !== "REQUESTED") return fail("This request has already been decided.");
    await db.returnRequest.update({ where: { id: r.id }, data: { status: decision, adminNote: note || null } });
    await event(r.orderId, `Return ${r.code} ${decision === "APPROVED" ? "approved" : "rejected"}${note ? ` — ${note}` : ""}`, admin.name);
    await logActivity(admin, decision === "APPROVED" ? "Approved return" : "Rejected return", "return", r.id, r.code);
    refresh();
    return ok(`${r.code} ${decision === "APPROVED" ? "approved" : "rejected"}.`);
  });
}

export async function schedulePickup(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("returns");
    const f = new FormReader(form);
    const r = await load(f.text("id"));
    const when = f.date("pickupDate");
    if (!when) f.errors.pickupDate = f.errors.pickupDate ?? "Please choose the pickup date.";
    if (f.failed || !when) return f.failure();
    if (!r) return fail("That request no longer exists.");
    if (!["APPROVED", "PICKED_UP"].includes(r.status)) return fail("Approve the request before arranging a pickup.");
    await db.returnRequest.update({ where: { id: r.id }, data: { pickupDate: when } });
    await event(r.orderId, `Pickup for ${r.code} arranged for ${date(when)}`, admin.name);
    refresh();
    return ok(`Pickup arranged for ${date(when)}.`);
  });
}

/** Moves the request along: picked up, then received (and optionally back in stock). */
export async function advanceReturn(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("returns");
    const f = new FormReader(form);
    const r = await load(f.text("id"));
    if (!r) return fail("That request no longer exists.");
    const to = f.oneOf("to", ["PICKED_UP", "RECEIVED", "EXCHANGED"] as const, "PICKED_UP");
    const restock = f.bool("restock");
    await db.returnRequest.update({ where: { id: r.id }, data: { status: to } });
    let restocked = false;
    if (to === "RECEIVED" && restock && !r.restocked && r.orderItem?.product && !r.orderItem.product.madeToOrder) {
      const p = r.orderItem.product;
      const v = p.variants.find((x) => x.size === r.orderItem!.size) ?? p.variants[0];
      if (v) {
        await db.variant.update({ where: { id: v.id }, data: { stock: { increment: r.orderItem.qty } } });
        await db.stockMovement.create({ data: { productId: p.id, variantId: v.id, change: r.orderItem.qty, stockAfter: v.stock + r.orderItem.qty, reason: "RETURN", note: `Return ${r.code}`, adminName: admin.name } });
        await db.returnRequest.update({ where: { id: r.id }, data: { restocked: true } });
        restocked = true;
        refreshStorefront();
      }
    }
    if (to === "RECEIVED") await db.order.update({ where: { id: r.orderId }, data: { fulfilmentStatus: "RETURNED" } });
    await event(r.orderId, `Return ${r.code}: ${RETURN_STATUS[to].label.toLowerCase()}${restocked ? ", back in stock" : ""}`, admin.name);
    await logActivity(admin, `Return ${RETURN_STATUS[to].label.toLowerCase()}`, "return", r.id, r.code);
    refresh();
    return ok(`${r.code}: ${RETURN_STATUS[to].label.toLowerCase()}${restocked ? ", and back in stock" : ""}.`);
  });
}

/** Refund in full or in part, to the original payment or as store credit. */
export async function refundReturn(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("returns");
    const f = new FormReader(form);
    const r = await load(f.text("id"));
    if (!r) return fail("That request no longer exists.");
    const left = r.order.total - r.order.refunded;
    const amount = f.int("amount", { required: "How much should be refunded?", min: 1, max: left });
    const method = f.oneOf("method", ["ORIGINAL", "STORE_CREDIT"] as const, "ORIGINAL");
    if (f.failed || amount === null) return f.failure();
    if (!["APPROVED", "PICKED_UP", "RECEIVED"].includes(r.status)) return fail("Approve the request before refunding it.");
    const refunded = r.order.refunded + amount;
    const full = refunded >= r.order.total;
    await db.$transaction([
      db.returnRequest.update({ where: { id: r.id }, data: { status: "REFUNDED", refundAmount: amount, refundMethod: method } }),
      db.order.update({ where: { id: r.orderId }, data: { refunded, paymentStatus: full ? "REFUNDED" : "PARTIALLY_REFUNDED", ...(full && { status: "REFUNDED" }) } }),
      db.orderEvent.create({ data: { orderId: r.orderId, kind: "REFUND", message: `Refunded ${money(amount)} ${method === "STORE_CREDIT" ? "as store credit" : "to the original payment"} for return ${r.code}`, adminName: admin.name } }),
    ]);
    await logActivity(admin, "Refunded return", "return", r.id, `${r.code} ${money(amount)}`);
    // TODO: send through the gateway's refunds API, or issue the credit note, once payments are connected.
    refresh();
    return ok(`${money(amount)} refunded${method === "STORE_CREDIT" ? " as store credit" : ""}.`);
  });
}

export async function saveReturnPolicy(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("returns");
    const f = new FormReader(form);
    const windowDays = f.int("windowDays", { required: "How many days?", min: 0, max: 365 });
    const nonReturnable = f.text("nonReturnable").split(/\n|,/).map((s) => s.trim()).filter(Boolean);
    const note = f.text("note", { max: 300 });
    if (f.failed || windowDays === null) return f.failure();
    await setSetting("returns", { windowDays, nonReturnable, note });
    await logActivity(admin, "Changed return policy", "settings", null, `${windowDays} days`);
    refresh();
    return ok("Return policy saved.");
  });
}
