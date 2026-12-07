import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/auth";
import { CUSTOM_STAGES, type CustomStage } from "@/lib/admin/constants";
import { fittingLine, inches, measureRows, readCustom, readOptions } from "@/lib/admin/custom";
import { dateTime, money, orderNo } from "@/lib/admin/format";
import { ActionForm, FieldGrid, Input, Select, SubmitButton, Textarea } from "@/components/admin/forms";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { Badge, Card, Detail, StatusBadge, Thumb } from "@/components/admin/ui";
import { addAtelierNote, confirmFitting, saveMeasures, setStage } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "Custom piece" };

const STAGES = Object.keys(CUSTOM_STAGES) as CustomStage[];

export default async function CustomPiece({ params }: PageProps<"/admin/custom/[id]">) {
  await requireAdmin("custom");
  const it = await db.orderItem.findUnique({ where: { id: (await params).id }, include: { order: { include: { events: { where: { kind: "ATELIER" }, orderBy: { createdAt: "desc" } } } }, product: { select: { id: true, gender: true, category: { select: { name: true } } } } } });
  if (!it || !it.stage) notFound();
  const measured = Boolean(it.custom);
  const c = readCustom(it.custom);
  const chosen = readOptions(it.options);
  const rows = measureRows(c, it.product?.gender ?? "women");
  const at = STAGES.indexOf((it.stage ?? "RECEIVED") as CustomStage);
  const closed = ["CANCELLED", "REFUNDED"].includes(it.order.status);
  const all = { ...c.cm, ...c.extra } as Record<string, number | undefined>;

  return (
    <>
      <PageHeader title={it.name} subtitle={`${measured ? "Made to measure" : `Customised, size ${it.size ?? "as ordered"}`} for ${it.order.name} · order ${orderNo(it.order.number)}`} back={{ href: "/admin/custom", label: "Custom orders" }} />
      <PageBody className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card title={closed ? <Badge tone="bad">Order {it.order.status.toLowerCase()}</Badge> : <StatusBadge map={CUSTOM_STAGES} value={it.stage ?? "RECEIVED"} />}>
            <ol className="mb-6 grid grid-cols-7 gap-1" aria-label="The atelier's progress">
              {STAGES.map((s, i) => (
                <li key={s} className="text-center">
                  <span className={`block h-1 rounded-full ${i <= at ? "bg-house-gold-deep" : "bg-world-text/10"}`} />
                  <span className={`mt-2 hidden text-[0.68rem] leading-tight sm:block ${i <= at ? "text-world-text" : "text-world-muted"}`}>{CUSTOM_STAGES[s].label}</span>
                </li>
              ))}
            </ol>
            <div className="flex items-center gap-4">
              <Thumb src={it.image} size="size-20" />
              <div>
                {it.product ? (
                  <Link href={`/admin/products/${it.product.id}`} className="hover:underline">
                    {it.name}
                  </Link>
                ) : (
                  it.name
                )}
                <p className="text-[0.86rem] text-world-muted">
                  {money(it.price)} × {it.qty} · {it.product?.category?.name ?? "Piece"}
                </p>
                <p className="text-[0.86rem] text-world-muted">
                  Ordered {dateTime(it.order.createdAt)} · {it.order.paymentStatus === "PAID" ? "paid" : "not yet paid"}
                </p>
              </div>
            </div>
            {!closed && (
              <ActionForm action={setStage} className="mt-6 flex flex-col gap-3 border-t border-world-text/8 pt-5 sm:flex-row sm:items-end">
                <input type="hidden" name="itemId" value={it.id} />
                <Select label="Move to" name="stage" defaultValue={STAGES[Math.min(at + 1, STAGES.length - 1)]} options={STAGES.map((s) => [s, CUSTOM_STAGES[s].label] as const)} className="sm:w-56" />
                <Input label="Note (optional)" name="note" placeholder="e.g. Peacock motif placed on the pallu" className="flex-1" />
                <SubmitButton>Update</SubmitButton>
              </ActionForm>
            )}
          </Card>

          {chosen.length > 0 && (
            <Card title="The client's choices" action={<span className="text-[0.78rem] text-world-muted">Chosen on the product page</span>}>
              <dl className="divide-y divide-(--admin-line)">
                {chosen.map((o) => (
                  <div key={o.name} className="grid grid-cols-[minmax(0,10rem)_1fr_auto] items-baseline gap-4 py-2.5 text-[0.92rem]">
                    <dt className="text-world-muted">{o.name}</dt>
                    <dd className="font-medium text-world-text">{o.value}</dd>
                    <dd className="text-[0.84rem] tabular-nums text-world-muted">{o.price ? `+ ${money(o.price)}` : "Included"}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          )}

          {measured && (
          <Card title={c.by === "atelier" ? "Measures (taken at the fitting)" : "The client's measures"}>
            <p className="mb-4 text-[0.88rem] text-world-muted">
              {c.by === "atelier" ? "The client asked the atelier to measure them." : `Given by the client on the product page, in ${c.unit === "in" ? "inches (kept in cm)" : "centimetres"}.`} Fit: <span className="text-world-text">{c.fit ?? "Regular"}</span>.
            </p>
            {rows.length > 0 && (
              <table className="mb-6 w-full max-w-md text-[0.92rem]">
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.name} className="border-b border-world-text/6 last:border-0">
                      <th scope="row" className="py-2 text-left font-normal text-world-muted">
                        {r.name}
                      </th>
                      <td className="py-2 text-right tabular-nums">{r.cm} cm</td>
                      <td className="py-2 text-right tabular-nums text-world-muted">{inches(r.cm)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <details open={rows.length === 0}>
              <summary className="cursor-pointer text-[0.86rem] text-world-muted hover:text-world-text">{rows.length ? "Correct the measures" : "Record the measures taken"}</summary>
              <ActionForm action={saveMeasures} className="mt-4 flex flex-col gap-4">
                <input type="hidden" name="itemId" value={it.id} />
                <FieldGrid cols={3}>
                  {(["bust", "waist", "hips", "shoulder", "length", "height"] as const).map((k) => (
                    <Input key={k} label={`${k === "bust" && it.product?.gender !== "women" ? "Chest" : k[0].toUpperCase() + k.slice(1)} (cm)`} name={k} inputMode="decimal" defaultValue={all[k]?.toString() ?? ""} />
                  ))}
                </FieldGrid>
                <FieldGrid cols={3}>
                  <Select label="Fit" name="fit" defaultValue={c.fit ?? "Regular"} options={[["Close", "Close"], ["Regular", "Regular"], ["Relaxed", "Relaxed"]]} />
                </FieldGrid>
                <div>
                  <SubmitButton variant="outline">Save measures</SubmitButton>
                </div>
              </ActionForm>
            </details>
          </Card>
          )}

          <Card title="The atelier's notes">
            <ActionForm action={addAtelierNote} reset className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end">
              <input type="hidden" name="itemId" value={it.id} />
              <Textarea label="Note" name="note" rows={2} placeholder="Fabric chosen, embroidery begun, alterations…" className="flex-1" />
              <SubmitButton variant="outline">Add note</SubmitButton>
            </ActionForm>
            {it.order.events.length === 0 ? (
              <p className="text-[0.88rem] text-world-muted">Nothing noted yet.</p>
            ) : (
              <ol className="relative border-l border-world-text/12 pl-5">
                {it.order.events.map((e) => (
                  <li key={e.id} className="relative pb-5 last:pb-0">
                    <span aria-hidden className="absolute -left-[1.42rem] top-1.5 size-2 rotate-45 bg-house-gold" />
                    <p className="text-[0.92rem]">{e.message}</p>
                    <p className="text-[0.78rem] text-world-muted">
                      {dateTime(e.createdAt)}
                      {e.adminName && ` · ${e.adminName}`}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          {measured && c.fitting && (
            <Card title="Fitting">
              <p className="text-[0.95rem]">{fittingLine(c.fitting)}</p>
              <p className="mt-1">{c.fitting.confirmed ? <Badge tone="good">Confirmed{c.fitting.confirmed !== "Confirmed" ? `: ${c.fitting.confirmed}` : ""}</Badge> : <Badge tone="gold">Asked for: to confirm</Badge>}</p>
              <ActionForm action={confirmFitting} className="mt-5 flex flex-col gap-4 border-t border-world-text/8 pt-5">
                <input type="hidden" name="itemId" value={it.id} />
                <FieldGrid>
                  <Input label="Day" name="day" type="date" defaultValue={c.fitting.day} />
                  <Select label="Time" name="time" defaultValue={c.fitting.time} options={[["Morning", "Morning"], ["Afternoon", "Afternoon"], ["Evening", "Evening"]]} />
                </FieldGrid>
                <Input label={c.fitting.mode === "video" ? "Video link" : "Where"} name="where" placeholder={c.fitting.mode === "video" ? "https://meet…" : "The atelier, or the client's address"} />
                <SubmitButton>{c.fitting.confirmed ? "Change the fitting" : "Confirm the fitting"}</SubmitButton>
              </ActionForm>
            </Card>
          )}
          <Card title="Client">
            <dl>
              <Detail label="Name">{it.order.customerId ? <Link href={`/admin/customers/${it.order.customerId}`} className="hover:underline">{it.order.name}</Link> : it.order.name}</Detail>
              <Detail label="Email">
                <a href={`mailto:${it.order.email}`} className="hover:underline">
                  {it.order.email}
                </a>
              </Detail>
              <Detail label="Phone">{it.order.phone}</Detail>
              <Detail label="Order">
                <Link href={`/admin/orders/${it.orderId}`} className="hover:underline">
                  {orderNo(it.order.number)} · {money(it.order.total)}
                </Link>
              </Detail>
            </dl>
            <p className="mt-4 text-[0.82rem] text-world-muted">Ship it from the order page (courier and tracking) once it reaches Dispatched.</p>
          </Card>
        </div>
      </PageBody>
    </>
  );
}
