import Link from "next/link";
import { db, readJson } from "@/lib/db";
import { ALTERATION_STATUS, CUSTOM_STAGES } from "@/lib/admin/constants";
import { fittingLine, inches, measureRows, readCustom, readOptions } from "@/lib/admin/custom";
import { dateTime, isoDay, money, orderNo } from "@/lib/admin/format";
import { ActionForm, Input, Select, SubmitButton, Textarea } from "@/components/admin/forms";
import { DesignThread, DesignVersions, DrawerFrame, QcForm, RefsForm } from "@/components/admin/customization/PieceParts";
import { Badge, card, eyebrow, StatusBadge } from "@/components/admin/ui";
import { assignItem, moveItem, openAlteration, setAlteration } from "./studio-actions";

const short = (d: Date) => d.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className={`${card} p-5`}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="text-[0.95rem] font-medium">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

/** One custom piece, everything about it, over the board. */
export async function PieceDrawer({ id, closeHref }: { id: string; closeHref: string }) {
  const it = await db.orderItem.findUnique({
    where: { id },
    include: {
      order: true,
      product: { select: { id: true, gender: true, price: true } },
      tailor: true,
      versions: { orderBy: { version: "asc" } },
      messages: { orderBy: { createdAt: "asc" } },
      alterations: { orderBy: { createdAt: "desc" }, include: { tailor: { select: { name: true } } } },
    },
  });
  if (!it || !it.stage) return null;
  const tailors = await db.tailor.findMany({ where: { active: true }, orderBy: { name: "asc" }, include: { _count: { select: { items: { where: { stage: { notIn: ["SHIPPED"] } } } } } } });
  const c = it.custom ? readCustom(it.custom) : null;
  const rows = c ? measureRows(c, it.product?.gender ?? "women") : [];
  const chosen = readOptions(it.options);
  const extras = chosen.reduce((n, o) => n + o.price, 0);
  const base = it.price - extras;
  const first = it.order.name.split(" ")[0];
  const stages = Object.entries(CUSTOM_STAGES);

  return (
    <DrawerFrame title={it.name} subtitle={`${orderNo(it.order.number)} · ${it.order.name} · ${c ? "Made to measure" : `Customised, size ${it.size ?? "as ordered"}`}`} closeHref={closeHref}>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          {/* The design as ordered */}
          <Section title="The design" action={<StatusBadge map={CUSTOM_STAGES} value={it.stage} />}>
            <div className="flex gap-5">
              {it.image ? (
                // eslint-disable-next-line @next/next/no-img-element -- the piece
                <img src={it.image} alt={it.name} className="aspect-[3/4] w-36 shrink-0 rounded-[12px] object-cover object-top" />
              ) : (
                <span className="aspect-[3/4] w-36 shrink-0 rounded-[12px] bg-world-text/[0.06]" />
              )}
              <div className="min-w-0 flex-1">
                {chosen.length > 0 ? (
                  <dl className="divide-y divide-(--admin-line)">
                    {chosen.map((o) => (
                      <div key={o.name} className="flex items-baseline justify-between gap-3 py-2 text-[0.88rem]">
                        <dt className="text-world-muted">{o.name}</dt>
                        <dd className="text-right font-medium">{o.value}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className="text-[0.86rem] text-world-muted">No options chosen: the piece as shown, {c ? "made to measure" : `in ${it.size}`}.</p>
                )}
                <p className={`${eyebrow} mb-1.5 mt-4`}>Price</p>
                <p className="text-[0.88rem] leading-relaxed tabular-nums">
                  Base {money(base)}
                  {chosen.filter((o) => o.price).map((o) => (
                    <span key={o.name}>
                      {" "}
                      + {o.value} {money(o.price)}
                    </span>
                  ))}{" "}
                  = <span className="font-semibold">{money(it.price)}</span>
                  {it.qty > 1 && <span className="text-world-muted"> × {it.qty} = {money(it.price * it.qty)}</span>}
                </p>
              </div>
            </div>
          </Section>

          <Section title="Conversation & approval">
            <DesignThread
              itemId={it.id}
              phone={it.order.phone}
              email={it.order.email}
              first={first}
              approved={it.approvedAt ? { at: short(it.approvedAt), via: it.approvedVia ?? "" } : null}
              messages={it.messages.map((m) => ({ id: m.id, sender: m.sender as "HOUSE" | "CUSTOMER", body: m.body, channel: m.channel, by: m.by, at: short(m.createdAt) }))}
            />
          </Section>

          <Section title="Design versions" action={<span className="text-[0.78rem] text-world-muted">{it.versions.length ? `${it.versions.length} so far` : "None yet"}</span>}>
            <DesignVersions itemId={it.id} versions={it.versions.map((v) => ({ id: v.id, version: v.version, images: readJson<string[]>(v.images, []), note: v.note, by: v.by, at: short(v.createdAt) }))} />
          </Section>

          <Section title="Reference images">
            <RefsForm itemId={it.id} refs={readJson<{ src: string; alt?: string }[]>(it.references, [])} />
          </Section>

          {c && (
            <Section title={c.by === "atelier" ? "Measurements (at the fitting)" : "Measurements (given by the client)"} action={<Link href={`/admin/custom/${it.id}`} className="text-[0.8rem] font-medium text-house-gold-deep hover:underline">Edit</Link>}>
              {rows.length ? (
                <dl className="grid grid-cols-2 gap-x-6 sm:grid-cols-3">
                  {rows.map((r) => (
                    <div key={r.name} className="flex items-baseline justify-between border-b border-(--admin-line) py-2 text-[0.88rem]">
                      <dt className="text-world-muted">{r.name}</dt>
                      <dd className="tabular-nums">
                        {r.cm} cm <span className="text-[0.76rem] text-world-muted">{inches(r.cm)}</span>
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="text-[0.86rem] text-world-muted">Not taken yet{c.fitting ? `: fitting ${fittingLine(c.fitting)}` : ""}.</p>
              )}
              <p className="mt-3 text-[0.8rem] text-world-muted">Fit: {c.fit ?? "Regular"}</p>
            </Section>
          )}

        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <Section title="In the atelier">
            <ActionForm action={moveItem} className="mb-4 flex items-end gap-2">
              <input type="hidden" name="itemId" value={it.id} />
              <Select label="Stage" name="stage" defaultValue={it.stage} options={stages.map(([k, v]) => [k, v.label] as const)} className="flex-1" />
              <SubmitButton variant="outline">Move</SubmitButton>
            </ActionForm>
            <ActionForm action={assignItem} className="flex flex-col gap-3 border-t border-(--admin-line) pt-4">
              <input type="hidden" name="itemId" value={it.id} />
              <Select label="Tailor" name="tailorId" defaultValue={it.tailorId ?? ""} placeholder="Not assigned" options={tailors.map((t) => [t.id, `${t.name} · ${t._count.items}/${t.capacity} pieces`] as const)} />
              <Input label="Due" name="dueDate" type="date" defaultValue={it.dueDate ? isoDay(it.dueDate) : ""} />
              <div>
                <SubmitButton variant="outline">Save</SubmitButton>
              </div>
            </ActionForm>
          </Section>

          <Section title="Quality check" action={it.stage === "QC" ? <Badge tone="gold">Now</Badge> : undefined}>
            <QcForm itemId={it.id} qc={readJson(it.qc, {})} />
          </Section>

          <Section title="Alterations & remakes">
            {it.alterations.length > 0 && (
              <ul className="mb-4 flex flex-col gap-2">
                {it.alterations.map((a) => (
                  <li key={a.id} className="rounded-[10px] border border-(--admin-line) p-3 text-[0.86rem]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{a.kind === "REMAKE" ? "Remake" : "Alteration"}</span>
                      <StatusBadge map={ALTERATION_STATUS} value={a.status} />
                    </div>
                    <p className="mt-1 text-world-text/85">{a.reason}</p>
                    <p className="mt-1 text-[0.74rem] text-world-muted">
                      {short(a.createdAt)}
                      {a.tailor ? ` · ${a.tailor.name}` : ""}
                      {a.dueDate ? ` · due ${a.dueDate.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}` : ""}
                    </p>
                    {a.status !== "DONE" && (
                      <ActionForm action={setAlteration} className="mt-2 flex gap-2">
                        <input type="hidden" name="id" value={a.id} />
                        {a.status === "OPEN" && (
                          <SubmitButton name="status" value="IN_WORK" variant="outline" small>
                            Start
                          </SubmitButton>
                        )}
                        <SubmitButton name="status" value="DONE" small>
                          Mark done
                        </SubmitButton>
                      </ActionForm>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <details>
              <summary className="cursor-pointer text-[0.84rem] font-medium text-house-gold-deep">Open an alteration or remake</summary>
              <ActionForm action={openAlteration} reset className="mt-3 flex flex-col gap-3">
                <input type="hidden" name="itemId" value={it.id} />
                <Select label="What is needed" name="kind" options={[["ALTERATION", "Alteration: adjust the fit"], ["REMAKE", "Remake: make it again"]]} />
                <Textarea label="What is wrong" name="reason" rows={2} placeholder="e.g. Sleeves 2 cm long; waist loose" />
                <Select label="Tailor" name="tailorId" placeholder="Not assigned" options={tailors.map((t) => [t.id, t.name] as const)} />
                <Input label="Due" name="dueDate" type="date" />
                <div>
                  <SubmitButton variant="outline">Open</SubmitButton>
                </div>
              </ActionForm>
            </details>
          </Section>

          <Section title="Client">
            <p className="text-[0.92rem] font-medium">{it.order.name}</p>
            <p className="text-[0.84rem] text-world-muted">
              {it.order.phone} · {it.order.email}
            </p>
            <p className="mt-2 text-[0.8rem] text-world-muted">
              Ordered {dateTime(it.order.createdAt)} · {it.order.paymentStatus === "PAID" ? "paid" : "not yet paid"}
            </p>
            <div className="mt-3 flex flex-wrap gap-3 text-[0.82rem] font-medium">
              <Link href={`/admin/orders/${it.orderId}`} className="text-house-gold-deep hover:underline">
                The order
              </Link>
              <Link href={`/admin/custom/${it.id}`} className="text-house-gold-deep hover:underline">
                Full page
              </Link>
            </div>
          </Section>
        </div>
      </div>
    </DrawerFrame>
  );
}
