// Passwords for the admin: scrypt with a salt of its own, compared in constant time. Plain Node, so the
// seed script can use it too.
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const KEY = 64;

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("base64url");
  const hash = scryptSync(password, salt, KEY).toString("base64url");
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, salt, hash] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const want = Buffer.from(hash, "base64url");
  const got = scryptSync(password, salt, want.length);
  return want.length === got.length && timingSafeEqual(want, got);
}

/** At least 10 characters, with a letter and a number. */
export function passwordProblem(password: string): string | null {
  if (password.length < 10) return "Use at least 10 characters.";
  if (!/[a-z]/i.test(password) || !/\d/.test(password)) return "Use letters and at least one number.";
  return null;
}
