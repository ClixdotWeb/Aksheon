import "server-only";
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, stat, unlink, writeFile } from "node:fs/promises";
import { join, normalize, sep } from "node:path";
import sharp from "sharp";
import { readUpload } from "@/lib/admin/upload";
import type { GarmentKind } from "@/lib/garment";

/**
 * The virtual try-on, on the server: the person and the REAL garment photograph go to the try-on service
 * chosen in lib/tryon/config.ts (FASHN, Kolors, Vertex AI or IDM-VTON; each in providers/), and the picture
 * comes back to be kept under data/tryon. Keys never leave the server. Nothing passes through text-to-image.
 */
import { activeProvider, COLOUR_LIMIT, DAILY_LIMIT, KEEP_HOURS, NEEDS } from "./config";
import { fashn } from "./providers/fashn";
import { idmVton } from "./providers/idm-vton";
import { kolors } from "./providers/kolors";
import { TryOnError, type Category, type TryOnInput } from "./providers/types";
import { vertex } from "./providers/vertex";

export { COLOUR_LIMIT, DAILY_LIMIT, TryOnError, type Category };
/** Offered only when the chosen provider has everything it needs. */
export const tryOnReady = () => NEEDS[activeProvider()].every((k) => Boolean(process.env[k]));
/** Part of every cache key: a picture from one provider is never passed off as another's. */
export const providerKey = () => `${activeProvider()}:${activeProvider() === "fashn" ? (process.env.FASHN_MODEL ?? process.env.TRYON_MODEL ?? "tryon-v1.6") : ""}`;

export const TRYON_DIR = join(process.cwd(), "data", "tryon");
/** A shopper's own photograph, and what was made from it, are kept this long. */
export const KEEP_MS = KEEP_HOURS * 60 * 60 * 1000;

export function categoryFor(kind: GarmentKind): Category {
  if (kind === "trousers") return "bottoms";
  if (kind === "shirt" || kind === "blouse" || kind === "jacket") return "tops";
  if (kind === "saree" || kind === "lehenga" || kind === "gown" || kind === "dress") return "one-pieces";
  return "auto"; // sets and kurta sets: top and bottom together
}

export const sha = (b: Buffer | string) => createHash("sha256").update(b).digest("hex");

/** An image of the house's (a /media upload or a file in /public), or null. */
export async function readHouseImage(src: string): Promise<Buffer | null> {
  const path = src.split("?")[0];
  if (path.startsWith("/media/")) return readUpload(path.slice("/media/".length).split("/"));
  if (!path.startsWith("/assets/")) return null;
  const root = join(process.cwd(), "public");
  const file = normalize(join(root, decodeURIComponent(path)));
  if (!file.startsWith(root + sep)) return null;
  try {
    return await readFile(file);
  } catch {
    return null;
  }
}

/** A photograph made ready to send: turned upright, at most 1600px, as a JPEG data URI. */
export async function asJpeg(input: Buffer, max = 1600): Promise<Buffer> {
  return sharp(input, { failOn: "error" }).rotate().resize({ width: max, height: max, fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 90 }).toBuffer();
}
/** The house's prompt (prompts/tryon_prompt.txt), for a provider that takes one; the area filled in if asked. */
async function promptFor(category: Category) {
  try {
    const text = await readFile(join(process.cwd(), "prompts", "tryon_prompt.txt"), "utf8");
    const area = category === "tops" ? "top" : category === "bottoms" ? "bottom" : "full-body";
    return text.replace("[top / bottom / full-body]", area).trim();
  } catch {
    return "";
  }
}

/** One picture from the chosen provider. */
export async function generate(input: Omit<TryOnInput, "prompt">): Promise<Buffer> {
  if (!tryOnReady()) throw new TryOnError("The try-on is not set up yet.", "failed");
  const run = { fashn, kolors, vertex, "idm-vton": idmVton }[activeProvider()];
  return run({ ...input, prompt: await promptFor(input.category) });
}

// ── The colour check ────────────────────────────────────────────────────────

type Box = { x: [number, number]; y: [number, number] };
/** Where the garment is on a person standing full length, by category. */
const ON_PERSON: Record<Category, Box> = {
  tops: { x: [0.4, 0.6], y: [0.28, 0.44] },
  bottoms: { x: [0.38, 0.62], y: [0.6, 0.8] },
  "one-pieces": { x: [0.4, 0.6], y: [0.3, 0.72] },
  auto: { x: [0.4, 0.6], y: [0.3, 0.72] },
};

/** The commonest colour in a part of a picture (backdrop white and transparent left out), in Lab. */
async function dominant(input: Buffer, box: Box | null): Promise<[number, number, number] | null> {
  const W = 80;
  const H = 120;
  const { data } = await sharp(input).resize(W, H, { fit: "fill" }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
  const [x0, x1] = box ? box.x.map((v) => Math.round(v * W)) : [0, W];
  const [y0, y1] = box ? box.y.map((v) => Math.round(v * H)) : [0, H];
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const i = (y * W + x) * 4;
      const [r, g, b, a] = [data[i], data[i + 1], data[i + 2], data[i + 3]];
      if (a < 200 || (r > 238 && g > 236 && b > 230)) continue;
      const k = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
      const s = buckets.get(k) ?? { n: 0, r: 0, g: 0, b: 0 };
      s.n++;
      s.r += r;
      s.g += g;
      s.b += b;
      buckets.set(k, s);
    }
  let best: { n: number; r: number; g: number; b: number } | null = null;
  for (const s of buckets.values()) if (!best || s.n > best.n) best = s;
  return best ? lab(best.r / best.n, best.g / best.n, best.b / best.n) : null;
}

function lab(r: number, g: number, b: number): [number, number, number] {
  const lin = (c: number) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const X = f((R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047);
  const Y = f(R * 0.2126 + G * 0.7152 + B * 0.0722);
  const Z = f((R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883);
  return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)];
}

/** ΔE (CIE76) between the garment's colour and the same garment in the result; null when either cannot be read. */
export async function colourDifference(garment: Buffer, flat: boolean, result: Buffer, category: Category): Promise<number | null> {
  const [a, b] = await Promise.all([dominant(garment, flat ? null : ON_PERSON[category]), dominant(result, ON_PERSON[category])]);
  if (!a || !b) return null;
  return Math.round(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * 10) / 10;
}

// ── Files ───────────────────────────────────────────────────────────────────

export async function keepResult(id: string, jpeg: Buffer) {
  await mkdir(TRYON_DIR, { recursive: true });
  const name = `${id}.jpg`;
  await writeFile(join(TRYON_DIR, name), jpeg);
  return name;
}
export async function readResult(name: string): Promise<Buffer | null> {
  if (!/^[\w-]+\.jpg$/.test(name)) return null;
  try {
    return await readFile(join(TRYON_DIR, name));
  } catch {
    return null;
  }
}
/** Results made from shoppers' own photographs, older than a day: deleted. Returns the names removed. */
export async function sweep(keep: Set<string>): Promise<string[]> {
  const gone: string[] = [];
  let names: string[] = [];
  try {
    names = await readdir(TRYON_DIR);
  } catch {
    return gone;
  }
  for (const n of names) {
    if (keep.has(n)) continue;
    const p = join(TRYON_DIR, n);
    try {
      if (Date.now() - (await stat(p)).mtimeMs > KEEP_MS) {
        await unlink(p);
        gone.push(n);
      }
    } catch {}
  }
  return gone;
}
