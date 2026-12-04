"use server";

import { refresh } from "next/cache";
import { db } from "@/lib/db";
import { adminFor } from "@/lib/admin/auth";
import { money, orderNo } from "@/lib/admin/format";
import { logActivity } from "@/lib/admin/log";
import { attempt, fail, ok } from "@/lib/admin/result";

/** Cash on delivery: the courier has handed the cash over (or not, if marked by mistake). */
export async function markCodCollected(form: FormData) {
  return setCodCollected(form, true);
}
export async function markCodUncollected(form: FormData) {
  return setCodCollected(form, false);
}

async function setCodCollected(form: FormData, collected: boolean) {
  return attempt(async () => {
    const admin = await adminFor("payments");
    const ids = form.getAll("ids").map(String);
    const list = await db.payment.findMany({ where: { id: { in: ids }, gateway: "COD" }, include: { order: true } });
    if (!list.length) return fail("Choose cash-on-delivery payments.");
    await db.payment.updateMany({ where: { id: { in: list.map((p) => p.id) } }, data: { codCollected: collected, ...(collected && { status: "SUCCESS" }) } });
    for (const p of list) {
      if (collected) {
        await db.payment.update({ where: { id: p.id }, data: { net: p.amount } });
        if (p.order.paymentStatus === "PENDING") await db.order.update({ where: { id: p.orderId }, data: { paymentStatus: "PAID", paidAt: new Date() } });
      }
      await db.orderEvent.create({ data: { orderId: p.orderId, kind: "PAYMENT", message: collected ? `Cash of ${money(p.amount)} collected from the courier` : "Cash collection undone", adminName: admin.name } });
    }
    await logActivity(admin, collected ? "Marked COD collected" : "Marked COD uncollected", "payment", null, list.map((p) => orderNo(p.order.number)).join(", "));
    refresh();
    return ok(collected ? `${list.length} marked as collected.` : `${list.length} marked as not collected.`);
  });
}
