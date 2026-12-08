import "server-only";
import { createHmac } from "node:crypto";
import { failed, fetchImage, TryOnError, wait, type TryOnInput } from "./types";

// Kolors Virtual Try-On (Kling AI): POST /v1/images/kolors-virtual-try-on, then GET …/{task_id}.
// Authorised with a short-lived JWT (HS256) made from the access key and signed with the secret key.
// It takes no prompt and no category: the garment photograph alone decides (a top, a bottom, a dress,
// or a top and bottom together).
// UNTESTED: built from Kling's published request format; its documentation site could not be read
// when this was written. Check the first run's log (lines starting [tryon:kolors]).
const API = () => process.env.KLING_API_BASE ?? "https://api-singapore.klingai.com";
const MODEL = () => process.env.KLING_TRYON_MODEL ?? "kolors-virtual-try-on-v1-5";

const b64url = (v: string | Buffer) => Buffer.from(v).toString("base64url");
function token() {
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = b64url(JSON.stringify({ iss: process.env.KLING_ACCESS_KEY, exp: now + 1800, nbf: now - 5 }));
  const sig = createHmac("sha256", process.env.KLING_SECRET_KEY ?? "").update(`${head}.${body}`).digest("base64url");
  return `${head}.${body}.${sig}`;
}

type Reply = { code?: number; message?: string; data?: { task_id?: string; task_status?: string; task_status_msg?: string; task_result?: { images?: { url?: string }[] } } };

export async function kolors(i: TryOnInput): Promise<Buffer> {
  const headers = { Authorization: `Bearer ${token()}`, "Content-Type": "application/json" };
  const res = await fetch(`${API()}/v1/images/kolors-virtual-try-on`, {
    method: "POST",
    headers,
    body: JSON.stringify({ model_name: MODEL(), human_image: i.person.toString("base64"), cloth_image: i.garment.toString("base64") }),
  });
  const made = (await res.json().catch(() => ({}))) as Reply;
  const id = made.data?.task_id;
  if (!res.ok || made.code !== 0 || !id) {
    if (res.status === 429) throw new TryOnError("Many people are trying pieces on just now. Please try again in a minute.", "busy");
    throw failed("kolors create", [res.status, made.code, made.message]);
  }
  const until = Date.now() + 150_000;
  while (Date.now() < until) {
    await wait(2500);
    const q = (await (await fetch(`${API()}/v1/images/kolors-virtual-try-on/${id}`, { headers: { Authorization: `Bearer ${token()}` } })).json().catch(() => ({}))) as Reply;
    const status = q.data?.task_status;
    if (status === "succeed") {
      const url = q.data?.task_result?.images?.[0]?.url;
      if (!url) throw failed("kolors output", q.data);
      return fetchImage(url);
    }
    if (status === "failed") throw failed("kolors", q.data?.task_status_msg ?? q.message);
  }
  throw new TryOnError("The try-on took too long. Please try again.", "busy");
}
