import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/auth";
import { TXN_STATUS } from "@/lib/admin/constants";
import { date, dateTime, money, orderNo } from "@/lib/admin/format";
import { readList } from "@/lib/admin/list";
import { PAYMENT_SORTS, paymentWhere } from "@/lib/admin/queries";
import { DataTable } from "@/components/admin/DataTable";
import { DownloadIcon, PaymentsIcon } from "@/components/admin/icons";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { TableToolbar } from "@/components/admin/TableToolbar";
import { Tabs } from "@/components/admin/Tabs";
import { Badge, ButtonLink, Card, EmptyState, StatCard, StatGroup, StatusBadge } from "@/components/admin/ui";
import { markCodCollected, markCodUncollected } from "./actions";

export const instant = false;
export const metadata: Metadata = { title: "Payments" };

const GATEWAYS = [
  ["RAZORPAY", "Razorpay"],
  ["STRIPE", "Stripe"],
  ["COD", "Cash on delivery"],
] as const;

export default async function PaymentsPage({ searchParams }: PageProps<"/admin/payments">) {
  await requireAdmin("payments");
  const sp = await searchParams;
  const tab = sp.tab === "cod" ? "cod" : sp.tab === "settlements" ? "settlements" : "transactions";
  const s = readList(sp, PAYMENT_SORTS, "createdAt");

  const [sums, codOpen] = await Promise.all([
    db.payment.groupBy({ by: ["status"], _sum: { amount: true, fee: true, net: true }, _count: true }),
    db.payment.aggregate({ where: { gateway: "COD", codCollected: false, status: { not: "FAILED" }, order: { status: { notIn: ["CANCELLED", "REFUNDED"] } } }, _sum: { amount: true }, _count: true }),
  ]);
  const sum = (st: string) => sums.find((x) => x.status === st);
  const query = new URLSearchParams(s.params).toString();

  return (
    <>
      <PageHeader title="Payments" subtitle="What has been paid, what is on its way, and what has gone back." />
      <PageBody className="flex flex-col gap-6">
        <StatGroup className="grid-cols-2 xl:grid-cols-4">
          <StatCard plain label="Collected" value={money(sum("SUCCESS")?._sum.amount ?? 0)} note={`${sum("SUCCESS")?._count ?? 0} payments · ${money(sum("SUCCESS")?._sum.fee ?? 0)} in fees`} />
          <StatCard plain label="Pending" value={money(sum("PENDING")?._sum.amount ?? 0)} note={`${sum("PENDING")?._count ?? 0} payments · ${money(codOpen._sum.amount ?? 0)} cash to collect`} tone="gold" />
          <StatCard plain label="Refunded" value={money(sum("REFUNDED")?._sum.amount ?? 0)} note={`${sum("REFUNDED")?._count ?? 0} payments`} />
          <StatCard plain label="Failed" value={money(sum("FAILED")?._sum.amount ?? 0)} note={`${sum("FAILED")?._count ?? 0} attempts`} tone={sum("FAILED")?._count ? "bad" : undefined} />
        </StatGroup>

        <Tabs
          current={tab}
          tabs={[
            { id: "transactions", label: "Transactions", href: "/admin/payments" },
            { id: "cod", label: "Cash on delivery", href: "/admin/payments?tab=cod", count: codOpen._count },
            { id: "settlements", label: "Payouts", href: "/admin/payments?tab=settlements" },
          ]}
        />

        {tab === "settlements" ? <Settlements /> : <Transactions s={s} cod={tab === "cod"} query={query} />}
      </PageBody>
    </>
  );
}

async function Transactions({ s, cod, query }: { s: ReturnType<typeof readList<(typeof PAYMENT_SORTS)[number]>>; cod: boolean; query: string }) {
  const where = paymentWhere(s);
  if (cod) Object.assign(where, { gateway: "COD" });
  const [total, rows] = await Promise.all([db.payment.count({ where }), db.payment.findMany({ where, orderBy: { [s.sort]: s.dir }, skip: s.skip, take: s.take, include: { order: { select: { id: true, number: true, name: true, status: true } } } })]);
  return (
    <div>
      <TableToolbar
        search="Transaction ID, order # or name"
        dates
        filters={[
          { name: "status", label: "Status", options: Object.entries(TXN_STATUS).map(([k, v]) => [k, v.label] as const) },
          ...(cod ? [{ name: "cod", label: "Cash", options: [["uncollected", "Not yet collected"]] as const }] : [{ name: "gateway", label: "Gateway", options: GATEWAYS }]),
        ]}
      >
        <ButtonLink href={`/admin/export/payments${query ? `?${query}` : ""}${cod ? `${query ? "&" : "?"}gateway=COD` : ""}`} small external>
          <DownloadIcon /> Export CSV
        </ButtonLink>
      </TableToolbar>
      <DataTable
        caption={cod ? "Cash on delivery" : "Transactions"}
        total={total}
        page={s.page}
        pageSize={s.pageSize}
        columns={[
          { key: "txn", label: "Transaction" },
          { key: "order", label: "Order" },
          { key: "gateway", label: "Gateway", from: "md" },
          { key: "amount", label: "Amount", sortable: true, align: "right" },
          { key: "fee", label: "Fee", align: "right", from: "lg" },
          { key: "net", label: "Net", sortable: true, align: "right", from: "md" },
          { key: "status", label: "Status" },
          ...(cod ? [{ key: "cod", label: "Cash" }] : []),
          { key: "createdAt", label: "Date", sortable: true, from: "sm" },
        ]}
        rows={rows.map((p) => ({
          id: p.id,
          cells: {
            txn: <span className="block max-w-[11rem] truncate font-mono text-[0.8rem]">{p.txnId}</span>,
            order: (
              <Link href={`/admin/orders/${p.order.id}`} className="tabular-nums hover:underline">
                {orderNo(p.order.number)}
              </Link>
            ),
            gateway: <span className="text-world-muted">{GATEWAYS.find(([k]) => k === p.gateway)?.[1] ?? p.gateway}{p.method ? ` · ${p.method}` : ""}</span>,
            amount: money(p.amount),
            fee: <span className="text-world-muted">{money(p.fee)}</span>,
            net: money(p.net),
            status: <StatusBadge map={TXN_STATUS} value={p.status} />,
            cod: p.codCollected ? <Badge tone="good">Collected</Badge> : ["CANCELLED", "REFUNDED"].includes(p.order.status) ? <Badge>Not due</Badge> : <Badge tone="gold">To collect</Badge>,
            createdAt: <span className="whitespace-nowrap text-world-muted">{date(p.createdAt)}</span>,
          },
        }))}
        bulk={
          cod
            ? [
                { label: "Mark collected", action: markCodCollected },
                { label: "Mark not collected", action: markCodUncollected, confirm: { title: "Mark as not collected?", body: "Use this only if they were marked by mistake.", label: "Mark not collected" } },
              ]
            : []
        }
        empty={<EmptyState icon={<PaymentsIcon />} title={cod ? "No cash-on-delivery orders" : "No payments yet"} body={cod ? "Orders paid in cash on delivery appear here, to be marked when the courier hands it over." : "Payments appear here as soon as customers pay."} />}
      />
      {cod && <p className="mt-3 text-[0.82rem] text-world-muted">Tick payments and use Mark collected once the courier remits the cash. The order is marked paid.</p>}
    </div>
  );
}

async function Settlements() {
  const rows = await db.settlement.findMany({ orderBy: { settledAt: "desc" }, take: 100, include: { _count: { select: { payments: true } } } });
  return (
    <Card title="Payouts from the gateways" bodyClassName="px-5 md:px-6">
      {rows.length === 0 ? (
        <EmptyState compact icon={<PaymentsIcon />} title="No payouts yet" body="When Razorpay or Stripe pays out to the house's bank, each payout is listed here." />
      ) : (
        <ul>
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-world-text/6 py-3.5 last:border-0">
              <span className="min-w-0 flex-1">
                <span className="block font-mono text-[0.84rem]">{r.reference}</span>
                <span className="text-[0.8rem] text-world-muted">
                  {r.gateway === "STRIPE" ? "Stripe" : "Razorpay"} · {r._count.payments} payments · {dateTime(r.settledAt)}
                </span>
              </span>
              <Badge tone={r.status === "SETTLED" ? "good" : "gold"}>{r.status === "SETTLED" ? "Settled" : "Pending"}</Badge>
              <span className="w-28 text-right tabular-nums">{money(r.amount)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
