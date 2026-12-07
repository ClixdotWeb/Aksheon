import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/auth";
import { FULFILMENT_STATUS, ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS } from "@/lib/admin/constants";
import { date, money, orderNo } from "@/lib/admin/format";
import { readList } from "@/lib/admin/list";
import { ORDER_SORTS, orderWhere } from "@/lib/admin/queries";
import { DataTable } from "@/components/admin/DataTable";
import { DownloadIcon, OrdersIcon } from "@/components/admin/icons";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { TableToolbar } from "@/components/admin/TableToolbar";
import { ButtonLink, EmptyState, StatusBadge, Thumb } from "@/components/admin/ui";
import { bulkMarkShipped, bulkPrint } from "./actions";

// Read fresh for the signed-in person on every visit.
export const instant = false;

export const metadata: Metadata = { title: "Orders" };

const opts = (m: Record<string, { label: string }>) => Object.entries(m).map(([k, v]) => [k, v.label] as const);

export default async function OrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  await requireAdmin("orders");
  const s = readList(await searchParams, ORDER_SORTS, "createdAt");
  const where = orderWhere(s);
  const [total, orders] = await Promise.all([
    db.order.count({ where }),
    db.order.findMany({ where, orderBy: { [s.sort]: s.dir }, skip: s.skip, take: s.take, include: { items: { select: { id: true, name: true, image: true, qty: true }, orderBy: { id: "asc" } } } }),
  ]);
  const query = new URLSearchParams(s.params).toString();
  const filtered = Object.keys(s.params).some((k) => !["sort", "dir", "page", "size"].includes(k));

  return (
    <>
      <PageHeader title="Orders" subtitle="Every order, from the moment it is placed to the day it arrives." />
      <PageBody>
        <TableToolbar
          search="Order #, name, email or phone"
          dates
          filters={[
            { name: "status", label: "Status", options: opts(ORDER_STATUS) },
            { name: "fulfilment", label: "Shipping", options: [["TO_SHIP", "To ship (paid)"], ...opts(FULFILMENT_STATUS)] },
            { name: "payment", label: "Payment", options: opts(PAYMENT_STATUS) },
            { name: "method", label: "Method", options: Object.entries(PAYMENT_METHOD) },
          ]}
        >
          <ButtonLink href={`/admin/export/orders${query ? `?${query}` : ""}`} small external>
            <DownloadIcon /> Export CSV
          </ButtonLink>
        </TableToolbar>
        <DataTable
          caption="Orders"
          total={total}
          page={s.page}
          pageSize={s.pageSize}
          columns={[
            { key: "number", label: "Order", sortable: true },
            { key: "createdAt", label: "Date", sortable: true, from: "md" },
            { key: "name", label: "Customer", sortable: true },
            { key: "items", label: "Pieces", from: "sm" },
            { key: "total", label: "Total", sortable: true, align: "right" },
            { key: "payment", label: "Payment", from: "sm" },
            { key: "fulfilment", label: "Fulfilment", from: "md" },
            { key: "actions", label: "", align: "right", from: "lg" },
          ]}
          rows={orders.map((o) => ({
            id: o.id,
            href: `/admin/orders/${o.id}`,
            cells: {
              number: (
                <Link href={`/admin/orders/${o.id}`} className="font-medium tabular-nums hover:underline">
                  {orderNo(o.number)}
                </Link>
              ),
              createdAt: <span className="whitespace-nowrap text-world-muted">{date(o.createdAt)}</span>,
              name: (
                <span className="block max-w-[14rem]">
                  <span className="block truncate">{o.name}</span>
                  <span className="block truncate text-[0.8rem] text-world-muted">{o.email}</span>
                </span>
              ),
              items: <Pieces items={o.items} />,
              total: money(o.total),
              payment: <StatusBadge map={PAYMENT_STATUS} value={o.paymentStatus} />,
              fulfilment: o.status === "CANCELLED" || o.status === "REFUNDED" ? <StatusBadge map={ORDER_STATUS} value={o.status} /> : <StatusBadge map={FULFILMENT_STATUS} value={o.fulfilmentStatus} />,
              actions: (
                <Link href={`/admin/orders/${o.id}`} className="text-[0.84rem] text-world-muted underline-offset-4 hover:text-world-text hover:underline">
                  View
                </Link>
              ),
            },
          }))}
          bulk={[
            { label: "Mark as shipped", action: bulkMarkShipped, confirm: { title: "Mark these orders as shipped?", body: "Orders that are cancelled, refunded or delivered are left as they are.", label: "Mark shipped" } },
            { label: "Print invoices", action: bulkPrint },
          ]}
          empty={
            filtered ? (
              <EmptyState icon={<OrdersIcon />} title="No orders match" body="Try another search, or clear the filters." action={<ButtonLink href="/admin/orders">Clear filters</ButtonLink>} />
            ) : (
              <EmptyState icon={<OrdersIcon />} title="No orders yet" body="When someone buys from the house, their order will appear here." action={<ButtonLink href="/" external variant="primary">View the shop</ButtonLink>} />
            )
          }
        />
      </PageBody>
    </>
  );
}

/** An order's pieces at a glance: up to three photographs, overlapped, and the first piece's name. */
function Pieces({ items }: { items: { id: string; name: string; image: string | null; qty: number }[] }) {
  if (!items.length) return <span className="text-world-muted">—</span>;
  const units = items.reduce((n, it) => n + it.qty, 0);
  const more = items.length - 1;
  return (
    <span className="flex items-center gap-3" title={items.map((it) => `${it.name} × ${it.qty}`).join(", ")}>
      <span className="flex shrink-0 -space-x-3">
        {items.slice(0, 3).map((it) => (
          <span key={it.id} className="rounded-lg ring-2 ring-house-white">
            <Thumb src={it.image} alt={it.name} size="size-11" />
          </span>
        ))}
      </span>
      <span className="hidden min-w-0 max-w-[13rem] lg:block">
        <span className="block truncate text-[0.86rem]">{items[0].name}</span>
        <span className="block text-[0.78rem] text-world-muted">
          {more > 0 ? `+ ${more} more · ` : ""}
          {units} {units === 1 ? "piece" : "pieces"}
        </span>
      </span>
    </span>
  );
}
