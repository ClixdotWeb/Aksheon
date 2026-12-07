import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db, readJson } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/auth";
import { RETURN_STATUS } from "@/lib/admin/constants";
import { date, dateTime, isoDay, money, orderNo } from "@/lib/admin/format";
import { ActionForm, Checkbox, FieldGrid, Input, Select, SubmitButton, Textarea } from "@/components/admin/forms";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { Badge, Card, Detail, StatusBadge, Thumb } from "@/components/admin/ui";
import { advanceReturn, decideReturn, refundReturn, schedulePickup } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "Return" };

const STEPS = ["REQUESTED", "APPROVED", "PICKED_UP", "RECEIVED", "REFUNDED"] as const;

export default async function ReturnPage({ params }: PageProps<"/admin/returns/[id]">) {
  await requireAdmin("returns");
  const r = await db.returnRequest.findUnique({ where: { id: (await params).id }, include: { order: true, orderItem: true, customer: true } });
  if (!r) notFound();
  const photos = readJson<string[]>(r.photos, []);
  const at = STEPS.indexOf(r.status as (typeof STEPS)[number]);
  const left = r.order.total - r.order.refunded;
  const closed = ["REJECTED", "REFUNDED", "EXCHANGED"].includes(r.status);

  return (
    <>
      <PageHeader title={`Return ${r.code}`} subtitle={`${r.type === "EXCHANGE" ? "Exchange" : "Return"} asked ${dateTime(r.createdAt)} on ${orderNo(r.order.number)}`} back={{ href: "/admin/returns", label: "Returns" }} />
      <PageBody className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card title={<StatusBadge map={RETURN_STATUS} value={r.status} />}>
            {r.status !== "REJECTED" && (
              <ol className="mb-6 grid grid-cols-5 gap-1" aria-label="Progress">
                {STEPS.map((s, i) => (
                  <li key={s} className="text-center">
                    <span className={`mx-auto block h-1 rounded-full ${i <= at || r.status === "EXCHANGED" ? "bg-house-gold-deep" : "bg-world-text/10"}`} />
                    <span className={`mt-2 block text-[0.72rem] ${i <= at ? "text-world-text" : "text-world-muted"}`}>{s === "REFUNDED" && r.type === "EXCHANGE" ? "Exchanged" : RETURN_STATUS[s].label}</span>
                  </li>
                ))}
              </ol>
            )}
            <div className="flex items-center gap-4">
              <Thumb src={r.orderItem?.image} size="size-20" />
              <div>
                <p className="text-[1rem]">{r.orderItem?.name ?? "Whole order"}</p>
                <p className="text-[0.86rem] text-world-muted">
                  {r.orderItem?.size && `Size ${r.orderItem.size} · `}
                  {r.orderItem && `${money(r.orderItem.price)} × ${r.orderItem.qty}`}
                </p>
                <Badge tone={r.type === "EXCHANGE" ? "ink" : "neutral"}>{r.type === "EXCHANGE" ? "Exchange" : "Return"}</Badge>
              </div>
            </div>
            <dl className="mt-5 border-t border-world-text/8 pt-3">
              <Detail label="Reason">{r.reason}</Detail>
              <Detail label="Details">{r.details}</Detail>
              <Detail label="Pickup">{r.pickupDate ? date(r.pickupDate) : "Not arranged"}</Detail>
              {r.adminNote && <Detail label="Our note">{r.adminNote}</Detail>}
              {r.refundAmount && <Detail label="Refunded">{`${money(r.refundAmount)} ${r.refundMethod === "STORE_CREDIT" ? "as store credit" : "to the original payment"}`}</Detail>}
              {r.restocked && <Detail label="Stock">Back in stock</Detail>}
            </dl>
            {photos.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-2">
                {photos.map((p) => (
                  <li key={p}>
                    <a href={p} target="_blank" rel="noreferrer">
                      <Thumb src={p} size="size-24" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="Customer">
            <dl>
              <Detail label="Name">{r.customer ? <Link href={`/admin/customers/${r.customer.id}`} className="hover:underline">{r.customer.name}</Link> : r.order.name}</Detail>
              <Detail label="Email">{r.order.email}</Detail>
              <Detail label="Order">
                <Link href={`/admin/orders/${r.orderId}`} className="hover:underline">
                  {orderNo(r.order.number)} · {money(r.order.total)}
                </Link>
              </Detail>
            </dl>
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          {r.status === "REQUESTED" && (
            <Card title="Decide">
              <ActionForm action={decideReturn} className="flex flex-col gap-4">
                <input type="hidden" name="id" value={r.id} />
                <Textarea label="Note to the customer" name="note" rows={3} placeholder="Needed when rejecting" />
                <div className="flex gap-2">
                  <SubmitButton name="decision" value="APPROVED">
                    Approve
                  </SubmitButton>
                  <SubmitButton name="decision" value="REJECTED" variant="danger">
                    Reject
                  </SubmitButton>
                </div>
              </ActionForm>
            </Card>
          )}

          {["APPROVED", "PICKED_UP"].includes(r.status) && (
            <Card title="Pickup">
              <ActionForm action={schedulePickup} className="flex flex-col gap-4">
                <input type="hidden" name="id" value={r.id} />
                <Input label="Pickup date" name="pickupDate" type="date" defaultValue={r.pickupDate ? isoDay(r.pickupDate) : ""} />
                <SubmitButton variant="outline">{r.pickupDate ? "Change pickup" : "Arrange pickup"}</SubmitButton>
              </ActionForm>
              <div className="mt-5 flex flex-col gap-3 border-t border-world-text/8 pt-5">
                {r.status === "APPROVED" && (
                  <ActionForm action={advanceReturn}>
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="to" value="PICKED_UP" />
                    <SubmitButton variant="outline" className="w-full">
                      Mark picked up
                    </SubmitButton>
                  </ActionForm>
                )}
                <ActionForm action={advanceReturn} className="flex flex-col gap-3">
                  <input type="hidden" name="id" value={r.id} />
                  <input type="hidden" name="to" value="RECEIVED" />
                  <Checkbox label="Put the piece back in stock" name="restock" defaultChecked />
                  <SubmitButton variant="outline">Mark received at the atelier</SubmitButton>
                </ActionForm>
              </div>
            </Card>
          )}

          {["APPROVED", "PICKED_UP", "RECEIVED"].includes(r.status) && r.type === "RETURN" && (
            <Card title="Refund">
              <ActionForm action={refundReturn} confirm={{ title: "Refund this return?", label: "Refund", danger: true }} className="flex flex-col gap-4">
                <input type="hidden" name="id" value={r.id} />
                <FieldGrid>
                  <Input label="Amount (₹)" name="amount" inputMode="numeric" defaultValue={String(Math.min(left, (r.orderItem?.price ?? 0) * (r.orderItem?.qty ?? 1)) || left)} hint={`Up to ${money(left)}`} />
                  <Select
                    label="Refund to"
                    name="method"
                    options={[
                      ["ORIGINAL", "Original payment"],
                      ["STORE_CREDIT", "Store credit"],
                    ]}
                  />
                </FieldGrid>
                <SubmitButton variant="danger">Refund</SubmitButton>
              </ActionForm>
            </Card>
          )}

          {r.type === "EXCHANGE" && ["RECEIVED"].includes(r.status) && (
            <Card title="Exchange">
              <p className="mb-4 text-[0.9rem] text-world-muted">Send the new size from the order page, then close the request here.</p>
              <ActionForm action={advanceReturn}>
                <input type="hidden" name="id" value={r.id} />
                <input type="hidden" name="to" value="EXCHANGED" />
                <SubmitButton>Mark exchanged</SubmitButton>
              </ActionForm>
            </Card>
          )}

          {closed && <p className="rounded-[12px] border border-(--admin-line) bg-house-white px-5 py-4 text-[0.9rem] text-world-muted">This request is closed ({RETURN_STATUS[r.status as keyof typeof RETURN_STATUS].label.toLowerCase()}).</p>}
        </div>
      </PageBody>
    </>
  );
}
