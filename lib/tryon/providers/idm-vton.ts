import "server-only";
import sharp from "sharp";
import { dataUri, failed, fetchImage, TryOnError, wait, type TryOnInput } from "./types";

// IDM-VTON on Replicate (cuuupid/idm-vton). ⚠ NON-COMMERCIAL licence (CC BY-NC-SA 4.0): for comparing
// providers privately only, never the live shop. POST /v1/predictions with the model's version; waits up
// to 60s in the request, then polls. Takes a short garment description (not a prompt) and a category.
const VERSION = () => process.env.IDM_VTON_VERSION ?? "0513734a452173b8173e907e3a59d19a36266e55b48528559432bd21c7d7e985";
const CATEGORY = { tops: "upper_body", bottoms: "lower_body", "one-pieces": "dresses", auto: "dresses" } as const;

/** Replicate asks that inline images stay small: each is sent as a JPEG of a few hundred KB at most. */
const small = (b: Buffer) => sharp(b).resize({ width: 768, height: 1024, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer();

type Prediction = { id?: string; status?: string; output?: unknown; error?: unknown; urls?: { get?: string } };

export async function idmVton(i: TryOnInput): Promise<Buffer> {
  const headers = { Authorization: `Bearer ${process.env.REPLICATE_API_TOKEN}`, "Content-Type": "application/json" };
  const [human, garm] = await Promise.all([small(i.person), small(i.garment)]);
  const res = await fetch("https://api.replicate.com/v1/predictions", {
    method: "POST",
    headers: { ...headers, Prefer: "wait=60" },
    body: JSON.stringify({ version: VERSION(), input: { human_img: dataUri(human), garm_img: dataUri(garm), garment_des: i.description, category: CATEGORY[i.category], crop: true, seed: i.seed % 2147483647, steps: 30 } }),
  });
  let p = (await res.json().catch(() => ({}))) as Prediction;
  if (res.status === 429) throw new TryOnError("Many people are trying pieces on just now. Please try again in a minute.", "busy");
  if (!res.ok && res.status !== 201) throw failed("idm-vton create", [res.status, p.error]);
  const until = Date.now() + 150_000;
  while (p.status !== "succeeded" && Date.now() < until) {
    if (p.status === "failed" || p.status === "canceled") throw failed("idm-vton", p.error);
    await wait(2000);
    p = (await (await fetch(p.urls?.get ?? `https://api.replicate.com/v1/predictions/${p.id}`, { headers })).json().catch(() => ({}))) as Prediction;
  }
  if (p.status !== "succeeded") throw new TryOnError("The try-on took too long. Please try again.", "busy");
  const out = Array.isArray(p.output) ? p.output[0] : p.output;
  if (typeof out !== "string") throw failed("idm-vton output", p.output);
  return fetchImage(out, { Authorization: headers.Authorization });
}
