import "server-only";
import { db } from "@/lib/db";
import type { Admin } from "./auth";

/** Writes what an admin did to the activity log (Settings → Activity). Never fails the action. */
export async function logActivity(admin: Admin, action: string, entity: string, entityId?: string | null, detail?: string) {
  try {
    await db.activityLog.create({ data: { adminId: admin.id, adminName: admin.name, action, entity, entityId: entityId ?? null, detail } });
  } catch (e) {
    console.error("[admin] activity log", e);
  }
}

export type NotificationKind = "ORDER" | "CUSTOM" | "RETURN" | "STOCK" | "ENQUIRY" | "REVIEW" | "SUPPORT";

/** A line for the bell: new orders, custom pieces and early requests, return requests, low stock, enquiries. */
export async function notify(kind: NotificationKind, title: string, body?: string, href?: string) {
  try {
    await db.notification.create({ data: { kind, title, body, href } });
  } catch (e) {
    console.error("[admin] notification", e);
  }
}

/** Settings are JSON under a key; missing keys fall back. */
export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await db.setting.findUnique({ where: { key } });
  if (!row) return fallback;
  try {
    return { ...fallback, ...(JSON.parse(row.value) as T) };
  } catch {
    return fallback;
  }
}

export async function setSetting(key: string, value: unknown) {
  await db.setting.upsert({ where: { key }, update: { value: JSON.stringify(value) }, create: { key, value: JSON.stringify(value) } });
}
