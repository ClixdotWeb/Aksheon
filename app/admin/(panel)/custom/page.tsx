import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@/lib/generated/prisma/client";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/auth";
import { CUSTOM_STAGES, EARLY_STATUS } from "@/lib/admin/constants";
import { fittingLine, readCustom } from "@/lib/admin/custom";
import { date, dateTime, isoDay, orderNo } from "@/lib/admin/format";
import { readList } from "@/lib/admin/list";
import { DataTable } from "@/components/admin/DataTable";
import { CustomIcon, DownloadIcon } from "@/components/admin/icons";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { TableToolbar } from "@/components/admin/TableToolbar";
import { Tabs } from "@/components/admin/Tabs";
import { Badge, ButtonLink, EmptyState, StatCard, StatusBadge, Thumb } from "@/components/admin/ui";
import { EarlyAnswer } from "@/components/admin/EarlyAnswer";
import { answerEarly } from "./actions";

export const instant = false;
export const metadata: Metadata = { title: "Custom orders" };

const LIVE = { order: { status: { notIn: ["CANCELLED", "REFUNDED"] } } };

export default async function CustomOrders({ searchParams }: PageProps<"/admin/custom">) {
  await requireAdmin("custom");
  const sp = await searchParams;
  const tab = sp.tab === "fittings" ? "fittings" : sp.tab === "early" ? "early" : "pieces";
  const [waiting, inWork, fittingsAll, early] = await Promise.all([
    db.orderItem.count({ where: { custom: { not: null }, stage: "RECEIVED", ...LIVE } }),
    db.orderItem.count({ where: { custom: { not: null }, stage: { notIn: ["RECEIVED", "DISPATCHED"] }, ...LIVE } }),
    db.orderItem.findMany({ where: { custom: { contains: '"by":"atelier"' }, stage: { not: "DISPATCHED" }, ...LIVE }, select: { custom: true } }),
    db.earlyOrderRequest.count({ where: { status: "REQUESTED" } }),
  ]);
  const today = isoDay(new Date());
  const upcoming = fittingsAll.filter((f) => (readCustom(f.custom).fitting?.day ?? "") >= today).length;

  return (
    <>
      <PageHeader title="Custom orders" subtitle="Every piece made to measure: its measures, its fitting, and where the atelier is with it." />
      <PageBody className="flex flex-col gap-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="To begin" value={waiting} note="Measures received" href="/admin/custom?stage=RECEIVED" tone={waiting ? "gold" : undefined} />
          <StatCard label="In the atelier" value={inWork} note="Being designed, embroidered or stitched" href="/admin/custom?stage=WORK" />
          <StatCard label="Fittings ahead" value={upcoming} note="Asked for, by video or in person" href="/admin/custom?tab=fittings" />
          <StatCard label="Early requests" value={early} note="Waiting for an answer" href="/admin/custom?tab=early" tone={early ? "gold" : undefined} />
        </div>
        <Tabs
          current={tab}
          tabs={[
            { id: "pieces", label: "Made to measure", href: "/admin/custom", count: waiting },
            { id: "fittings", label: "Fittings", href: "/admin/custom?tab=fittings", count: upcoming },
            { id: "early", label: "Early orders", href: "/admin/custom?tab=early", count: early },
          ]}
        />
        {tab === "pieces" ? <Pieces sp={sp} /> : tab === "fittings" ? <Fittings sp={sp} today={today} /> : <Early sp={sp} />}
      </PageBody>
    </>
  );
}

type SP = Awaited<PageProps<"/admin/custom">["searchParams"]>;

async function Pieces({ sp }: { sp: SP }) {
  const s = readList(sp, ["createdAt", "stageAt"] as const, "createdAt");
  const where: Prisma.OrderItemWhereInput = { custom: { not: null } };
  const stage = s.get("stage");
  if (stage === "WORK") where.stage = { notIn: ["RECEIVED", "DISPATCHED"] };
  else if (stage) where.stage = stage;
  if (s.get("by") === "self") where.custom = { contains: '"by":"self"' };
  if (s.get("by") === "atelier") where.custom = { contains: '"by":"atelier"' };
  if (s.get("show") !== "all") where.order = { status: { notIn: ["CANCELLED", "REFUNDED"] } };
  if (s.q) {
    const n = Number(s.q.replace(/^#/, ""));
    where.OR = [{ name: { contains: s.q } }, { order: { name: { contains: s.q } } }, ...(Number.isInteger(n) && n > 0 ? [{ order: { number: n } }] : [])];
  }
  const orderBy: Prisma.OrderItemOrderByWithRelationInput = s.sort === "stageAt" ? { stageAt: s.dir } : { order: { createdAt: s.dir } };
  const [total, rows] = await Promise.all([db.orderItem.count({ where }), db.orderItem.findMany({ where, orderBy, skip: s.skip, take: s.take, include: { order: { select: { id: true, number: true, name: true, createdAt: true, status: true, paymentStatus: true } } } })]);

  return (
    <div>
      <TableToolbar
        search="Piece, customer or order #"
        filters={[
          { name: "stage", label: "Stage", options: [["WORK", "In the atelier"], ...Object.entries(CUSTOM_STAGES).map(([k, v]) => [k, v.label] as const)] },
          { name: "by", label: "Measured", options: [["self", "By the customer"], ["atelier", "At a fitting"]] },
          { name: "show", label: "Orders", options: [["all", "Including cancelled"]] },
        ]}
      >
        <ButtonLink href="/admin/export/custom" small external>
          <DownloadIcon /> Export CSV
        </ButtonLink>
      </TableToolbar>
      <DataTable
        caption="Made-to-measure pieces"
        total={total}
        page={s.page}
        pageSize={s.pageSize}
        columns={[
          { key: "piece", label: "Piece" },
          { key: "order", label: "Order", from: "sm" },
          { key: "customer", label: "For", from: "md" },
          { key: "measures", label: "Measures", from: "lg" },
          { key: "stage", label: "Stage" },
          { key: "createdAt", label: "Ordered", sortable: true, from: "md" },
        ]}
        rows={rows.map((it) => {
          const c = readCustom(it.custom);
          return {
            id: it.id,
            href: `/admin/custom/${it.id}`,
            cells: {
              piece: (
                <span className="flex items-center gap-3">
                  <Thumb src={it.image} />
                  <span className="min-w-0">
                    <Link href={`/admin/custom/${it.id}`} className="block max-w-[15rem] truncate hover:underline">
                      {it.name}
                    </Link>
                    <span className="text-[0.78rem] text-world-muted">× {it.qty}</span>
                  </span>
                </span>
              ),
              order: (
                <span>
                  <span className="tabular-nums">{orderNo(it.order.number)}</span>
                  {it.order.paymentStatus !== "PAID" && <span className="block"><Badge>Not yet paid</Badge></span>}
                </span>
              ),
              customer: it.order.name,
              measures: c.by === "atelier" ? <span className="text-world-muted">{c.fitting ? fittingLine(c.fitting) : "At a fitting"}{c.fitting?.confirmed ? " ✓" : ""}</span> : <span className="text-world-muted">Their own · {c.fit ?? "Regular"} fit</span>,
              stage: it.order.status === "CANCELLED" || it.order.status === "REFUNDED" ? <Badge tone="bad">Order {it.order.status.toLowerCase()}</Badge> : <StatusBadge map={CUSTOM_STAGES} value={it.stage ?? "RECEIVED"} />,
              createdAt: <span className="text-world-muted">{date(it.order.createdAt)}</span>,
            },
          };
        })}
        empty={<EmptyState icon={<CustomIcon />} title="No made-to-measure pieces" body="When a client chooses Custom size and orders, the piece and their measures arrive here for the atelier." />}
      />
    </div>
  );
}

async function Fittings({ sp, today }: { sp: SP; today: string }) {
  const past = sp.when === "past";
  const items = await db.orderItem.findMany({ where: { custom: { contains: '"by":"atelier"' }, ...LIVE }, include: { order: { select: { number: true, name: true, phone: true, email: true } } } });
  const list = items
    .map((it) => ({ it, f: readCustom(it.custom).fitting }))
    .filter((x): x is { it: (typeof items)[number]; f: NonNullable<typeof x.f> } => Boolean(x.f) && (past ? x.f!.day < today : x.f!.day >= today))
    .sort((a, b) => (past ? b.f.day.localeCompare(a.f.day) : a.f.day.localeCompare(b.f.day)));
  return (
    <div>
      <TableToolbar search={false} filters={[{ name: "when", label: "When", options: [["past", "Past fittings"]] }]} />
      <DataTable
        caption="Fittings"
        total={list.length}
        page={1}
        pageSize={Math.max(list.length, 10)}
        columns={[
          { key: "when", label: "When" },
          { key: "how", label: "How" },
          { key: "who", label: "Who" },
          { key: "piece", label: "For", from: "md" },
          { key: "state", label: "" },
        ]}
        rows={list.map(({ it, f }) => ({
          id: it.id,
          href: `/admin/custom/${it.id}`,
          cells: {
            when: (
              <span>
                {new Date(`${f.day}T12:00:00+05:30`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}
                <span className="block text-[0.78rem] text-world-muted">{f.time}</span>
              </span>
            ),
            how: f.mode === "video" ? "By video" : `In person, ${f.city}`,
            who: (
              <span>
                {it.order.name}
                <span className="block text-[0.78rem] text-world-muted">{it.order.phone ?? it.order.email}</span>
              </span>
            ),
            piece: (
              <span>
                {it.name} <span className="text-world-muted">· {orderNo(it.order.number)}</span>
              </span>
            ),
            state: f.confirmed ? <Badge tone="good">Confirmed</Badge> : <Badge tone="gold">To confirm</Badge>,
          },
        }))}
        empty={<EmptyState icon={<CustomIcon />} title={past ? "No past fittings" : "No fittings ahead"} body="When a client asks the atelier to measure them, the fitting they asked for appears here." />}
      />
    </div>
  );
}

async function Early({ sp }: { sp: SP }) {
  const s = readList(sp, ["createdAt", "neededBy"] as const, "createdAt");
  const where: Prisma.EarlyOrderRequestWhereInput = {};
  if (s.get("status")) where.status = s.get("status");
  if (s.q) where.OR = [{ name: { contains: s.q } }, { product: { contains: s.q } }, { email: { contains: s.q } }];
  const [total, rows] = await Promise.all([db.earlyOrderRequest.count({ where }), db.earlyOrderRequest.findMany({ where, orderBy: [{ status: "desc" }, { [s.sort]: s.dir }], skip: s.skip, take: s.take })]);
  return (
    <div>
      <TableToolbar search="Name, piece or email" filters={[{ name: "status", label: "Status", options: Object.entries(EARLY_STATUS).map(([k, v]) => [k, v.label] as const) }]} />
      <DataTable
        caption="Early order requests"
        total={total}
        page={s.page}
        pageSize={s.pageSize}
        columns={[
          { key: "who", label: "Who" },
          { key: "piece", label: "Wants" },
          { key: "by", label: "Needed by", sortable: true },
          { key: "status", label: "Answer" },
        ]}
        rows={rows.map((r) => ({
          id: r.id,
          cells: {
            who: (
              <span className="block max-w-[14rem] whitespace-normal">
                {r.name}
                <span className="block text-[0.78rem] text-world-muted">
                  <a href={`mailto:${r.email}`} className="hover:underline">{r.email}</a> · {r.phone}
                </span>
                <span className="block text-[0.74rem] text-world-muted">Asked {dateTime(r.createdAt)}</span>
              </span>
            ),
            piece: (
              <span className="block max-w-[16rem] whitespace-normal">
                {r.product}
                <span className="block text-[0.78rem] text-world-muted">
                  {r.size} · × {r.qty}
                  {r.note ? ` · “${r.note}”` : ""}
                </span>
              </span>
            ),
            by: new Date(`${r.neededBy}T12:00:00+05:30`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }),
            status:
              r.status === "REQUESTED" ? (
                <EarlyAnswer id={r.id} name={r.name} action={answerEarly} />
              ) : (
                <span className="block max-w-[16rem] whitespace-normal">
                  <StatusBadge map={EARLY_STATUS} value={r.status} />
                  {r.reply && <span className="mt-1 block text-[0.78rem] text-world-muted">{r.reply}</span>}
                </span>
              ),
          },
        }))}
        empty={<EmptyState icon={<CustomIcon />} title="No early order requests" body="When a client asks for a made-to-order piece sooner, their request waits here for the atelier's answer." />}
      />
      <p className="mt-3 text-[0.82rem] text-world-muted">Whether a piece takes early requests, and how soon it can be made, is set on the product (Products → the piece → Making).</p>
    </div>
  );
}
