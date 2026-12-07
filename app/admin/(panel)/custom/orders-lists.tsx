// The Custom orders tab's lists: every custom piece as a table, the fittings, the early order requests.
import Link from "next/link";
import type { Prisma } from "@/lib/generated/prisma/client";
import { db } from "@/lib/db";
import { CUSTOM_STAGES, EARLY_STATUS } from "@/lib/admin/constants";
import { fittingLine, readCustom, readOptions, ATELIER_PIECE } from "@/lib/admin/custom";
import { date, dateTime, orderNo } from "@/lib/admin/format";
import { readList } from "@/lib/admin/list";
import { DataTable } from "@/components/admin/DataTable";
import { CustomIcon, DownloadIcon } from "@/components/admin/icons";
import { TableToolbar } from "@/components/admin/TableToolbar";
import { Badge, ButtonLink, EmptyState, StatusBadge, Thumb } from "@/components/admin/ui";
import { EarlyAnswer } from "@/components/admin/EarlyAnswer";
import { answerEarly } from "./actions";

const LIVE = { order: { status: { notIn: ["CANCELLED", "REFUNDED"] } } };

export type SP = Awaited<PageProps<"/admin/custom">["searchParams"]>;

export async function Pieces({ sp }: { sp: SP }) {
  const s = readList(sp, ["createdAt", "stageAt"] as const, "createdAt");
  const where: Prisma.OrderItemWhereInput = { ...ATELIER_PIECE };
  const stage = s.get("stage");
  if (stage === "WORK") where.stage = { notIn: ["RECEIVED", "SHIPPED"] };
  else if (stage) where.stage = stage;
  if (s.get("by") === "self") where.custom = { contains: '"by":"self"' };
  if (s.get("by") === "atelier") where.custom = { contains: '"by":"atelier"' };
  if (s.get("by") === "options") where.custom = null;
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
          { name: "by", label: "Kind", options: [["self", "Measured by the customer"], ["atelier", "Measured at a fitting"], ["options", "Customised, standard size"]] },
          { name: "show", label: "Orders", options: [["all", "Including cancelled"]] },
        ]}
      >
        <ButtonLink href="/admin/export/custom" small external>
          <DownloadIcon /> Export CSV
        </ButtonLink>
      </TableToolbar>
      <DataTable
        caption="Custom pieces"
        total={total}
        page={s.page}
        pageSize={s.pageSize}
        columns={[
          { key: "piece", label: "Piece" },
          { key: "order", label: "Order", from: "sm" },
          { key: "customer", label: "For", from: "md" },
          { key: "measures", label: "Measures & choices", from: "lg" },
          { key: "stage", label: "Stage" },
          { key: "createdAt", label: "Ordered", sortable: true, from: "md" },
        ]}
        rows={rows.map((it) => {
          const c = it.custom ? readCustom(it.custom) : null;
          const chosen = readOptions(it.options);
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
                    <span className="text-[0.78rem] text-world-muted">
                      × {it.qty}
                      {chosen.length > 0 && <span className="ml-2 rounded bg-house-gold/12 px-1.5 py-0.5 text-[0.7rem] font-medium text-house-gold-deep">Customised</span>}
                    </span>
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
              measures: (
                <span className="block max-w-[22rem] text-world-muted">
                  <span className="block truncate">{!c ? `Standard size ${it.size ?? ""}`.trim() : c.by === "atelier" ? `${c.fitting ? fittingLine(c.fitting) : "At a fitting"}${c.fitting?.confirmed ? " ✓" : ""}` : `Their own · ${c.fit ?? "Regular"} fit`}</span>
                  {chosen.length > 0 && <span className="block truncate text-[0.8rem] text-world-text/80">{chosen.map((o) => `${o.name}: ${o.value}`).join(" · ")}</span>}
                </span>
              ),
              stage: it.order.status === "CANCELLED" || it.order.status === "REFUNDED" ? <Badge tone="bad">Order {it.order.status.toLowerCase()}</Badge> : <StatusBadge map={CUSTOM_STAGES} value={it.stage ?? "RECEIVED"} />,
              createdAt: <span className="text-world-muted">{date(it.order.createdAt)}</span>,
            },
          };
        })}
        empty={<EmptyState icon={<CustomIcon />} title="No custom pieces" body="When a client orders a piece made to measure or with their own choices, it arrives here for the atelier." />}
      />
    </div>
  );
}

export async function Fittings({ sp, today }: { sp: SP; today: string }) {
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

export async function Early({ sp }: { sp: SP }) {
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
