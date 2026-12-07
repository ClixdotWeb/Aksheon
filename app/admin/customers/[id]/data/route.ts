import { db } from "@/lib/db";
import { getAdmin } from "@/lib/admin/auth";
import { logActivity } from "@/lib/admin/log";

/**
 * Everything the house holds about one customer, as one file (a DPDP Act access request): their
 * account, orders, returns, measurements, reviews, tickets, messages and coupons.
 */
export async function GET(_req: Request, ctx: RouteContext<"/admin/customers/[id]/data">) {
  const admin = await getAdmin();
  if (!admin) return new Response("Please sign in.", { status: 401 });
  if (!admin.sections.includes("customers")) return new Response("You do not have access.", { status: 403 });
  const { id } = await ctx.params;
  const c = await db.customer.findUnique({
    where: { id },
    include: { orders: { include: { items: true } }, returns: true, measurements: true, reviews: true, tickets: { include: { messages: true } }, events: true },
  });
  if (!c) return new Response("Not found", { status: 404 });
  const [subscriber, enquiries, coupons] = await Promise.all([db.subscriber.findUnique({ where: { email: c.email } }), db.enquiry.findMany({ where: { email: c.email } }), db.coupon.findMany({ where: { customerId: id } })]);
  await logActivity(admin, "Exported customer data", "customer", id, "DPDP request");
  const body = JSON.stringify({ exportedAt: new Date().toISOString(), exportedBy: "Akshéon — The House of Akshat Nair", customer: c, newsletter: subscriber, enquiries, coupons }, null, 2);
  return new Response(body, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="aksheon-customer-${c.name.toLowerCase().replace(/[^a-z]+/g, "-")}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
