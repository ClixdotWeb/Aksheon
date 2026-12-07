import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin/auth";
import { PAYMENT_METHOD } from "@/lib/admin/constants";
import { count, day, money, percent, startOfDayIST } from "@/lib/admin/format";
import { buildReports } from "@/lib/admin/reports";
import { BarList, ColumnChart } from "@/components/admin/charts";
import { DownloadIcon, PrintIcon } from "@/components/admin/icons";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { RangePicker } from "@/components/admin/RangePicker";
import { Card } from "@/components/admin/ui";
import { readRange } from "@/lib/admin/reports";
import { PrintNow } from "@/app/admin/print/PrintNow";

export const instant = false;
export const metadata: Metadata = { title: "Reports" };

const REPORTS = { sales: "Sales", products: "Product performance", categories: "Category performance", customers: "Customers", custom: "Made to measure", payments: "Payment methods", returns: "Returns & refunds", inventory: "Inventory value", gst: "GST" } as const;
type Which = keyof typeof REPORTS;

function change(now: number, before: number) {
  if (!before) return now ? <span className="text-world-muted">New this period</span> : <span className="text-world-muted">No change</span>;
  const d = (now - before) / before;
  return <span className={d >= 0 ? "text-house-moss" : "text-house-oxblood"}>{`${d >= 0 ? "▲" : "▼"} ${Math.abs(d * 100).toFixed(1)}%`} <span className="text-world-muted">vs previous</span></span>;
}

export default async function ReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  await requireAdmin("reports");
  const sp = await searchParams;
  const range = readRange(sp);
  const rep = await buildReports(range);
  const only = (Object.keys(REPORTS) as Which[]).includes(sp.only as Which) ? (sp.only as Which) : null;
  const q = new URLSearchParams({ from: range.from, to: range.to, group: range.group });
  const label = (k: string) => (range.group === "month" ? new Date(`${k}-01T12:00:00+05:30`).toLocaleDateString("en-IN", { month: "short", year: "2-digit" }) : day(startOfDayIST(k)));

  const tools = (which: Which) => (
    <span className="flex items-center gap-3 print:hidden">
      <a href={`/admin/export/report?which=${which}&${q}`} className="inline-flex items-center gap-1 text-[0.8rem] text-world-muted hover:text-world-text">
        <DownloadIcon /> CSV
      </a>
      <a href={`/admin/reports?${q}&only=${which}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[0.8rem] text-world-muted hover:text-world-text">
        <PrintIcon /> PDF
      </a>
    </span>
  );
  const show = (w: Which) => !only || only === w;

  return (
    <>
      <PageHeader title={only ? REPORTS[only] : "Reports"} subtitle={`${day(startOfDayIST(range.from))} – ${day(startOfDayIST(range.to))}, compared with ${day(startOfDayIST(rep.compare.from))} – ${day(startOfDayIST(rep.compare.to))}`} />
      <PageBody className="flex flex-col gap-6">
        {only ? <PrintNow count={1} /> : <RangePicker from={range.from} to={range.to} group={range.group} />}

        {show("sales") && (
          <>
            <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[14px] border border-(--admin-line) bg-(--admin-line) shadow-[0_1px_2px_rgba(22,18,14,0.04),0_10px_28px_-16px_rgba(22,18,14,0.12)] xl:grid-cols-4">
              {[
                ["Revenue", money(rep.now.revenue), change(rep.now.revenue, rep.before.revenue)],
                ["Paid orders", count(rep.now.orders), change(rep.now.orders, rep.before.orders)],
                ["Average order", money(rep.now.aov), change(rep.now.aov, rep.before.aov)],
                ["Discounts given", money(rep.now.discount), change(rep.now.discount, rep.before.discount)],
              ].map(([l, v, c]) => (
                <div key={l as string} className="bg-house-white p-4 sm:p-5">
                  <p className="text-[0.8rem] font-medium text-world-muted">{l}</p>
                  <p className="mt-3 font-display text-[1.6rem] font-light leading-none tabular-nums sm:text-[2.15rem]">{v}</p>
                  <p className="mt-2.5 text-[0.82rem]">{c}</p>
                </div>
              ))}
            </div>
            <Card title={REPORTS.sales} action={tools("sales")}>
              <ColumnChart title="Revenue" data={rep.series.map((s) => ({ label: label(s.key), value: s.revenue, detail: `${s.orders} orders` }))} format="money" tick="moneyShort" empty="No sales in this period." />
              <p className="mb-1 mt-5 text-[0.7rem] font-medium uppercase tracking-[0.1em] text-world-muted">Paid orders</p>
              <ColumnChart title="Paid orders" data={rep.series.map((s) => ({ label: label(s.key), value: s.orders }))} format="orders" tick="count" height={110} empty="No orders in this period." />
            </Card>
          </>
        )}

        <div className="grid gap-6 xl:grid-cols-2">
          {show("products") && (
            <Card title={REPORTS.products} action={tools("products")}>
              <BarList data={rep.products.slice(0, only ? 100 : 8).map((p) => ({ label: p.name, value: p.revenue, detail: `${p.units} sold` }))} format="money" empty="Nothing sold in this period." />
            </Card>
          )}
          {show("categories") && (
            <Card title={REPORTS.categories} action={tools("categories")}>
              <BarList data={rep.categories.map((c) => ({ label: c.name, value: c.revenue, detail: `${c.units} sold` }))} format="money" empty="Nothing sold in this period." />
            </Card>
          )}
          {show("customers") && (
            <Card title={REPORTS.customers} action={tools("customers")}>
              <dl className="grid grid-cols-2 gap-4">
                {[
                  ["Bought", rep.customers.buyers],
                  ["New", rep.customers.newCustomers],
                  ["Returning", rep.customers.returning],
                  ["Accounts created", rep.customers.signups],
                ].map(([l, v]) => (
                  <div key={l as string} className="rounded-[12px] bg-(--admin-canvas)/70 p-4">
                    <dt className="text-[0.8rem] text-world-muted">{l}</dt>
                    <dd className="mt-1 font-display text-[1.7rem] font-light">{v}</dd>
                  </div>
                ))}
              </dl>
              {rep.customers.buyers > 0 && <p className="mt-4 text-[0.86rem] text-world-muted">{percent(rep.customers.returning / rep.customers.buyers)} of buyers had bought from the house before.</p>}
            </Card>
          )}
          {show("payments") && (
            <Card title={REPORTS.payments} action={tools("payments")}>
              <BarList data={rep.methods.map((m) => ({ label: PAYMENT_METHOD[m.method as keyof typeof PAYMENT_METHOD] ?? m.method, value: m.revenue, detail: `${m.orders} orders` }))} format="money" empty="No payments in this period." />
            </Card>
          )}
          {show("custom") && (
            <Card title={REPORTS.custom} action={tools("custom")}>
              <p className="text-[0.95rem]">
                <span className="font-display text-[1.7rem] font-light">{rep.custom.pieces}</span> <span className="text-world-muted">made-to-measure pieces ordered ({percent(rep.custom.share)} of all pieces) · {money(rep.custom.revenue)}</span>
              </p>
              <p className="mt-1 text-[0.86rem] text-world-muted">
                {rep.custom.self} measured by the customer, {rep.custom.atelier} with an atelier fitting.
              </p>
              <div className="mt-4">
                <BarList data={rep.custom.byProduct.slice(0, only ? 100 : 6).map((p) => ({ label: p.name, value: p.pieces }))} format="count" empty="No made-to-measure pieces in this period." />
              </div>
            </Card>
          )}
          {show("returns") && (
            <Card title={REPORTS.returns} action={tools("returns")}>
              <p className="text-[0.95rem]">
                <span className="font-display text-[1.7rem] font-light">{percent(rep.returns.rate, 1)}</span> <span className="text-world-muted">return rate ({rep.returns.count} requests for {rep.returns.delivered} deliveries) · {money(rep.returns.refunded)} refunded</span>
              </p>
              <div className="mt-4">
                <BarList data={rep.returns.reasons.map((r) => ({ label: r.reason, value: r.count }))} format="count" empty="No returns asked for in this period." />
              </div>
            </Card>
          )}
          {show("inventory") && (
            <Card title={REPORTS.inventory} action={tools("inventory")}>
              <Table
                head={["", "Now"]}
                rows={[
                  ["Units on the shelf", count(rep.inventory.units)],
                  ["Value at cost", money(rep.inventory.atCost)],
                  ["Value at price", money(rep.inventory.atPrice)],
                  ["Sizes running low", rep.inventory.low],
                  ["Sizes out of stock", rep.inventory.out],
                ]}
              />
              {rep.inventory.noCost > 0 && <p className="mt-3 text-[0.82rem] text-world-muted">{rep.inventory.noCost} sizes in stock have no cost price, so the value at cost is understated. Add costs on their products.</p>}
            </Card>
          )}
          {show("gst") && (
            <Card title={REPORTS.gst} action={tools("gst")} className="xl:col-span-2">
              <p className="mb-4 text-[0.84rem] text-world-muted">Prices include GST. Taxable value and GST per month and per state of delivery, after refunds. Check with the accountant before filing.</p>
              <div className="grid gap-6 lg:grid-cols-2">
                <Table head={["Month", "Taxable", "GST", "Orders"]} rows={rep.gst.months.map((g) => [g.month, money(g.taxable), money(g.gst), g.orders])} empty="No taxable sales in this period." />
                <Table head={["State", "Taxable", "GST", "Orders"]} rows={rep.gst.states.map((g) => [g.state, money(g.taxable), money(g.gst), g.orders])} empty="No taxable sales in this period." />
              </div>
            </Card>
          )}
        </div>
      </PageBody>
    </>
  );
}

function Table({ head, rows, empty = "Nothing to show." }: { head: string[]; rows: React.ReactNode[][]; empty?: string }) {
  if (!rows.length) return <p className="py-6 text-center text-[0.88rem] text-world-muted">{empty}</p>;
  return (
    <table className="w-full text-[0.88rem]">
      <thead>
        <tr className="border-b border-world-text/10">
          {head.map((h, i) => (
            <th key={i} className={`pb-2 text-[0.75rem] font-medium text-world-muted ${i ? "text-right" : "text-left"}`}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className="border-b border-world-text/6 last:border-0">
            {r.map((c, j) => (
              <td key={j} className={`py-2 ${j ? "text-right tabular-nums" : ""}`}>
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

