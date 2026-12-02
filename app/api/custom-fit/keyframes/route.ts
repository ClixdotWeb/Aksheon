import { writeFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * Dev only: the Fitting Room's calibration overlay (/bespoke?calibrate=1) saves the tapes' keyframes
 * here, into data/custom-fit-keyframes.json. Anywhere but `next dev` there is nothing at this address.
 */
export async function POST(request: Request) {
  if (process.env.NODE_ENV !== "development") return new Response("Not found", { status: 404 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response("Not JSON", { status: 400 });
  }
  const k = body as { frames?: unknown; rings?: Record<string, unknown>; drops?: Record<string, unknown> };
  const num = (v: unknown) => typeof v === "number" && Number.isFinite(v);
  const keysOk = (arr: unknown, fields: string[]) =>
    Array.isArray(arr) && arr.every((x) => x && typeof x === "object" && ["frame", ...fields].every((f) => num((x as Record<string, unknown>)[f])));
  const ringsOk = ["bust", "waist", "shoulder", "hips"].every((id) => keysOk(k.rings?.[id], ["cx", "cy", "rx", "ry", "tilt"]));
  if (!num(k.frames) || !ringsOk || !keysOk(k.drops?.length, ["x", "top", "bottom"])) return new Response("Not keyframes", { status: 400 });

  const round = (n: number) => Math.round(n * 10000) / 10000;
  const clean = (arr: Record<string, number>[]) => arr.map((x) => Object.fromEntries(Object.entries(x).map(([f, v]) => [f, f === "frame" ? Math.round(v) : round(v)])));
  const out = {
    frames: k.frames,
    rings: Object.fromEntries(["bust", "waist", "shoulder", "hips"].map((id) => [id, clean(k.rings![id] as Record<string, number>[])])),
    drops: { length: clean(k.drops!.length as Record<string, number>[]) },
  };
  // One keyframe a line: easy to read and to compare.
  const json = JSON.stringify(out, null, 2).replace(/\{\n\s+("frame"[\s\S]*?)\n\s+\}/g, (_, inner: string) => `{ ${inner.replace(/\n\s+/g, " ")} }`);
  await writeFile(join(process.cwd(), "data", "custom-fit-keyframes.json"), json + "\n");
  return Response.json({ ok: true });
}
