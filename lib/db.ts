import "server-only";
import { PrismaLibSql } from "@prisma/adapter-libsql";
import { PrismaClient } from "@/lib/generated/prisma/client";

// One client for the whole server (kept across hot reloads in development).
const globalForDb = globalThis as unknown as { db?: PrismaClient };

function create() {
  const adapter = new PrismaLibSql({ url: process.env.DATABASE_URL ?? "file:./data/aksheon.db" });
  return new PrismaClient({ adapter });
}

export const db = globalForDb.db ?? create();
if (process.env.NODE_ENV !== "production") globalForDb.db = db;

/** JSON kept in a text column, read back safely. */
export function readJson<T>(text: string | null | undefined, fallback: T): T {
  if (!text) return fallback;
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}
