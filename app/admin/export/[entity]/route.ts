import { db, readJson } from "@/lib/db";
import { getAdmin } from "@/lib/admin/auth";
import type { SectionId } from "@/lib/admin/constants";
import { isoDay } from "@/lib/admin/format";
import { readList, toCsv, type SearchParams } from "@/lib/admin/list";
import { customerWhere, orderWhere, paymentWhere, productWhere } from "@/lib/admin/queries";
import { buildReports, readRange, reportCsv } from "@/lib/admin/reports";

// CSV exports. Each lists what its table shows with the same filters (from the address), without
// paging. Only for someone signed in with access to that section.

type Row = (string | number | null | undefined)[];
const MAX = 50_000;

const EXPORTS: Record<string, { section: SectionId; build: (sp: SearchParams) => Promise<Row[]> }> = {
  report: {
    section: "reports",
    build: async (sp) => {
      const range = readRange(sp);
      const rows = reportCsv(await buildReports(range), String(sp.which ?? "sales"));
      if (!rows) throw new Error("No such report.");
      return [[`${String(sp.which ?? "sales")} report`, `${range.from} to ${range.to}`], [], ...rows];
    },
  },
  orders: {
    section: "orders",
    build: async (sp) => {
      const rows = await db.order.findMany({ where: orderWhere(readList(sp, ["createdAt"], "createdAt")), orderBy: { createdAt: "desc" }, take: MAX, include: { _count: { select: { items: true } } } });
      return [
        ["Order", "Date", "Customer", "Email", "Phone", "Items", "Subtotal", "Discount", "Shipping", "GST", "Total", "Refunded", "Status", "Payment", "Fulfilment", "Method", "Coupon", "State", "Pincode", "Courier", "Tracking"],
        ...rows.map((o) => [o.number, isoDay(o.createdAt), o.name, o.email, o.phone, o._count.items, o.subtotal, o.discount, o.shippingFee, o.tax, o.total, o.refunded, o.status, o.paymentStatus, o.fulfilmentStatus, o.paymentMethod, o.couponCode, o.state, o.pincode, o.courier, o.trackingNumber]),
      ];
    },
  },
  payments: {
    section: "payments",
    build: async (sp) => {
      const rows = await db.payment.findMany({ where: paymentWhere(readList(sp, ["createdAt"], "createdAt")), orderBy: { createdAt: "desc" }, take: MAX, include: { order: { select: { number: true } }, settlement: { select: { reference: true } } } });
      return [["Transaction", "Order", "Date", "Gateway", "Method", "Amount", "Fee", "Net", "Status", "COD collected", "Settlement"], ...rows.map((p) => [p.txnId, p.order.number, isoDay(p.createdAt), p.gateway, p.method, p.amount, p.fee, p.net, p.status, p.gateway === "COD" ? (p.codCollected ? "Yes" : "No") : "", p.settlement?.reference])];
    },
  },
  customers: {
    section: "customers",
    build: async (sp) => {
      const rows = await db.customer.findMany({ where: customerWhere(readList(sp, ["createdAt"], "createdAt")), orderBy: { createdAt: "desc" }, take: MAX, include: { orders: { select: { total: true, refunded: true, paymentStatus: true, createdAt: true } } } });
      return [
        ["Name", "Email", "Phone", "Orders", "Total spent", "Last order", "Joined", "Status"],
        ...rows.map((c) => {
          const paid = c.orders.filter((o) => o.paymentStatus !== "PENDING" && o.paymentStatus !== "FAILED");
          const last = c.orders.reduce<Date | null>((m, o) => (!m || o.createdAt > m ? o.createdAt : m), null);
          return [c.name, c.email, c.phone, c.orders.length, paid.reduce((s, o) => s + o.total - o.refunded, 0), last ? isoDay(last) : "", isoDay(c.createdAt), c.status];
        }),
      ];
    },
  },
  products: {
    section: "products",
    build: async (sp) => {
      const rows = await db.product.findMany({ where: productWhere(readList(sp, ["sortOrder"], "sortOrder")), orderBy: { sortOrder: "asc" }, take: MAX, include: { category: true, variants: true } });
      return [
        ["Name", "Slug", "SKU", "Collection", "Category", "Gender", "Price", "Compare at", "Cost", "Stock", "Status", "Featured", "New", "Made to order", "Lead time (days)", "Fabric", "Tags", "Images"],
        ...rows.map((p) => [
          p.name,
          p.slug,
          p.sku,
          p.element,
          p.category?.name,
          p.gender,
          p.price,
          p.compareAtPrice,
          p.costPrice,
          p.variants.reduce((s, v) => s + v.stock, 0),
          p.status,
          p.featured ? "Yes" : "No",
          p.isNew ? "Yes" : "No",
          p.madeToOrder ? "Yes" : "No",
          p.leadTimeDays,
          p.fabric,
          readJson<string[]>(p.tags, []).join("; "),
          readJson<{ src: string }[]>(p.images, []).map((i) => i.src).join("; "),
        ]),
      ];
    },
  },
  subscribers: {
    section: "enquiries",
    build: async () => {
      const rows = await db.subscriber.findMany({ where: { unsubscribed: false }, orderBy: { createdAt: "desc" }, take: MAX });
      return [["Email", "Source", "Joined"], ...rows.map((s) => [s.email, s.source, isoDay(s.createdAt)])];
    },
  },
  enquiries: {
    section: "enquiries",
    build: async () => {
      const rows = await db.enquiry.findMany({ orderBy: { createdAt: "desc" }, take: MAX });
      return [["Date", "About", "Name", "Email", "Phone", "City", "Preferred date", "Subject", "Message", "Status"], ...rows.map((e) => [isoDay(e.createdAt), e.about, e.name, e.email, e.phone, e.city, e.preferredDate, e.subject, e.message, e.status])];
    },
  },
  custom: {
    section: "custom",
    build: async () => {
      const rows = await db.orderItem.findMany({ where: { custom: { not: null } }, orderBy: { order: { createdAt: "desc" } }, take: MAX, include: { order: true } });
      return [
        ["Order", "Date", "Customer", "Email", "Phone", "Piece", "Qty", "Measured by", "Fit", "Measures (cm)", "Fitting", "Stage"],
        ...rows.map((it) => {
          const c = readJson<{ by?: string; fit?: string; cm?: Record<string, number>; extra?: Record<string, number>; fitting?: { mode: string; city?: string; day: string; time: string } }>(it.custom, {});
          const cm = Object.entries({ ...c.cm, ...c.extra }).map(([k, v]) => `${k} ${v}`).join("; ");
          const fit = c.fitting ? `${c.fitting.mode === "video" ? "Video" : `In person, ${c.fitting.city}`} · ${c.fitting.day} ${c.fitting.time}` : "";
          return [it.order.number, isoDay(it.order.createdAt), it.order.name, it.order.email, it.order.phone, it.name, it.qty, c.by === "atelier" ? "Atelier" : "Customer", c.fit, cm, fit, it.stage];
        }),
      ];
    },
  },
};

export async function GET(request: Request, ctx: RouteContext<"/admin/export/[entity]">) {
  const { entity } = await ctx.params;
  const spec = EXPORTS[entity];
  if (!spec) return new Response("Not found", { status: 404 });
  const admin = await getAdmin();
  if (!admin) return new Response("Please sign in.", { status: 401 });
  if (!admin.sections.includes(spec.section)) return new Response("You do not have access to this export.", { status: 403 });
  const sp = Object.fromEntries(new URL(request.url).searchParams);
  const csv = toCsv(await spec.build(sp));
  return new Response("﻿" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="aksheon-${entity}-${isoDay(new Date())}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
