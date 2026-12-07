import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@/lib/generated/prisma/client";
import { db, readJson } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/auth";
import { ELEMENTS, STOCK_REASON } from "@/lib/admin/constants";
import { dateTime, money } from "@/lib/admin/format";
import { readList } from "@/lib/admin/list";
import { lowStockThreshold } from "@/lib/admin/stock";
import { DataTable } from "@/components/admin/DataTable";
import { ActionForm, Input, SubmitButton } from "@/components/admin/forms";
import { InventoryIcon } from "@/components/admin/icons";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { StockCell } from "@/components/admin/StockCell";
import { TableToolbar } from "@/components/admin/TableToolbar";
import { Tabs } from "@/components/admin/Tabs";
import { Badge, Card, EmptyState, StatCard, StatGroup, Thumb } from "@/components/admin/ui";
import { adjustStock, markNotified, saveThreshold } from "./actions";

export const instant = false;
export const metadata: Metadata = { title: "Inventory" };

export default async function InventoryPage({ searchParams }: PageProps<"/admin/inventory">) {
  await requireAdmin("inventory");
  const sp = await searchParams;
  const tab = sp.tab === "history" ? "history" : sp.tab === "requests" ? "requests" : "stock";
  const low = await lowStockThreshold();
  const ready = { product: { madeToOrder: false, status: { not: "ARCHIVED" } } };
  const [out, lowCount, value, waiting] = await Promise.all([
    db.variant.count({ where: { ...ready, stock: 0 } }),
    db.variant.count({ where: { ...ready, stock: { gt: 0, lte: low } } }),
    db.variant.findMany({ where: ready, select: { stock: true, price: true, product: { select: { price: true, costPrice: true } } } }),
    db.restockRequest.count({ where: { notifiedAt: null } }),
  ]);
  const units = value.reduce((n, v) => n + v.stock, 0);
  const worth = value.reduce((n, v) => n + v.stock * (v.product.costPrice ?? v.price ?? v.product.price ?? 0), 0);

  return (
    <>
      <PageHeader title="Inventory" subtitle="Stock size by size: what is on the shelf, what is running low, and why it changed." />
      <PageBody className="flex flex-col gap-6">
        <StatGroup className="grid-cols-2 xl:grid-cols-4">
          <StatCard plain label="Out of stock" value={out} note="Sizes at 0" href="/admin/inventory?state=SOLD_OUT" tone={out ? "bad" : undefined} />
          <StatCard plain label="Low stock" value={lowCount} note={`${low} or fewer left`} href="/admin/inventory?state=LOW" tone={lowCount ? "gold" : undefined} />
          <StatCard plain label="Units on the shelf" value={units.toLocaleString("en-IN")} note={`Worth ${money(worth)} at cost`} />
          <StatCard plain label="Waiting for stock" value={waiting} note="Asked to be told" href="/admin/inventory?tab=requests" />
        </StatGroup>
        <Tabs
          current={tab}
          tabs={[
            { id: "stock", label: "Stock", href: "/admin/inventory" },
            { id: "history", label: "History", href: "/admin/inventory?tab=history" },
            { id: "requests", label: "Back-in-stock requests", href: "/admin/inventory?tab=requests", count: waiting },
          ]}
        />
        {tab === "stock" ? <Stock sp={sp} low={low} /> : tab === "history" ? <History sp={sp} /> : <Requests sp={sp} />}
      </PageBody>
    </>
  );
}

async function Stock({ sp, low }: { sp: Awaited<PageProps<"/admin/inventory">["searchParams"]>; low: number }) {
  const s = readList(sp, ["stock", "product"] as const, "stock", "asc");
  const where: Prisma.VariantWhereInput = { product: { status: { not: "ARCHIVED" } } };
  const state = s.get("state");
  if (state === "SOLD_OUT") Object.assign(where, { stock: 0, product: { madeToOrder: false, status: { not: "ARCHIVED" } } });
  if (state === "LOW") Object.assign(where, { stock: { gt: 0, lte: low }, product: { madeToOrder: false, status: { not: "ARCHIVED" } } });
  if (state === "IN_STOCK") Object.assign(where, { stock: { gt: low } });
  if (state === "MADE_TO_ORDER") Object.assign(where, { product: { madeToOrder: true, status: { not: "ARCHIVED" } } });
  if (s.get("element")) where.product = { ...(where.product as object), element: s.get("element") };
  if (s.q) where.OR = [{ product: { name: { contains: s.q } } }, { sku: { contains: s.q } }, { product: { sku: { contains: s.q } } }];
  const orderBy: Prisma.VariantOrderByWithRelationInput[] = s.sort === "product" ? [{ product: { name: s.dir } }, { sortOrder: "asc" }] : [{ product: { madeToOrder: "asc" } }, { stock: s.dir }, { product: { name: "asc" } }];
  const [total, rows] = await Promise.all([db.variant.count({ where }), db.variant.findMany({ where, orderBy, skip: s.skip, take: s.take, include: { product: { select: { id: true, name: true, images: true, madeToOrder: true, element: true } } } })]);

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="min-w-0">
        <TableToolbar
          search="Product or SKU"
          filters={[
            {
              name: "state",
              label: "Stock",
              options: [
                ["SOLD_OUT", "Out of stock"],
                ["LOW", "Low stock"],
                ["IN_STOCK", "In stock"],
                ["MADE_TO_ORDER", "Made to order"],
              ],
            },
            { name: "element", label: "Collection", options: Object.entries(ELEMENTS) },
          ]}
        />
        <DataTable
          caption="Stock by size"
          total={total}
          page={s.page}
          pageSize={s.pageSize}
          columns={[
            { key: "product", label: "Product", sortable: true },
            { key: "size", label: "Size" },
            { key: "sku", label: "SKU", from: "lg" },
            { key: "stock", label: "Stock", sortable: true },
          ]}
          rows={rows.map((v) => ({
            id: v.id,
            cells: {
              product: (
                <span className="flex items-center gap-3">
                  <Thumb src={readJson<{ src: string }[]>(v.product.images, [])[0]?.src} size="size-9" />
                  <Link href={`/admin/products/${v.product.id}`} className="block max-w-[16rem] truncate hover:underline">
                    {v.product.name}
                  </Link>
                </span>
              ),
              size: [v.size, v.color].filter(Boolean).join(" · ") || "One size",
              sku: <span className="font-mono text-[0.78rem] text-world-muted">{v.sku ?? "—"}</span>,
              stock: v.product.madeToOrder ? <Badge>Made to order</Badge> : <StockCell variantId={v.id} stock={v.stock} action={adjustStock} low={low} />,
            },
          }))}
          empty={<EmptyState icon={<InventoryIcon />} title={state === "SOLD_OUT" ? "Nothing is out of stock" : state === "LOW" ? "Nothing is running low" : "No stock to show"} body="Sizes appear here as products are added." />}
        />
      </div>
      <Card title="Low stock" className="self-start">
        <ActionForm action={saveThreshold} className="flex flex-col gap-4">
          <Input label="Low when this many or fewer" name="lowStockThreshold" inputMode="numeric" defaultValue={String(low)} hint="A size at or under it is flagged, and the bell rings when one falls to it." />
          <SubmitButton variant="outline">Save</SubmitButton>
        </ActionForm>
      </Card>
    </div>
  );
}

async function History({ sp }: { sp: Awaited<PageProps<"/admin/inventory">["searchParams"]> }) {
  const s = readList(sp, ["createdAt"] as const, "createdAt");
  const where: Prisma.StockMovementWhereInput = {};
  if (s.get("reason")) where.reason = s.get("reason");
  if (s.q) where.product = { name: { contains: s.q } };
  const [total, rows] = await Promise.all([db.stockMovement.count({ where }), db.stockMovement.findMany({ where, orderBy: { createdAt: s.dir }, skip: s.skip, take: s.take, include: { product: { select: { id: true, name: true } }, variant: { select: { size: true } } } })]);
  return (
    <div>
      <TableToolbar search="Product" filters={[{ name: "reason", label: "Why", options: Object.entries(STOCK_REASON) }]} />
      <DataTable
        caption="Stock history"
        total={total}
        page={s.page}
        pageSize={s.pageSize}
        columns={[
          { key: "createdAt", label: "When", sortable: true },
          { key: "product", label: "Product" },
          { key: "change", label: "Change", align: "right" },
          { key: "after", label: "Now", align: "right", from: "sm" },
          { key: "reason", label: "Why" },
          { key: "who", label: "Who", from: "md" },
        ]}
        rows={rows.map((m) => ({
          id: m.id,
          cells: {
            createdAt: <span className="text-world-muted">{dateTime(m.createdAt)}</span>,
            product: (
              <Link href={`/admin/products/${m.product.id}`} className="hover:underline">
                {m.product.name}
                {m.variant?.size ? <span className="text-world-muted"> · {m.variant.size}</span> : null}
              </Link>
            ),
            change: <span className={m.change < 0 ? "text-house-oxblood" : "text-house-moss"}>{m.change > 0 ? `+${m.change}` : m.change}</span>,
            after: m.stockAfter,
            reason: (
              <span>
                <Badge tone={m.reason === "DAMAGE" ? "bad" : m.reason === "RESTOCK" ? "good" : "neutral"}>{STOCK_REASON[m.reason as keyof typeof STOCK_REASON] ?? m.reason}</Badge>
                {m.note && <span className="ml-2 text-[0.8rem] text-world-muted">{m.note}</span>}
              </span>
            ),
            who: <span className="text-world-muted">{m.adminName}</span>,
          },
        }))}
        empty={<EmptyState icon={<InventoryIcon />} title="No stock changes yet" body="Every change to stock (restocks, damage, returns, sales) is recorded here." />}
      />
    </div>
  );
}

async function Requests({ sp }: { sp: Awaited<PageProps<"/admin/inventory">["searchParams"]> }) {
  const s = readList(sp, ["createdAt"] as const, "createdAt");
  const where: Prisma.RestockRequestWhereInput = s.get("show") === "all" ? {} : { notifiedAt: null };
  const [total, rows] = await Promise.all([db.restockRequest.count({ where }), db.restockRequest.findMany({ where, orderBy: { createdAt: "desc" }, skip: s.skip, take: s.take, include: { product: { select: { id: true, name: true, variants: { select: { size: true, stock: true } } } } } })]);
  return (
    <div>
      <TableToolbar search={false} filters={[{ name: "show", label: "Show", options: [["all", "Including those already told"]] }]} />
      <DataTable
        caption="Back-in-stock requests"
        total={total}
        page={s.page}
        pageSize={s.pageSize}
        columns={[
          { key: "email", label: "Customer" },
          { key: "product", label: "Wants" },
          { key: "now", label: "Now" },
          { key: "createdAt", label: "Asked", from: "md" },
        ]}
        rows={rows.map((r) => {
          const v = r.product.variants.find((x) => x.size === r.size);
          return {
            id: r.id,
            cells: {
              email: r.email,
              product: (
                <Link href={`/admin/products/${r.product.id}`} className="hover:underline">
                  {r.product.name}
                  {r.size && <span className="text-world-muted"> · {r.size}</span>}
                </Link>
              ),
              now: r.notifiedAt ? <Badge>Told</Badge> : v && v.stock > 0 ? <Badge tone="good">Back in stock</Badge> : <Badge tone="bad">Still out</Badge>,
              createdAt: <span className="text-world-muted">{dateTime(r.createdAt)}</span>,
            },
          };
        })}
        bulk={[{ label: "Mark as told", action: markNotified }]}
        empty={<EmptyState icon={<InventoryIcon />} title="No one is waiting" body="When a customer asks to hear when a size is back, they are listed here." />}
      />
      <p className="mt-3 text-[0.82rem] text-world-muted">Once mail is connected, customers are told automatically when their size returns. Until then, write to them and mark them as told.</p>
    </div>
  );
}
