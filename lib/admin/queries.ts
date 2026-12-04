import "server-only";
import type { Prisma } from "@/lib/generated/prisma/client";
import { TO_SHIP } from "./constants";
import { dateRange, type ListState } from "./list";

// The filters behind each table, shared by its page and its CSV export, so both list the same rows.

export const ORDER_SORTS = ["createdAt", "number", "total", "name"] as const;
export function orderWhere(s: ListState<string>): Prisma.OrderWhereInput {
  const where: Prisma.OrderWhereInput = {};
  const status = s.get("status");
  if (status) where.status = status;
  const payment = s.get("payment");
  if (payment) where.paymentStatus = payment;
  const fulfilment = s.get("fulfilment");
  if (fulfilment === "TO_SHIP") Object.assign(where, TO_SHIP);
  else if (fulfilment) where.fulfilmentStatus = fulfilment;
  const method = s.get("method");
  if (method) where.paymentMethod = method;
  const created = dateRange(s.get("from"), s.get("to"));
  if (created) where.createdAt = created;
  if (s.q) {
    const n = Number(s.q.replace(/^#/, ""));
    where.OR = [
      ...(Number.isInteger(n) && n > 0 ? [{ number: n }] : []),
      { name: { contains: s.q } },
      { email: { contains: s.q.toLowerCase() } },
      { phone: { contains: s.q } },
    ];
  }
  return where;
}

export const PAYMENT_SORTS = ["createdAt", "amount", "net"] as const;
export function paymentWhere(s: ListState<string>): Prisma.PaymentWhereInput {
  const where: Prisma.PaymentWhereInput = {};
  if (s.get("status")) where.status = s.get("status");
  if (s.get("gateway")) where.gateway = s.get("gateway");
  if (s.get("cod") === "uncollected") Object.assign(where, { gateway: "COD", codCollected: false, status: { not: "FAILED" } });
  const created = dateRange(s.get("from"), s.get("to"));
  if (created) where.createdAt = created;
  if (s.q) {
    const n = Number(s.q.replace(/^#/, ""));
    where.OR = [{ txnId: { contains: s.q } }, ...(Number.isInteger(n) && n > 0 ? [{ order: { number: n } }] : []), { order: { name: { contains: s.q } } }];
  }
  return where;
}

export const CUSTOMER_SORTS = ["createdAt", "name", "orders", "spent"] as const;
export function customerWhere(s: ListState<string>): Prisma.CustomerWhereInput {
  const where: Prisma.CustomerWhereInput = {};
  if (s.get("status")) where.status = s.get("status");
  const seg = s.get("segment");
  const since = (days: number) => new Date(Date.now() - days * 86_400_000);
  if (seg === "new") where.createdAt = { gte: since(30) };
  if (seg === "repeat") where.orders = { some: { paymentStatus: "PAID" } };
  if (seg === "inactive") where.orders = { none: { createdAt: { gte: since(90) } } };
  if (s.q) where.OR = [{ name: { contains: s.q } }, { email: { contains: s.q.toLowerCase() } }, { phone: { contains: s.q } }];
  return where;
}

export const PRODUCT_SORTS = ["sortOrder", "name", "price", "updatedAt", "createdAt"] as const;
export function productWhere(s: ListState<string>, stockIds?: string[]): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = {};
  if (s.get("status")) where.status = s.get("status");
  else where.status = { not: "ARCHIVED" };
  if (s.get("status") === "ALL") delete where.status;
  if (s.get("element")) where.element = s.get("element");
  const cat = s.get("category");
  if (cat === "none") where.categoryId = null;
  else if (cat) where.OR = [{ categoryId: cat }, { category: { parentId: cat } }];
  if (s.get("badge") === "featured") where.featured = true;
  if (s.get("badge") === "new") where.isNew = true;
  if (stockIds) where.id = { in: stockIds };
  if (s.q) where.AND = [{ OR: [{ name: { contains: s.q } }, { sku: { contains: s.q } }, { slug: { contains: s.q.toLowerCase() } }, { tags: { contains: s.q.toLowerCase() } }] }];
  return where;
}
