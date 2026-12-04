"use server";

import { refresh } from "next/cache";
import { db } from "@/lib/db";
import { adminFor, getAdmin } from "@/lib/admin/auth";
import { ROLES, SECTION_IDS, type Role } from "@/lib/admin/constants";
import { getSetting, logActivity, setSetting } from "@/lib/admin/log";
import { hashPassword, passwordProblem, verifyPassword } from "@/lib/admin/password";
import { attempt, fail, FormReader, ok } from "@/lib/admin/result";

const saved = (admin: { name: string }, what: string) => logActivity(admin as never, `Changed ${what} settings`, "settings");

export async function saveStore(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("settings");
    const f = new FormReader(form);
    const name = f.text("name", { required: "The house's name.", max: 80 });
    const email = f.text("email");
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) f.errors.email = "That email address does not look right.";
    const gstin = f.text("gstin").toUpperCase();
    if (gstin && !/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(gstin)) f.errors.gstin = "A GSTIN has 15 characters, e.g. 32ABCDE1234F1Z5.";
    if (f.failed) return f.failure();
    await setSetting("store", { name, tagline: f.text("tagline"), logo: f.text("logo"), favicon: f.text("favicon"), email, phone: f.text("phone"), address: f.text("address"), gstin });
    await saved(admin, "store");
    refresh();
    return ok("Store details saved.");
  });
}

export async function saveTax(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("settings");
    const f = new FormReader(form);
    const names = f.all("rateName");
    const rates = f.all("rateValue");
    const list = names.map((n, i) => ({ name: n.trim(), rate: Number(rates[i]) })).filter((r) => r.name);
    if (list.some((r) => !Number.isFinite(r.rate) || r.rate < 0 || r.rate > 28)) return fail("GST rates are between 0 and 28 percent.");
    await setSetting("tax", { currency: f.oneOf("currency", ["INR", "USD", "EUR", "GBP", "AED"] as const, "INR"), pricesIncludeTax: f.bool("pricesIncludeTax"), rates: list });
    await saved(admin, "tax");
    refresh();
    return ok("Currency and tax saved.");
  });
}

type Payments = { razorpay: { enabled: boolean; keyId: string; keySecret?: string; mode: string }; stripe: { enabled: boolean; publishableKey: string; secretKey?: string; mode: string }; cod: { enabled: boolean; maxOrder: number } };
export async function savePayments(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("settings");
    const f = new FormReader(form);
    const was = await getSetting<Payments>("payments", { razorpay: { enabled: false, keyId: "", mode: "test" }, stripe: { enabled: false, publishableKey: "", mode: "test" }, cod: { enabled: true, maxOrder: 50000 } });
    const maxOrder = f.int("codMax", { min: 0 }) ?? 0;
    if (f.failed) return f.failure();
    // Secrets: an empty field keeps the saved one; they are never shown again.
    // TODO (production): keep gateway secrets in the host's environment variables, not the database.
    await setSetting("payments", {
      razorpay: { enabled: f.bool("razorpay"), keyId: f.text("razorpayKeyId"), keySecret: f.text("razorpaySecret") || was.razorpay.keySecret || "", mode: f.oneOf("razorpayMode", ["test", "live"] as const, "test") },
      stripe: { enabled: f.bool("stripe"), publishableKey: f.text("stripeKey"), secretKey: f.text("stripeSecret") || was.stripe.secretKey || "", mode: f.oneOf("stripeMode", ["test", "live"] as const, "test") },
      cod: { enabled: f.bool("cod"), maxOrder },
    });
    await saved(admin, "payment");
    refresh();
    return ok("Payment settings saved.");
  });
}

export async function saveEmails(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("settings");
    const f = new FormReader(form);
    const keys = ["orderPlaced", "orderShipped", "orderDelivered", "refund"] as const;
    const value = Object.fromEntries(keys.map((k) => [k, { subject: f.text(`${k}Subject`, { required: "A subject, please.", max: 160 }), body: f.text(`${k}Body`, { required: "The message, please.", max: 5000 }) }]));
    if (f.failed) return f.failure();
    await setSetting("emails", value);
    await saved(admin, "email");
    refresh();
    return ok("Email templates saved.");
  });
}

export async function saveSocialSeo(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("settings");
    const f = new FormReader(form);
    const url = (n: string) => {
      const v = f.text(n);
      if (v && !/^https?:\/\//.test(v)) f.errors[n] = "A full address, starting https://";
      return v;
    };
    const social = { instagram: url("instagram"), facebook: url("facebook"), pinterest: url("pinterest"), youtube: url("youtube"), whatsapp: f.text("whatsapp") };
    const seo = { title: f.text("seoTitle", { max: 70 }), description: f.text("seoDescription", { max: 170 }), ogImage: f.text("ogImage") };
    if (f.failed) return f.failure();
    await setSetting("social", social);
    await setSetting("seo", seo);
    await saved(admin, "social and SEO");
    refresh();
    return ok("Social links and search settings saved.");
  });
}

export async function saveMaintenance(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("settings");
    const f = new FormReader(form);
    const enabled = f.bool("enabled");
    await setSetting("maintenance", { enabled, message: f.text("message", { max: 300 }) });
    await logActivity(admin, enabled ? "Turned on maintenance mode" : "Turned off maintenance mode", "settings");
    refresh();
    return ok(enabled ? "Maintenance mode is on: the shop shows the message to visitors." : "Maintenance mode is off.");
  });
}

// ── Admin users ─────────────────────────────────────────────────────────────

async function owners(exceptId?: string) {
  return db.adminUser.count({ where: { role: "OWNER", active: true, NOT: exceptId ? { id: exceptId } : undefined } });
}

export async function saveAdminUser(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("settings");
    const f = new FormReader(form);
    const id = f.optional("id");
    const name = f.text("name", { required: "Their name.", max: 80 });
    const email = f.email("email");
    const role = f.oneOf("role", ROLES, "STAFF") as Role;
    const active = id ? f.bool("active") : true;
    const sections = f.all("sections").filter((s) => (SECTION_IDS as string[]).includes(s));
    const password = f.text("password");
    if (!id && !password) f.errors.password = "Set a first password (they can change it).";
    if (password) {
      const p = passwordProblem(password);
      if (p) f.errors.password = p;
    }
    if (f.failed) return f.failure();
    if (role === "OWNER" && admin.role !== "OWNER") return fail("Only an Owner can make someone an Owner.");
    if (await db.adminUser.findFirst({ where: { email, NOT: id ? { id } : undefined } })) return fail("Someone already uses that email.", { email: "Already in use." });
    if (id) {
      const was = await db.adminUser.findUnique({ where: { id } });
      if (!was) return fail("That person no longer exists.");
      if (was.role === "OWNER" && admin.role !== "OWNER") return fail("Only an Owner can change an Owner.");
      if (was.role === "OWNER" && (role !== "OWNER" || !active) && !(await owners(id))) return fail("The house needs at least one active Owner.");
      if (id === admin.id && !active) return fail("You cannot deactivate yourself.");
      await db.adminUser.update({ where: { id }, data: { name, email, role, active, permissions: JSON.stringify(role === "OWNER" ? [] : sections), ...(password && { passwordHash: hashPassword(password) }) } });
    } else {
      await db.adminUser.create({ data: { name, email, role, passwordHash: hashPassword(password), permissions: JSON.stringify(role === "OWNER" ? [] : sections) } });
    }
    await logActivity(admin, id ? "Updated admin user" : "Added admin user", "admin", id, `${name} (${role})`);
    refresh();
    return ok(id ? `${name} saved.` : `${name} can now sign in.`, { redirect: "/admin/settings?tab=users" });
  });
}

export async function changeOwnPassword(form: FormData) {
  return attempt(async () => {
    const admin = await getAdmin();
    if (!admin) return fail("Your session has ended. Please sign in again.");
    const f = new FormReader(form);
    const current = f.text("current", { required: "Your current password." });
    const next = f.text("next", { required: "A new password." });
    const p = next && passwordProblem(next);
    if (p) f.errors.next = p;
    if (next && next !== f.text("confirm")) f.errors.confirm = "The two do not match.";
    if (f.failed) return f.failure();
    const me = await db.adminUser.findUnique({ where: { id: admin.id } });
    if (!me || !verifyPassword(current, me.passwordHash)) return fail("Your current password is not right.", { current: "Not right." });
    await db.adminUser.update({ where: { id: admin.id }, data: { passwordHash: hashPassword(next) } });
    await logActivity(admin, "Changed own password", "admin", admin.id);
    return ok("Password changed.");
  });
}
