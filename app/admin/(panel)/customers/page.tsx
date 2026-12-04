import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/auth";
import { CUSTOMER_STATUS } from "@/lib/admin/constants";
import { date, money } from "@/lib/admin/format";
import { readList } from "@/lib/admin/list";
import { customerWhere } from "@/lib/admin/queries";
import { DataTable } from "@/components/admin/DataTable";
import { CustomersIcon, DownloadIcon } from "@/components/admin/icons";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { TableToolbar } from "@/components/admin/TableToolbar";
import { Badge, ButtonLink, EmptyState, StatusBadge } from "@/components/admin/ui";
import { blockCustomers, unblockCustomers } from "./actions";

export const instant = false;
export const metadata: Metadata = { title: "Customers" };

/** A VIP has spent this much or more (whole rupees). */
const VIP = 500_000;
const PAID = { paymentStatus: { in: ["PAID", "PARTIALLY_REFUNDED"] } };

export default async function CustomersPage({ searchParams }: PageProps<"/admin/customers">) {
  await requireAdmin("customers");
  const s = readList(await searchParams, ["createdAt", "name", "orders"] as const, "createdAt");
  const where = customerWhere(s);
  if (s.get("segment") === "vip") {
    const big = await db.order.groupBy({ by: ["customerId"], where: PAID, _sum: { total: true }, having: { total: { _sum: { gte: VIP } } } });
    where.id = { in: big.map((b) => b.customerId).filter((x): x is string => Boolean(x)) };
  }
  const orderBy = s.sort === "orders" ? { orders: { _count: s.dir } } : { [s.sort]: s.dir };
  const [total, rows] = await Promise.all([db.customer.count({ where }), db.customer.findMany({ where, orderBy, skip: s.skip, take: s.take, include: { _count: { select: { orders: true } } } })]);
  const ids = rows.map((r) => r.id);
  const [spent, last] = await Promise.all([
    db.order.groupBy({ by: ["customerId"], where: { ...PAID, customerId: { in: ids } }, _sum: { total: true, refunded: true } }),
    db.order.groupBy({ by: ["customerId"], where: { customerId: { in: ids } }, _max: { createdAt: true } }),
  ]);
  const spentOf = (id: string) => {
    const x = spent.find((y) => y.customerId === id);
    return (x?._sum.total ?? 0) - (x?._sum.refunded ?? 0);
  };
  const query = new URLSearchParams(s.params).toString();

  return (
    <>
      <PageHeader title="Customers" subtitle="The people who wear the house, and everything they have ordered." />
      <PageBody>
        <TableToolbar
          search="Name, email or phone"
          filters={[
            {
              name: "segment",
              label: "Segment",
              options: [
                ["new", "New (last 30 days)"],
                ["repeat", "Has paid orders"],
                ["vip", `VIP (${money(VIP)}+)`],
                ["inactive", "Inactive (90 days)"],
              ],
            },
            { name: "status", label: "Status", options: Object.entries(CUSTOMER_STATUS).map(([k, v]) => [k, v.label] as const) },
          ]}
        >
          <ButtonLink href={`/admin/export/customers${query ? `?${query}` : ""}`} small external>
            <DownloadIcon /> Export CSV
          </ButtonLink>
        </TableToolbar>
        <DataTable
          caption="Customers"
          total={total}
          page={s.page}
          pageSize={s.pageSize}
          columns={[
            { key: "name", label: "Customer", sortable: true },
            { key: "phone", label: "Phone", from: "xl" },
            { key: "orders", label: "Orders", sortable: true, align: "center", from: "sm" },
            { key: "spent", label: "Spent", align: "right" },
            { key: "last", label: "Last order", from: "lg" },
            { key: "createdAt", label: "Joined", sortable: true, from: "md" },
            { key: "status", label: "Status", from: "md" },
          ]}
          rows={rows.map((c) => {
            const total = spentOf(c.id);
            return {
              id: c.id,
              href: `/admin/customers/${c.id}`,
              cells: {
                name: (
                  <span className="block max-w-[16rem]">
                    <Link href={`/admin/customers/${c.id}`} className="block truncate hover:underline">
                      {c.name} {total >= VIP && <Badge tone="gold">VIP</Badge>}
                    </Link>
                    <span className="block truncate text-[0.8rem] text-world-muted">{c.email}</span>
                  </span>
                ),
                phone: <span className="text-world-muted">{c.phone ?? "—"}</span>,
                orders: c._count.orders,
                spent: money(total),
                last: <span className="text-world-muted">{date(last.find((l) => l.customerId === c.id)?._max.createdAt)}</span>,
                createdAt: <span className="text-world-muted">{date(c.createdAt)}</span>,
                status: <StatusBadge map={CUSTOMER_STATUS} value={c.status} />,
              },
            };
          })}
          bulk={[
            { label: "Block", action: blockCustomers, variant: "danger", confirm: { title: "Block these customers?", body: "They can no longer sign in or order until unblocked.", label: "Block", danger: true } },
            { label: "Unblock", action: unblockCustomers },
          ]}
          empty={<EmptyState icon={<CustomersIcon />} title="No customers found" body="Customers appear here once they create an account or place an order." />}
        />
      </PageBody>
    </>
  );
}
