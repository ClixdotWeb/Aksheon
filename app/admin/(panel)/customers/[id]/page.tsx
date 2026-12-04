import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db, readJson } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/auth";
import { CUSTOMER_STATUS, ORDER_STATUS } from "@/lib/admin/constants";
import { date, money, orderNo } from "@/lib/admin/format";
import { ActionButton, ActionForm, SubmitButton, Textarea } from "@/components/admin/forms";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { Card, Detail, EmptyState, StatCard, StatusBadge, Thumb } from "@/components/admin/ui";
import { blockCustomers, saveCustomerNotes, unblockCustomers } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "Customer" };

type Address = { name?: string; line1?: string; city?: string; state?: string; pincode?: string; phone?: string };

export default async function CustomerPage({ params }: PageProps<"/admin/customers/[id]">) {
  await requireAdmin("customers");
  const c = await db.customer.findUnique({
    where: { id: (await params).id },
    include: { orders: { orderBy: { createdAt: "desc" }, include: { _count: { select: { items: true } } } } },
  });
  if (!c) notFound();
  const paid = c.orders.filter((o) => ["PAID", "PARTIALLY_REFUNDED"].includes(o.paymentStatus));
  const ltv = paid.reduce((n, o) => n + o.total - o.refunded, 0);
  const wishlist = readJson<string[]>(c.wishlist, []);
  const wished = await db.product.findMany({ where: { slug: { in: wishlist } }, select: { id: true, name: true, images: true, price: true } });
  const addresses = readJson<Address[]>(c.addresses, []);
  const blocked = c.status === "BLOCKED";

  return (
    <>
      <PageHeader
        title={c.name}
        subtitle={`Customer since ${date(c.createdAt)}`}
        back={{ href: "/admin/customers", label: "Customers" }}
        actions={
          blocked ? (
            <ActionButton action={unblockCustomers} values={{ ids: c.id }}>
              Unblock
            </ActionButton>
          ) : (
            <ActionButton action={blockCustomers} values={{ ids: c.id }} variant="danger" confirm={{ title: `Block ${c.name}?`, body: "They can no longer sign in or order until unblocked.", label: "Block", danger: true }}>
              Block
            </ActionButton>
          )
        }
      />
      <PageBody className="flex flex-col gap-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Lifetime value" value={money(ltv)} note="Paid, less refunds" />
          <StatCard label="Orders" value={c.orders.length} note={`${paid.length} paid`} />
          <StatCard label="Average order" value={money(paid.length ? Math.round(ltv / paid.length) : 0)} />
          <StatCard label="Last order" value={c.orders[0] ? date(c.orders[0].createdAt) : "—"} />
        </div>
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-6">
            <Card title="Orders" bodyClassName="px-5 py-2 md:px-6">
              {c.orders.length === 0 ? (
                <EmptyState compact title="No orders yet" />
              ) : (
                <ul>
                  {c.orders.map((o) => (
                    <li key={o.id}>
                      <Link href={`/admin/orders/${o.id}`} className="flex items-center gap-3 border-b border-world-text/6 py-3 hover:bg-world-text/[0.02]">
                        <span className="w-16 tabular-nums text-world-muted">{orderNo(o.number)}</span>
                        <span className="flex-1 text-[0.9rem]">
                          {date(o.createdAt)} · {o._count.items} {o._count.items === 1 ? "item" : "items"}
                        </span>
                        <StatusBadge map={ORDER_STATUS} value={o.status} />
                        <span className="w-24 text-right tabular-nums">{money(o.total)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

          </div>
          <div className="flex min-w-0 flex-col gap-6">
            <Card title="Contact">
              <dl>
                <Detail label="Email">
                  <a href={`mailto:${c.email}`} className="hover:underline">
                    {c.email}
                  </a>
                </Detail>
                <Detail label="Phone">{c.phone}</Detail>
                <Detail label="Status">
                  <StatusBadge map={CUSTOMER_STATUS} value={c.status} />
                </Detail>
              </dl>
            </Card>
            <Card title="Addresses">
              {addresses.length === 0 ? (
                <p className="text-[0.9rem] text-world-muted">None saved.</p>
              ) : (
                <ul className="flex flex-col gap-4 text-[0.9rem]">
                  {addresses.map((a, i) => (
                    <li key={i} className="leading-relaxed">
                      {a.name && <span className="block">{a.name}</span>}
                      <span className="block">{a.line1}</span>
                      <span className="block text-world-muted">{[a.city, a.state, a.pincode].filter(Boolean).join(", ")}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card title="Wishlist">
              {wished.length === 0 ? (
                <p className="text-[0.9rem] text-world-muted">Nothing saved.</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {wished.map((p) => (
                    <li key={p.id} className="flex items-center gap-3">
                      <Thumb src={readJson<{ src: string }[]>(p.images, [])[0]?.src} size="size-9" />
                      <Link href={`/admin/products/${p.id}`} className="min-w-0 flex-1 truncate text-[0.9rem] hover:underline">
                        {p.name}
                      </Link>
                      <span className="text-[0.86rem] tabular-nums text-world-muted">{money(p.price)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card title="Notes">
              <ActionForm action={saveCustomerNotes} className="flex flex-col gap-3">
                <input type="hidden" name="id" value={c.id} />
                <Textarea label="Only the team sees these" name="notes" rows={4} defaultValue={c.notes ?? ""} placeholder="Measurements, preferences, occasions…" />
                <div>
                  <SubmitButton variant="outline">Save notes</SubmitButton>
                </div>
              </ActionForm>
            </Card>
          </div>
        </div>
      </PageBody>
    </>
  );
}
