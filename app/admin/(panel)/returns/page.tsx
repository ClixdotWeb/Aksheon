import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@/lib/generated/prisma/client";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/auth";
import { RETURN_STATUS } from "@/lib/admin/constants";
import { date, money, orderNo } from "@/lib/admin/format";
import { dateRange, readList } from "@/lib/admin/list";
import { getSetting } from "@/lib/admin/log";
import { DataTable } from "@/components/admin/DataTable";
import { ActionForm, FieldGrid, Input, SubmitButton, Textarea } from "@/components/admin/forms";
import { ReturnsIcon } from "@/components/admin/icons";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { TableToolbar } from "@/components/admin/TableToolbar";
import { Tabs } from "@/components/admin/Tabs";
import { Badge, Card, EmptyState, StatusBadge, Thumb } from "@/components/admin/ui";
import { saveReturnPolicy } from "./actions";

export const instant = false;
export const metadata: Metadata = { title: "Returns" };

export default async function ReturnsPage({ searchParams }: PageProps<"/admin/returns">) {
  await requireAdmin("returns");
  const sp = await searchParams;
  const tab = sp.tab === "policy" ? "policy" : "requests";
  const s = readList(sp, ["createdAt", "updatedAt"] as const, "createdAt");
  const where: Prisma.ReturnRequestWhereInput = {};
  if (s.get("status")) where.status = s.get("status");
  if (s.get("type")) where.type = s.get("type");
  const created = dateRange(s.get("from"), s.get("to"));
  if (created) where.createdAt = created;
  if (s.q) {
    const n = Number(s.q.replace(/^#/, ""));
    where.OR = [{ code: { contains: s.q.toUpperCase() } }, ...(Number.isInteger(n) && n > 0 ? [{ order: { number: n } }] : []), { order: { name: { contains: s.q } } }];
  }
  const [total, rows, requested] = await Promise.all([
    db.returnRequest.count({ where }),
    db.returnRequest.findMany({ where, orderBy: { [s.sort]: s.dir }, skip: s.skip, take: s.take, include: { order: { select: { number: true, name: true } }, orderItem: { select: { name: true, image: true, size: true, price: true } } } }),
    db.returnRequest.count({ where: { status: "REQUESTED" } }),
  ]);

  return (
    <>
      <PageHeader title="Returns" subtitle="Return and exchange requests, from asking to refunded." />
      <PageBody className="flex flex-col gap-6">
        <Tabs
          current={tab}
          tabs={[
            { id: "requests", label: "Requests", href: "/admin/returns", count: requested },
            { id: "policy", label: "Return policy", href: "/admin/returns?tab=policy" },
          ]}
        />
        {tab === "policy" ? (
          <Policy />
        ) : (
          <div>
            <TableToolbar
              search="Return ID, order # or name"
              dates
              filters={[
                { name: "status", label: "Status", options: Object.entries(RETURN_STATUS).map(([k, v]) => [k, v.label] as const) },
                { name: "type", label: "Type", options: [["RETURN", "Return"], ["EXCHANGE", "Exchange"]] },
              ]}
            />
            <DataTable
              caption="Return requests"
              total={total}
              page={s.page}
              pageSize={s.pageSize}
              columns={[
                { key: "code", label: "Request" },
                { key: "order", label: "Order", from: "sm" },
                { key: "customer", label: "Customer", from: "md" },
                { key: "product", label: "Piece" },
                { key: "reason", label: "Reason", from: "lg" },
                { key: "status", label: "Status" },
                { key: "createdAt", label: "Asked", sortable: true, from: "md" },
              ]}
              rows={rows.map((r) => ({
                id: r.id,
                href: `/admin/returns/${r.id}`,
                cells: {
                  code: (
                    <Link href={`/admin/returns/${r.id}`} className="font-medium hover:underline">
                      {r.code}
                    </Link>
                  ),
                  order: <span className="tabular-nums text-world-muted">{orderNo(r.order.number)}</span>,
                  customer: r.order.name,
                  product: (
                    <span className="flex items-center gap-3">
                      <Thumb src={r.orderItem?.image} size="size-9" />
                      <span className="min-w-0">
                        <span className="block max-w-[12rem] truncate">{r.orderItem?.name ?? "Whole order"}</span>
                        <span className="text-[0.78rem] text-world-muted">
                          {r.type === "EXCHANGE" ? <Badge>Exchange</Badge> : null} {r.orderItem?.size && `Size ${r.orderItem.size}`} {r.orderItem && `· ${money(r.orderItem.price)}`}
                        </span>
                      </span>
                    </span>
                  ),
                  reason: <span className="block max-w-[14rem] truncate text-world-muted">{r.reason}</span>,
                  status: <StatusBadge map={RETURN_STATUS} value={r.status} />,
                  createdAt: <span className="whitespace-nowrap text-world-muted">{date(r.createdAt)}</span>,
                },
              }))}
              empty={<EmptyState icon={<ReturnsIcon />} title="No return requests" body="When a customer asks to return or exchange a piece, the request appears here." />}
            />
          </div>
        )}
      </PageBody>
    </>
  );
}

async function Policy() {
  const policy = await getSetting("returns", { windowDays: 7, nonReturnable: [] as string[], note: "" });
  return (
    <Card title="Return policy" className="max-w-2xl">
      <ActionForm action={saveReturnPolicy} className="flex flex-col gap-5">
        <FieldGrid>
          <Input label="Return window (days)" name="windowDays" inputMode="numeric" defaultValue={String(policy.windowDays)} hint="From the day of delivery." />
        </FieldGrid>
        <Textarea label="Not returnable" name="nonReturnable" rows={4} defaultValue={policy.nonReturnable.join("\n")} hint="One category or kind of piece a line, e.g. Made to order." />
        <Input label="A line for customers" name="note" defaultValue={policy.note} hint="Shown with return requests, e.g. Unworn, with tags." />
        <div>
          <SubmitButton>Save policy</SubmitButton>
        </div>
      </ActionForm>
    </Card>
  );
}
