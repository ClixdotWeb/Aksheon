/**
 * ── THE TRY-ON SETTINGS: change the provider here ───────────────────────────
 *
 * Which virtual try-on service dresses the person. Every one is sent the REAL photograph of the
 * variant chosen (its try-on outfit photo, or its first photograph); none makes the garment from text.
 * Switch to compare which keeps the house's designs most faithfully. The server's TRYON_PROVIDER
 * setting, when present, wins over the line below (so the live shop can change without a code change).
 *
 *   "fashn"    FASHN (fashn.ai). Needs FASHN_API_KEY. Model: FASHN_MODEL = tryon-v1.6 (default, takes
 *              the garment category, 1 credit) or tryon-max (takes the prompt, 1–5 credits).
 *   "kolors"   Kolors Virtual Try-On (Kling AI). Needs KLING_ACCESS_KEY and KLING_SECRET_KEY.
 *              Optional KLING_API_BASE (default https://api-singapore.klingai.com).
 *   "vertex"   Google Vertex AI Virtual Try-On (virtual-try-on-001). Needs GOOGLE_CLOUD_PROJECT and
 *              GOOGLE_SERVICE_ACCOUNT_JSON (the service account's key file, pasted whole); optional
 *              GOOGLE_CLOUD_LOCATION (default us-central1).
 *   "idm-vton" IDM-VTON on Replicate. Needs REPLICATE_API_TOKEN. ⚠ Its licence (CC BY-NC-SA 4.0) is
 *              NON-COMMERCIAL ONLY: for comparing results privately, never for the live shop.
 */
export const TRYON_PROVIDER: ProviderId = "fashn";

export type ProviderId = "fashn" | "kolors" | "vertex" | "idm-vton";
export const PROVIDERS: ProviderId[] = ["fashn", "kolors", "vertex", "idm-vton"];

/** The provider in use: the server's TRYON_PROVIDER, else the line above. */
export const activeProvider = (): ProviderId => {
  const env = process.env.TRYON_PROVIDER as ProviderId | undefined;
  return env && PROVIDERS.includes(env) ? env : TRYON_PROVIDER;
};

/** The settings each provider cannot work without. */
export const NEEDS: Record<ProviderId, string[]> = {
  fashn: ["FASHN_API_KEY"],
  kolors: ["KLING_ACCESS_KEY", "KLING_SECRET_KEY"],
  vertex: ["GOOGLE_CLOUD_PROJECT", "GOOGLE_SERVICE_ACCOUNT_JSON"],
  "idm-vton": ["REPLICATE_API_TOKEN"],
};

/** The daily allowance a visitor, and how long pictures made from a shopper's own photograph are kept. */
export const DAILY_LIMIT = 10;
export const KEEP_HOURS = 24;
/** ΔE beyond which the garment's colour is judged to have changed, and the picture is made once more. */
export const COLOUR_LIMIT = 22;
