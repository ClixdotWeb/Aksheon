import type { Metadata } from "next";
import Link from "next/link";
import { db, readJson } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/auth";
import { customerStats, duplicatePairs, ensureSegments, segmentMembers, toSeg, type CustomerStats } from "@/lib/admin/customers";
import { date, dateTime, money } from "@/lib/admin/format";
import { readList } from "@/lib/admin/list";
import { ruleWords, type Rule } from "@/lib/segments";
import { DataTable } from "@/components/admin/DataTable";
import { ActionButton, ActionForm, Input, Select, SubmitButton, Textarea } from "@/components/admin/forms";
import { CustomersIcon, StarIcon, SupportIcon } from "@/components/admin/icons";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { SegmentBuilder } from "@/components/admin/customers/SegmentBuilder";
import { TableToolbar } from "@/components/admin/TableToolbar";
import { Tabs } from "@/components/admin/Tabs";
import { Badge, ButtonLink, card, EmptyState, Thumb } from "@/components/admin/ui";
import { addToSegment, approveReviews, blockCustomers, createTicket, exportCustomers, hideReviews, messageCustomers, replyReview, replyTicket, tagCustomers, unblockCustomers, updateTicket } from "./actions";

export const instant = false;
export const metadata: Metadata = { title: "Customers" };

type SP = Awaited<PageProps<"/admin/customers">["searchParams"]>;
const TABS = [
  ["all", "All customers"],
  ["segments", "Segments"],
  ["reviews", "Reviews"],
  ["support", "Support"],
] as const;

export default async function CustomersPage({ searchParams }: PageProps<"/admin/customers">) {
  await requireAdmin("customers");
  const sp = await searchParams;
  const tab = TABS.find(([id]) => id === sp.tab)?.[0] ?? "all";
  const [pendingReviews, openTickets] = await Promise.all([db.review.count({ where: { status: "PENDING" } }), db.supportTicket.count({ where: { status: "OPEN" } })]);
  return (
    <>
      <PageHeader title="Customers" subtitle="Everyone who has bought from the house: what they love, how to reach them, and the groups to write to." />
      <PageBody className="flex flex-col gap-6">
        <Tabs current={tab} tabs={TABS.map(([id, label]) => ({ id, label, href: id === "all" ? "/admin/customers" : `/admin/customers?tab=${id}`, count: id === "reviews" ? pendingReviews : id === "support" ? openTickets : undefined }))} />
        {tab === "all" && <AllCustomers sp={sp} />}
        {tab === "segments" && <Segments sp={sp} />}
        {tab === "reviews" && <Reviews sp={sp} />}
        {tab === "support" && <Support sp={sp} />}
      </PageBody>
    </>
  );
}

// ── All customers ───────────────────────────────────────────────────────────

const SORTS = { spent: (c: CustomerStats) => c.spent, orders: (c: CustomerStats) => c.orders, lastOrder: (c: CustomerStats) => c.lastOrder?.getTime() ?? 0, name: (c: CustomerStats) => c.name.toLowerCase(), createdAt: (c: CustomerStats) => c.createdAt.getTime() };

async function AllCustomers({ sp }: { sp: SP }) {
  const s = readList(sp, ["spent", "orders", "lastOrder", "name", "createdAt"] as const, "spent");
  await ensureSegments();
  const [all, segments, dupes] = await Promise.all([customerStats(), db.segment.findMany({ orderBy: [{ builtIn: "desc" }, { name: "asc" }] }), duplicatePairs()]);
  let list = all;
  const seg = segments.find((x) => x.id === s.get("segment"));
  if (seg) {
    const ids = new Set((await segmentMembers(seg, all)).map((c) => c.id));
    list = list.filter((c) => ids.has(c.id));
  }
  if (s.q) {
    const q = s.q.toLowerCase();
    list = list.filter((c) => [c.name, c.email, c.phone ?? "", c.city ?? ""].some((x) => x.toLowerCase().includes(q)));
  }
  if (s.get("tag")) list = list.filter((c) => c.tags.includes(s.get("tag")!));
  if (s.get("city")) list = list.filter((c) => c.city === s.get("city"));
  if (s.get("consent")) list = list.filter((c) => c.consent === (s.get("consent") === "yes"));
  const key = SORTS[s.sort as keyof typeof SORTS] ?? SORTS.spent;
  list = [...list].sort((a, b) => {
    const x = key(a);
    const y = key(b);
    return (x < y ? -1 : x > y ? 1 : 0) * (s.dir === "asc" ? 1 : -1);
  });
  const page = list.slice(s.skip, s.skip + s.take);
  const tags = [...new Set(all.flatMap((c) => c.tags))].sort();
  const cities = [...new Set(all.map((c) => c.city).filter((x): x is string => Boolean(x)))].sort();
  const manual = segments.filter((x) => x.kind === "MANUAL");

  return (
    <div className="flex flex-col gap-4">
      {dupes.length > 0 && (
        <p className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-house-gold/40 bg-house-gold/[0.08] px-4 py-3 text-[0.88rem]">
          <span>
            {dupes.length} possible {dupes.length === 1 ? "duplicate account" : "duplicate accounts"}: {dupes[0].why.toLowerCase()}.
          </span>
          <Link href={`/admin/customers/merge?a=${dupes[0].a}&b=${dupes[0].b}`} className="font-medium text-house-gold-deep hover:underline">
            Compare and merge →
          </Link>
        </p>
      )}
      <TableToolbar
        search="Name, email, phone or city"
        filters={[
          { name: "segment", label: "Segment", options: segments.map((x) => [x.id, x.name] as const) },
          { name: "tag", label: "Tag", options: tags.map((t) => [t, t] as const) },
          { name: "city", label: "City", options: cities.map((t) => [t, t] as const) },
          { name: "consent", label: "Marketing", options: [["yes", "Agreed"], ["no", "Not agreed"]] },
        ]}
      />
      <DataTable
        caption="Customers"
        total={list.length}
        page={s.page}
        pageSize={s.pageSize}
        columns={[
          { key: "name", label: "Customer", sortable: true },
          { key: "phone", label: "Phone", from: "lg" },
          { key: "city", label: "City", from: "md" },
          { key: "spent", label: "Spent", sortable: true, align: "right" },
          { key: "orders", label: "Orders", sortable: true, align: "center", from: "sm" },
          { key: "lastOrder", label: "Last order", sortable: true, from: "md" },
          { key: "tags", label: "Tags", from: "xl" },
          { key: "consent", label: "Marketing", from: "lg" },
        ]}
        rows={page.map((c) => ({
          id: c.id,
          href: `/admin/customers/${c.id}`,
          cells: {
            name: (
              <span className="block max-w-[15rem]">
                <Link href={`/admin/customers/${c.id}`} className="block truncate font-medium hover:underline">
                  {c.name}
                </Link>
                <span className="block truncate text-[0.78rem] text-world-muted">{c.email}</span>
                {c.status === "BLOCKED" && <Badge tone="bad">Blocked</Badge>}
              </span>
            ),
            phone: <span className="text-world-muted">{c.phone ?? "—"}</span>,
            city: c.city ?? "—",
            spent: <span className="font-medium tabular-nums">{money(c.spent)}</span>,
            orders: c.orders,
            lastOrder: <span className="text-world-muted">{c.lastOrder ? date(c.lastOrder) : "—"}</span>,
            tags: (
              <span className="flex max-w-[12rem] flex-wrap gap-1">
                {c.tags.slice(0, 3).map((t) => (
                  <span key={t} className="rounded-md bg-house-gold/12 px-1.5 py-0.5 text-[0.72rem] text-house-gold-deep">
                    {t}
                  </span>
                ))}
                {c.tags.length > 3 && <span className="text-[0.72rem] text-world-muted">+{c.tags.length - 3}</span>}
              </span>
            ),
            consent: c.consent ? <Badge tone="good">Agreed</Badge> : <span className="text-[0.8rem] text-world-muted">No</span>,
          },
        }))}
        bulk={[
          { label: "Add tag", action: tagCustomers, input: { name: "tag", label: "Tag", placeholder: "e.g. VIP" } },
          ...(manual.length ? [{ label: "Add to segment", action: addToSegment, choose: { name: "segmentId", label: "Which segment", options: manual.map((x) => [x.id, x.name] as const) } }] : []),
          { label: "Send message", action: messageCustomers, variant: "primary" as const },
          { label: "Export", action: exportCustomers },
          { label: "Block", action: blockCustomers, variant: "danger" as const, confirm: { title: "Block these customers?", body: "They will not be able to order until unblocked.", label: "Block", danger: true } },
          { label: "Unblock", action: unblockCustomers },
        ]}
        empty={<EmptyState icon={<CustomersIcon />} title="No customers match" body="Try another search, or clear the filters." />}
      />
    </div>
  );
}

// ── Segments ────────────────────────────────────────────────────────────────

async function Segments({ sp }: { sp: SP }) {
  await ensureSegments();
  const [segments, all] = await Promise.all([db.segment.findMany({ orderBy: [{ builtIn: "desc" }, { createdAt: "asc" }] }), customerStats()]);
  const counts = await Promise.all(segments.map(async (x) => (await segmentMembers(x, all)).length));
  const openId = typeof sp.open === "string" ? sp.open : null;
  const open = openId === "new" ? null : segments.find((x) => x.id === openId) ?? segments[0] ?? null;
  const creating = openId === "new";
  const names = Object.fromEntries(all.map((c) => [c.id, c.name]));
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(17rem,22rem)_minmax(0,1fr)]">
      <nav aria-label="Segments" className={`${card} self-start overflow-hidden`}>
        <ul>
          {segments.map((x, i) => {
            const on = !creating && open?.id === x.id;
            return (
              <li key={x.id} className="border-b border-(--admin-line) last:border-0">
                <Link href={`/admin/customers?tab=segments&open=${x.id}`} className={`relative block px-4 py-3 transition-colors ${on ? "bg-house-gold/[0.09]" : "hover:bg-house-ivory"}`}>
                  {on && <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-house-gold-deep" />}
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-[0.9rem] font-medium">{x.name}</span>
                    <span className="font-display text-[1.2rem] tabular-nums">{counts[i]}</span>
                  </span>
                  <span className="block truncate text-[0.76rem] text-world-muted">{x.builtIn ? "Ready-made · " : x.kind === "MANUAL" ? "Chosen by hand · " : ""}{x.description ?? (x.kind === "RULES" ? readJson<Rule[]>(x.rules, []).map(ruleWords).join(", ") : "")}</span>
                </Link>
              </li>
            );
          })}
        </ul>
        <Link href="/admin/customers?tab=segments&open=new" className="flex min-h-11 items-center gap-2 border-t border-(--admin-line) px-4 text-[0.86rem] font-medium text-house-gold-deep hover:bg-house-ivory">
          + New segment
        </Link>
      </nav>
      <SegmentBuilder
        key={creating ? "new" : open?.id}
        segment={creating || !open ? null : { id: open.id, name: open.name, description: open.description, kind: open.kind, rules: readJson<Rule[]>(open.rules, []), members: readJson<string[]>(open.members, []).length, builtIn: open.builtIn }}
        customers={all.map(toSeg)}
        names={names}
        cities={[...new Set(all.map((c) => c.city).filter((x): x is string => Boolean(x)))].sort()}
        tags={[...new Set(all.flatMap((c) => c.tags))].sort()}
      />
    </div>
  );
}

// ── Reviews ─────────────────────────────────────────────────────────────────

async function Reviews({ sp }: { sp: SP }) {
  const s = readList(sp, ["createdAt"] as const, "createdAt");
  const status = s.get("status") ?? "PENDING";
  const where = { ...(status !== "ALL" && { status }), ...(s.get("rating") && { rating: Number(s.get("rating")) }), ...(s.get("product") && { productId: s.get("product") }), ...(s.get("photos") === "yes" && { NOT: { photos: "[]" } }) };
  const [reviews, products, counts] = await Promise.all([
    db.review.findMany({ where, orderBy: { createdAt: "desc" }, take: 60, include: { product: { select: { id: true, name: true, images: true } }, customer: { select: { id: true } } } }),
    db.product.findMany({ where: { reviews: { some: {} } }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.review.groupBy({ by: ["status"], _count: true }),
  ]);
  const n = (k: string) => counts.find((c) => c.status === k)?._count ?? 0;
  const view = (k: string) => `/admin/customers?tab=reviews&status=${k}`;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <nav aria-label="Show" className="flex gap-0.5 rounded-[10px] border border-(--admin-line) bg-house-white p-0.5">
          {[
            ["PENDING", "To moderate", n("PENDING")],
            ["APPROVED", "Shown", n("APPROVED")],
            ["HIDDEN", "Hidden", n("HIDDEN")],
            ["ALL", "All", counts.reduce((a, c) => a + c._count, 0)],
          ].map(([k, l, c]) => (
            <Link key={k} href={view(String(k))} aria-current={status === k ? "page" : undefined} className={`flex min-h-8 items-center gap-1.5 rounded-lg px-3 text-[0.8rem] font-medium ${status === k ? "bg-house-ink text-house-ivory" : "text-world-muted hover:text-world-text"}`}>
              {l} <span className="opacity-70">{c}</span>
            </Link>
          ))}
        </nav>
        <div className="flex-1">
          <TableToolbar
            search={false}
            filters={[
              { name: "rating", label: "Stars", options: [5, 4, 3, 2, 1].map((r) => [String(r), `${r} ★`] as const) },
              { name: "product", label: "Piece", options: products.map((p) => [p.id, p.name] as const) },
              { name: "photos", label: "Photos", options: [["yes", "With photos"]] },
            ]}
          />
        </div>
      </div>
      {reviews.length === 0 ? (
        <div className={card}>
          <EmptyState icon={<StarIcon />} title={status === "PENDING" ? "Nothing to moderate" : "No reviews here"} body="Reviews written on the shop wait here until approved." />
        </div>
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {reviews.map((r) => {
            const photos = readJson<string[]>(r.photos, []);
            return (
              <li key={r.id} className={`${card} flex flex-col p-5`}>
                <div className="flex items-start gap-3">
                  <Thumb src={readJson<{ src: string }[]>(r.product?.images ?? "[]", [])[0]?.src} size="size-12" />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2">
                      <span className="text-house-gold-deep" aria-label={`${r.rating} out of 5`}>
                        {"★".repeat(r.rating)}
                        <span className="text-world-text/15">{"★".repeat(5 - r.rating)}</span>
                      </span>
                      {r.status === "APPROVED" ? <Badge tone="good">Shown</Badge> : r.status === "HIDDEN" ? <Badge>Hidden</Badge> : <Badge tone="gold">To moderate</Badge>}
                    </p>
                    <p className="mt-0.5 truncate text-[0.8rem] text-world-muted">
                      {r.customer ? <Link href={`/admin/customers/${r.customer.id}`} className="hover:underline">{r.name}</Link> : r.name} · {r.product?.name ?? "A piece"} · {date(r.createdAt)}
                    </p>
                  </div>
                </div>
                {r.title && <p className="mt-3 font-medium">{r.title}</p>}
                <p className="mt-1 text-[0.9rem] leading-relaxed">{r.body}</p>
                {photos.length > 0 && (
                  <div className="mt-3 flex gap-2">
                    {photos.map((p) => (
                      <a key={p} href={p} target="_blank" rel="noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element -- a customer's photograph */}
                        <img src={p} alt={`Photograph by ${r.name}`} className="size-20 rounded-lg object-cover" />
                      </a>
                    ))}
                  </div>
                )}
                {r.reply && (
                  <p className="mt-3 rounded-[10px] bg-(--admin-canvas)/70 px-3 py-2 text-[0.84rem]">
                    <span className="text-[0.74rem] font-medium text-world-muted">The house replied: </span>
                    {r.reply}
                  </p>
                )}
                <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
                  {r.status !== "APPROVED" && (
                    <ActionButton action={approveReviews} values={{ id: r.id }} variant="primary">
                      Approve
                    </ActionButton>
                  )}
                  {r.status !== "HIDDEN" && (
                    <ActionButton action={hideReviews} values={{ id: r.id }}>
                      Hide
                    </ActionButton>
                  )}
                  <details className="w-full">
                    <summary className="cursor-pointer text-[0.82rem] font-medium text-house-gold-deep">{r.reply ? "Edit reply" : "Reply"}</summary>
                    <ActionForm action={replyReview} className="mt-2 flex flex-col gap-2">
                      <input type="hidden" name="id" value={r.id} />
                      <textarea name="reply" rows={2} defaultValue={r.reply ?? ""} placeholder={`Thank you, ${r.name.split(" ")[0]}…`} className="w-full rounded-[10px] border border-world-text/[0.14] bg-house-white px-3 py-2 text-[0.86rem] outline-none focus:border-house-gold-deep" />
                      <div>
                        <SubmitButton variant="outline" small>
                          Save reply
                        </SubmitButton>
                      </div>
                    </ActionForm>
                  </details>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// ── Support ─────────────────────────────────────────────────────────────────

const TICKET_STATUS = { OPEN: { label: "Open", tone: "gold" }, PENDING: { label: "Waiting for customer", tone: "neutral" }, RESOLVED: { label: "Resolved", tone: "good" }, CLOSED: { label: "Closed", tone: "ink" } } as const;

async function Support({ sp }: { sp: SP }) {
  const status = typeof sp.status === "string" ? sp.status : "ACTIVE";
  const [tickets, admins, customers, counts] = await Promise.all([
    db.supportTicket.findMany({ where: status === "ACTIVE" ? { status: { in: ["OPEN", "PENDING"] } } : status === "ALL" ? {} : { status }, orderBy: [{ updatedAt: "desc" }], include: { customer: { select: { id: true, name: true } }, messages: { orderBy: { createdAt: "asc" } } }, take: 100 }),
    db.adminUser.findMany({ where: { active: true }, select: { name: true }, orderBy: { name: "asc" } }),
    db.customer.findMany({ select: { id: true, name: true, email: true }, orderBy: { name: "asc" } }),
    db.supportTicket.groupBy({ by: ["status"], _count: true }),
  ]);
  const n = (k: string) => counts.find((c) => c.status === k)?._count ?? 0;
  const openId = typeof sp.open === "string" ? sp.open : null;
  const open = tickets.find((t) => t.id === openId) ?? (openId ? await db.supportTicket.findUnique({ where: { id: openId }, include: { customer: { select: { id: true, name: true } }, messages: { orderBy: { createdAt: "asc" } } } }) : null);
  const orders = open?.customerId ? await db.order.findMany({ where: { customerId: open.customerId }, select: { id: true, number: true }, orderBy: { createdAt: "desc" }, take: 20 }) : [];
  const link = (k: string) => `/admin/customers?tab=support&status=${k}`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <nav aria-label="Show" className="flex gap-0.5 rounded-[10px] border border-(--admin-line) bg-house-white p-0.5">
          {[
            ["ACTIVE", "Active", n("OPEN") + n("PENDING")],
            ["OPEN", "Open", n("OPEN")],
            ["PENDING", "Waiting", n("PENDING")],
            ["RESOLVED", "Resolved", n("RESOLVED")],
            ["ALL", "All", counts.reduce((a, c) => a + c._count, 0)],
          ].map(([k, l, c]) => (
            <Link key={k} href={link(String(k))} aria-current={status === k ? "page" : undefined} className={`flex min-h-8 items-center gap-1.5 rounded-lg px-3 text-[0.8rem] font-medium ${status === k ? "bg-house-ink text-house-ivory" : "text-world-muted hover:text-world-text"}`}>
              {l} <span className="opacity-70">{c}</span>
            </Link>
          ))}
        </nav>
        <ButtonLink href="/admin/customers?tab=support&open=new" variant="primary">
          + New ticket
        </ButtonLink>
      </div>

      <div className={`${card} grid overflow-hidden lg:min-h-[32rem] lg:grid-cols-[minmax(18rem,24rem)_minmax(0,1fr)]`}>
        <ul className="border-(--admin-line) lg:border-r">
          {tickets.length === 0 && <li className="px-4 py-10 text-center text-[0.86rem] text-world-muted">No tickets here.</li>}
          {tickets.map((t) => (
            <li key={t.id} className="border-b border-(--admin-line)">
              <Link href={`/admin/customers?tab=support&status=${status}&open=${t.id}`} className={`relative block px-4 py-3 transition-colors ${open?.id === t.id ? "bg-house-gold/[0.09]" : "hover:bg-house-ivory"}`}>
                {open?.id === t.id && <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-house-gold-deep" />}
                <span className="flex items-baseline justify-between gap-2 text-[0.74rem] text-world-muted">
                  <span className="tabular-nums">
                    #{t.number} · {t.channel}
                  </span>
                  <span>{date(t.updatedAt)}</span>
                </span>
                <span className="mt-0.5 block truncate text-[0.88rem] font-medium">{t.subject}</span>
                <span className="mt-1 flex items-center gap-2 text-[0.74rem]">
                  <Badge tone={TICKET_STATUS[t.status as keyof typeof TICKET_STATUS]?.tone ?? "neutral"}>{TICKET_STATUS[t.status as keyof typeof TICKET_STATUS]?.label ?? t.status}</Badge>
                  {t.priority === "HIGH" && <span className="font-medium text-house-oxblood">Urgent</span>}
                  <span className="truncate text-world-muted">{t.customer?.name ?? "No customer"} · {t.assignedTo ?? "Unassigned"}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <div className="min-w-0 p-5 md:p-6">
          {openId === "new" ? (
            <ActionForm action={createTicket} className="mx-auto flex max-w-2xl flex-col gap-4">
              <p className="font-display text-[1.5rem] font-light">New ticket</p>
              <Select label="Customer" name="customerId" placeholder="Not a customer yet" options={customers.map((c) => [c.id, `${c.name} · ${c.email}`] as const)} />
              <Input label="Subject" name="subject" placeholder="e.g. Blouse too tight at the shoulders" />
              <div className="grid gap-4 sm:grid-cols-3">
                <Select label="Came by" name="channel" options={[["WhatsApp", "WhatsApp"], ["Email", "Email"], ["Phone", "Phone"], ["Website", "Website"]]} />
                <Select label="Priority" name="priority" defaultValue="NORMAL" options={[["LOW", "Low"], ["NORMAL", "Normal"], ["HIGH", "Urgent"]]} />
                <Select label="Looked after by" name="assignedTo" options={admins.map((a) => [a.name, a.name] as const)} />
              </div>
              <Input label="Order number (if about one)" name="orderId" placeholder="Optional" />
              <Textarea label="What they said" name="body" rows={5} />
              <div>
                <SubmitButton>Open ticket</SubmitButton>
              </div>
            </ActionForm>
          ) : !open ? (
            <div className="flex h-full flex-col items-center justify-center py-16 text-center">
              <span className="flex size-14 items-center justify-center rounded-2xl bg-house-gold/12 text-[1.5rem] text-house-gold-deep">
                <SupportIcon />
              </span>
              <p className="mt-4 font-display text-[1.5rem] font-light">Choose a ticket</p>
              <p className="mt-1 text-[0.86rem] text-world-muted">{n("OPEN") ? `${n("OPEN")} open, waiting for the house.` : "Nothing is waiting."}</p>
            </div>
          ) : (
            <article className="mx-auto flex max-w-3xl flex-col gap-5">
              <header>
                <p className="text-[0.78rem] text-world-muted">
                  #{open.number} · {open.channel} · opened {dateTime(open.createdAt)}
                </p>
                <h2 className="font-display text-[1.6rem] font-light leading-tight">{open.subject}</h2>
                <p className="mt-1 text-[0.86rem]">
                  {open.customer ? <Link href={`/admin/customers/${open.customer.id}`} className="font-medium text-house-gold-deep hover:underline">{open.customer.name}</Link> : "No customer linked"}
                  {open.orderId && <span className="text-world-muted"> · order {open.orderId}</span>}
                </p>
              </header>
              <ActionForm action={updateTicket} className="grid gap-3 rounded-[12px] bg-(--admin-canvas)/50 p-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
                <input type="hidden" name="id" value={open.id} />
                <Select label="State" name="status" defaultValue={open.status} options={Object.entries(TICKET_STATUS).map(([k, v]) => [k, v.label] as const)} />
                <Select label="Priority" name="priority" defaultValue={open.priority} options={[["LOW", "Low"], ["NORMAL", "Normal"], ["HIGH", "Urgent"]]} />
                <Select label="Looked after by" name="assignedTo" defaultValue={open.assignedTo ?? ""} placeholder="Nobody" options={admins.map((a) => [a.name, a.name] as const)} />
                <SubmitButton variant="outline">Save</SubmitButton>
              </ActionForm>
              {orders.length > 0 && !open.orderId && <p className="text-[0.78rem] text-world-muted">Their orders: {orders.map((o) => <Link key={o.id} href={`/admin/orders/${o.id}`} className="mr-2 hover:underline">#{o.number}</Link>)}</p>}
              <ol className="flex flex-col gap-3">
                {open.messages.map((m) => (
                  <li key={m.id} className={`max-w-[85%] rounded-[12px] px-4 py-3 text-[0.9rem] ${m.sender === "STAFF" ? "self-end bg-house-ink text-house-ivory" : m.sender === "NOTE" ? "self-center w-full border border-dashed border-house-gold/50 bg-house-gold/[0.06]" : "self-start bg-(--admin-canvas)"}`}>
                    <p className="whitespace-pre-line leading-relaxed">{m.body}</p>
                    <p className={`mt-1 text-[0.7rem] ${m.sender === "STAFF" ? "text-house-ivory/60" : "text-world-muted"}`}>
                      {m.sender === "NOTE" ? `Note by ${m.by}` : m.sender === "STAFF" ? m.by ?? "The house" : open.customer?.name ?? "Customer"} · {dateTime(m.createdAt)}
                    </p>
                  </li>
                ))}
              </ol>
              <ActionForm action={replyTicket} reset className="flex flex-col gap-2">
                <input type="hidden" name="id" value={open.id} />
                <Textarea label="Write" name="body" rows={3} />
                <div className="flex flex-wrap gap-2">
                  <SubmitButton name="sender" value="STAFF">
                    Keep as our reply
                  </SubmitButton>
                  <SubmitButton name="sender" value="CUSTOMER" variant="outline">
                    Record their message
                  </SubmitButton>
                  <SubmitButton name="sender" value="NOTE" variant="ghost">
                    Internal note
                  </SubmitButton>
                </div>
                <p className="text-[0.76rem] text-world-muted">Send replies by WhatsApp or email from the customer&rsquo;s profile; keep them here so the team sees the whole story.</p>
              </ActionForm>
            </article>
          )}
        </div>
      </div>
    </div>
  );
}
