import type { Metadata } from "next";
import { readOptions } from "@/lib/admin/custom";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db, readJson } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/auth";
import { COURIERS, CUSTOM_STAGES, FULFILMENT_STATUS, ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS, TXN_STATUS } from "@/lib/admin/constants";
import { dateTime, money, orderNo } from "@/lib/admin/format";
import { ActionForm, Checkbox, FieldGrid, Input, Select, SubmitButton, Textarea } from "@/components/admin/forms";
import { PrintIcon } from "@/components/admin/icons";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { Badge, ButtonLink, Card, Detail, StatusBadge, Thumb } from "@/components/admin/ui";
import { addOrderNote, addTracking, refundOrder, updateOrderStatus } from "../actions";

// Read fresh for the signed-in person on every visit.
export const instant = false;

export async function generateMetadata({ params }: PageProps<"/admin/orders/[id]">): Promise<Metadata> {
  const o = await db.order.findUnique({ where: { id: (await params).id }, select: { number: true } });
  return { title: o ? `Order ${orderNo(o.number)}` : "Order" };
}

type Address = { name?: string; line1?: string; line2?: string; city?: string; state?: string; pincode?: string; country?: string; phone?: string };
function AddressBlock({ a }: { a: Address }) {
  if (!a.line1) return <p className="text-world-muted">No address given.</p>;
  return (
    <address className="not-italic leading-relaxed">
      {a.name && <span className="block">{a.name}</span>}
      <span className="block">{a.line1}</span>
      {a.line2 && <span className="block">{a.line2}</span>}
      <span className="block">
        {[a.city, a.state, a.pincode].filter(Boolean).join(", ")}
        {a.country && a.country !== "IN" ? `, ${a.country}` : ""}
      </span>
      {a.phone && <span className="block text-world-muted">{a.phone}</span>}
    </address>
  );
}

const KIND_LABEL: Record<string, string> = { STATUS: "Status", NOTE: "Note", TRACKING: "Shipping", PAYMENT: "Payment", REFUND: "Refund", ATELIER: "Atelier" };

export default async function OrderPage({ params }: PageProps<"/admin/orders/[id]">) {
  await requireAdmin("orders");
  const o = await db.order.findUnique({
    where: { id: (await params).id },
    include: { items: true, events: { orderBy: { createdAt: "desc" } }, payments: { orderBy: { createdAt: "asc" } }, customer: { include: { _count: { select: { orders: true } } } }, returns: true },
  });
  if (!o) notFound();
  const shipping = readJson<Address>(o.shippingAddress, {});
  const billing = readJson<Address>(o.billingAddress, {});
  const sameBilling = o.billingAddress === o.shippingAddress;
  const closed = ["CANCELLED", "REFUNDED"].includes(o.status);
  const refundable = ["PAID", "PARTIALLY_REFUNDED"].includes(o.paymentStatus) && o.total > o.refunded;

  return (
    <>
      <PageHeader
        title={`Order ${orderNo(o.number)}`}
        subtitle={`Placed ${dateTime(o.createdAt)} by ${o.name}`}
        back={{ href: "/admin/orders", label: "Orders" }}
        actions={
          <>
            <ButtonLink href={`/admin/print?type=invoice&ids=${o.id}`} small external>
              <PrintIcon /> Invoice
            </ButtonLink>
            <ButtonLink href={`/admin/print?type=slip&ids=${o.id}`} small external>
              <PrintIcon /> Packing slip
            </ButtonLink>
          </>
        }
      />
      <PageBody className="grid gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card
            title={
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge map={ORDER_STATUS} value={o.status} />
                <StatusBadge map={PAYMENT_STATUS} value={o.paymentStatus} />
                {!closed && <StatusBadge map={FULFILMENT_STATUS} value={o.fulfilmentStatus} />}
              </div>
            }
            bodyClassName="px-5 md:px-6"
          >
            <ul>
              {o.items.map((it) => (
                <li key={it.id} className="flex items-center gap-4 border-b border-world-text/6 py-4 last:border-0">
                  <Thumb src={it.image} size="size-16" />
                  <div className="min-w-0 flex-1">
                    {it.productId ? (
                      <Link href={`/admin/products/${it.productId}`} className="block truncate hover:underline">
                        {it.name}
                      </Link>
                    ) : (
                      <span className="block truncate">{it.name}</span>
                    )}
                    <span className="text-[0.84rem] text-world-muted">
                      {[it.size && !it.custom && `Size ${it.size}`, it.color].filter(Boolean).join(" · ") || (it.custom ? "" : "One size")}
                      {!it.custom && " · "}
                      {money(it.price)} × {it.qty}
                    </span>
                    {readOptions(it.options).length > 0 && (
                      <span className="mt-1 block text-[0.82rem] text-world-text/80">
                        {readOptions(it.options).map((o) => `${o.name}: ${o.value}${o.price ? ` (+ ${money(o.price)})` : ""}`).join(" · ")}
                      </span>
                    )}
                    {it.stage && (
                      <Link href={`/admin/custom/${it.id}`} className="mt-1 flex flex-wrap items-center gap-2 text-[0.82rem] hover:underline">
                        <Badge tone="gold">{it.custom ? "Made to measure" : "Customised"}</Badge>
                        <StatusBadge map={CUSTOM_STAGES} value={it.stage ?? "RECEIVED"} />
                        <span className="text-world-muted">{it.custom ? "Measures & progress →" : "Choices & progress →"}</span>
                      </Link>
                    )}
                  </div>
                  <span className="tabular-nums">{money(it.price * it.qty)}</span>
                </li>
              ))}
            </ul>
            <dl className="ml-auto max-w-xs border-t border-world-text/10 py-4 text-[0.92rem]">
              {[
                ["Subtotal", money(o.subtotal)],
                ...(o.discount ? [[`Discount${o.couponCode ? ` (${o.couponCode})` : ""}`, `− ${money(o.discount)}`]] : []),
                ["Shipping", o.shippingFee ? money(o.shippingFee) : "Free"],
                ["GST included", money(o.tax)],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between py-1">
                  <dt className="text-world-muted">{k}</dt>
                  <dd className="tabular-nums">{v}</dd>
                </div>
              ))}
              <div className="mt-2 flex justify-between border-t border-world-text/10 pt-3 font-display text-[1.3rem]">
                <dt>Total</dt>
                <dd className="tabular-nums">{money(o.total)}</dd>
              </div>
              {o.refunded > 0 && (
                <div className="flex justify-between py-1 text-house-oxblood">
                  <dt>Refunded</dt>
                  <dd className="tabular-nums">− {money(o.refunded)}</dd>
                </div>
              )}
            </dl>
          </Card>

          <Card title="Timeline" bodyClassName="p-5 md:p-6">
            <ActionForm action={addOrderNote} reset className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end">
              <input type="hidden" name="orderId" value={o.id} />
              <Textarea label="Internal note" name="note" rows={2} placeholder="Only the team sees this" className="flex-1" />
              <SubmitButton variant="outline">Add note</SubmitButton>
            </ActionForm>
            <ol className="relative border-l border-world-text/12 pl-5">
              {o.events.map((e) => (
                <li key={e.id} className="relative pb-5 last:pb-0">
                  <span aria-hidden className={`absolute -left-[1.42rem] top-1.5 size-2 rotate-45 ${e.kind === "NOTE" ? "bg-house-gold" : "bg-world-text"}`} />
                  <p className="text-[0.92rem]">{e.message}</p>
                  <p className="text-[0.78rem] text-world-muted">
                    {KIND_LABEL[e.kind] ?? e.kind} · {dateTime(e.createdAt)}
                    {e.adminName && ` · ${e.adminName}`}
                  </p>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <Card title="Update">
            <ActionForm action={updateOrderStatus} className="flex flex-col gap-4">
              <input type="hidden" name="orderId" value={o.id} />
              <Select label="Status" name="status" defaultValue={o.status} options={Object.entries(ORDER_STATUS).filter(([k]) => k !== "REFUNDED").map(([k, v]) => [k, v.label] as const)} />
              <Input label="Note (optional)" name="note" placeholder="Shown in the timeline" />
              <SubmitButton>Save status</SubmitButton>
            </ActionForm>
          </Card>

          {!closed && (
            <Card title="Shipping">
              {o.trackingNumber && (
                <dl className="mb-4">
                  <Detail label="Courier">{o.courier}</Detail>
                  <Detail label="Tracking">{o.trackingNumber}</Detail>
                  <Detail label="Latest">{o.trackingStatus}</Detail>
                </dl>
              )}
              <ActionForm action={addTracking} className="flex flex-col gap-4">
                <input type="hidden" name="orderId" value={o.id} />
                <FieldGrid>
                  <Select label="Courier" name="courier" defaultValue={o.courier ?? ""} placeholder="Choose" options={COURIERS.map((c) => [c, c] as const)} />
                  <Input label="Tracking number" name="trackingNumber" defaultValue={o.trackingNumber ?? ""} />
                </FieldGrid>
                <SubmitButton variant="outline">{o.trackingNumber ? "Update tracking" : "Add tracking & mark shipped"}</SubmitButton>
              </ActionForm>
            </Card>
          )}

          <Card title="Customer">
            <dl>
              <Detail label="Name">{o.customer ? <Link href={`/admin/customers/${o.customer.id}`} className="underline-offset-4 hover:underline">{o.name}</Link> : o.name}</Detail>
              <Detail label="Email">
                <a href={`mailto:${o.email}`} className="underline-offset-4 hover:underline">
                  {o.email}
                </a>
              </Detail>
              <Detail label="Phone">{o.phone}</Detail>
              {o.customer && <Detail label="Orders">{o.customer._count.orders}</Detail>}
            </dl>
            <div className="mt-4 grid gap-5 border-t border-world-text/8 pt-4 text-[0.92rem] sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
              <div>
                <p className="mb-2 text-[0.7rem] font-medium uppercase tracking-[0.1em] text-world-muted">Shipping address</p>
                <AddressBlock a={shipping} />
              </div>
              <div>
                <p className="mb-2 text-[0.7rem] font-medium uppercase tracking-[0.1em] text-world-muted">Billing address</p>
                {sameBilling ? <p className="text-world-muted">Same as shipping</p> : <AddressBlock a={billing} />}
              </div>
            </div>
          </Card>

          <Card title="Payment">
            <dl>
              <Detail label="Method">{PAYMENT_METHOD[o.paymentMethod as keyof typeof PAYMENT_METHOD] ?? o.paymentMethod}</Detail>
              <Detail label="Paid">{dateTime(o.paidAt)}</Detail>
            </dl>
            {o.payments.length > 0 && (
              <ul className="mt-3 border-t border-world-text/8 pt-3 text-[0.88rem]">
                {o.payments.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-1.5">
                    <span className="min-w-0 truncate text-world-muted">{p.txnId}</span>
                    <span className="flex items-center gap-2">
                      <span className="tabular-nums">{money(p.amount)}</span>
                      <StatusBadge map={TXN_STATUS} value={p.status} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {o.returns.length > 0 && (
              <p className="mt-3 text-[0.88rem]">
                <Link href={`/admin/returns?q=${o.number}`} className="underline underline-offset-4">
                  {o.returns.length} return {o.returns.length === 1 ? "request" : "requests"}
                </Link>
              </p>
            )}
          </Card>

          {refundable && (
            <Card title="Refund">
              <ActionForm
                action={refundOrder}
                confirm={{ title: "Refund this order?", body: "The amount is recorded at once. Sending it back through the gateway follows once payments are connected.", label: "Refund", danger: true }}
                className="flex flex-col gap-4"
              >
                <input type="hidden" name="orderId" value={o.id} />
                <Input label="Amount (₹)" name="amount" inputMode="numeric" defaultValue={String(o.total - o.refunded)} hint={`Up to ${money(o.total - o.refunded)}`} />
                <Input label="Reason" name="reason" placeholder="e.g. Returned, size exchange unavailable" />
                <Checkbox label="Put the items back in stock" name="restock" />
                <SubmitButton variant="danger">Refund</SubmitButton>
              </ActionForm>
            </Card>
          )}
        </div>
      </PageBody>
    </>
  );
}
