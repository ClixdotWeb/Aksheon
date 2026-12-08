import "server-only";
import { createHash } from "node:crypto";
import { db, readJson } from "@/lib/db";

/** One of the house's model photographs for the virtual try-on (Contents → Try-on models). */
export type TryOnModel = { id: string; src: string; label: string };

/** A stable id from the photograph's address: a shopper's choice still names the same model after a reorder. */
const idOf = (src: string) => createHash("sha256").update(src).digest("base64url").slice(0, 12);

export async function loadTryOnModels(): Promise<TryOnModel[]> {
  const row = await db.setting.findUnique({ where: { key: "tryOnModels" } });
  const list = readJson<{ src?: string; alt?: string }[]>(row?.value, []);
  return list.filter((m): m is { src: string; alt?: string } => typeof m?.src === "string" && /^\/(media|assets)\//.test(m.src)).map((m) => ({ id: idOf(m.src), src: m.src, label: (m.alt ?? "").trim() || "House model" }));
}
