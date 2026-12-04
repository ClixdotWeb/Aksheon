import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@/lib/generated/prisma/client";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/auth";
import { ENQUIRY_ABOUT, ENQUIRY_STATUS } from "@/lib/admin/constants";
import { date, dateTime } from "@/lib/admin/format";
import { readList } from "@/lib/admin/list";
import { DataTable } from "@/components/admin/DataTable";
import { EnquiryReply } from "@/components/admin/EnquiryReply";
import { ActionForm, Select, SubmitButton, Textarea } from "@/components/admin/forms";
import { DownloadIcon, EnquiriesIcon } from "@/components/admin/icons";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { TableToolbar } from "@/components/admin/TableToolbar";
import { Tabs } from "@/components/admin/Tabs";
import { Badge, ButtonLink, Card, Detail, EmptyState, StatusBadge } from "@/components/admin/ui";
import { markClosed, markRead, markReplied, removeSubscribers, replyToEnquiry, updateEnquiry } from "./actions";

export const instant = false;
export const metadata: Metadata = { title: "Enquiries" };

export default async function EnquiriesPage({ searchParams }: PageProps<"/admin/enquiries">) {
  await requireAdmin("enquiries");
  const sp = await searchParams;
  const tab = sp.tab === "subscribers" ? "subscribers" : "messages";
  const [fresh, subs] = await Promise.all([db.enquiry.count({ where: { status: "NEW" } }), db.subscriber.count({ where: { unsubscribed: false } })]);
  return (
    <>
      <PageHeader title="Enquiries" subtitle="Appointment requests from the contact page (custom fit, styling, makeup…), and the readers of the house's letters." />
      <PageBody className="flex flex-col gap-6">
        <Tabs
          current={tab}
          tabs={[
            { id: "messages", label: "Messages", href: "/admin/enquiries", count: fresh },
            { id: "subscribers", label: `Newsletter (${subs})`, href: "/admin/enquiries?tab=subscribers" },
          ]}
        />
        {tab === "messages" ? <Messages sp={sp} /> : <Subscribers sp={sp} />}
      </PageBody>
    </>
  );
}

async function Messages({ sp }: { sp: Awaited<PageProps<"/admin/enquiries">["searchParams"]> }) {
  const s = readList(sp, ["createdAt"] as const, "createdAt");
  const where: Prisma.EnquiryWhereInput = {};
  if (s.get("status")) where.status = s.get("status");
  if (s.get("about")) where.about = s.get("about");
  if (s.q) where.OR = [{ name: { contains: s.q } }, { email: { contains: s.q } }, { subject: { contains: s.q } }, { message: { contains: s.q } }, { city: { contains: s.q } }];
  const [total, rows] = await Promise.all([db.enquiry.count({ where }), db.enquiry.findMany({ where, orderBy: { createdAt: s.dir }, skip: s.skip, take: s.take })]);
  const openId = s.get("open");
  let open = openId ? await db.enquiry.findUnique({ where: { id: openId } }) : null;
  // Opening a new message reads it.
  if (open?.status === "NEW") open = await db.enquiry.update({ where: { id: open.id }, data: { status: "READ" } });
  const href = (id: string) => {
    const q = new URLSearchParams(s.params);
    q.set("open", id);
    return `/admin/enquiries?${q}`;
  };

  return (
    <div className={`grid gap-6 ${open ? "xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]" : ""}`}>
      <div className="min-w-0">
        <TableToolbar
          search="Name, email, city or words"
          filters={[
            { name: "about", label: "About", options: Object.entries(ENQUIRY_ABOUT) },
            { name: "status", label: "Status", options: Object.entries(ENQUIRY_STATUS).map(([k, v]) => [k, v.label] as const) },
          ]}
        >
          <ButtonLink href="/admin/export/enquiries" small external>
            <DownloadIcon /> Export CSV
          </ButtonLink>
        </TableToolbar>
        <DataTable
          caption="Enquiries"
          total={total}
          page={s.page}
          pageSize={s.pageSize}
          columns={[
            { key: "from", label: "From" },
            { key: "about", label: "About", from: "sm" },
            { key: "subject", label: "Subject" },
            { key: "status", label: "Status", from: "sm" },
            { key: "createdAt", label: "Received", sortable: true, from: "md" },
          ]}
          rows={rows.map((e) => ({
            id: e.id,
            href: href(e.id),
            cells: {
              from: (
                <span className={`block max-w-[12rem] ${e.status === "NEW" ? "font-medium" : ""}`}>
                  <span className="block truncate">{e.name}</span>
                  <span className="block truncate text-[0.78rem] font-normal text-world-muted">{e.email}</span>
                </span>
              ),
              subject: (
                <Link href={href(e.id)} scroll={false} className={`block max-w-[18rem] truncate hover:underline ${e.status === "NEW" ? "font-medium" : ""} ${open?.id === e.id ? "underline" : ""}`}>
                  {e.subject}
                  <span className="block truncate text-[0.8rem] font-normal text-world-muted">{e.message}</span>
                </Link>
              ),
              about: <Badge tone={e.about === "custom-fit" ? "gold" : "neutral"}>{ENQUIRY_ABOUT[e.about as keyof typeof ENQUIRY_ABOUT] ?? e.about}</Badge>,
              status: <StatusBadge map={ENQUIRY_STATUS} value={e.status} />,
              createdAt: <span className="text-world-muted">{date(e.createdAt)}</span>,
            },
          }))}
          bulk={[
            { label: "Mark read", action: markRead },
            { label: "Mark replied", action: markReplied },
            { label: "Close", action: markClosed },
          ]}
          empty={<EmptyState icon={<EnquiriesIcon />} title="No messages" body="Messages sent from the contact page arrive here." />}
        />
      </div>
      {open && (
        <Card key={open.id} title={open.subject} action={<Link href="/admin/enquiries" scroll={false} className="text-[0.84rem] text-world-muted hover:text-world-text">Close</Link>} className="self-start xl:sticky xl:top-24">
          <dl>
            <Detail label="From">{open.name}</Detail>
            <Detail label="Email">
              <a href={`mailto:${open.email}`} className="hover:underline">
                {open.email}
              </a>
            </Detail>
            <Detail label="Phone">{open.phone}</Detail>
            <Detail label="About">{ENQUIRY_ABOUT[open.about as keyof typeof ENQUIRY_ABOUT] ?? open.about}</Detail>
            <Detail label="City">{open.city}</Detail>
            <Detail label="Would like">{open.preferredDate ? new Date(`${open.preferredDate}T12:00:00+05:30`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" }) : null}</Detail>
            <Detail label="Received">{dateTime(open.createdAt)}</Detail>
          </dl>
          <p className="mt-4 whitespace-pre-line rounded-xl bg-world-text/[0.03] p-4 text-[0.94rem] leading-relaxed">{open.message}</p>
          <div className="mt-6">
            <EnquiryReply id={open.id} name={open.name} action={replyToEnquiry} />
          </div>
          <ActionForm action={updateEnquiry} className="mt-6 flex flex-col gap-4 border-t border-world-text/8 pt-6">
            <input type="hidden" name="id" value={open.id} />
            <Select label="Status" name="status" defaultValue={open.status === "NEW" ? "READ" : open.status} options={Object.entries(ENQUIRY_STATUS).map(([k, v]) => [k, v.label] as const)} />
            <Textarea label="Notes (the team only)" name="notes" rows={5} defaultValue={open.notes ?? ""} />
            <div>
              <SubmitButton variant="outline">Save</SubmitButton>
            </div>
          </ActionForm>
        </Card>
      )}
    </div>
  );
}

async function Subscribers({ sp }: { sp: Awaited<PageProps<"/admin/enquiries">["searchParams"]> }) {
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
