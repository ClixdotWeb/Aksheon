import { cookies, headers } from "next/headers";
import { randomBytes } from "node:crypto";
import { db, readJson } from "@/lib/db";
import { garmentFor } from "@/lib/garment";
import { loadTryOnModels } from "@/lib/tryon/models";
import { asJpeg, categoryFor, COLOUR_LIMIT, colourDifference, DAILY_LIMIT, generate, KEEP_MS, keepResult, providerKey, readHouseImage, readResult, sha, sweep, TryOnError, tryOnReady } from "@/lib/tryon/service";

// The virtual try-on. GET: whether it is offered, the house's models and what is left of today's
// allowance. POST (multipart): { productId, variantId, modelId | photo } → the picture's address.
// A visitor is a random id in a cookie, never a person. Ten pictures a visitor a day; a picture already
// made for the same person in the same garment is given again without asking (or counting) twice.

const COOKIE = "aks_tryon";
const MAX_PHOTO = 10 * 1024 * 1024;

async function visitorId() {
  const jar = await cookies();
  const had = jar.get(COOKIE)?.value;
  if (had && /^[\w-]{16,40}$/.test(had)) return had;
  const id = randomBytes(15).toString("base64url");
  jar.set(COOKIE, id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 365, path: "/" });
  return id;
}
const since = () => new Date(Date.now() - 24 * 60 * 60 * 1000);
const usedToday = (visitor: string) => db.tryOnJob.count({ where: { visitor, charged: true, status: "DONE", createdAt: { gte: since() } } });

// A second line behind the cookie: pictures per address, per day (in memory; reset on restart)
const byAddress = new Map<string, { day: string; n: number }>();
async function addressAllows() {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? h.get("x-real-ip") ?? "local").split(",")[0].trim();
  const day = new Date().toISOString().slice(0, 10);
  const was = byAddress.get(ip);
  const n = was?.day === day ? was.n : 0;
  return { ok: n < DAILY_LIMIT * 3, count: () => byAddress.set(ip, { day, n: n + 1 }) };
}

const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function GET() {
  const visitor = await visitorId();
  const [models, used] = await Promise.all([loadTryOnModels(), usedToday(visitor)]);
  return reply({ ready: tryOnReady(), models, left: Math.max(0, DAILY_LIMIT - used), limit: DAILY_LIMIT });
}

export async function POST(req: Request) {
  if (!tryOnReady()) return reply({ error: "The try-on is being set up. Please come back soon." }, 503);
  const visitor = await visitorId();
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return reply({ error: "Please choose a photograph." }, 400);
  }
  const productId = String(form.get("productId") ?? "");
  const variantId = String(form.get("variantId") ?? "") || null;
  const modelId = String(form.get("modelId") ?? "") || null;
  const photo = form.get("photo");

  // The piece, and the garment image of the variant chosen
  const product = await db.product.findFirst({ where: { id: productId, status: "ACTIVE" }, include: { variants: true, category: { select: { name: true } } } });
  if (!product) return reply({ error: "This piece is no longer in the shop." }, 404);
  const extra = readJson<{ tryOn?: { enabled?: boolean }; subtitle?: string }>(product.extra, {});
  if (extra.tryOn?.enabled === false) return reply({ error: "Try-on is not offered for this piece." }, 403);
  const variant = variantId ? product.variants.find((v) => v.id === variantId) : null;
  if (variantId && !variant) return reply({ error: "That variant is no longer offered." }, 404);
  const pics = readJson<{ src: string }[]>(product.images, []);
  const flat = Boolean(variant?.tryOnImage);
  const garmentSrc = variant?.tryOnImage ?? pics[0]?.src;
  if (!garmentSrc) return reply({ error: "This piece has no photograph to try on yet." }, 409);
  const garmentRaw = await readHouseImage(garmentSrc);
  if (!garmentRaw) return reply({ error: "This piece's photograph could not be read." }, 500);
  const category = categoryFor(garmentFor({ category: product.category?.name ?? "", name: product.name, subtitle: extra.subtitle, fabric: product.fabric ?? undefined, technique: product.technique ?? undefined, description: product.description }).kind);

  // The person: one of the house's models, or the shopper's own photograph
  let personRaw: Buffer | null = null;
  const preset = Boolean(modelId);
  if (modelId) {
    const model = (await loadTryOnModels()).find((m) => m.id === modelId);
    if (!model) return reply({ error: "That model is no longer offered." }, 404);
    personRaw = await readHouseImage(model.src);
  } else if (photo instanceof File && photo.size > 0) {
    if (!["image/jpeg", "image/png"].includes(photo.type)) return reply({ error: "Please use a JPG or PNG photograph." }, 415);
    if (photo.size > MAX_PHOTO) return reply({ error: "That photograph is over 10 MB. Please choose a smaller one." }, 413);
    personRaw = Buffer.from(await photo.arrayBuffer());
  } else return reply({ error: "Please choose a model or a photograph of you." }, 400);
  if (!personRaw) return reply({ error: "The photograph could not be read." }, 500);

  let person: Buffer;
  let garment: Buffer;
  try {
    [person, garment] = await Promise.all([asJpeg(personRaw), asJpeg(garmentRaw)]);
  } catch {
    return reply({ error: "That photograph could not be read. Please use a JPG or PNG." }, 415);
  }
  const personHash = sha(person);
  const garmentKey = `${variant?.id ?? "-"}:${sha(garmentSrc).slice(0, 16)}:${providerKey()}`;

  // Old pictures of shoppers go first (a day after they were made)
  void tidy();

  // Made before for this person in this garment: given again, free
  const cached = await db.tryOnJob.findFirst({
    where: { personHash, garmentKey, status: "DONE", result: { not: null }, ...(preset ? {} : { visitor, createdAt: { gte: new Date(Date.now() - KEEP_MS) } }) },
    orderBy: { createdAt: "desc" },
  });
  if (cached?.result && (await readResult(cached.result))) {
    const job = await db.tryOnJob.create({ data: { visitor, personHash, garmentKey, productId, variantId: variant?.id, preset, status: "DONE", result: cached.result, colourDelta: cached.colourDelta, charged: false } });
    return reply({ id: job.id, image: `/api/tryon/result/${job.id}`, cached: true, left: Math.max(0, DAILY_LIMIT - (await usedToday(visitor))) });
  }

  // Today's allowance
  const used = await usedToday(visitor);
  const address = await addressAllows();
  if (used >= DAILY_LIMIT || !address.ok) return reply({ error: `You have tried on ${DAILY_LIMIT} pieces today, the most we can make in a day. Please come back tomorrow.`, left: 0 }, 429);

  try {
    const seed = Number.parseInt(personHash.slice(0, 7), 16);
    const description = [product.name, extra.subtitle].filter(Boolean).join(", ").slice(0, 200);
    let result = await generate({ person, garment, category, flat, seed, description });
    address.count();
    // The colour check: a garment that came back in another shade is made once more
    let delta = await colourDifference(garment, flat, result, category).catch(() => null);
    let retried = false;
    if (delta !== null && delta > COLOUR_LIMIT) {
      const again = await generate({ person, garment, category, flat, seed: seed + 1, description }).catch(() => null);
      if (again) {
        const d2 = await colourDifference(garment, flat, again, category).catch(() => null);
        retried = true;
        if (d2 === null || d2 < delta) [result, delta] = [again, d2];
      }
    }
    const job = await db.tryOnJob.create({ data: { visitor, personHash, garmentKey, productId, variantId: variant?.id, preset, status: "DONE", colourDelta: delta, retried } });
    const name = await keepResult(job.id, await asJpeg(result, 2000));
    await db.tryOnJob.update({ where: { id: job.id }, data: { result: name } });
    return reply({ id: job.id, image: `/api/tryon/result/${job.id}`, cached: false, left: Math.max(0, DAILY_LIMIT - used - 1) });
  } catch (e) {
    const message = e instanceof TryOnError ? e.message : "The try-on did not work this time. Please try again.";
    if (!(e instanceof TryOnError)) console.error("[tryon]", e);
    await db.tryOnJob.create({ data: { visitor, personHash, garmentKey, productId, variantId: variant?.id, preset, status: "FAILED", charged: false, error: message.slice(0, 300) } });
    return reply({ error: message }, e instanceof TryOnError && e.kind === "busy" ? 503 : 422);
  }
}

/** Pictures made from shoppers' own photographs, a day old: deleted, files and all. */
async function tidy() {
  try {
    const kept = await db.tryOnJob.findMany({ where: { preset: true, result: { not: null } }, select: { result: true } });
    const gone = await sweep(new Set(kept.map((k) => k.result!)));
    if (gone.length) await db.tryOnJob.updateMany({ where: { result: { in: gone } }, data: { result: null } });
  } catch (e) {
    console.error("[tryon] tidy", e);
  }
}
