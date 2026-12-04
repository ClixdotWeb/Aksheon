"use server";

import { refresh } from "next/cache";
import { db } from "@/lib/db";
import { adminFor } from "@/lib/admin/auth";
import { logActivity, setSetting, getSetting } from "@/lib/admin/log";
import { attempt, fail, FormReader, ok } from "@/lib/admin/result";

export async function saveZone(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("shipping");
    const f = new FormReader(form);
    const id = f.optional("id");
    const name = f.text("name", { required: "Please name the zone.", max: 80 });
    const type = f.oneOf("type", ["PINCODE", "STATE", "COUNTRY"] as const, "COUNTRY");
    const regions = f.text("regions", { required: "Which pincodes, states or countries?" });
    const rateType = f.oneOf("rateType", ["FLAT", "WEIGHT", "FREE_ABOVE"] as const, "FLAT");
    const rate = f.int("rate", { min: 0 }) ?? 0;
    const perKg = f.int("perKg", { min: 0 });
    const freeAbove = f.int("freeAbove", { min: 0 });
    const minDays = f.int("minDays", { required: "Fastest delivery, in days.", min: 0, max: 90 });
    const maxDays = f.int("maxDays", { required: "Slowest delivery, in days.", min: 0, max: 90 });
    if (rateType === "WEIGHT" && perKg === null) f.errors.perKg = "Charge for each kilogram.";
    if (rateType === "FREE_ABOVE" && freeAbove === null) f.errors.freeAbove = "Free from which order value?";
    if (minDays !== null && maxDays !== null && minDays > maxDays) f.errors.maxDays = "At least the fastest time.";
    if (type === "PINCODE" && regions.split(",").some((r) => !/^\d{1,6}\*?$/.test(r.trim()))) f.errors.regions = "Pincodes (6 digits), or a start followed by *, e.g. 400*.";
    if (f.failed || minDays === null || maxDays === null) return f.failure();
    const data = { name, type, regions: regions.split(",").map((r) => r.trim()).filter(Boolean).join(", "), rateType, rate, perKg, freeAbove, minDays, maxDays, codEnabled: f.bool("codEnabled"), active: f.bool("active") };
    if (id) await db.shippingZone.update({ where: { id }, data });
    else await db.shippingZone.create({ data: { ...data, sortOrder: await db.shippingZone.count() } });
    await logActivity(admin, id ? "Updated shipping zone" : "Added shipping zone", "shipping", id, name);
    refresh();
    return ok(`${name} saved.`, { redirect: "/admin/shipping" });
  });
}

export async function toggleCod(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("shipping");
    const z = await db.shippingZone.findUnique({ where: { id: String(form.get("id")) } });
    if (!z) return fail("That zone no longer exists.");
    await db.shippingZone.update({ where: { id: z.id }, data: { codEnabled: !z.codEnabled } });
    await logActivity(admin, z.codEnabled ? "Turned off COD" : "Turned on COD", "shipping", z.id, z.name);
    refresh();
    return ok(`Cash on delivery ${z.codEnabled ? "off" : "on"} for ${z.name}.`);
  });
}

export async function deleteZone(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("shipping");
    const z = await db.shippingZone.findUnique({ where: { id: String(form.get("id")) } });
    if (!z) return fail("That zone no longer exists.");
    await db.shippingZone.delete({ where: { id: z.id } });
    await logActivity(admin, "Deleted shipping zone", "shipping", z.id, z.name);
    refresh();
    return ok(`${z.name} deleted.`, { redirect: "/admin/shipping" });
  });
}

type ShippingSettings = { pickup: Record<string, string>; couriers: { shiprocket: { enabled: boolean; email: string; token: string }; delhivery: { enabled: boolean; token: string } } };

export async function saveShippingSettings(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("shipping");
    const f = new FormReader(form);
    const was = await getSetting<ShippingSettings>("shipping", { pickup: {}, couriers: { shiprocket: { enabled: false, email: "", token: "" }, delhivery: { enabled: false, token: "" } } });
    const pincode = f.text("pincode");
    if (pincode && !/^\d{6}$/.test(pincode)) f.errors.pincode = "Six digits.";
    if (f.failed) return f.failure();
    // A token left empty keeps the one saved (it is never shown again).
    const keep = (v: string, old: string) => (v ? v : old);
    await setSetting("shipping", {
      pickup: { name: f.text("pickupName"), phone: f.text("pickupPhone"), address: f.text("address"), city: f.text("city"), state: f.text("state"), pincode },
      couriers: {
        shiprocket: { enabled: f.bool("shiprocket"), email: f.text("shiprocketEmail"), token: keep(f.text("shiprocketToken"), was.couriers.shiprocket.token) },
        delhivery: { enabled: f.bool("delhivery"), token: keep(f.text("delhiveryToken"), was.couriers.delhivery.token) },
      },
    });
    await logActivity(admin, "Changed shipping settings", "settings");
    refresh();
    return ok("Shipping settings saved.");
  });
}
