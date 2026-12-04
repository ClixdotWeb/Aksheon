import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, normalize, sep } from "node:path";
import { randomBytes } from "node:crypto";
import sharp from "sharp";

// Photographs uploaded in the admin: checked, re-encoded as WebP (at most 2400px on the long side, so
// nothing but the picture is kept), and stored under data/uploads, served at /media/… .
// TODO (production): store in Cloudinary or object storage (CLAUDE.md §8); this suits one server.

export const UPLOAD_DIR = join(process.cwd(), "data", "uploads");
const MAX_BYTES = 12 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"];

export async function saveImage(file: File): Promise<string> {
  if (!TYPES.includes(file.type)) throw new Error("Use a JPEG, PNG, WebP or AVIF image.");
  if (file.size > MAX_BYTES) throw new Error("That image is over 12 MB.");
  const input = Buffer.from(await file.arrayBuffer());
  let out: Buffer;
  try {
    out = await sharp(input, { failOn: "error" }).rotate().resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true }).webp({ quality: 86 }).toBuffer();
  } catch {
    throw new Error("That file could not be read as an image.");
  }
  const month = new Date().toISOString().slice(0, 7);
  const name = `${randomBytes(9).toString("base64url")}.webp`;
  await mkdir(join(UPLOAD_DIR, month), { recursive: true });
  await writeFile(join(UPLOAD_DIR, month, name), out);
  return `/media/${month}/${name}`;
}

/** A stored upload's bytes, or null (never anything outside the uploads folder). */
export async function readUpload(parts: string[]): Promise<Buffer | null> {
  const path = normalize(join(UPLOAD_DIR, ...parts));
  if (!path.startsWith(UPLOAD_DIR + sep)) return null;
  try {
    return await readFile(path);
  } catch {
    return null;
  }
}
