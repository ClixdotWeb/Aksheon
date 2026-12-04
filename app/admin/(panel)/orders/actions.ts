"use server";

import { refresh } from "next/cache";
import { db } from "@/lib/db";
import { adminFor } from "@/lib/admin/auth";
import { ORDER_STATUS, type OrderStatus } from "@/lib/admin/constants";
import { money, orderNo } from "@/lib/admin/format";
import { logActivity } from "@/lib/admin/log";
import { attempt, FormReader, fail, ok } from "@/lib/admin/result";
import { refreshStorefront } from "@/lib/admin/storefront";

const STATUSES = Object.keys(ORDER_STATUS) as OrderStatus[];

/** Puts an order's items back on the shelf (ready-to-ship pieces only). */
async function restock(orderId: string, adminName: string, why: "RETURN" | "MANUAL") {
  const items = await db.orderItem.findMany({ where: { orderId }, include: { product: { include: { variants: true } } } });
  for (const it of items) {
    if (!it.product || it.product.madeToOrder) continue;
    const v = it.product.variants.find((x) => x.size === it.size) ?? it.product.variants[0];
    if (!v) continue;
    await db.variant.update({ where: { id: v.id }, data: { stock: { increment: it.qty } } });
    await db.stockMovement.create({ data: { productId: it.product.id, variantId: v.id, change: it.qty, stockAfter: v.stock + it.qty, reason: why, note: `Order ${orderId.slice(-6)} cancelled`, adminName } });
  }
}

export async function updateOrderStatus(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("orders");
    const f = new FormReader(form);
    const id = f.text("orderId");
    const status = f.oneOf("status", STATUSES, "PENDING");
    const note = f.optional("note");
    const o = await db.order.findUnique({ where: { id } });
    if (!o) return fail("That order no longer exists.");
    if (o.status === status) return ok("The status is unchanged.");
    if (status === "REFUNDED") return fail("Use Refund to refund an order, so the amount is recorded.");

    const now = new Date();
    const data: Record<string, unknown> = { status };
    if (status === "PAID") Object.assign(data, { paymentStatus: "PAID", paidAt: o.paidAt ?? now });
    if (status === "PROCESSING") Object.assign(data, { fulfilmentStatus: "PACKED" });
    if (status === "SHIPPED") Object.assign(data, { fulfilmentStatus: "SHIPPED", shippedAt: o.shippedAt ?? now });
    if (status === "DELIVERED") Object.assign(data, { fulfilmentStatus: "DELIVERED", deliveredAt: o.deliveredAt ?? now, ...(o.paymentMethod === "COD" && { paymentStatus: "PAID", paidAt: o.paidAt ?? now }) });
    await db.order.update({ where: { id }, data });
    if (status === "DELIVERED" && o.paymentMethod === "COD") await db.payment.updateMany({ where: { orderId: id, gateway: "COD" }, data: { codCollected: true, status: "SUCCESS" } });
    if (status === "CANCELLED" && !["SHIPPED", "DELIVERED"].includes(o.fulfilmentStatus)) await restock(id, admin.name, "MANUAL");
    await db.orderEvent.create({ data: { orderId: id, kind: "STATUS", message: `Status: ${ORDER_STATUS[status].label}${note ? ` — ${note}` : ""}`, adminName: admin.name } });
    await logActivity(admin, "Changed order status", "order", id, `${orderNo(o.number)} → ${ORDER_STATUS[status].label}`);
    refreshStorefront();
    refresh();
    return ok(`${orderNo(o.number)} is now ${ORDER_STATUS[status].label.toLowerCase()}.`);
  });
}

export async function addTracking(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("orders");
    const f = new FormReader(form);
    const id = f.text("orderId");
    const courier = f.text("courier", { required: "Please choose the courier." });
    const trackingNumber = f.text("trackingNumber", { required: "Please give the tracking number.", max: 60 });
    if (f.failed) return f.failure();
    const o = await db.order.findUnique({ where: { id } });
    if (!o) return fail("That order no longer exists.");
    if (["CANCELLED", "REFUNDED"].includes(o.status)) return fail("A cancelled or refunded order cannot be shipped.");
    await db.order.update({
      where: { id },
      data: { courier, trackingNumber, trackingStatus: "Picked up", fulfilmentStatus: o.fulfilmentStatus === "DELIVERED" ? "DELIVERED" : "SHIPPED", status: o.status === "DELIVERED" ? "DELIVERED" : "SHIPPED", shippedAt: o.shippedAt ?? new Date() },
    });
    await db.orderEvent.create({ data: { orderId: id, kind: "TRACKING", message: `Shipped with ${courier} · ${trackingNumber}`, adminName: admin.name } });
    await logActivity(admin, "Added tracking", "order", id, `${orderNo(o.number)} ${courier} ${trackingNumber}`);
    // TODO: email and WhatsApp the customer the "shipped" template (Settings → Emails) once mail is connected.
    refresh();
    return ok(`${orderNo(o.number)} marked shipped with ${courier}.`);
  });
}

export async function addOrderNote(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("orders");
    const f = new FormReader(form);
    const id = f.text("orderId");
    const message = f.text("note", { required: "Write the note first.", max: 2000 });
    if (f.failed) return f.failure();
    await db.orderEvent.create({ data: { orderId: id, kind: "NOTE", message, adminName: admin.name } });
    refresh();
    return ok("Note added.");
  });
}

export async function refundOrder(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("orders");
    const f = new FormReader(form);
    const id = f.text("orderId");
    const o = await db.order.findUnique({ where: { id } });
    if (!o) return fail("That order no longer exists.");
    const left = o.total - o.refunded;
    const amount = f.int("amount", { required: "How much should be refunded?", min: 1, max: left });
    const reason = f.text("reason", { required: "Please say why, for the record.", max: 300 });
    const putBack = f.bool("restock");
    if (f.failed || amount === null) return f.failure();
    if (!["PAID", "PARTIALLY_REFUNDED"].includes(o.paymentStatus)) return fail("Only a paid order can be refunded.");
    const refunded = o.refunded + amount;
    const full = refunded >= o.total;
    await db.order.update({ where: { id }, data: { refunded, paymentStatus: full ? "REFUNDED" : "PARTIALLY_REFUNDED", ...(full && { status: "REFUNDED" }) } });
    if (full) await db.payment.updateMany({ where: { orderId: id, status: "SUCCESS" }, data: { status: "REFUNDED" } });
    if (putBack) await restock(id, admin.name, "RETURN");
    await db.orderEvent.create({ data: { orderId: id, kind: "REFUND", message: `Refunded ${money(amount)}${full ? " (in full)" : ""} — ${reason}`, adminName: admin.name } });
    await logActivity(admin, "Refunded order", "order", id, `${orderNo(o.number)} ${money(amount)}`);
    // TODO: send the refund through the gateway (Razorpay / Stripe refunds API) once keys are set in Settings.
    refreshStorefront();
    refresh();
    return ok(`${money(amount)} refunded on ${orderNo(o.number)}.`);
  });
}

export async function bulkMarkShipped(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("orders");
    const ids = form.getAll("ids").map(String);
    const orders = await db.order.findMany({ where: { id: { in: ids }, status: { notIn: ["CANCELLED", "REFUNDED", "DELIVERED"] } } });
    if (!orders.length) return fail("None of these orders can be shipped.");
    const now = new Date();
    for (const o of orders) {
      await db.order.update({ where: { id: o.id }, data: { status: "SHIPPED", fulfilmentStatus: "SHIPPED", shippedAt: o.shippedAt ?? now } });
      await db.orderEvent.create({ data: { orderId: o.id, kind: "STATUS", message: "Status: Shipped", adminName: admin.name } });
    }
    await logActivity(admin, "Marked orders shipped", "order", null, orders.map((o) => orderNo(o.number)).join(", "));
    refresh();
    const skipped = ids.length - orders.length;
    return ok(`${orders.length} marked shipped${skipped ? `; ${skipped} skipped (cancelled, refunded or delivered)` : ""}.`);
  });
}

export async function bulkPrint(form: FormData) {
  const ids = form.getAll("ids").map(String);
  return ok(`Opening ${ids.length} ${ids.length === 1 ? "invoice" : "invoices"} to print.`, { redirect: `/admin/print?type=invoice&ids=${ids.join(",")}` });
}
