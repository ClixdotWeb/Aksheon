// The admin session: a signed cookie holding who signed in and until when (HMAC-SHA256 with
// ADMIN_SESSION_SECRET). Who they are is always read again from the database (lib/admin/auth.ts), so
// deactivating someone signs them out at once.
import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "aksheon_admin";
export const SESSION_DAYS = 7;

function secret() {
  const s = process.env.ADMIN_SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("ADMIN_SESSION_SECRET is missing or too short (32+ characters). Set it in .env.");
  return s;
}

const sign = (payload: string) => createHmac("sha256", secret()).update(payload).digest("base64url");

export function sealSession(adminId: string, now = Date.now()): { value: string; expires: Date } {
  const expires = new Date(now + SESSION_DAYS * 86_400_000);
  const payload = `${adminId}.${expires.getTime()}`;
  return { value: `${payload}.${sign(payload)}`, expires };
}

/** The admin id in a cookie, if it is genuine and not expired. */
export function openSession(value: string | undefined, now = Date.now()): string | null {
  if (!value) return null;
  const [id, exp, sig] = value.split(".");
  if (!id || !exp || !sig) return null;
  const want = Buffer.from(sign(`${id}.${exp}`));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  if (Number(exp) < now) return null;
  return id;
}
