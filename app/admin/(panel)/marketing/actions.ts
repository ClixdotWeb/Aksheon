"use server";

import { refresh } from "next/cache";
import { db, readJson } from "@/lib/db";
import { adminFor } from "@/lib/admin/auth";
import { logActivity } from "@/lib/admin/log";
import { recordSends, resultsByCode } from "@/lib/admin/marketing";
import { attempt, fail, FormReader, ok } from "@/lib/admin/result";
import { refreshStorefront } from "@/lib/admin/storefront";
import { AUTOMATIONS, CHANNELS, GOALS } from "@/lib/marketing";

const newCode = () => Math.random().toString(36).slice(2, 8).toUpperCase();
const at = (v: string | null) => (v && !Number.isNaN(Date.parse(v)) ? new Date(v.length === 10 ? `${v}T00:00:00+05:30` : v) : null);

// ── Campaigns ───────────────────────────────────────────────────────────────

/** The wizard's last step: keep as a draft, schedule, or send now. */
export async function saveCampaign(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("marketing");
    const f = new FormReader(form);
    const id = f.optional("id");
    const name = f.text("name", { required: "Name the campaign.", max: 120 });
    const goal = f.oneOf("goal", Object.keys(GOALS) as (keyof typeof GOALS)[], "SALES");
    const channel = f.oneOf("channel", Object.keys(CHANNELS) as (keyof typeof CHANNELS)[], "WHATSAPP");
    const action = f.oneOf("then", ["draft", "schedule", "send"] as const, "draft");
    if (f.failed) return f.failure();
    const message = readJson<{ subject?: string; body?: string; image?: string; link?: string }>(f.text("message"), {});
    const variantB = readJson<{ subject?: string; body?: string } | null>(f.text("variantB"), null);
    if (action !== "draft" && !message.body?.trim()) return fail("Write the message first.");
    const scheduledAt = action === "schedule" ? at(f.optional("scheduledAt")) : null;
    if (action === "schedule" && (!scheduledAt || scheduledAt.getTime() < Date.now())) return fail("Choose a time in the future.");
    const data = {
      name,
      goal,
      channel,
      audience: f.text("audience") || "{}",
      couponId: f.optional("couponId"),
      message: JSON.stringify(message),
      variantB: variantB?.body?.trim() ? JSON.stringify(variantB) : null,
      testShare: variantB?.body?.trim() ? f.int("testShare", { min: 4, max: 50 }) ?? 20 : null,
      spend: f.int("spend", { min: 0 }) ?? 0,
      scheduledAt,
      status: action === "schedule" ? "SCHEDULED" : "DRAFT",
    };
    const c = id ? await db.campaign.update({ where: { id }, data }) : await db.campaign.create({ data: { ...data, code: newCode(), createdBy: admin.name } });
    let reached = 0;
    if (action === "send") reached = await recordSends(c.id);
    await logActivity(admin, action === "send" ? "Sent campaign" : action === "schedule" ? "Scheduled campaign" : "Saved campaign", "campaign", c.id, name);
    refresh();
    return ok(action === "send" ? `Sent to ${reached} ${reached === 1 ? "customer" : "customers"}.` : action === "schedule" ? `Scheduled for ${scheduledAt!.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })}.` : "Draft saved.", { redirect: "/admin/marketing?tab=campaigns" });
  });
}

/** An A/B test's better version goes to everyone still waiting. */
export async function sendWinner(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("marketing");
    const c = await db.campaign.findUnique({ where: { id: String(form.get("id")) } });
    if (!c || !c.variantB) return fail("That campaign has no test.");
    const results = await resultsByCode("campaignCode");
    const a = results.get(`${c.code}-A`)?.revenue ?? 0;
    const b = results.get(`${c.code}-B`)?.revenue ?? 0;
    const winner = String(form.get("winner") ?? (b > a ? "B" : "A"));
    const r = await db.campaignSend.updateMany({ where: { campaignId: c.id, variant: "REST" }, data: { variant: winner, status: "SENT" } });
    await db.campaign.update({ where: { id: c.id }, data: { winner } });
    await logActivity(admin, "Sent the winning version", "campaign", c.id, `${winner} → ${r.count}`);
    refresh();
    return ok(`Version ${winner} sent to the other ${r.count}.`);
  });
}

export async function deleteCampaign(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("marketing");
    const c = await db.campaign.delete({ where: { id: String(form.get("id")) } });
    await logActivity(admin, "Removed campaign", "campaign", c.id, c.name);
    refresh();
    return ok(`${c.name} removed.`);
  });
}

export async function setSpend(form: FormData) {
  return attempt(async () => {
    await adminFor("marketing");
    const spend = Math.max(0, Math.round(Number(String(form.get("spend") ?? "").replace(/[^\d]/g, "")) || 0));
    await db.campaign.update({ where: { id: String(form.get("id")) }, data: { spend } });
    refresh();
    return ok("Spend saved.");
  });
}

// ── Coupons ─────────────────────────────────────────────────────────────────

export async function saveCoupon(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("marketing");
    const f = new FormReader(form);
    const id = f.optional("id");
    const code = f.text("code", { required: "Give it a code.", max: 24 }).toUpperCase().replace(/[^A-Z0-9-]/g, "");
    const type = f.oneOf("type", ["PERCENT", "FLAT", "FREE_ADDON"] as const, "PERCENT");
    const value = f.int("value", { min: 0, max: type === "PERCENT" ? 90 : 1000000 }) ?? 0;
    const appliesTo = f.oneOf("appliesTo", ["ALL", "CATEGORY", "CUSTOM"] as const, "ALL");
    if (type !== "FREE_ADDON" && !value) f.errors.value = "How much off?";
    if (appliesTo === "CATEGORY" && !f.optional("categoryId")) f.errors.categoryId = "Which category?";
    if (f.failed) return f.failure();
    if (code.length < 3) return fail("A code of at least 3 letters.", { code: "At least 3 letters." });
    if (await db.coupon.findFirst({ where: { code, NOT: id ? { id } : undefined } })) return fail("That code is taken.", { code: "Already used." });
    const ownerKind = f.optional("ownerKind");
    const data = {
      code,
      type,
      value,
      addon: type === "FREE_ADDON" ? f.optional("addon") ?? "Hand-embroidered monogram" : null,
      appliesTo,
      categoryId: appliesTo === "CATEGORY" ? f.optional("categoryId") : null,
      minOrder: f.int("minOrder", { min: 0 }),
      usageLimit: f.int("usageLimit", { min: 1 }),
      perCustomer: f.int("perCustomer", { min: 1 }),
      startsAt: at(f.optional("startsAt")),
      endsAt: at(f.optional("endsAt")),
      combinable: f.bool("combinable"),
      active: id ? f.bool("active") : true,
      owner: ownerKind ? f.optional("owner") : null,
      ownerKind: ownerKind === "INFLUENCER" || ownerKind === "AFFILIATE" ? ownerKind : null,
      note: f.optional("note"),
    };
    if (id) await db.coupon.update({ where: { id }, data });
    else await db.coupon.create({ data });
    await logActivity(admin, id ? "Edited coupon" : "Created coupon", "coupon", id ?? null, code);
    refreshStorefront();
    refresh();
    return ok(id ? `${code} saved.` : `${code} created.`, { redirect: "/admin/marketing?tab=coupons" });
  });
}

export async function toggleCoupon(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("marketing");
    const on = form.get("on") === "1";
    const c = await db.coupon.update({ where: { id: String(form.get("id")) }, data: { active: on } });
    await logActivity(admin, on ? "Turned on coupon" : "Turned off coupon", "coupon", c.id, c.code);
    refresh();
    return ok(`${c.code} ${on ? "on" : "off"}.`);
  });
}

export async function deleteCoupon(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("marketing");
    const c = await db.coupon.delete({ where: { id: String(form.get("id")) } });
    await logActivity(admin, "Removed coupon", "coupon", c.id, c.code);
    refresh();
    return ok(`${c.code} removed.`, { redirect: "/admin/marketing?tab=coupons" });
  });
}

// ── Automations ─────────────────────────────────────────────────────────────

export async function saveAutomation(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("marketing");
    const key = String(form.get("key"));
    const def = AUTOMATIONS.find((a) => a.key === key);
    if (!def) return fail("Unknown automation.");
    const enabled = form.has("enabled") ? form.get("enabled") === "on" || form.get("enabled") === "1" : undefined;
    const data = {
      ...(enabled !== undefined && { enabled }),
      ...(form.has("channel") && { channel: String(form.get("channel")) in CHANNELS ? String(form.get("channel")) : "WHATSAPP" }),
      ...(form.has("delayHours") && { delayHours: Math.max(0, Math.min(24 * 120, Math.round(Number(form.get("delayHours")) || 0))) }),
      ...(form.has("body") && { message: JSON.stringify({ subject: String(form.get("subject") ?? "").slice(0, 120), body: String(form.get("body") ?? "").slice(0, 1500) }) }),
    };
    await db.automation.upsert({ where: { key }, update: data, create: { key, channel: "WHATSAPP", delayHours: def.defaultDelay, message: JSON.stringify({ subject: def.subject, body: def.body }), ...data } });
    await logActivity(admin, "Edited automation", "automation", key, enabled === undefined ? "message" : enabled ? "on" : "off");
    refresh();
    return ok(enabled === undefined ? `${def.name} saved.` : `${def.name} ${enabled ? "on" : "off"}.`);
  });
}

// ── Banners ─────────────────────────────────────────────────────────────────

export async function saveBanner(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("marketing");
    const f = new FormReader(form);
    const id = f.optional("id");
    const title = f.text("title", { required: "Give it a title.", max: 120 });
    const image = f.optional("image");
    if (!image) f.errors.image = "Add the banner's image.";
    if (f.failed) return f.failure();
    const data = {
      title,
      subtitle: f.optional("subtitle"),
      image: image!,
      mobileImage: f.optional("mobileImage"),
      link: f.optional("link"),
      linkLabel: f.optional("linkLabel"),
      placement: f.oneOf("placement", ["HOME", "CATEGORY"] as const, "HOME"),
      target: f.optional("target"),
      startsAt: at(f.optional("startsAt")),
      endsAt: at(f.optional("endsAt")),
      active: id ? f.bool("active") : true,
    };
    if (id) await db.banner.update({ where: { id }, data });
    else await db.banner.create({ data });
    await logActivity(admin, id ? "Edited banner" : "Added banner", "banner", id ?? null, title);
    refreshStorefront("banners");
    refresh();
    return ok(id ? "Banner saved." : "Banner added.", { redirect: "/admin/marketing?tab=banners" });
  });
}

export async function deleteBanner(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("marketing");
    const b = await db.banner.delete({ where: { id: String(form.get("id")) } });
    await logActivity(admin, "Removed banner", "banner", b.id, b.title);
    refreshStorefront("banners");
    refresh();
    return ok("Banner removed.", { redirect: "/admin/marketing?tab=banners" });
  });
}
