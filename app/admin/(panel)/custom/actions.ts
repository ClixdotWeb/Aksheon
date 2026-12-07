"use server";

import { refresh } from "next/cache";
import { db } from "@/lib/db";
import { adminFor } from "@/lib/admin/auth";
import { CUSTOM_STAGES, type CustomStage } from "@/lib/admin/constants";
import { readCustom } from "@/lib/admin/custom";
import { orderNo } from "@/lib/admin/format";
import { logActivity } from "@/lib/admin/log";
import { attempt, fail, FormReader, ok } from "@/lib/admin/result";

const STAGES = Object.keys(CUSTOM_STAGES) as CustomStage[];

/** Moves a piece to a stage of the atelier's work, noted in its order's timeline. */
export async function setStage(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("custom");
    const f = new FormReader(form);
    const id = f.text("itemId");
    const stage = f.oneOf("stage", STAGES, "RECEIVED");
    const note = f.text("note", { max: 1000 });
    const it = await db.orderItem.findUnique({ where: { id }, include: { order: true } });
    if (!it || !it.stage) return fail("That piece is not one the atelier makes.");
    if (it.stage === stage && !note) return ok("Already at that stage.");
    await db.orderItem.update({ where: { id }, data: { stage, stageAt: new Date() } });
    await db.orderEvent.create({ data: { orderId: it.orderId, kind: "ATELIER", message: `${it.name}: ${CUSTOM_STAGES[stage].label}${note ? ` — ${note}` : ""}`, adminName: admin.name } });
    // The first stage of work moves the order into the atelier; dispatch is the order's to record (with tracking).
    if (stage !== "RECEIVED" && ["PENDING", "PAID"].includes(it.order.status) && it.order.paymentStatus === "PAID") await db.order.update({ where: { id: it.orderId }, data: { status: "PROCESSING", fulfilmentStatus: "PACKED" } });
    await logActivity(admin, "Moved custom piece", "order", it.orderId, `${orderNo(it.order.number)} ${it.name} → ${CUSTOM_STAGES[stage].label}`);
    // TODO: tell the customer by email / WhatsApp once a mail service is connected (their account shows it).
    refresh();
    return ok(`${it.name}: ${CUSTOM_STAGES[stage].label.toLowerCase()}.`);
  });
}

export async function addAtelierNote(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("custom");
    const f = new FormReader(form);
    const id = f.text("itemId");
    const note = f.text("note", { required: "Write the note first.", max: 2000 });
    if (f.failed) return f.failure();
    const it = await db.orderItem.findUnique({ where: { id } });
    if (!it) return fail("That piece no longer exists.");
    await db.orderEvent.create({ data: { orderId: it.orderId, kind: "ATELIER", message: `${it.name}: ${note}`, adminName: admin.name } });
    refresh();
    return ok("Note added.");
  });
}

/** Confirms (or moves) the fitting the customer asked for. */
export async function confirmFitting(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("custom");
    const f = new FormReader(form);
    const id = f.text("itemId");
    const day = f.text("day", { required: "Which day?" });
    const time = f.oneOf("time", ["Morning", "Afternoon", "Evening"] as const, "Morning");
    const where = f.text("where", { max: 300 });
    if (day && !/^\d{4}-\d{2}-\d{2}$/.test(day)) f.errors.day = "That date does not look right.";
    if (f.failed) return f.failure();
    const it = await db.orderItem.findUnique({ where: { id }, include: { order: true } });
    if (!it || !it.custom) return fail("That piece is not made to measure.");
    const c = readCustom(it.custom);
    if (!c.fitting) return fail("This piece was measured by the customer: no fitting was asked for.");
    c.fitting = { ...c.fitting, day, time, confirmed: where || "Confirmed" };
    await db.orderItem.update({ where: { id }, data: { custom: JSON.stringify(c) } });
    await db.orderEvent.create({ data: { orderId: it.orderId, kind: "ATELIER", message: `Fitting for ${it.name} confirmed: ${day}, ${time.toLowerCase()}${where ? ` — ${where}` : ""}`, adminName: admin.name } });
    await logActivity(admin, "Confirmed fitting", "order", it.orderId, `${orderNo(it.order.number)} ${day} ${time}`);
    refresh();
    return ok("Fitting confirmed. Let the customer know the time and the link or address.");
  });
}

/** Saves measures taken at a fitting (or corrected), in cm. */
export async function saveMeasures(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("custom");
    const f = new FormReader(form);
    const id = f.text("itemId");
    const it = await db.orderItem.findUnique({ where: { id } });
    if (!it || !it.custom) return fail("That piece is not made to measure.");
    const c = readCustom(it.custom);
    const num = (k: string, lo: number, hi: number) => {
      const v = f.text(k);
      if (!v) return undefined;
      const n = Number(v);
      if (!Number.isFinite(n) || n < lo || n > hi) {
        f.errors[k] = `Between ${lo} and ${hi} cm.`;
        return undefined;
      }
      return Math.round(n * 10) / 10;
    };
    const cm = { bust: num("bust", 50, 170), waist: num("waist", 40, 160), hips: num("hips", 50, 180), height: num("height", 120, 220) };
    const extra = { shoulder: num("shoulder", 25, 65), length: num("length", 60, 200) };
    if (f.failed) return f.failure();
    const strip = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
    c.cm = strip(cm);
    c.extra = strip(extra);
    c.fit = f.oneOf("fit", ["Close", "Regular", "Relaxed"] as const, "Regular");
    await db.orderItem.update({ where: { id }, data: { custom: JSON.stringify(c) } });
    await db.orderEvent.create({ data: { orderId: it.orderId, kind: "ATELIER", message: `Measures for ${it.name} updated by the atelier`, adminName: admin.name } });
    await logActivity(admin, "Updated measures", "order", it.orderId, it.name);
    refresh();
    return ok("Measures saved.");
  });
}

/** An early order request: accepted (the date can be met) or declined, with a word for the customer. */
export async function answerEarly(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("custom");
    const f = new FormReader(form);
    const id = f.text("id");
    const decision = f.oneOf("decision", ["ACCEPTED", "DECLINED"] as const, "ACCEPTED");
    const reply = f.text("reply", { required: decision === "DECLINED" ? "Please say why, for the customer." : undefined, max: 1500 });
    if (f.failed) return f.failure();
    const r = await db.earlyOrderRequest.findUnique({ where: { id } });
    if (!r) return fail("That request no longer exists.");
    await db.earlyOrderRequest.update({ where: { id }, data: { status: decision, reply: reply || null } });
    await logActivity(admin, decision === "ACCEPTED" ? "Accepted early order" : "Declined early order", "early-order", id, `${r.product} for ${r.name}, by ${r.neededBy}`);
    refresh();
    return ok(decision === "ACCEPTED" ? `Accepted: ${r.name} can have it by ${r.neededBy}. Write to them to confirm and take payment.` : "Declined. Let the customer know.", {
      data: { mailto: `mailto:${r.email}?subject=${encodeURIComponent(`Your early order: ${r.product}`)}&body=${encodeURIComponent(reply || `Dear ${r.name.split(" ")[0]},\n\nGood news: the atelier can have your ${r.product} ready by ${r.neededBy}.\n\n`)}` },
    });
  });
}
