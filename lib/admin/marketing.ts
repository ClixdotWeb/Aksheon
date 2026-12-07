import "server-only";
import { db, readJson } from "@/lib/db";
import { customerStats, segmentMembers, type CustomerStats } from "@/lib/admin/customers";

// Marketing on the server: who a campaign reaches (only customers who agreed to hear from the house),
// and what each campaign, coupon and automation brought: orders carrying its code, paid.

export type Audience = { segmentId?: string; customerIds?: string[]; everyone?: boolean };
const PAID = ["PAID", "PARTIALLY_REFUNDED"];

/** The customers an audience names, and of them those who may be written to. */
export async function audienceOf(a: Audience, stats?: CustomerStats[]): Promise<{ all: CustomerStats[]; reach: CustomerStats[] }> {
  const everyone = stats ?? (await customerStats());
  let all: CustomerStats[] = [];
  if (a.customerIds?.length) {
    const ids = new Set(a.customerIds);
    all = everyone.filter((c) => ids.has(c.id));
  } else if (a.segmentId) {
    const seg = await db.segment.findUnique({ where: { id: a.segmentId } });
    all = seg ? await segmentMembers(seg, everyone) : [];
  } else if (a.everyone) all = everyone;
  return { all, reach: all.filter((c) => c.consent && c.status !== "BLOCKED") };
}

/** Revenue and orders by the code they carried (a campaign's, or a coupon's). */
export async function resultsByCode(field: "campaignCode" | "couponCode", since?: Date) {
  const orders = await db.order.findMany({ where: { [field]: { not: null }, paymentStatus: { in: PAID }, ...(since && { createdAt: { gte: since } }) }, select: { [field]: true, total: true, refunded: true, discount: true } as const });
  const out = new Map<string, { revenue: number; orders: number; discount: number }>();
  for (const o of orders as unknown as { campaignCode?: string; couponCode?: string; total: number; refunded: number; discount: number }[]) {
    const key = (o[field] ?? "").toUpperCase();
    const r = out.get(key) ?? { revenue: 0, orders: 0, discount: 0 };
    r.revenue += o.total - o.refunded;
    r.orders += 1;
    r.discount += o.discount;
    out.set(key, r);
  }
  return out;
}

/** Campaigns scheduled for a time now past: sent (recorded for the connected messaging service). */
export async function releaseScheduled() {
  const due = await db.campaign.findMany({ where: { status: "SCHEDULED", scheduledAt: { lte: new Date() } } });
  for (const c of due) await recordSends(c.id);
}

/** Records one message per customer reached (A/B split when there is a test), and marks the campaign sent. */
export async function recordSends(campaignId: string) {
  const c = await db.campaign.findUnique({ where: { id: campaignId } });
  if (!c) return 0;
  const { reach } = await audienceOf(readJson<Audience>(c.audience, {}));
  const test = c.variantB && c.testShare ? Math.max(2, Math.round((reach.length * c.testShare) / 100)) : 0;
  const rows = reach.map((cu, i) => ({ campaignId, customerId: cu.id, variant: test ? (i < test ? (i % 2 ? "B" : "A") : "REST") : "A", status: test && i >= test ? "QUEUED" : "SENT" }));
  await db.campaignSend.createMany({ data: rows });
  await db.campaign.update({ where: { id: campaignId }, data: { status: "SENT", sentAt: new Date(), reach: reach.length } });
  return reach.length;
}
