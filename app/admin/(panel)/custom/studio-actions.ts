"use server";

import { refresh } from "next/cache";
import { db, readJson } from "@/lib/db";
import { adminFor } from "@/lib/admin/auth";
import { CUSTOM_STAGES, MATERIAL_KINDS, OPTION_TYPES, QC_CHECKS, type CustomStage } from "@/lib/admin/constants";
import { orderNo } from "@/lib/admin/format";
import { logActivity } from "@/lib/admin/log";
import { attempt, fail, FormReader, ok } from "@/lib/admin/result";
import { refreshStorefront } from "@/lib/admin/storefront";

// Customization: the options library and its templates, the rules, the board (stages, tailors, due
// dates, quality checks, designs, the client conversation, alterations) and production (tailors and
// materials). What the shop shows is refreshed whenever the library, a rule or a fabric's stock changes.

const TYPES = Object.keys(OPTION_TYPES) as (keyof typeof OPTION_TYPES)[];
const STAGES = Object.keys(CUSTOM_STAGES) as CustomStage[];
const ids = (raw: string) => readJson<unknown[]>(raw, []).filter((x): x is string => typeof x === "string" && x.length < 60);
const done = (message: string, shop = false) => {
  if (shop) refreshStorefront();
  refresh();
  return ok(message);
};

// ── Options library ─────────────────────────────────────────────────────────

export async function saveOption(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("custom");
    const f = new FormReader(form);
    const id = f.optional("id");
    const type = f.oneOf("type", TYPES, "FABRIC");
    const name = f.text("name", { required: "Give the option a name.", max: 80 });
    const price = f.int("price", { min: 0, max: 1000000 }) ?? 0;
    const cost = f.int("cost", { min: 0, max: 1000000 }) ?? 0;
    const image = f.optional("image");
    const materialId = f.optional("materialId");
    const usesQty = materialId ? Number(f.text("usesQty")) || null : null;
    if (f.failed) return f.failure();
    const data = { type, name, price, cost, image, available: f.bool("available"), productIds: JSON.stringify(ids(f.text("productIds"))), materialId, usesQty };
    if (id) await db.customOption.update({ where: { id }, data });
    else {
      const last = await db.customOption.aggregate({ where: { type }, _max: { sortOrder: true } });
      await db.customOption.create({ data: { ...data, sortOrder: (last._max.sortOrder ?? 0) + 1 } });
    }
    await logActivity(admin, id ? "Edited option" : "Added option", "option", id ?? null, `${OPTION_TYPES[type].label}: ${name}`);
    return done(id ? "Option saved." : "Option added.", true);
  });
}

export async function deleteOption(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("custom");
    const id = String(form.get("id"));
    const o = await db.customOption.findUnique({ where: { id } });
    if (!o) return fail("That option no longer exists.");
    await db.customRule.deleteMany({ where: { OR: [{ ifOptionId: id }, { thenOptionId: id }] } });
    await db.customOption.delete({ where: { id } });
    for (const t of await db.customTemplate.findMany()) {
      const list = ids(t.optionIds);
      if (list.includes(id)) await db.customTemplate.update({ where: { id: t.id }, data: { optionIds: JSON.stringify(list.filter((x) => x !== id)) } });
    }
    await logActivity(admin, "Removed option", "option", id, o.name);
    return done(`${o.name} removed, with its rules.`, true);
  });
}

export async function toggleOption(form: FormData) {
  return attempt(async () => {
    await adminFor("custom");
    const id = String(form.get("id"));
    const on = form.get("on") === "1";
    const o = await db.customOption.update({ where: { id }, data: { available: on } });
    return done(`${o.name} ${on ? "offered" : "switched off"}.`, true);
  });
}

/** Prices or availability for several options at once (the page has shown before → after). */
export async function bulkOptions(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("custom");
    const list = ids(String(form.get("ids") ?? "[]"));
    const action = String(form.get("action"));
    const value = Number(String(form.get("value") ?? "").replace(/[^\d.-]/g, ""));
    if (!list.length) return fail("Choose some options first.");
    const rows = await db.customOption.findMany({ where: { id: { in: list } } });
    for (const o of rows) {
      let price = o.price;
      if (action === "price_set") price = value;
      if (action === "price_add") price = o.price + value;
      if (action === "price_pct") price = Math.round((o.price * (100 + value)) / 100);
      const data = action === "on" ? { available: true } : action === "off" ? { available: false } : { price: Math.max(0, Math.round(price)) };
      await db.customOption.update({ where: { id: o.id }, data });
    }
    await logActivity(admin, "Bulk edited options", "option", null, `${rows.length} · ${action} ${Number.isFinite(value) ? value : ""}`);
    return done(`${rows.length} ${rows.length === 1 ? "option" : "options"} updated.`, true);
  });
}

export async function setMinMargin(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("custom");
    const n = Math.round(Number(form.get("minMargin")));
    if (!(n >= 0 && n <= 90)) return fail("A margin between 0 and 90%.", { minMargin: "Between 0 and 90." });
    await db.setting.upsert({ where: { key: "customization" }, update: { value: JSON.stringify({ minMargin: n }) }, create: { key: "customization", value: JSON.stringify({ minMargin: n }) } });
    await logActivity(admin, "Set minimum margin", "setting", "customization", `${n}%`);
    return done(`Margins below ${n}% are now flagged.`);
  });
}

// ── Templates ───────────────────────────────────────────────────────────────

export async function saveTemplate(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("custom");
    const f = new FormReader(form);
    const id = f.optional("id");
    const name = f.text("name", { required: "Name the template.", max: 60 });
    const description = f.optional("description");
    if (f.failed) return f.failure();
    const optionIds = JSON.stringify(ids(f.text("optionIds")));
    if (id) await db.customTemplate.update({ where: { id }, data: { name, description, optionIds } });
    else await db.customTemplate.create({ data: { name, description, optionIds } });
    await logActivity(admin, id ? "Edited template" : "Added template", "template", id ?? null, name);
    return done("Template saved.");
  });
}

/** A template's options offered on the chosen products (added to, or instead of, what they have). */
export async function applyTemplate(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("custom");
    const t = await db.customTemplate.findUnique({ where: { id: String(form.get("templateId")) } });
    if (!t) return fail("That template no longer exists.");
    const products = ids(String(form.get("productIds") ?? "[]"));
    if (!products.length) return fail("Choose at least one product.");
    const replace = form.get("mode") === "replace";
    const keep = new Set(ids(t.optionIds));
    for (const o of await db.customOption.findMany()) {
      const now = new Set(ids(o.productIds));
      const before = now.size;
      for (const p of products) {
        if (keep.has(o.id)) now.add(p);
        else if (replace) now.delete(p);
      }
      if (now.size !== before || replace) await db.customOption.update({ where: { id: o.id }, data: { productIds: JSON.stringify([...now]) } });
    }
    await logActivity(admin, "Applied template", "template", t.id, `${t.name} → ${products.length} products${replace ? " (replaced)" : ""}`);
    return done(`${t.name} applied to ${products.length} ${products.length === 1 ? "product" : "products"}.`, true);
  });
}

// ── Rules ───────────────────────────────────────────────────────────────────

export async function saveRule(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("custom");
    const ifOptionId = String(form.get("ifOptionId") ?? "");
    const thenOptionId = String(form.get("thenOptionId") ?? "");
    const effect = form.get("effect") === "REQUIRE" ? "REQUIRE" : "BLOCK";
    if (!ifOptionId || !thenOptionId) return fail("Choose both options.");
    if (ifOptionId === thenOptionId) return fail("A rule needs two different options.");
    if (await db.customRule.findFirst({ where: { ifOptionId, thenOptionId, effect } })) return fail("That rule is already there.");
    await db.customRule.create({ data: { ifOptionId, thenOptionId, effect } });
    await logActivity(admin, "Added rule", "rule", null, `${effect}`);
    return done("Rule added.", true);
  });
}
export async function toggleRule(form: FormData) {
  return attempt(async () => {
    await adminFor("custom");
    const on = form.get("on") === "1";
    await db.customRule.update({ where: { id: String(form.get("id")) }, data: { enabled: on } });
    return done(on ? "Rule on." : "Rule off.", true);
  });
}
export async function deleteRule(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("custom");
    const id = String(form.get("id"));
    await db.customRule.delete({ where: { id } });
    await logActivity(admin, "Removed rule", "rule", id, "");
    return done("Rule removed.", true);
  });
}

// ── The board ───────────────────────────────────────────────────────────────

type Qc = Partial<Record<keyof typeof QC_CHECKS, boolean>> & { photos?: string[]; by?: string; at?: string };
const qcReady = (qc: Qc) => (Object.keys(QC_CHECKS) as (keyof typeof QC_CHECKS)[]).every((k) => qc[k]) && (qc.photos?.length ?? 0) > 0;

/** A piece moved on the board. Shipped needs a passed quality check, with its photograph. */
export async function moveItem(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("custom");
    const id = String(form.get("itemId"));
    const stage = STAGES.find((s) => s === form.get("stage"));
    if (!stage) return fail("Choose a stage.");
    const it = await db.orderItem.findUnique({ where: { id }, include: { order: true } });
    if (!it || !it.stage) return fail("That piece is not one the atelier makes.");
    if (it.stage === stage) return ok("Already there.");
    if (stage === "SHIPPED" && !qcReady(readJson<Qc>(it.qc, {}))) return fail("Finish the quality check first: every point ticked, and a photograph of the piece.");
    await db.orderItem.update({ where: { id }, data: { stage, stageAt: new Date() } });
    await db.orderEvent.create({ data: { orderId: it.orderId, kind: "ATELIER", message: `${it.name}: ${CUSTOM_STAGES[stage].label}`, adminName: admin.name } });
    if (stage !== "RECEIVED" && ["PENDING", "PAID"].includes(it.order.status) && it.order.paymentStatus === "PAID") await db.order.update({ where: { id: it.orderId }, data: { status: "PROCESSING", fulfilmentStatus: "PACKED" } });
    await logActivity(admin, "Moved custom piece", "order", it.orderId, `${orderNo(it.order.number)} ${it.name} → ${CUSTOM_STAGES[stage].label}`);
    return done(`${it.name}: ${CUSTOM_STAGES[stage].label}.`);
  });
}

export async function assignItem(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("custom");
    const id = String(form.get("itemId"));
    const tailorId = String(form.get("tailorId") ?? "") || null;
    const due = String(form.get("dueDate") ?? "");
    const it = await db.orderItem.update({ where: { id }, data: { tailorId, dueDate: /^\d{4}-\d{2}-\d{2}$/.test(due) ? new Date(`${due}T18:00:00+05:30`) : null }, include: { tailor: true } });
    await logActivity(admin, "Assigned custom piece", "order", it.orderId, `${it.name} → ${it.tailor?.name ?? "nobody"}${due ? `, due ${due}` : ""}`);
    return done(it.tailor ? `With ${it.tailor.name}.` : "Saved.");
  });
}

export async function saveQc(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("custom");
    const id = String(form.get("itemId"));
    const qc: Qc = { by: admin.name, at: new Date().toISOString(), photos: readJson<string[]>(String(form.get("photos") ?? "[]"), []).filter((x) => typeof x === "string").slice(0, 12) };
    for (const k of Object.keys(QC_CHECKS) as (keyof typeof QC_CHECKS)[]) qc[k] = form.get(k) === "on";
    await db.orderItem.update({ where: { id }, data: { qc: JSON.stringify(qc) } });
    return done(qcReady(qc) ? "Quality check passed: it may ship." : "Quality check saved.");
  });
}

export async function saveReferences(form: FormData) {
  return attempt(async () => {
    await adminFor("custom");
    const refs = readJson<{ src: string; alt?: string }[]>(String(form.get("references") ?? "[]"), []).filter((r) => typeof r?.src === "string").slice(0, 20);
    await db.orderItem.update({ where: { id: String(form.get("itemId")) }, data: { references: JSON.stringify(refs) } });
    return done("References saved.");
  });
}

export async function addDesignVersion(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("custom");
    const itemId = String(form.get("itemId"));
    const images = readJson<{ src: string }[]>(String(form.get("images") ?? "[]"), []).map((x) => x.src).filter(Boolean);
    const note = String(form.get("note") ?? "").trim().slice(0, 1000) || null;
    if (!images.length) return fail("Add the design's drawing or photograph.");
    const last = await db.designVersion.aggregate({ where: { itemId }, _max: { version: true } });
    const version = (last._max.version ?? 0) + 1;
    await db.designVersion.create({ data: { itemId, version, images: JSON.stringify(images), note, by: admin.name } });
    return done(`Design v${version} added.`);
  });
}

export async function addDesignMessage(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("custom");
    const itemId = String(form.get("itemId"));
    const body = String(form.get("body") ?? "").trim().slice(0, 3000);
    const sender = form.get("sender") === "CUSTOMER" ? "CUSTOMER" : "HOUSE";
    const channel = String(form.get("channel") ?? "WhatsApp").slice(0, 20);
    if (!body) return fail("Write the message first.");
    await db.designMessage.create({ data: { itemId, sender, body, channel, by: admin.name } });
    return done(sender === "HOUSE" ? "Kept with the piece." : "The client's reply is recorded.");
  });
}

export async function recordApproval(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("custom");
    const itemId = String(form.get("itemId"));
    const via = String(form.get("via") ?? "WhatsApp").slice(0, 30);
    const undo = form.get("undo") === "1";
    const it = await db.orderItem.update({ where: { id: itemId }, data: undo ? { approvedAt: null, approvedVia: null } : { approvedAt: new Date(), approvedVia: via } });
    await db.designMessage.create({ data: { itemId, sender: "CUSTOMER", body: undo ? "Approval withdrawn." : `Approved the design (${via}).`, channel: via, by: admin.name } });
    await logActivity(admin, undo ? "Withdrew design approval" : "Recorded design approval", "order", it.orderId, it.name);
    return done(undo ? "Approval withdrawn." : "Approval recorded.");
  });
}

export async function openAlteration(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("custom");
    const f = new FormReader(form);
    const itemId = f.text("itemId");
    const kind = f.oneOf("kind", ["ALTERATION", "REMAKE"] as const, "ALTERATION");
    const reason = f.text("reason", { required: "Say what needs changing.", max: 1000 });
    const tailorId = f.optional("tailorId");
    const due = f.optional("dueDate");
    if (f.failed) return f.failure();
    const it = await db.orderItem.findUnique({ where: { id: itemId } });
    if (!it) return fail("That piece no longer exists.");
    await db.alteration.create({ data: { itemId, kind, reason, tailorId, dueDate: due ? new Date(`${due}T18:00:00+05:30`) : null } });
    await db.orderEvent.create({ data: { orderId: it.orderId, kind: "ATELIER", message: `${it.name}: ${kind === "REMAKE" ? "to be made again" : "alteration"} — ${reason}`, adminName: admin.name } });
    return done(kind === "REMAKE" ? "Remake opened." : "Alteration opened.");
  });
}

export async function setAlteration(form: FormData) {
  return attempt(async () => {
    await adminFor("custom");
    const status = ["OPEN", "IN_WORK", "DONE"].find((s) => s === form.get("status")) ?? "OPEN";
    await db.alteration.update({ where: { id: String(form.get("id")) }, data: { status, closedAt: status === "DONE" ? new Date() : null } });
    return done(status === "DONE" ? "Marked done." : "Saved.");
  });
}

// ── Production: tailors and materials ───────────────────────────────────────

export async function saveTailor(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("custom");
    const f = new FormReader(form);
    const id = f.optional("id");
    const name = f.text("name", { required: "Name them.", max: 80 });
    const capacity = f.int("capacity", { min: 1, max: 99 }) ?? 5;
    if (f.failed) return f.failure();
    const data = { name, capacity, phone: f.optional("phone"), role: f.optional("role") ?? "Tailor", skills: f.optional("skills"), active: id ? f.bool("active") : true };
    if (id) await db.tailor.update({ where: { id }, data });
    else await db.tailor.create({ data });
    await logActivity(admin, id ? "Edited tailor" : "Added tailor", "tailor", id ?? null, name);
    return done(id ? "Saved." : `${name} added.`);
  });
}

export async function saveMaterial(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("custom");
    const f = new FormReader(form);
    const id = f.optional("id");
    const name = f.text("name", { required: "Name the material.", max: 80 });
    const kind = f.oneOf("kind", Object.keys(MATERIAL_KINDS) as (keyof typeof MATERIAL_KINDS)[], "FABRIC");
    const stock = Number(f.text("stock"));
    const lowAt = Number(f.text("lowAt") || 0);
    if (!Number.isFinite(stock) || stock < 0) f.errors.stock = "How much is there?";
    if (f.failed) return f.failure();
    const data = { name, kind, unit: f.optional("unit") ?? (kind === "FABRIC" ? "m" : "pcs"), stock, lowAt: Number.isFinite(lowAt) ? lowAt : 0, costPerUnit: f.int("costPerUnit", { min: 0 }), supplier: f.optional("supplier"), supplierContact: f.optional("supplierContact") };
    if (id) await db.rawMaterial.update({ where: { id }, data });
    else await db.rawMaterial.create({ data });
    await logActivity(admin, id ? "Edited material" : "Added material", "material", id ?? null, `${name}: ${stock}`);
    return done(id ? "Saved." : `${name} added.`, true);
  });
}

/** More in (a delivery) or out (used), by an amount. */
export async function adjustMaterial(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("custom");
    const id = String(form.get("id"));
    const by = Number(form.get("by"));
    if (!Number.isFinite(by) || by === 0) return fail("How much came in, or was used?");
    const m = await db.rawMaterial.findUnique({ where: { id } });
    if (!m) return fail("That material no longer exists.");
    const stock = Math.max(0, Math.round((m.stock + by) * 100) / 100);
    await db.rawMaterial.update({ where: { id }, data: { stock, ...(by > 0 && { reorderedAt: null }) } });
    await logActivity(admin, "Adjusted material", "material", id, `${m.name}: ${m.stock} → ${stock} ${m.unit}`);
    return done(`${m.name}: ${stock} ${m.unit}.`, true);
  });
}

export async function reorderMaterial(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("custom");
    const m = await db.rawMaterial.update({ where: { id: String(form.get("id")) }, data: { reorderedAt: new Date() } });
    await logActivity(admin, "Reordered material", "material", m.id, m.name);
    return done(`${m.name}: reorder noted.`);
  });
}

export async function deleteMaterial(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("custom");
    const m = await db.rawMaterial.delete({ where: { id: String(form.get("id")) } });
    await logActivity(admin, "Removed material", "material", m.id, m.name);
    return done(`${m.name} removed.`, true);
  });
}
