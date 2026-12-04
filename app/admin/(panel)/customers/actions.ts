"use server";

import { refresh } from "next/cache";
import { db } from "@/lib/db";
import { adminFor } from "@/lib/admin/auth";
import { logActivity } from "@/lib/admin/log";
import { attempt, fail, FormReader, ok } from "@/lib/admin/result";

export async function saveCustomerNotes(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("customers");
    const f = new FormReader(form);
    const id = f.text("id");
    const notes = f.text("notes", { max: 4000 });
    if (f.failed) return f.failure();
    await db.customer.update({ where: { id }, data: { notes: notes || null } });
    await logActivity(admin, "Updated customer notes", "customer", id);
    refresh();
    return ok("Notes saved.");
  });
}

async function setStatus(ids: string[], status: "ACTIVE" | "BLOCKED") {
  return attempt(async () => {
    const admin = await adminFor("customers");
    if (!ids.length) return fail("Nothing selected.");
    const r = await db.customer.updateMany({ where: { id: { in: ids } }, data: { status } });
    await logActivity(admin, status === "BLOCKED" ? "Blocked customers" : "Unblocked customers", "customer", ids.length === 1 ? ids[0] : null, `${r.count}`);
    refresh();
    return ok(status === "BLOCKED" ? `${r.count} blocked: they can no longer order.` : `${r.count} unblocked.`);
  });
}
export async function blockCustomers(form: FormData) {
  return setStatus(form.getAll("ids").map(String), "BLOCKED");
}
export async function unblockCustomers(form: FormData) {
  return setStatus(form.getAll("ids").map(String), "ACTIVE");
}
