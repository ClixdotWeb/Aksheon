import "server-only";
import { dataUri, failed, fetchImage, TryOnError, wait, type TryOnInput } from "./types";

// FASHN (docs.fashn.ai): POST /v1/run, then GET /v1/status/{id} until completed. tryon-v1.6 takes the
// garment category; tryon-max takes a prompt instead. Base64 in, base64 out.
const API = () => process.env.FASHN_API_BASE ?? "https://api.fashn.ai/v1";

export async function fashn(i: TryOnInput): Promise<Buffer> {
  const model = process.env.FASHN_MODEL === "tryon-max" || process.env.TRYON_MODEL === "tryon-max" ? "tryon-max" : "tryon-v1.6";
  const inputs =
    model === "tryon-max"
      ? { model_image: dataUri(i.person), product_image: dataUri(i.garment), prompt: i.prompt, generation_mode: "balanced", resolution: "1k", seed: i.seed, num_images: 1, output_format: "jpeg", return_base64: true }
      : { model_image: dataUri(i.person), garment_image: dataUri(i.garment), category: i.category, garment_photo_type: i.flat ? "flat-lay" : "auto", mode: "quality", seed: i.seed, num_samples: 1, output_format: "jpeg", return_base64: true };
  const headers = { Authorization: `Bearer ${process.env.FASHN_API_KEY}`, "Content-Type": "application/json" };
  const run = await fetch(`${API()}/run`, { method: "POST", headers, body: JSON.stringify({ model_name: model, inputs }) });
  const started = (await run.json().catch(() => ({}))) as { id?: string; error?: unknown; message?: string };
  if (!run.ok || !started.id) {
    if (run.status === 429) throw new TryOnError("Many people are trying pieces on just now. Please try again in a minute.", "busy");
    throw failed("fashn run", [run.status, started.error, started.message]);
  }
  const until = Date.now() + 120_000;
  while (Date.now() < until) {
    await wait(1500);
    const s = (await (await fetch(`${API()}/status/${started.id}`, { headers })).json().catch(() => ({}))) as { status?: string; output?: unknown; error?: { name?: string; message?: string } | null };
    if (s.status === "completed") {
      const out = Array.isArray(s.output) ? s.output[0] : s.output;
      if (typeof out !== "string" || out === "_expired") throw failed("fashn output", s.output);
      return fetchImage(out);
    }
    if (s.status === "failed") {
      const name = s.error?.name ?? "";
      if (name === "ContentModerationError") throw new TryOnError("This photograph cannot be used. Please choose another.", "moderation");
      if (name === "PoseError") throw new TryOnError("We could not see a full body standing in this photograph. Please use one taken from head to toe, facing the camera.", "pose");
      if (name === "ImageLoadError" || name === "InputValidationError") throw new TryOnError("This photograph could not be read. Please use a JPG or PNG.", "input");
      throw failed("fashn", s.error);
    }
  }
  throw new TryOnError("The try-on took too long. Please try again.", "busy");
}
