"use client";

/** The customizer's steps (Customization → Insights → the funnel), and the size finder's. */
export type Step = "VIEW" | "CUSTOMISE" | "MEASURE" | "BAG" | "CHECKOUT" | "ORDER" | SizeStep;
/** The size finder (opened, a size recommended, that size added to the bag) and the try-on (opened, a picture made, the piece added from it). */
export type SizeStep = "SIZE_OPENED" | "SIZE_COMPLETED" | "SIZE_ADDED" | "TRYON_OPENED" | "TRYON_GENERATED" | "TRYON_ADDED";

const KEY = "aksheon-visit";
function session() {
  try {
    let id = sessionStorage.getItem(KEY);
    if (!id) {
      id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 20);
      sessionStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

/** Notes a step once per visit (anonymous: a random id for this browser tab's visit, never a person). */
export function track(step: Step, slug?: string) {
  const id = session();
  if (!id) return;
  const mark = `${KEY}:${step}:${slug ?? ""}`;
  try {
    if (sessionStorage.getItem(mark)) return;
    sessionStorage.setItem(mark, "1");
  } catch {
    return;
  }
  const body = JSON.stringify({ session: id, step, slug });
  if (navigator.sendBeacon) navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }));
  else void fetch("/api/track", { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true });
}

/** This visit's anonymous id, if one was made (sent with an order, so a client's visit can be seen with it). */
export function visitSession(): string | undefined {
  try {
    return sessionStorage.getItem(KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

const CAMPAIGN = "aksheon-campaign";
const CAMPAIGN_DAYS = 30;
/** A campaign's link (?c=CODE) was followed: remembered for 30 days, so the order it leads to counts for it. */
export function rememberCampaign(code: string) {
  if (!/^(AUTO-[A-Z_]+|[A-Z0-9]{4,8}(-[AB])?)$/i.test(code)) return;
  try {
    localStorage.setItem(CAMPAIGN, JSON.stringify({ code: code.toUpperCase(), at: Date.now() }));
  } catch {}
}
export function campaignCode(): string | undefined {
  try {
    const v = JSON.parse(localStorage.getItem(CAMPAIGN) ?? "null") as { code: string; at: number } | null;
    return v && Date.now() - v.at < CAMPAIGN_DAYS * 86_400_000 ? v.code : undefined;
  } catch {
    return undefined;
  }
}
