import "server-only";
import { createSign } from "node:crypto";
import { failed, TryOnError, type TryOnInput } from "./types";

// Google Vertex AI Virtual Try-On (virtual-try-on-001): one :predict call with the person and the
// product image, base64 both ways. It takes no prompt and no category. Authorised with an OAuth token
// made here from a service account's key (GOOGLE_SERVICE_ACCOUNT_JSON, the whole key file), so no
// Google library is needed. The service account needs the Vertex AI User role.
const MODEL = () => process.env.VERTEX_TRYON_MODEL ?? "virtual-try-on-001";

let cached: { token: string; until: number } | null = null;
async function accessToken(): Promise<string> {
  if (cached && cached.until > Date.now() + 60_000) return cached.token;
  let key: { client_email?: string; private_key?: string; token_uri?: string };
  try {
    key = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON ?? "");
  } catch {
    throw failed("vertex key", "GOOGLE_SERVICE_ACCOUNT_JSON is not the key file's JSON");
  }
  const now = Math.floor(Date.now() / 1000);
  const aud = key.token_uri ?? "https://oauth2.googleapis.com/token";
  const enc = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const unsigned = `${enc({ alg: "RS256", typ: "JWT" })}.${enc({ iss: key.client_email, scope: "https://www.googleapis.com/auth/cloud-platform", aud, iat: now, exp: now + 3600 })}`;
  const sig = createSign("RSA-SHA256").update(unsigned).sign(key.private_key ?? "", "base64url");
  const res = await fetch(aud, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${sig}` }) });
  const body = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error?: string };
  if (!res.ok || !body.access_token) throw failed("vertex token", body.error ?? res.status);
  cached = { token: body.access_token, until: Date.now() + (body.expires_in ?? 3600) * 1000 };
  return cached.token;
}

export async function vertex(i: TryOnInput): Promise<Buffer> {
  const project = process.env.GOOGLE_CLOUD_PROJECT;
  const region = process.env.GOOGLE_CLOUD_LOCATION ?? "us-central1";
  const url = `https://${region}-aiplatform.googleapis.com/v1/projects/${project}/locations/${region}/publishers/google/models/${MODEL()}:predict`;
  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      instances: [{ personImage: { image: { bytesBase64Encoded: i.person.toString("base64") } }, productImages: [{ image: { bytesBase64Encoded: i.garment.toString("base64") } }] }],
      parameters: { sampleCount: 1 },
    }),
  });
  const body = (await res.json().catch(() => ({}))) as { predictions?: { bytesBase64Encoded?: string; raiFilteredReason?: string }[]; error?: { message?: string; status?: string } };
  if (res.status === 429) throw new TryOnError("Many people are trying pieces on just now. Please try again in a minute.", "busy");
  if (!res.ok) throw failed("vertex", body.error ?? res.status);
  const out = body.predictions?.find((p) => p.bytesBase64Encoded);
  if (!out?.bytesBase64Encoded) {
    if (body.predictions?.some((p) => p.raiFilteredReason)) throw new TryOnError("This photograph cannot be used. Please choose another.", "moderation");
    throw failed("vertex output", body);
  }
  return Buffer.from(out.bytesBase64Encoded, "base64");
}
