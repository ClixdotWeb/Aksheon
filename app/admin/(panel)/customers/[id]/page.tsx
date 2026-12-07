import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db, readJson } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/auth";
import { ORDER_STATUS } from "@/lib/admin/constants";
import { readOptions } from "@/lib/admin/custom";
import { customerStats, duplicatePairs, measurementHistory, SHARP_CM, sharpChanges, type Measure } from "@/lib/admin/customers";
import { date, dateTime, money } from "@/lib/admin/format";
import { ActionButton, ActionForm, Input, Select, SubmitButton } from "@/components/admin/forms";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { QuickActions } from "@/components/admin/customers/QuickActions";
import { Badge, ButtonLink, card, eyebrow, StatCard, StatGroup, StatusBadge, Thumb } from "@/components/admin/ui";
import { addMeasurement, saveCustomerDetails, saveStyle, setConsent } from "../actions";

export const instant = false;

export async function generateMetadata({ params }: PageProps<"/admin/customers/[id]">): Promise<Metadata> {
  const c = await db.customer.findUnique({ where: { id: (await params).id }, select: { name: true } });
  return { title: c?.name ?? "Customer" };
}

const MEASURES: Measure[] = ["bust", "waist", "hips", "shoulder", "length", "height"];
const NAME: Record<Measure, string> = { bust: "Bust / chest", waist: "Waist", hips: "Hips", shoulder: "Shoulder", length: "Length", height: "Height" };
const inch = (cm: number) => `${(cm / 2.54).toFixed(1)}″`;
const mdLabel = (md: string | null) => (md ? new Date(`2000-${md}T12:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "long" }) : null);
const SOURCE: Record<string, string> = { SHOP: "Given at checkout", ATELIER: "Atelier fitting", ADMIN: "Recorded by the house" };

function Section({ title, action, children, id }: { title: string; action?: React.ReactNode; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className={`${card} scroll-mt-24`}>
      <header className="flex min-h-[3.25rem] items-center justify-between gap-3 border-b border-(--admin-line) px-5">
        <h2 className="text-[0.95rem] font-medium">{title}</h2>
        {action}
      </header>
      <div className="p-5">{children}</div>
    </section>
  );
}

type Event = { at: Date; kind: string; title: string; detail?: string | null; href?: string | null; tone?: "gold" | "good" | "bad" };

/** One customer, everything about them, on one page. */
export default async function CustomerProfile({ params }: PageProps<"/admin/customers/[id]">) {
  await requireAdmin("customers");
  const { id } = await params;
  const c = await db.customer.findUnique({ where: { id } });
  if (!c) notFound();
  const [[stats], orders, returns, reviews, tickets, events, sends, history, products, dupes] = await Promise.all([
    customerStats({ id: { in: [id] } }),
    db.order.findMany({ where: { customerId: id }, orderBy: { createdAt: "desc" }, include: { items: true } }),
    db.returnRequest.findMany({ where: { customerId: id }, orderBy: { createdAt: "desc" } }),
    db.review.findMany({ where: { customerId: id }, include: { product: { select: { name: true } } } }),
    db.supportTicket.findMany({ where: { customerId: id } }),
    db.customerEvent.findMany({ where: { customerId: id }, orderBy: { createdAt: "desc" }, take: 60 }),
    db.campaignSend.findMany({ where: { customerId: id }, include: { campaign: { select: { name: true, channel: true, id: true } } } }),
    measurementHistory(id),
    db.product.findMany({ where: { status: "ACTIVE" }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true, slug: true, price: true, images: true, variants: { select: { size: true }, orderBy: { sortOrder: "asc" } } } }),
    duplicatePairs(),
  ]);
  // Their visits: the anonymous steps of the visits their orders came from
  const sessions = orders.map((o) => o.visitSession).filter((x): x is string => Boolean(x));
  const visits = sessions.length ? await db.customizerEvent.findMany({ where: { session: { in: sessions } }, orderBy: { createdAt: "asc" } }) : [];
  const bySlug = new Map(products.map((p) => [p.slug, p.name]));

  const timeline: Event[] = [
    ...orders.map((o) => ({ at: o.createdAt, kind: "Order", title: `Order #${o.number} · ${money(o.total)}`, detail: `${o.items.map((i) => i.name).join(", ")} · ${ORDER_STATUS[o.status as keyof typeof ORDER_STATUS]?.label ?? o.status}`, href: `/admin/orders/${o.id}`, tone: "gold" as const })),
    ...returns.map((r) => ({ at: r.createdAt, kind: "Return", title: `Return requested`, detail: r.reason, href: `/admin/returns/${r.id}`, tone: "bad" as const })),
    ...reviews.map((r) => ({ at: r.createdAt, kind: "Review", title: `Reviewed ${r.product?.name ?? "a piece"}: ${"★".repeat(r.rating)}`, detail: r.body.slice(0, 140), href: "/admin/customers?tab=reviews&status=ALL" })),
    ...tickets.map((t) => ({ at: t.createdAt, kind: "Support", title: `Ticket #${t.number}: ${t.subject}`, href: `/admin/customers?tab=support&status=ALL&open=${t.id}` })),
    ...events.map((e) => ({ at: e.createdAt, kind: e.kind === "MESSAGE" ? "Message" : e.kind === "COUPON" ? "Coupon" : e.kind === "NOTE" ? "Note" : e.kind === "CONSENT" ? "Consent" : "House", title: e.title, detail: e.by ? `${e.detail ? `${e.detail} · ` : ""}${e.by}` : e.detail, href: e.href, tone: e.kind === "NOTE" ? ("gold" as const) : undefined })),
    ...sends.map((s) => ({ at: s.createdAt, kind: "Campaign", title: `Received “${s.campaign.name}”`, detail: s.campaign.channel.toLowerCase(), href: `/admin/marketing?tab=results` })),
    ...[...new Set(visits.map((v) => v.session))].map((sess) => {
      const vs = visits.filter((v) => v.session === sess);
      const seen = [...new Set(vs.filter((v) => v.step === "VIEW").map((v) => bySlug.get(v.slug ?? "") ?? v.slug))].filter(Boolean);
      const bagged = [...new Set(vs.filter((v) => v.step === "BAG").map((v) => bySlug.get(v.slug ?? "") ?? v.slug))].filter(Boolean);
      return { at: vs[0].createdAt, kind: "Visit", title: `Visited the shop`, detail: [seen.length && `looked at ${seen.join(", ")}`, bagged.length && `added ${bagged.join(", ")} to the bag`].filter(Boolean).join("; ") || null };
    }),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());

  const designs = orders.flatMap((o) => o.items.filter((i) => i.stage).map((i) => ({ i, o })));
  const wishlist = readJson<string[]>(c.wishlist, []).map((slug) => products.find((p) => p.slug === slug)).filter((p): p is (typeof products)[number] => Boolean(p));
  const sharp = sharpChanges(history);
  const profiles = [...new Set(history.map((h) => h.profile))];
  const style = readJson<{ colours?: string[]; fits?: string[]; occasions?: string[]; budgetMin?: number | null; budgetMax?: number | null; quiz?: Record<string, string> }>(c.style, {});
  const tags = readJson<string[]>(c.tags, []);
  const itemsBought = orders.filter((o) => ["PAID", "PARTIALLY_REFUNDED"].includes(o.paymentStatus)).reduce((n, o) => n + o.items.reduce((k, i) => k + i.qty, 0), 0);
  const returnRate = itemsBought ? returns.length / itemsBought : 0;
  const dupe = dupes.find((d) => d.a === id || d.b === id);
  const first = c.name.split(" ")[0];

  return (
    <>
      <PageHeader title={c.name} subtitle={`Customer since ${date(c.createdAt)}${c.city ? ` · ${c.city}` : ""}`} back={{ href: "/admin/customers", label: "Customers" }} />
      <PageBody className="flex flex-col gap-6">
        {/* Who they are, and what to do */}
        <section className={`${card} flex flex-col gap-5 p-5 md:flex-row md:items-start md:justify-between`}>
          <div className="flex items-start gap-4">
            <span aria-hidden className="flex size-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-house-gold-light to-house-gold text-[1.1rem] font-medium text-house-black">
              {c.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="text-[0.9rem]">
                <a href={`mailto:${c.email}`} className="hover:underline">{c.email}</a>
                {c.phone && <span className="text-world-muted"> · {c.phone}</span>}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {c.status === "BLOCKED" && <Badge tone="bad">Blocked</Badge>}
                {c.marketingConsent ? <Badge tone="good">Agreed to marketing</Badge> : <Badge>No marketing consent</Badge>}
                {tags.map((t) => (
                  <span key={t} className="rounded-md bg-house-gold/12 px-2 py-0.5 text-[0.74rem] font-medium text-house-gold-deep">{t}</span>
                ))}
                {mdLabel(c.birthday) && <span className="text-[0.76rem] text-world-muted">Birthday {mdLabel(c.birthday)}</span>}
                {mdLabel(c.anniversary) && <span className="text-[0.76rem] text-world-muted">· Anniversary {mdLabel(c.anniversary)}</span>}
              </div>
            </div>
          </div>
          <QuickActions customer={{ id: c.id, first, phone: c.phone, email: c.email }} products={products.map((p) => ({ id: p.id, name: p.name, price: p.price, sizes: p.variants.map((v) => v.size).filter((x): x is string => Boolean(x)) }))} />
        </section>

        <StatGroup className="grid-cols-2 lg:grid-cols-5">
          <StatCard plain label="Total spent" value={money(stats.spent)} note={stats.orders ? `${money(Math.round(stats.spent / stats.orders))} an order` : "No paid orders yet"} tone={stats.spent ? "gold" : undefined} />
          <StatCard plain label="Orders" value={stats.orders} note={stats.customPieces ? `${stats.customPieces} custom ${stats.customPieces === 1 ? "piece" : "pieces"}` : "Ready-made only"} />
          <StatCard plain label="Return rate" value={`${Math.round(returnRate * 100)}%`} note={`${returns.length} of ${itemsBought} pieces`} tone={returnRate >= 0.25 ? "bad" : undefined} />
          <StatCard plain label="Lifetime value" value={money(stats.spent)} note={stats.refunded ? `after ${money(stats.refunded)} refunded` : "Net of refunds"} />
          <StatCard plain label="Member since" value={c.createdAt.toLocaleDateString("en-IN", { month: "short", year: "numeric" })} note={stats.lastOrder ? `Last order ${date(stats.lastOrder)}` : "Never ordered"} />
        </StatGroup>

        {sharp.length > 0 && (
          <p className="rounded-[12px] border border-house-oxblood/25 bg-house-oxblood/[0.05] px-4 py-3 text-[0.9rem] text-house-oxblood">
            <span className="font-medium">Unusual change — confirm with {first} before production.</span>{" "}
            {sharp.map((x) => `${x.profile}: ${NAME[x.measure].toLowerCase()} ${x.to > x.from ? "+" : "−"}${inch(Math.abs(x.to - x.from)).replace("″", "")}″ (${inch(x.from)} → ${inch(x.to)})`).join("; ")}.{" "}
            <a href="#measures" className="underline underline-offset-4">See the measures</a>
          </p>
        )}
        {dupe && (
          <p className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-house-gold/40 bg-house-gold/[0.08] px-4 py-3 text-[0.88rem]">
            <span>Possibly the same person as another account ({dupe.why.toLowerCase()}).</span>
            <Link href={`/admin/customers/merge?a=${dupe.a}&b=${dupe.b}`} className="font-medium text-house-gold-deep hover:underline">Compare and merge →</Link>
          </p>
        )}

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-6">
            <Section title="Activity" action={<span className="text-[0.78rem] text-world-muted">Newest first</span>}>
              {timeline.length === 0 ? (
                <p className="text-[0.88rem] text-world-muted">Nothing yet.</p>
              ) : (
                <ol className="relative flex flex-col gap-4 border-l border-(--admin-line) pl-5">
                  {timeline.slice(0, 40).map((e, i) => (
                    <li key={i} className="relative">
                      <span aria-hidden className={`absolute -left-[1.42rem] top-1.5 size-2 rotate-45 ${e.tone === "bad" ? "bg-house-oxblood" : e.tone === "gold" ? "bg-house-gold" : e.tone === "good" ? "bg-house-moss" : "bg-world-text/25"}`} />
                      <p className="flex flex-wrap items-baseline gap-x-2 text-[0.9rem]">
                        <span className="rounded bg-world-text/[0.05] px-1.5 text-[0.68rem] font-medium uppercase tracking-[0.06em] text-world-muted">{e.kind}</span>
                        {e.href ? <Link href={e.href} className="font-medium hover:underline">{e.title}</Link> : <span className="font-medium">{e.title}</span>}
                      </p>
                      {e.detail && <p className="mt-0.5 text-[0.84rem] leading-relaxed text-world-muted">{e.detail}</p>}
                      <p className="mt-0.5 text-[0.72rem] text-world-muted/80">{dateTime(e.at)}</p>
                    </li>
                  ))}
                </ol>
              )}
              {sessions.length === 0 && <p className="mt-4 text-[0.76rem] text-world-muted">Visits appear for orders placed from now on (the shop now notes which visit an order came from).</p>}
            </Section>

            <Section title="Their designs" action={<span className="text-[0.78rem] text-world-muted">{designs.length} custom {designs.length === 1 ? "piece" : "pieces"}</span>}>
              {designs.length === 0 ? (
                <p className="text-[0.88rem] text-world-muted">No custom pieces yet.</p>
              ) : (
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {designs.map(({ i, o }) => (
                    <li key={i.id}>
                      <Link href={`/admin/custom?item=${i.id}`} className="group block">
                        <Thumb src={i.image} size="aspect-[3/4] w-full" />
                        <p className="mt-2 truncate text-[0.84rem] font-medium group-hover:underline">{i.name}</p>
                        <p className="truncate text-[0.74rem] text-world-muted">{readOptions(i.options).map((x) => x.value).join(" · ") || (i.custom ? "Made to measure" : `Size ${i.size}`)}</p>
                        <p className="text-[0.72rem] text-world-muted">#{o.number} · {date(o.createdAt)}</p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Section>

            <Section title="Wishlist">
              {wishlist.length === 0 ? (
                <p className="text-[0.88rem] text-world-muted">Nothing saved yet. Pieces they save on the shop are kept here once they order (the shop sends their wishlist with the order).</p>
              ) : (
                <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                  {wishlist.map((p) => (
                    <li key={p.id}>
                      <Link href={`/admin/products/${p.id}`} className="group block">
                        <Thumb src={readJson<{ src: string }[]>(p.images, [])[0]?.src} size="aspect-[3/4] w-full" />
                        <p className="mt-1.5 truncate text-[0.8rem] group-hover:underline">{p.name}</p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          </div>

          <div className="flex min-w-0 flex-col gap-6">
            <Section id="measures" title="Measurements" action={<span className="text-[0.78rem] text-world-muted">{profiles.length ? profiles.join(" · ") : "None yet"}</span>}>
              {profiles.map((profile) => {
                const list = history.filter((h) => h.profile === profile);
                const latest = list[0];
                return (
                  <div key={profile} className="mb-5">
                    <p className={`${eyebrow} mb-2`}>{profile}</p>
                    <table className="w-full text-[0.86rem]">
                      <thead className="text-[0.72rem] text-world-muted">
                        <tr>
                          <th className="pb-1 text-left font-medium" />
                          {list.slice(0, 3).map((h) => (
                            <th key={h.id} className="pb-1 text-right font-medium">{h.at.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "2-digit" })}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {MEASURES.filter((m) => list.some((h) => typeof h.cm[m] === "number")).map((m) => (
                          <tr key={m} className="border-t border-(--admin-line)">
                            <th scope="row" className="py-1.5 text-left font-normal text-world-muted">{NAME[m]}</th>
                            {list.slice(0, 3).map((h, k) => {
                              const v = h.cm[m];
                              const prev = list[k + 1]?.cm[m];
                              const jump = k === 0 && typeof v === "number" && typeof prev === "number" && Math.abs(v - prev) >= SHARP_CM;
                              return (
                                <td key={h.id} className={`py-1.5 text-right tabular-nums ${jump ? "font-semibold text-house-oxblood" : k ? "text-world-muted" : ""}`}>
                                  {typeof v === "number" ? `${v} cm` : "—"}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <p className="mt-1.5 text-[0.72rem] text-world-muted">
                      Latest: {SOURCE[latest.source] ?? latest.source}
                      {latest.fit ? ` · ${latest.fit} fit` : ""}
                      {latest.note ? ` · ${latest.note}` : ""}
                    </p>
                  </div>
                );
              })}
              <details>
                <summary className="cursor-pointer text-[0.84rem] font-medium text-house-gold-deep">Record new measures</summary>
                <ActionForm action={addMeasurement} reset className="mt-3 flex flex-col gap-3">
                  <input type="hidden" name="id" value={c.id} />
                  <div className="grid grid-cols-2 gap-3">
                    <Input label="For" name="profile" defaultValue="Self" placeholder="Self, Partner…" />
                    <Select label="Fit" name="fit" options={[["Regular", "Regular"], ["Close", "Close"], ["Relaxed", "Relaxed"]]} />
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    {MEASURES.map((m) => (
                      <Input key={m} label={`${NAME[m]} (cm)`} name={m} inputMode="decimal" />
                    ))}
                  </div>
                  <Input label="Note" name="note" placeholder="e.g. Taken at the Kochi atelier" />
                  <div>
                    <SubmitButton variant="outline" small>Record</SubmitButton>
                  </div>
                </ActionForm>
              </details>
            </Section>

            <Section title="Style profile">
              <ActionForm action={saveStyle} className="flex flex-col gap-3">
                <input type="hidden" name="id" value={c.id} />
                <Input label="Colours they love" name="colours" defaultValue={(style.colours ?? []).join(", ")} placeholder="Ivory, gold, emerald" />
                <Input label="Fits they prefer" name="fits" defaultValue={(style.fits ?? []).join(", ")} placeholder="Relaxed, high-waisted" />
                <Input label="Occasions" name="occasions" defaultValue={(style.occasions ?? []).join(", ")} placeholder="Weddings, festive dinners" />
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Budget from (₹)" name="budgetMin" inputMode="numeric" defaultValue={style.budgetMin?.toString() ?? ""} />
                  <Input label="Budget to (₹)" name="budgetMax" inputMode="numeric" defaultValue={style.budgetMax?.toString() ?? ""} />
                </div>
                {style.quiz && Object.keys(style.quiz).length > 0 && (
                  <dl className="rounded-[10px] bg-(--admin-canvas)/60 p-3 text-[0.82rem]">
                    <p className={`${eyebrow} mb-1`}>Style quiz</p>
                    {Object.entries(style.quiz).map(([q, a]) => (
                      <div key={q} className="flex justify-between gap-3 py-0.5">
                        <dt className="text-world-muted">{q}</dt>
                        <dd>{a}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                <div>
                  <SubmitButton variant="outline" small>Save style</SubmitButton>
                </div>
              </ActionForm>
            </Section>

            <Section title="Tags & dates">
              <ActionForm action={saveCustomerDetails} className="flex flex-col gap-3">
                <input type="hidden" name="id" value={c.id} />
                <Input label="Tags" name="tags" defaultValue={tags.join(", ")} hint="Separated by commas, e.g. VIP, Prefers WhatsApp" />
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Birthday" name="birthday" type="date" defaultValue={c.birthday ? `2000-${c.birthday}` : ""} hint="Only the day is kept" />
                  <Input label="Anniversary" name="anniversary" type="date" defaultValue={c.anniversary ? `2000-${c.anniversary}` : ""} />
                </div>
                <Input label="City" name="city" defaultValue={c.city ?? ""} />
                <div>
                  <SubmitButton variant="outline" small>Save</SubmitButton>
                </div>
              </ActionForm>
              {c.notes && (
                <div className="mt-4 border-t border-(--admin-line) pt-4">
                  <p className={`${eyebrow} mb-1`}>Earlier notes</p>
                  <p className="whitespace-pre-line text-[0.86rem] leading-relaxed">{c.notes}</p>
                </div>
              )}
            </Section>

            <Section title="Privacy">
              <p className="text-[0.86rem]">
                Marketing: <span className="font-medium">{c.marketingConsent ? "agreed" : "not agreed"}</span>
                {c.consentAt && <span className="text-world-muted"> · {c.consentSource} · {date(c.consentAt)}</span>}
              </p>
              <p className="mt-1 text-[0.78rem] text-world-muted">Campaigns only reach customers who agreed. Under the DPDP Act, record consent only when {first} gave it.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {c.marketingConsent ? (
                  <ActionButton action={setConsent} values={{ id: c.id, on: "0", source: "Asked the house" }} confirm={{ title: `Withdraw ${first}'s consent?`, body: "They will no longer receive campaigns.", label: "Withdraw" }}>
                    Withdraw consent
                  </ActionButton>
                ) : (
                  <ActionButton action={setConsent} values={{ id: c.id, on: "1", source: "Told the house" }} confirm={{ title: `Did ${first} agree to hear from the house?`, body: "Record it only if they said so, by message, email or in person.", label: "They agreed" }}>
                    Record consent
                  </ActionButton>
                )}
                <ButtonLink href={`/admin/customers/${c.id}/data`} external small>
                  Export their data
                </ButtonLink>
                <ButtonLink href={`/admin/customers/${c.id}/erase`} small variant="danger">
                  Delete their data
                </ButtonLink>
              </div>
            </Section>

            <Section title="Orders">
              {orders.length === 0 ? (
                <p className="text-[0.88rem] text-world-muted">No orders yet.</p>
              ) : (
                <ul>
                  {orders.slice(0, 8).map((o) => (
                    <li key={o.id} className="border-b border-(--admin-line) last:border-0">
                      <Link href={`/admin/orders/${o.id}`} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-house-ivory">
                        <span className="w-16 text-[0.84rem] tabular-nums text-world-muted">#{o.number}</span>
                        <span className="min-w-0 flex-1 truncate text-[0.86rem]">{date(o.createdAt)}</span>
                        <StatusBadge map={ORDER_STATUS} value={o.status} />
                        <span className="w-24 text-right text-[0.86rem] tabular-nums">{money(o.total)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          </div>
        </div>
      </PageBody>
    </>
  );
}
