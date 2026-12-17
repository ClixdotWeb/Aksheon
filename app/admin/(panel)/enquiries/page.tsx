import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@/lib/generated/prisma/client";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/auth";
import { ENQUIRY_ABOUT, ENQUIRY_STATUS } from "@/lib/admin/constants";
import { ago, date, dateTime } from "@/lib/admin/format";
import { readList } from "@/lib/admin/list";
import { DataTable } from "@/components/admin/DataTable";
import { EnquiryReply } from "@/components/admin/EnquiryReply";
import { ActionButton, ActionForm, SubmitButton } from "@/components/admin/forms";
import { DownloadIcon, EnquiriesIcon } from "@/components/admin/icons";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { TableToolbar } from "@/components/admin/TableToolbar";
import { Tabs } from "@/components/admin/Tabs";
import { ButtonLink, card, EmptyState, eyebrow, StatusBadge } from "@/components/admin/ui";
import { Consultations } from "./consultations";
import { EventBookings } from "./events";
import { istDate } from "@/lib/event-booking";
import { upcomingSince } from "@/lib/consultation";
import { addEnquiryNote, removeSubscribers, replyToEnquiry, setEnquiryStatus } from "./actions";

export const instant = false;
export const metadata: Metadata = { title: "Enquiries" };

export default async function EnquiriesPage({ searchParams }: PageProps<"/admin/enquiries">) {
  await requireAdmin("enquiries");
  const sp = await searchParams;
  const tab = sp.tab === "subscribers" ? "subscribers" : sp.tab === "consultations" ? "consultations" : sp.tab === "events" ? "events" : "messages";
  // Opening a new message reads it (before anything is counted or listed).
  if (tab === "messages" && typeof sp.open === "string") await db.enquiry.updateMany({ where: { id: sp.open, status: "NEW" }, data: { status: "READ" } });
  const [fresh, subs, toConfirm, toAnswer] = await Promise.all([
    db.enquiry.count({ where: { status: "NEW" } }),
    db.subscriber.count({ where: { unsubscribed: false } }),
    db.consultation.count({ where: { status: "REQUESTED", startsAt: { gte: upcomingSince() } } }),
    db.eventBooking.count({ where: { status: { in: ["REQUESTED", "ACCEPTED"] }, eventDate: { gte: istDate(0) } } }),
  ]);
  return (
    <>
      <PageHeader title="Enquiries" subtitle="Appointment requests from the contact page, online style consultations, stylists and makeup artists booked for events, and the readers of the house's letters." />
      <PageBody className="flex flex-col gap-6">
        <Tabs
          current={tab}
          tabs={[
            { id: "messages", label: "Messages", href: "/admin/enquiries", count: fresh },
            { id: "consultations", label: "Consultations", href: "/admin/enquiries?tab=consultations", count: toConfirm },
            { id: "events", label: "Event bookings", href: "/admin/enquiries?tab=events", count: toAnswer },
            { id: "subscribers", label: `Newsletter (${subs})`, href: "/admin/enquiries?tab=subscribers" },
          ]}
        />
        {tab === "messages" ? <Messages sp={sp} /> : tab === "consultations" ? <Consultations sp={sp} /> : tab === "events" ? <EventBookings sp={sp} /> : <Subscribers sp={sp} />}
      </PageBody>
    </>
  );
}

type SP = Awaited<PageProps<"/admin/enquiries">["searchParams"]>;

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
const aboutLabel = (a: string) => ENQUIRY_ABOUT[a as keyof typeof ENQUIRY_ABOUT] ?? a;
const longDay = (d: string) => new Date(`${d}T12:00:00+05:30`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "long" });
const whatsapp = (phone: string) => {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}`;
};

/**
 * Messages, as an inbox: the list on the left (who, what about, a line of it, when; new ones marked),
 * the open message on the right, with the ways to answer it. On phones, one or the other.
 */
async function Messages({ sp }: { sp: SP }) {
  const s = readList(sp, ["createdAt"] as const, "createdAt");
  const view = s.get("status") ?? "";
  const where: Prisma.EnquiryWhereInput = {};
  if (view === "OPEN") where.status = { in: ["NEW", "READ"] };
  else if (view) where.status = view;
  if (s.get("about")) where.about = s.get("about");
  if (s.q) where.OR = [{ name: { contains: s.q } }, { email: { contains: s.q } }, { subject: { contains: s.q } }, { message: { contains: s.q } }, { city: { contains: s.q } }];
  const [total, rows, counts] = await Promise.all([
    db.enquiry.count({ where }),
    db.enquiry.findMany({ where, orderBy: { createdAt: s.dir }, skip: s.skip, take: s.take }),
    db.enquiry.groupBy({ by: ["status"], _count: true }),
  ]);
  const n = (st: string) => counts.find((c) => c.status === st)?._count ?? 0;
  const openId = s.get("open");
  const open = openId ? await db.enquiry.findUnique({ where: { id: openId } }) : null;
  const link = (change: Record<string, string | null>) => {
    const q = new URLSearchParams(s.params);
    for (const [k, v] of Object.entries(change)) {
      if (v === null) q.delete(k);
      else q.set(k, v);
    }
    const str = q.toString();
    return str ? `/admin/enquiries?${str}` : "/admin/enquiries";
  };
  const views = [
    { id: "", label: "All", count: counts.reduce((a, c) => a + c._count, 0) },
    { id: "NEW", label: "New", count: n("NEW") },
    { id: "OPEN", label: "To answer", count: n("NEW") + n("READ") },
    { id: "REPLIED", label: "Replied", count: n("REPLIED") },
    { id: "CLOSED", label: "Closed", count: n("CLOSED") },
  ];
  const pages = Math.max(1, Math.ceil(total / s.pageSize));
  const history = (open?.notes ?? "").split(/\n\n(?=— )/).filter((x) => x.trim());

  return (
    <div className="flex flex-col gap-4">
      <TableToolbar search="Name, email, city or words" filters={[{ name: "about", label: "About", options: Object.entries(ENQUIRY_ABOUT) }]}>
        <ButtonLink href="/admin/export/enquiries" small external>
          <DownloadIcon /> Export CSV
        </ButtonLink>
      </TableToolbar>

      <div className={`${card} grid overflow-hidden lg:h-[calc(100svh-15.5rem)] lg:min-h-[34rem] lg:grid-cols-[minmax(19rem,25rem)_minmax(0,1fr)]`}>
        {/* The list */}
        <section aria-label="Messages" className={`flex min-h-0 flex-col border-(--admin-line) lg:border-r ${open ? "max-lg:hidden" : ""}`}>
          <nav aria-label="Show" className="flex gap-1 overflow-x-auto border-b border-(--admin-line) px-3 py-2.5 [scrollbar-width:none]">
            {views.map((v) => {
              const on = view === v.id;
              return (
                <Link
                  key={v.id || "all"}
                  href={link({ status: v.id || null, page: null, open: null })}
                  scroll={false}
                  aria-current={on ? "page" : undefined}
                  className={`flex min-h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[0.8rem] font-medium transition-colors ${on ? "bg-house-ink text-house-ivory" : "text-world-muted hover:bg-world-text/[0.05] hover:text-world-text"}`}
                >
                  {v.label}
                  <span className={`tabular-nums ${on ? "text-house-ivory/70" : "text-world-muted/70"}`}>{v.count}</span>
                </Link>
              );
            })}
          </nav>
          {rows.length === 0 ? (
            <EmptyState compact icon={<EnquiriesIcon />} title="No messages here" body={s.q || s.get("about") || view ? "Try another view, or clear the search." : "Messages sent from the contact page arrive here."} />
          ) : (
            <ul className="min-h-0 flex-1 overflow-y-auto">
              {rows.map((e) => {
                const on = open?.id === e.id;
                const fresh = e.status === "NEW";
                return (
                  <li key={e.id} className="border-b border-(--admin-line) last:border-0">
                    <Link
                      href={link({ open: e.id })}
                      scroll={false}
                      aria-current={on ? "true" : undefined}
                      className={`relative flex gap-3 px-4 py-3.5 transition-colors ${on ? "bg-house-gold/[0.09]" : "hover:bg-house-ivory"}`}
                    >
                      {on && <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-house-gold-deep" />}
                      <span aria-hidden className={`flex size-9 shrink-0 items-center justify-center rounded-full text-[0.74rem] font-medium ${fresh ? "bg-house-ink text-house-ivory" : "bg-world-text/[0.07] text-world-muted"}`}>
                        {initials(e.name)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline gap-2">
                          <span className={`min-w-0 flex-1 truncate text-[0.9rem] ${fresh ? "font-semibold text-world-text" : "text-world-text"}`}>{e.name}</span>
                          <span className={`shrink-0 text-[0.72rem] ${fresh ? "font-medium text-house-gold-deep" : "text-world-muted"}`}>{ago(e.createdAt)}</span>
                        </span>
                        <span className={`mt-0.5 block truncate text-[0.84rem] ${fresh ? "font-medium text-world-text" : "text-world-text/85"}`}>{e.subject}</span>
                        <span className="mt-0.5 block truncate text-[0.8rem] text-world-muted">{e.message}</span>
                        <span className="mt-2 flex items-center gap-2">
                          <span className="rounded-md bg-world-text/[0.05] px-1.5 py-0.5 text-[0.7rem] text-world-muted">{aboutLabel(e.about)}</span>
                          {fresh && <span className="flex items-center gap-1 text-[0.7rem] font-medium text-house-gold-deep"><span className="size-1.5 rounded-full bg-current" />New</span>}
                          {e.status === "REPLIED" && <span className="text-[0.7rem] text-house-moss">Replied</span>}
                          {e.status === "CLOSED" && <span className="text-[0.7rem] text-world-muted">Closed</span>}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          {total > s.pageSize && (
            <nav aria-label="Pages" className="flex items-center justify-between border-t border-(--admin-line) px-4 py-2.5 text-[0.78rem] text-world-muted">
              <span>
                {(s.page - 1) * s.pageSize + 1}–{Math.min(s.page * s.pageSize, total)} of {total}
              </span>
              <span className="flex gap-1">
                {s.page > 1 ? <ButtonLink href={link({ page: String(s.page - 1) })} small variant="ghost">Newer</ButtonLink> : null}
                {s.page < pages ? <ButtonLink href={link({ page: String(s.page + 1) })} small variant="ghost">Older</ButtonLink> : null}
              </span>
            </nav>
          )}
        </section>

        {/* The open message */}
        <section aria-label="Message" className={`min-h-0 overflow-y-auto ${open ? "" : "max-lg:hidden"}`}>
          {!open ? (
            <div className="flex h-full flex-col items-center justify-center px-8 py-16 text-center">
              <span className="flex size-14 items-center justify-center rounded-2xl bg-house-gold/12 text-[1.5rem] text-house-gold-deep">
                <EnquiriesIcon />
              </span>
              <p className="mt-4 font-display text-[1.5rem] font-light">Choose a message to read</p>
              <p className="mt-1 max-w-xs text-[0.86rem] text-world-muted">{n("NEW") ? `${n("NEW")} new ${n("NEW") === 1 ? "message is" : "messages are"} waiting.` : "You are all caught up."}</p>
            </div>
          ) : (
            <article key={open.id} className="mx-auto flex max-w-[46rem] flex-col gap-7 px-5 py-6 md:px-8 md:py-7">
              <Link href={link({ open: null })} scroll={false} className="inline-flex items-center gap-1 text-[0.8rem] font-medium text-world-muted hover:text-world-text lg:hidden">
                ‹ All messages
              </Link>

              {/* Who, and how to reach them */}
              <header className="flex flex-wrap items-start gap-4">
                <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-house-gold-light to-house-gold text-[0.95rem] font-medium text-house-black">
                  {initials(open.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-[1.6rem] font-light leading-tight">{open.subject}</h2>
                  <p className="mt-1 text-[0.86rem] text-world-muted">
                    <span className="font-medium text-world-text">{open.name}</span> · {dateTime(open.createdAt)}
                  </p>
                </div>
                <StatusBadge map={ENQUIRY_STATUS} value={open.status} />
              </header>

              <div className="flex flex-wrap gap-2">
                <ButtonLink href={`mailto:${open.email}?subject=${encodeURIComponent(`Re: ${open.subject}`)}`} external small>
                  <EnquiriesIcon /> {open.email}
                </ButtonLink>
                {open.phone && (
                  <>
                    <ButtonLink href={`tel:${open.phone.replace(/\s/g, "")}`} external small>
                      Call {open.phone}
                    </ButtonLink>
                    <ButtonLink href={whatsapp(open.phone)} external small>
                      WhatsApp
                    </ButtonLink>
                  </>
                )}
              </div>

              {/* The request, in three facts */}
              <dl className="grid grid-cols-3 divide-x divide-(--admin-line) rounded-[12px] border border-(--admin-line) bg-(--admin-canvas)/45">
                {[
                  ["About", aboutLabel(open.about)],
                  ["City", open.city || "—"],
                  ["Would like", open.preferredDate ? longDay(open.preferredDate) : "Any day"],
                ].map(([k, v]) => (
                  <div key={k} className="min-w-0 px-4 py-3">
                    <dt className="text-[0.72rem] text-world-muted">{k}</dt>
                    <dd className="mt-0.5 text-[0.9rem] font-medium text-world-text sm:truncate">{v}</dd>
                  </div>
                ))}
              </dl>

              {/* Their words */}
              <div>
                <p className={`${eyebrow} mb-2`}>Message</p>
                <p className="whitespace-pre-line text-[0.98rem] leading-[1.75] text-world-text">{open.message}</p>
              </div>

              {/* Answer */}
              <div className="rounded-[14px] border border-(--admin-line) bg-(--admin-canvas)/35 p-4 md:p-5">
                <p className="mb-3 text-[0.92rem] font-medium">Reply to {open.name.split(" ")[0]}</p>
                <EnquiryReply id={open.id} name={open.name} about={open.about} preferredDate={open.preferredDate} action={replyToEnquiry} />
              </div>

              {/* What the team has said and noted */}
              {history.length > 0 && (
                <div>
                  <p className={`${eyebrow} mb-3`}>Replies & notes</p>
                  <ol className="relative flex flex-col gap-4 border-l border-(--admin-line) pl-5">
                    {history.map((h, i) => {
                      const [head, ...body] = h.replace(/^— /, "").split("\n");
                      return (
                        <li key={i} className="relative">
                          <span aria-hidden className={`absolute -left-[1.42rem] top-1.5 size-2 rotate-45 ${head.startsWith("Replied") ? "bg-house-moss" : "bg-house-gold"}`} />
                          <p className="text-[0.76rem] text-world-muted">{head.replace(/:$/, "")}</p>
                          <p className="mt-1 whitespace-pre-line text-[0.88rem] leading-relaxed">{body.join("\n")}</p>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              )}

              {/* Note, and where it stands */}
              <div className="flex flex-col gap-4 border-t border-(--admin-line) pt-6 sm:flex-row sm:items-start sm:justify-between">
                <ActionForm action={addEnquiryNote} reset className="flex flex-1 gap-2">
                  <input type="hidden" name="id" value={open.id} />
                  <label htmlFor="enquiry-note" className="sr-only">
                    A note for the team
                  </label>
                  <input id="enquiry-note" name="note" placeholder="A note for the team (only you see it)" className="min-h-[2.375rem] min-w-0 flex-1 rounded-[10px] border border-world-text/[0.14] bg-house-white px-3.5 text-[0.88rem] text-world-text outline-none transition-colors placeholder:text-world-muted/60 hover:border-world-text/25 focus:border-house-gold-deep" />
                  <SubmitButton variant="outline">Add note</SubmitButton>
                </ActionForm>
                <div className="flex shrink-0 gap-2">
                  {open.status !== "REPLIED" && (
                    <ActionButton action={setEnquiryStatus} values={{ id: open.id, status: "REPLIED" }} small={false}>
                      Mark replied
                    </ActionButton>
                  )}
                  {open.status !== "CLOSED" ? (
                    <ActionButton action={setEnquiryStatus} values={{ id: open.id, status: "CLOSED" }} small={false} variant="ghost">
                      Close
                    </ActionButton>
                  ) : (
                    <ActionButton action={setEnquiryStatus} values={{ id: open.id, status: "READ" }} small={false} variant="ghost">
                      Reopen
                    </ActionButton>
                  )}
                </div>
              </div>
            </article>
          )}
        </section>
      </div>
    </div>
  );
}

async function Subscribers({ sp }: { sp: SP }) {
  const s = readList(sp, ["createdAt", "email"] as const, "createdAt");
  const where: Prisma.SubscriberWhereInput = { unsubscribed: false };
  if (s.get("source")) where.source = s.get("source");
  if (s.q) where.email = { contains: s.q.toLowerCase() };
  const [total, rows, sources] = await Promise.all([db.subscriber.count({ where }), db.subscriber.findMany({ where, orderBy: { [s.sort]: s.dir }, skip: s.skip, take: s.take }), db.subscriber.groupBy({ by: ["source"], _count: true })]);
  return (
    <div>
      <TableToolbar search="Email" filters={[{ name: "source", label: "Joined from", options: sources.map((x) => [x.source ?? "", x.source ?? "Unknown"] as const).filter(([v]) => v) }]}>
        <ButtonLink href="/admin/export/subscribers" small external>
          <DownloadIcon /> Export CSV
        </ButtonLink>
      </TableToolbar>
      <DataTable
        caption="Newsletter subscribers"
        total={total}
        page={s.page}
        pageSize={s.pageSize}
        columns={[
          { key: "email", label: "Email", sortable: true },
          { key: "source", label: "Joined from", from: "sm" },
          { key: "createdAt", label: "Joined", sortable: true },
        ]}
        rows={rows.map((x) => ({ id: x.id, cells: { email: x.email, source: <span className="text-world-muted">{x.source ?? "—"}</span>, createdAt: <span className="text-world-muted">{date(x.createdAt)}</span> } }))}
        bulk={[{ label: "Unsubscribe", action: removeSubscribers, variant: "danger", confirm: { title: "Unsubscribe these readers?", body: "They will no longer receive the house's letters.", label: "Unsubscribe", danger: true } }]}
        empty={<EmptyState icon={<EnquiriesIcon />} title="No subscribers yet" body="Readers who join the house from the footer appear here." />}
      />
    </div>
  );
}
