"use server";

import { refresh } from "next/cache";
import { db } from "@/lib/db";
import { adminFor } from "@/lib/admin/auth";
import { ENQUIRY_STATUS } from "@/lib/admin/constants";
import { dateTime } from "@/lib/admin/format";
import { logActivity } from "@/lib/admin/log";
import { attempt, fail, FormReader, ok } from "@/lib/admin/result";
import { CONSULTATION_STATUS, type ConsultationStatus } from "@/lib/consultation";
import { doesMakeup, doesStyling, EVENT_STATUS, type EventStatus } from "@/lib/event-booking";
import { getAllProfessionals } from "@/lib/cms";
import { loadCatalogue } from "@/lib/commerce/catalogue";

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

// ── Online consultations ────────────────────────────────────────────────────

const CONSULTATION_STATUSES = Object.keys(CONSULTATION_STATUS) as ConsultationStatus[];

/**
 * A consultation, as the house keeps it: where it stands, the stylist, the video link, the curated
 * edit (pieces from the catalogue, and a note) and the team's notes. The customer sees all but the
 * notes on their consultation's page.
 * TODO: email the customer when it is confirmed and when the edit is ready, once a mail service is connected.
 */
export async function updateConsultation(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("enquiries");
    const f = new FormReader(form);
    const id = f.text("id");
    const status = f.oneOf("status", CONSULTATION_STATUSES, "REQUESTED");
    const stylistSlug = f.text("stylistSlug", { max: 80 });
    const meetingUrl = f.text("meetingUrl", { max: 500 });
    const editNote = f.text("editNote", { max: 1500 });
    const notes = f.text("notes", { max: 4000 });
    const picked = f.all("edit").slice(0, 12);
    if (meetingUrl && !/^https:\/\/\S+$/.test(meetingUrl)) f.errors.meetingUrl = "Use a full link, starting https://";
    if (f.failed) return f.failure();
    const c = await db.consultation.findUnique({ where: { id } });
    if (!c) return fail("That consultation no longer exists.");
    const stylists = await getAllProfessionals();
    const known = new Set((await loadCatalogue()).map((p) => p.slug));
    await db.consultation.update({
      where: { id },
      data: {
        status,
        stylistSlug: stylists.some((p) => p.slug === stylistSlug) ? stylistSlug : null,
        meetingUrl: meetingUrl || null,
        editSlugs: JSON.stringify(picked.filter((s) => known.has(s))),
        editNote: editNote || null,
        notes: notes || null,
      },
    });
    await logActivity(admin, "Updated consultation", "consultation", id, `${c.name} · ${CONSULTATION_STATUS[status].label}`);
    refresh();
    return ok("Saved. The customer's page shows it now.");
  });
}

// ── Stylists and makeup artists for events ──────────────────────────────────

const EVENT_STATUSES = Object.keys(EVENT_STATUS) as EventStatus[];

/**
 * An event booking, as the house keeps it: who goes, the quotation (and the advance that holds the
 * date), where it stands, and the team's notes. Giving a quotation to a fresh request marks it sent.
 * TODO: email the customer the quotation and the payment link for the advance, once a mail service
 * and the payment gateway are connected (CLAUDE.md §12).
 */
export async function updateEventBooking(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("enquiries");
    const f = new FormReader(form);
    const id = f.text("id");
    let status = f.oneOf("status", EVENT_STATUSES, "REQUESTED");
    const stylistSlug = f.text("stylistSlug", { max: 80 });
    const artistSlug = f.text("artistSlug", { max: 80 });
    const quote = f.int("quote", { min: 0, max: 10_000_000 });
    const advance = f.int("advance", { min: 0, max: 10_000_000 });
    const quoteNote = f.text("quoteNote", { max: 1500 });
    const notes = f.text("notes", { max: 4000 });
    if (advance != null && quote != null && advance > quote) f.errors.advance = "The advance cannot be more than the quotation.";
    if (["QUOTED", "ACCEPTED", "CONFIRMED"].includes(status) && quote == null) f.errors.quote = "Give the quotation first.";
    if (f.failed) return f.failure();
    const b = await db.eventBooking.findUnique({ where: { id } });
    if (!b) return fail("That booking no longer exists.");
    if (status === "REQUESTED" && quote != null) status = "QUOTED";
    const people = await getAllProfessionals();
    await db.eventBooking.update({
      where: { id },
      data: {
        status,
        stylistSlug: people.some((p) => p.slug === stylistSlug && doesStyling(p)) ? stylistSlug : null,
        artistSlug: people.some((p) => p.slug === artistSlug && doesMakeup(p)) ? artistSlug : null,
        quote,
        advance,
        quoteNote: quoteNote || null,
        quotedAt: quote != null && quote !== b.quote ? new Date() : b.quotedAt,
        acceptedAt: status === "ACCEPTED" && !b.acceptedAt ? new Date() : b.acceptedAt,
        notes: notes || null,
      },
    });
    await logActivity(admin, "Updated event booking", "event-booking", id, `${b.name} · ${EVENT_STATUS[status].label}`);
    refresh();
    return ok(status === "QUOTED" && b.status === "REQUESTED" ? "Quotation sent. The customer sees it on their page now." : "Saved. The customer's page shows it now.");
  });
}
