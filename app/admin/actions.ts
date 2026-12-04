"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { db } from "@/lib/db";
import { getAdmin } from "@/lib/admin/auth";
import { verifyPassword } from "@/lib/admin/password";
import { fail, type ActionResult } from "@/lib/admin/result";
import { sealSession, SESSION_COOKIE } from "@/lib/admin/session";

// Signing in and out, and the bell. Every other section keeps its actions beside its pages.

const attempts = new Map<string, { n: number; until: number }>();

export async function signIn(form: FormData): Promise<ActionResult> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const next = String(form.get("next") ?? "");
  if (!email || !password) return fail("Please give your email and password.", { ...(!email && { email: "Please give your email." }), ...(!password && { password: "Please give your password." }) });

  // A pause after five wrong tries from one address, so passwords cannot be guessed quickly.
  const who = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const key = `${who}|${email}`;
  const seen = attempts.get(key);
  if (seen && seen.until > Date.now()) return fail("Too many tries. Please wait a few minutes and try again.");

  const user = await db.adminUser.findUnique({ where: { email } });
  if (!user || !user.active || !verifyPassword(password, user.passwordHash)) {
    const n = (seen?.n ?? 0) + 1;
    attempts.set(key, { n, until: n >= 5 ? Date.now() + 5 * 60_000 : 0 });
    return fail("That email and password do not match an admin account.");
  }
  attempts.delete(key);
  const { value, expires } = sealSession(user.id);
  (await cookies()).set(SESSION_COOKIE, value, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", expires });
  await db.adminUser.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await db.activityLog.create({ data: { adminId: user.id, adminName: user.name, action: "Signed in", entity: "session" } });
  redirect(next.startsWith("/admin") && !next.startsWith("/admin/sign-in") ? next : "/admin");
}

export async function signOut() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/admin/sign-in");
}

export async function markNotificationsRead() {
  if (!(await getAdmin())) return;
  await db.notification.updateMany({ where: { readAt: null }, data: { readAt: new Date() } });
  refresh();
}
