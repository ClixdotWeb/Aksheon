import type { Metadata } from "next";
import Link from "next/link";
import { db, readJson } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/auth";
import { ORDER_STATUS, SECTIONS, TO_SHIP } from "@/lib/admin/constants";
import { count, date, day, daysAgo, isoDay, money, orderNo, startOfDayIST } from "@/lib/admin/format";
import { productsByStock } from "@/lib/admin/stock";
import { ColumnChart, Progress } from "@/components/admin/charts";
import { ActionButton } from "@/components/admin/forms";
import { ChevronRightIcon, EnquiriesIcon, OrdersIcon, PaymentsIcon, ProductsIcon, ReportsIcon, TruckIcon } from "@/components/admin/icons";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { Card, EmptyState, StatCard, StatGroup, StatusBadge, Thumb, eyebrow } from "@/components/admin/ui";
import { markInStock } from "./inventory/actions";

// Read fresh for the signed-in person on every visit.
export const instant = false;

export const metadata: Metadata = { title: "Dashboard" };

const more = "inline-flex items-center gap-1 text-[0.8rem] font-medium text-world-muted transition-colors hover:text-world-text";

const PAID = { paymentStatus: { in: ["PAID", "PARTIALLY_REFUNDED"] } };

export default async function Dashboard({ searchParams }: PageProps<"/admin">) {
  const admin = await requireAdmin("dashboard");
  const denied = (await searchParams).denied;
  const today = isoDay(new Date());
  const startToday = startOfDayIST(today);
  const startMonth = startOfDayIST(`${today.slice(0, 7)}-01`);
  const start14 = startOfDayIST(isoDay(daysAgo(13)));

  const [toShip, awaiting, products, stock, enquiries, subscribers, todaySum, monthSum, recentPaid, last14, featured, isNew, noCategory, items] = await Promise.all([
    db.order.count({ where: TO_SHIP }),
    db.order.count({ where: { paymentStatus: "PENDING", status: { notIn: ["CANCELLED", "REFUNDED"] } } }),
    db.product.count({ where: { status: { not: "ARCHIVED" } } }),
    productsByStock(),
    db.enquiry.count({ where: { status: "NEW" } }),
    db.subscriber.count({ where: { unsubscribed: false } }),
    db.order.aggregate({ where: { ...PAID, createdAt: { gte: startToday } }, _sum: { total: true, refunded: true }, _count: true }),
    db.order.aggregate({ where: { ...PAID, createdAt: { gte: startMonth } }, _sum: { total: true, refunded: true }, _count: true }),
    db.order.findMany({ where: PAID, orderBy: { createdAt: "desc" }, take: 5, include: { _count: { select: { items: true } } } }),
    db.order.findMany({ where: { ...PAID, createdAt: { gte: start14 } }, select: { createdAt: true, total: true, refunded: true } }),
    db.product.count({ where: { featured: true, status: "ACTIVE" } }),
    db.product.count({ where: { isNew: true, status: "ACTIVE" } }),
    db.product.count({ where: { categoryId: null, status: { not: "ARCHIVED" } } }),
    db.orderItem.findMany({ where: { order: { ...PAID, createdAt: { gte: daysAgo(90) } } }, select: { productId: true, name: true, image: true, qty: true, price: true } }),
  ]);

  const net = (s: { _sum: { total: number | null; refunded: number | null } }) => (s._sum.total ?? 0) - (s._sum.refunded ?? 0);
  const monthRevenue = net(monthSum);
  const aov = monthSum._count ? Math.round(monthRevenue / monthSum._count) : 0;

  // The last 14 days, day by day (India's days).
  const days = Array.from({ length: 14 }, (_, i) => isoDay(daysAgo(13 - i)));
  const byDay = new Map(days.map((d) => [d, { revenue: 0, orders: 0 }]));
  for (const o of last14) {
    const b = byDay.get(isoDay(o.createdAt));
    if (b) {
      b.revenue += o.total - o.refunded;
      b.orders += 1;
    }
  }
  const label = (d: string) => day(startOfDayIST(d));
  const revenue14 = days.map((d) => ({ label: label(d), value: byDay.get(d)!.revenue, detail: `${byDay.get(d)!.orders} orders` }));
  const orders14 = days.map((d) => ({ label: label(d), value: byDay.get(d)!.orders }));
  const total14 = revenue14.reduce((s, d) => s + d.value, 0);

  // Best sellers, the last 90 days.
  const sellers = new Map<string, { name: string; image: string | null; units: number; revenue: number }>();
  for (const it of items) {
    const key = it.productId ?? it.name;
    const s = sellers.get(key) ?? { name: it.name, image: it.image, units: 0, revenue: 0 };
    s.units += it.qty;
    s.revenue += it.qty * it.price;
    sellers.set(key, s);
  }
  const best = [...sellers.entries()].sort((a, b) => b[1].units - a[1].units || b[1].revenue - a[1].revenue).slice(0, 5);

  const soldOutIds = stock.by.SOLD_OUT;
  const soldOut = await db.product.findMany({ where: { id: { in: soldOutIds.slice(0, 6) } }, select: { id: true, name: true, images: true } });
  const ready = stock.total - stock.by.MADE_TO_ORDER.length;
  const inStock = stock.by.IN_STOCK.length + stock.by.LOW.length;
  const deniedLabel = SECTIONS.find((s) => s.id === denied)?.label;
  const hour = Number(new Intl.DateTimeFormat("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }).format(new Date()));
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <>
      <PageHeader title="Dashboard" subtitle={`${greeting}, ${admin.name.split(" ")[0]}. Here is the house today.`} />
      <PageBody className="flex flex-col gap-6">
        {deniedLabel && <p className="rounded-[12px] border border-house-oxblood/20 bg-house-oxblood/[0.05] px-5 py-3 text-[0.9rem] text-house-oxblood">Your role does not open {deniedLabel}. Ask the owner if you need it.</p>}

        <StatGroup className="grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
          <StatCard plain icon={<TruckIcon />} label="Orders to ship" value={count(toShip)} note={toShip ? "Paid, waiting to leave" : "Nothing waiting"} href="/admin/orders?fulfilment=TO_SHIP" tone={toShip ? "gold" : undefined} />
          <StatCard plain icon={<PaymentsIcon />} label="Awaiting payment" value={count(awaiting)} note="Placed, not yet paid" href="/admin/orders?payment=PENDING" />
          <StatCard plain icon={<ProductsIcon />} label="Products" value={count(products)} note={stock.by.SOLD_OUT.length ? `${stock.by.SOLD_OUT.length} sold out` : "None sold out"} href="/admin/products" tone={stock.by.SOLD_OUT.length ? "bad" : undefined} />
          <StatCard plain icon={<EnquiriesIcon />} label="Enquiries" value={count(enquiries)} note={`${count(subscribers)} newsletter sign-ups`} href="/admin/enquiries" />
          <StatCard plain icon={<ReportsIcon />} label="Revenue today" value={money(net(todaySum))} note={`${money(monthRevenue)} this month`} href="/admin/reports" />
          <StatCard plain icon={<OrdersIcon />} label="Average order" value={money(aov)} note={`${monthSum._count} paid orders this month`} />
        </StatGroup>

        <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Card
            title="Sales, last 14 days"
            action={
              <Link href="/admin/reports" className={more}>
                Reports <ChevronRightIcon className="text-[0.8rem]" />
              </Link>
            }
          >
            <dl className="mb-5 flex flex-wrap gap-x-10 gap-y-3">
              <div>
                <dt className="text-[0.78rem] text-world-muted">Revenue</dt>
                <dd className="mt-1 font-display text-[1.75rem] font-light leading-none tabular-nums">{money(total14)}</dd>
              </div>
              <div className="border-l border-(--admin-line) pl-10">
                <dt className="text-[0.78rem] text-world-muted">Paid orders</dt>
                <dd className="mt-1 font-display text-[1.75rem] font-light leading-none tabular-nums">{last14.length}</dd>
              </div>
            </dl>
            <ColumnChart title="Revenue by day, last 14 days" data={revenue14} format="money" tick="moneyShort" empty="No sales in the last 14 days yet." />
            <p className={`${eyebrow} mb-2 mt-6 border-t border-(--admin-line) pt-5`}>Orders by day</p>
            <ColumnChart title="Paid orders by day, last 14 days" data={orders14} format="orders" tick="count" height={110} empty="No orders yet." />
          </Card>

          <Card title="Stock" action={<Link href="/admin/inventory" className={more}>Inventory <ChevronRightIcon className="text-[0.8rem]" /></Link>}>
            <p className="text-[0.95rem]">
              <span className="font-display text-[1.75rem] font-light tabular-nums">{inStock}</span> <span className="text-[0.88rem] text-world-muted">of {ready} ready-to-ship pieces in stock</span>
            </p>
            <div className="mt-3">
              <Progress value={inStock} max={ready} label="Ready-to-ship pieces in stock" />
            </div>
            <ul className="mt-5 divide-y divide-(--admin-line) border-y border-(--admin-line)">
              {[
                ["Sold out", stock.by.SOLD_OUT.length, "/admin/inventory?state=SOLD_OUT"],
                ["Low stock", stock.by.LOW.length, "/admin/inventory?state=LOW"],
                ["Featured", featured, "/admin/products?badge=featured"],
                ["Marked new", isNew, "/admin/products?badge=new"],
                ["No category", noCategory, "/admin/products?category=none"],
              ].map(([l, n, href]) => (
                <li key={l as string}>
                  <Link href={href as string} className="group -mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 text-[0.88rem] transition-colors hover:bg-house-ivory">
                    <span className="flex-1 text-world-text/85">{l}</span>
                    <span className={`tabular-nums ${l === "Sold out" && Number(n) > 0 ? "font-medium text-house-oxblood" : "text-world-text"}`}>{n}</span>
                    <ChevronRightIcon className="text-[0.75rem] text-world-muted/50 transition-colors group-hover:text-world-text" />
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-5">
              <p className={`${eyebrow} mb-2`}>Sold out</p>
              {soldOut.length === 0 ? (
                <p className="py-3 text-[0.88rem] text-world-muted">Nothing is sold out.</p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {soldOut.map((p) => (
                    <li key={p.id} className="flex items-center gap-3 py-1.5">
                      <Thumb src={readJson<{ src: string }[]>(p.images, [])[0]?.src} size="size-9" />
                      <Link href={`/admin/products/${p.id}`} className="min-w-0 flex-1 truncate text-[0.88rem] hover:underline">
                        {p.name}
                      </Link>
                      {admin.sections.includes("inventory") && (
                        <ActionButton action={markInStock} values={{ productId: p.id }}>
                          Mark in stock
                        </ActionButton>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          <Card title="Best sellers" action={<span className="rounded-md bg-world-text/[0.05] px-2 py-1 text-[0.74rem] text-world-muted">Last 90 days</span>} bodyClassName="px-5 py-2 md:px-6">
            {best.length === 0 ? (
              <EmptyState compact icon={<ProductsIcon />} title="No sales yet" body="Your top products will appear here." />
            ) : (
              <ol>
                {best.map(([id, s], i) => (
                  <li key={id} className="flex items-center gap-3 border-b border-(--admin-line) py-3 last:border-0">
                    <span className="w-5 font-display text-[1.05rem] text-house-gold-deep tabular-nums">{i + 1}</span>
                    <Thumb src={s.image} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[0.92rem]">{s.name}</span>
                      <span className="text-[0.8rem] text-world-muted">{s.units} sold</span>
                    </span>
                    <span className="text-[0.9rem] font-medium tabular-nums">{money(s.revenue)}</span>
                  </li>
                ))}
              </ol>
            )}
          </Card>

          <Card title="Recent paid orders" action={<Link href="/admin/orders" className={more}>View all <ChevronRightIcon className="text-[0.8rem]" /></Link>} bodyClassName="px-5 py-2 md:px-6">
            {recentPaid.length === 0 ? (
              <EmptyState compact icon={<OrdersIcon />} title="No paid orders yet" body="Orders appear here as soon as they are paid." />
            ) : (
              <ul>
                {recentPaid.map((o) => (
                  <li key={o.id}>
                    <Link href={`/admin/orders/${o.id}`} className="-mx-2 flex items-center gap-3 rounded-lg border-b border-(--admin-line) px-2 py-3 transition-colors hover:bg-house-ivory">
                      <span className="w-16 text-[0.88rem] text-world-muted tabular-nums">{orderNo(o.number)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[0.92rem]">{o.name}</span>
                        <span className="text-[0.8rem] text-world-muted">
                          {date(o.createdAt)} · {o._count.items} {o._count.items === 1 ? "item" : "items"}
                        </span>
                      </span>
                      <span className="hidden sm:block">
                        <StatusBadge map={ORDER_STATUS} value={o.status} />
                      </span>
                      <span className="w-24 text-right text-[0.9rem] font-medium tabular-nums">{money(o.total)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </PageBody>
    </>
  );
}
