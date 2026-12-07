"use server";

import { refresh } from "next/cache";
import { db } from "@/lib/db";
import { adminFor } from "@/lib/admin/auth";
import { ENQUIRY_STATUS } from "@/lib/admin/constants";
import { dateTime } from "@/lib/admin/format";
import { logActivity } from "@/lib/admin/log";
import { attempt, fail, FormReader, ok } from "@/lib/admin/result";

const STATUSES = Object.keys(ENQUIRY_STATUS) as (keyof typeof ENQUIRY_STATUS)[];

async function setStatus(ids: string[], status: keyof typeof ENQUIRY_STATUS) {
  return attempt(async () => {
    const admin = await adminFor("enquiries");
    if (!ids.length) return fail("Nothing selected.");
    const r = await db.enquiry.updateMany({ where: { id: { in: ids } }, data: { status } });
    await logActivity(admin, `Marked enquiries ${ENQUIRY_STATUS[status].label.toLowerCase()}`, "enquiry", ids.length === 1 ? ids[0] : null, `${r.count}`);
    refresh();
    return ok(`${r.count} marked ${ENQUIRY_STATUS[status].label.toLowerCase()}.`);
  });
}
export async function markRead(form: FormData) {
  return setStatus(form.getAll("ids").map(String), "READ");
}
export async function markReplied(form: FormData) {
  return setStatus(form.getAll("ids").map(String), "REPLIED");
}
export async function markClosed(form: FormData) {
  return setStatus(form.getAll("ids").map(String), "CLOSED");
}

export async function updateEnquiry(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("enquiries");
    const f = new FormReader(form);
    const id = f.text("id");
    const status = f.oneOf("status", STATUSES, "READ");
    const notes = f.text("notes", { max: 4000 });
    if (f.failed) return f.failure();
    await db.enquiry.update({ where: { id }, data: { status, notes: notes || null } });
    await logActivity(admin, "Updated enquiry", "enquiry", id, ENQUIRY_STATUS[status].label);
    refresh();
    return ok("Saved.");
  });
}

/**
 * A reply: kept with the enquiry (so the team sees what was said) and the enquiry marked replied.
 * TODO: send it by email once a mail service is connected; until then the page also opens it in
 * the team's own email.
 */
export async function replyToEnquiry(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("enquiries");
    const f = new FormReader(form);
    const id = f.text("id");
    const reply = f.text("reply", { required: "Write the reply first.", max: 6000 });
    if (f.failed) return f.failure();
    const e = await db.enquiry.findUnique({ where: { id } });
    if (!e) return fail("That enquiry no longer exists.");
    const record = `— Replied by ${admin.name}, ${dateTime(new Date())}:\n${reply}`;
    await db.enquiry.update({ where: { id }, data: { status: "REPLIED", notes: e.notes ? `${e.notes}\n\n${record}` : record } });
    await logActivity(admin, "Replied to enquiry", "enquiry", id, e.subject);
    refresh();
    return ok("Reply recorded. Send it from your email, which has just opened.", { data: { mailto: `mailto:${e.email}?subject=${encodeURIComponent(`Re: ${e.subject}`)}&body=${encodeURIComponent(reply)}` } });
  });
}

export async function removeSubscribers(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("enquiries");
    const ids = form.getAll("ids").map(String);
    const r = await db.subscriber.updateMany({ where: { id: { in: ids } }, data: { unsubscribed: true } });
    await logActivity(admin, "Unsubscribed readers", "subscriber", null, `${r.count}`);
    refresh();
    return ok(`${r.count} unsubscribed.`);
  });
}

/** One enquiry's status, on its own (the reading pane's buttons). */
export async function setEnquiryStatus(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("enquiries");
    const f = new FormReader(form);
    const id = f.text("id");
    const status = f.oneOf("status", STATUSES, "READ");
    await db.enquiry.update({ where: { id }, data: { status } });
    await logActivity(admin, "Updated enquiry", "enquiry", id, ENQUIRY_STATUS[status].label);
    refresh();
    return ok(status === "CLOSED" ? "Closed." : status === "REPLIED" ? "Marked replied." : status === "NEW" ? "Marked unread." : "Saved.");
  });
}

/** A note for the team, added to the enquiry's record (replies are recorded there too). */
export async function addEnquiryNote(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("enquiries");
    const f = new FormReader(form);
    const id = f.text("id");
    const note = f.text("note", { required: "Write the note first.", max: 2000 });
    if (f.failed) return f.failure();
    const e = await db.enquiry.findUnique({ where: { id } });
    if (!e) return fail("That enquiry no longer exists.");
    const record = `— Note by ${admin.name}, ${dateTime(new Date())}:\n${note}`;
    await db.enquiry.update({ where: { id }, data: { notes: e.notes ? `${e.notes}\n\n${record}` : record } });
    await logActivity(admin, "Noted on enquiry", "enquiry", id, e.subject);
    refresh();
    return ok("Note added.");
  });
}
