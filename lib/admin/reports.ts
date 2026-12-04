import "server-only";
import { db } from "@/lib/db";
import { isoDay, startOfDayIST } from "./format";
import { lowStockThreshold } from "./stock";

// Every report for one period (India's days, from–to inclusive), and the same for the period just
// before it, for comparison. Read by the Reports page and by its CSV export.

export type Range = { from: string; to: string; group: "day" | "week" | "month" };
const PAID = ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"];

export function readRange(sp: Record<string, string | string[] | undefined>): Range {
  const get = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : (sp[k] as string | undefined)) ?? "";
  const today = isoDay(new Date());
  const ok = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);
  let to = ok(get("to")) ? get("to") : today;
  let from = ok(get("from")) ? get("from") : isoDay(new Date(startOfDayIST(to).getTime() - 29 * 86_400_000));
  if (from > to) [from, to] = [to, from];
  const days = daysBetween(from, to);
  const group = (["day", "week", "month"] as const).includes(get("group") as never) ? (get("group") as Range["group"]) : days > 120 ? "month" : days > 45 ? "week" : "day";
  return { from, to, group };
}
export const daysBetween = (from: string, to: string) => Math.round((startOfDayIST(to).getTime() - startOfDayIST(from).getTime()) / 86_400_000) + 1;
const bounds = (from: string, to: string) => ({ gte: startOfDayIST(from), lt: new Date(startOfDayIST(to).getTime() + 86_400_000) });
export function previous(r: Range): Range {
  const n = daysBetween(r.from, r.to);
  const to = isoDay(new Date(startOfDayIST(r.from).getTime() - 86_400_000));
  const from = isoDay(new Date(startOfDayIST(to).getTime() - (n - 1) * 86_400_000));
  return { ...r, from, to };
}

function bucket(d: Date, group: Range["group"]): string {
  const day = isoDay(d);
  if (group === "month") return day.slice(0, 7);
  if (group === "week") {
    const t = startOfDayIST(day);
    const dow = (new Date(t.getTime() + 5.5 * 3_600_000).getUTCDay() + 6) % 7; // Monday first
    return isoDay(new Date(t.getTime() - dow * 86_400_000));
  }
  return day;
}

async function totals(r: Range) {
  const orders = await db.order.findMany({ where: { createdAt: bounds(r.from, r.to), paymentStatus: { in: PAID } }, select: { total: true, refunded: true, discount: true, tax: true, customerId: true, createdAt: true } });
  const revenue = orders.reduce((n, o) => n + o.total - o.refunded, 0);
  const refunded = orders.reduce((n, o) => n + o.refunded, 0);
  return { revenue, orders: orders.length, aov: orders.length ? Math.round(revenue / orders.length) : 0, refunded, discount: orders.reduce((n, o) => n + o.discount, 0), tax: orders.reduce((n, o) => n + o.tax, 0) };
}

export async function buildReports(r: Range) {
  const range = bounds(r.from, r.to);
  const [now, before] = await Promise.all([totals(r), totals(previous(r))]);

  const orders = await db.order.findMany({
    where: { createdAt: range, paymentStatus: { in: PAID } },
    select: { id: true, total: true, refunded: true, tax: true, discount: true, createdAt: true, customerId: true, paymentMethod: true, state: true, items: { select: { productId: true, name: true, qty: true, price: true, custom: true, product: { select: { element: true, category: { select: { name: true, parent: { select: { name: true } } } } } } } } },
  });

  // Sales over time.
  const series = new Map<string, { revenue: number; orders: number }>();
  for (let t = startOfDayIST(r.from).getTime(); t <= startOfDayIST(r.to).getTime(); t += 86_400_000) series.set(bucket(new Date(t), r.group), { revenue: 0, orders: 0 });
  for (const o of orders) {
    const b = series.get(bucket(o.createdAt, r.group));
    if (b) {
      b.revenue += o.total - o.refunded;
      b.orders += 1;
    }
  }

  // Products and categories.
  const products = new Map<string, { name: string; units: number; revenue: number }>();
  const categories = new Map<string, { units: number; revenue: number }>();
  for (const o of orders)
    for (const it of o.items) {
      const p = products.get(it.productId ?? it.name) ?? { name: it.name, units: 0, revenue: 0 };
      p.units += it.qty;
      p.revenue += it.qty * it.price;
      products.set(it.productId ?? it.name, p);
      const cat = it.product?.category?.name ?? "No category";
      const c = categories.get(cat) ?? { units: 0, revenue: 0 };
      c.units += it.qty;
      c.revenue += it.qty * it.price;
      categories.set(cat, c);
    }

  // Customers: new (first ever paid order in the period) and returning.
  const buyers = [...new Set(orders.map((o) => o.customerId).filter((x): x is string => Boolean(x)))];
  const earlier = await db.order.groupBy({ by: ["customerId"], where: { customerId: { in: buyers }, paymentStatus: { in: PAID }, createdAt: { lt: range.gte } }, _count: true });
  const returning = new Set(earlier.map((e) => e.customerId));
  const newCustomers = buyers.filter((b) => !returning.has(b)).length;
  const signups = await db.customer.count({ where: { createdAt: range } });

  // Made to measure.
  const custom = { pieces: 0, all: 0, revenue: 0, self: 0, atelier: 0, byProduct: new Map<string, { name: string; pieces: number }>() };
  for (const o of orders)
    for (const it of o.items) {
      custom.all += it.qty;
      if (!it.custom) continue;
      custom.pieces += it.qty;
      custom.revenue += it.qty * it.price;
      if (it.custom.includes('"by":"atelier"')) custom.atelier += it.qty;
      else custom.self += it.qty;
      const p = custom.byProduct.get(it.productId ?? it.name) ?? { name: it.name, pieces: 0 };
      p.pieces += it.qty;
      custom.byProduct.set(it.productId ?? it.name, p);
    }

  // Payment methods.
  const methods = new Map<string, { orders: number; revenue: number }>();
  for (const o of orders) {
    const m = methods.get(o.paymentMethod) ?? { orders: 0, revenue: 0 };
    m.orders++;
    m.revenue += o.total - o.refunded;
    methods.set(o.paymentMethod, m);
  }

  // Returns.
  const [returnCount, returnReasons, delivered] = await Promise.all([
    db.returnRequest.count({ where: { createdAt: range } }),
    db.returnRequest.groupBy({ by: ["reason"], where: { createdAt: range }, _count: true }),
    db.order.count({ where: { deliveredAt: range } }),
  ]);

  // Inventory value (now, not the period).
  const threshold = await lowStockThreshold();
  const variants = await db.variant.findMany({ where: { product: { madeToOrder: false, status: { not: "ARCHIVED" } } }, select: { stock: true, price: true, product: { select: { price: true, costPrice: true } } } });
  const inventory = {
    units: variants.reduce((n, v) => n + v.stock, 0),
    atCost: variants.reduce((n, v) => n + v.stock * (v.product.costPrice ?? 0), 0),
    atPrice: variants.reduce((n, v) => n + v.stock * (v.price ?? v.product.price ?? 0), 0),
    noCost: variants.filter((v) => v.stock > 0 && v.product.costPrice === null).length,
    low: variants.filter((v) => v.stock > 0 && v.stock <= threshold).length,
    out: variants.filter((v) => v.stock === 0).length,
  };

  // GST, by month and by state (prices include tax).
  const gstMonths = new Map<string, { taxable: number; gst: number; orders: number }>();
  const gstStates = new Map<string, { taxable: number; gst: number; orders: number }>();
  for (const o of orders) {
    const net = o.total - o.refunded;
    const gst = o.total ? Math.round((o.tax * net) / o.total) : 0;
    for (const [map, key] of [
      [gstMonths, isoDay(o.createdAt).slice(0, 7)],
      [gstStates, o.state ?? "Unknown"],
    ] as const) {
      const g = map.get(key) ?? { taxable: 0, gst: 0, orders: 0 };
      g.taxable += net - gst;
      g.gst += gst;
      g.orders++;
      map.set(key, g);
    }
  }

  const sort = <T extends { revenue: number }>(m: Map<string, T>) => [...m.entries()].sort((a, b) => b[1].revenue - a[1].revenue);
  return {
    range: r,
    compare: previous(r),
    now,
    before,
    series: [...series.entries()].map(([k, v]) => ({ key: k, ...v })),
    products: sort(products).map(([id, v]) => ({ id, ...v })),
    categories: sort(categories).map(([name, v]) => ({ name, ...v })),
    customers: { buyers: buyers.length, newCustomers, returning: buyers.length - newCustomers, signups },
    custom: { pieces: custom.pieces, share: custom.all ? custom.pieces / custom.all : 0, revenue: custom.revenue, self: custom.self, atelier: custom.atelier, byProduct: [...custom.byProduct.values()].sort((a, b) => b.pieces - a.pieces) },
    methods: sort(methods).map(([method, v]) => ({ method, ...v })),
    returns: { count: returnCount, delivered, rate: delivered ? returnCount / delivered : 0, refunded: now.refunded, reasons: returnReasons.sort((a, b) => b._count - a._count).map((x) => ({ reason: x.reason, count: x._count })) },
    inventory,
    gst: { months: [...gstMonths.entries()].sort().map(([month, v]) => ({ month, ...v })), states: [...gstStates.entries()].sort((a, b) => b[1].gst - a[1].gst).map(([state, v]) => ({ state, ...v })) },
  };
}
export type Reports = Awaited<ReturnType<typeof buildReports>>;

/** One report as CSV rows. */
export function reportCsv(rep: Reports, which: string): (string | number)[][] | null {
  switch (which) {
    case "sales":
      return [["Period", "Revenue (₹)", "Orders"], ...rep.series.map((s) => [s.key, s.revenue, s.orders])];
    case "products":
      return [["Product", "Units", "Revenue (₹)"], ...rep.products.map((p) => [p.name, p.units, p.revenue])];
    case "categories":
      return [["Category", "Units", "Revenue (₹)"], ...rep.categories.map((c) => [c.name, c.units, c.revenue])];
    case "customers":
      return [["Measure", "Count"], ["Customers who bought", rep.customers.buyers], ["New", rep.customers.newCustomers], ["Returning", rep.customers.returning], ["Accounts created", rep.customers.signups]];
    case "custom":
      return [["Piece", "Made-to-measure pieces"], ...rep.custom.byProduct.map((p) => [p.name, p.pieces]), [], ["Measured by the customer", rep.custom.self], ["Atelier fitting", rep.custom.atelier], ["Revenue (₹)", rep.custom.revenue]];
    case "payments":
      return [["Method", "Orders", "Revenue (₹)"], ...rep.methods.map((m) => [m.method, m.orders, m.revenue])];
    case "returns":
      return [["Reason", "Requests"], ...rep.returns.reasons.map((r) => [r.reason, r.count]), [], ["Return rate", `${(rep.returns.rate * 100).toFixed(1)}%`], ["Refunded (₹)", rep.returns.refunded]];
    case "inventory":
      return [["Measure", "Value"], ["Units on the shelf", rep.inventory.units], ["Value at cost (₹)", rep.inventory.atCost], ["Value at price (₹)", rep.inventory.atPrice], ["Sizes low", rep.inventory.low], ["Sizes out", rep.inventory.out]];
    case "gst":
      return [["Month", "Taxable value (₹)", "GST (₹)", "Orders"], ...rep.gst.months.map((g) => [g.month, g.taxable, g.gst, g.orders]), [], ["State", "Taxable value (₹)", "GST (₹)", "Orders"], ...rep.gst.states.map((g) => [g.state, g.taxable, g.gst, g.orders])];
    default:
      return null;
  }
}
