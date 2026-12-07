import type { Metadata } from "next";
import Link from "next/link";
import { db, readJson } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/auth";
import { ELEMENTS, PRODUCT_STATUS } from "@/lib/admin/constants";
import { money } from "@/lib/admin/format";
import { readList } from "@/lib/admin/list";
import { PRODUCT_SORTS, productWhere } from "@/lib/admin/queries";
import { productsByStock, STOCK_STATE, stockState, type StockState } from "@/lib/admin/stock";
import { DataTable } from "@/components/admin/DataTable";
import { DownloadIcon, GridIcon, ListIcon, PlusIcon, ProductsIcon, UploadIcon } from "@/components/admin/icons";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { TableToolbar } from "@/components/admin/TableToolbar";
import { Badge, ButtonLink, card, EmptyState, StatusBadge, Thumb } from "@/components/admin/ui";
import { bulkArchive, bulkCategory, bulkDelete, bulkFeature, bulkPublish, bulkUnpublish } from "./actions";

export const instant = false;
export const metadata: Metadata = { title: "Products" };

export default async function ProductsPage({ searchParams }: PageProps<"/admin/products">) {
  await requireAdmin("products");
  const s = readList(await searchParams, PRODUCT_SORTS, "sortOrder", "asc");
  const stock = await productsByStock();
  const state = s.get("stock") as StockState | "";
  const where = productWhere(s, state && state in STOCK_STATE ? stock.by[state] : undefined);
  const [total, products, categories] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({ where, orderBy: { [s.sort]: s.dir }, skip: s.skip, take: s.take, include: { category: true, variants: { select: { stock: true } } } }),
    db.category.findMany({ orderBy: [{ parentId: "asc" }, { sortOrder: "asc" }] }),
  ]);
  const grid = s.get("view") === "grid";
  const query = new URLSearchParams(s.params);
  const viewHref = (v: string) => {
    const q = new URLSearchParams(query);
    if (v === "grid") q.set("view", "grid");
    else q.delete("view");
    return `/admin/products${q.toString() ? `?${q}` : ""}`;
  };
  const catOptions = categories.map((c) => [c.id, c.parentId ? `— ${c.name}` : c.name] as const);
  const rows = products.map((p) => {
    const units = p.variants.reduce((n, v) => n + v.stock, 0);
    const st = stockState(p.madeToOrder, units, stock.threshold);
    return { p, units, st, cover: readJson<{ src: string }[]>(p.images, [])[0]?.src };
  });
  const badges = (r: (typeof rows)[number]) => (
    <span className="flex flex-wrap gap-1">
      {r.p.featured && <Badge tone="gold">Featured</Badge>}
      {r.p.isNew && <Badge tone="ink">New</Badge>}
      {r.st === "SOLD_OUT" && <Badge tone="bad">Sold out</Badge>}
    </span>
  );
  const filtered = Object.keys(s.params).some((k) => !["sort", "dir", "page", "size", "view"].includes(k));

  return (
    <>
      <PageHeader
        title="Products"
        subtitle="Every piece of the house: its photographs, prices, sizes and stock."
        actions={
          <>
            <ButtonLink href="/admin/products/import" small>
              <UploadIcon /> Import CSV
            </ButtonLink>
            <ButtonLink href={`/admin/export/products${query.toString() ? `?${query}` : ""}`} small external>
              <DownloadIcon /> Export CSV
            </ButtonLink>
            <ButtonLink href="/admin/products/new" variant="primary" small className="sm:hidden">
              <PlusIcon /> Add product
            </ButtonLink>
          </>
        }
      />
      <PageBody>
        <TableToolbar
          search="Name, SKU or tag"
          filters={[
            { name: "status", label: "Status", options: [...Object.entries(PRODUCT_STATUS).map(([k, v]) => [k, v.label] as const), ["ALL", "Including archived"]] },
            { name: "element", label: "Collection", options: Object.entries(ELEMENTS) },
            { name: "category", label: "Category", options: [...catOptions, ["none", "No category"]] },
            { name: "stock", label: "Stock", options: Object.entries(STOCK_STATE).map(([k, v]) => [k, v.label] as const) },
            { name: "badge", label: "Badge", options: [["featured", "Featured"], ["new", "New"]] },
          ]}
        >
          <div className="flex rounded-[10px] border border-(--admin-line) bg-house-white p-0.5 shadow-[0_1px_2px_rgba(22,18,14,0.05)]" role="group" aria-label="View">
            <Link href={viewHref("table")} aria-label="Table" aria-current={!grid} className={`flex size-8 items-center justify-center rounded-lg ${!grid ? "bg-house-ink text-house-ivory" : "text-world-muted hover:text-world-text"}`}>
              <ListIcon />
            </Link>
            <Link href={viewHref("grid")} aria-label="Grid" aria-current={grid} className={`flex size-8 items-center justify-center rounded-lg ${grid ? "bg-house-ink text-house-ivory" : "text-world-muted hover:text-world-text"}`}>
              <GridIcon />
            </Link>
          </div>
        </TableToolbar>

        {grid ? (
          <>
            {rows.length === 0 ? (
              <div className={card}>
                <EmptyState icon={<ProductsIcon />} title={filtered ? "No products match" : "No products yet"} body={filtered ? "Try another search or filter." : "Add the first piece of the house."} action={<ButtonLink href="/admin/products/new" variant="primary">Add product</ButtonLink>} />
              </div>
            ) : (
              <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                {rows.map((r) => (
                  <li key={r.p.id}>
                    <Link href={`/admin/products/${r.p.id}`} className={`${card} group block overflow-hidden transition-[border-color,transform] duration-500 hover:-translate-y-0.5 hover:border-world-text/25`}>
                      <div className="relative aspect-[4/5] bg-world-text/5">
                        {/* eslint-disable-next-line @next/next/no-img-element -- admin thumbnails */}
                        {r.cover && <img src={r.cover} alt="" loading="lazy" className="size-full object-cover object-top transition-transform duration-700 group-hover:scale-[1.03]" />}
                        {(r.p.featured || r.p.isNew || r.st === "SOLD_OUT") && <span className="absolute left-2 top-2 rounded-full bg-world-bg/92 p-1 backdrop-blur">{badges(r)}</span>}
                        <span className="absolute right-2 top-2 rounded-full bg-world-bg/92 p-1 backdrop-blur">
                          <StatusBadge map={PRODUCT_STATUS} value={r.p.status} />
                        </span>
                      </div>
                      <div className="p-3.5">
                        <p className="truncate text-[0.92rem]">{r.p.name}</p>
                        <p className="mt-0.5 flex items-center justify-between gap-2 text-[0.82rem] text-world-muted">
                          <span className="tabular-nums text-world-text">{r.p.price === null ? "On request" : money(r.p.price)}</span>
                          <span>{r.p.madeToOrder ? "Made to order" : `${r.units} in stock`}</span>
                        </p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {total > s.take && (
              <p className="mt-4 text-center text-[0.86rem] text-world-muted">
                Showing {rows.length} of {total}.{" "}
                <Link href={`${viewHref("grid")}&page=${s.page + 1}`} className="underline underline-offset-4">
                  Next page
                </Link>
              </p>
            )}
          </>
        ) : (
          <DataTable
            caption="Products"
            total={total}
            page={s.page}
            pageSize={s.pageSize}
            columns={[
              { key: "name", label: "Product", sortable: true },
              { key: "sku", label: "SKU", from: "xl" },
              { key: "category", label: "Category", from: "lg" },
              { key: "price", label: "Price", sortable: true, align: "right" },
              { key: "sale", label: "Compare at", align: "right", from: "xl" },
              { key: "stock", label: "Stock", from: "md" },
              { key: "status", label: "Status", from: "sm" },
              { key: "badges", label: "Badges", from: "lg" },
            ]}
            rows={rows.map((r) => ({
              id: r.p.id,
              href: `/admin/products/${r.p.id}`,
              cells: {
                name: (
                  <span className="flex items-center gap-3">
                    <Thumb src={r.cover} />
                    <span className="min-w-0">
                      <Link href={`/admin/products/${r.p.id}`} className="block max-w-[16rem] truncate hover:underline">
                        {r.p.name}
                      </Link>
                      <span className="text-[0.78rem] text-world-muted">{ELEMENTS[r.p.element as keyof typeof ELEMENTS] ?? r.p.element}</span>
                    </span>
                  </span>
                ),
                sku: <span className="font-mono text-[0.78rem] text-world-muted">{r.p.sku ?? "—"}</span>,
                category: <span className="text-world-muted">{r.p.category?.name ?? "—"}</span>,
                price: r.p.price === null ? <span className="text-world-muted">On request</span> : money(r.p.price),
                sale: r.p.compareAtPrice ? <span className="text-world-muted line-through">{money(r.p.compareAtPrice)}</span> : "—",
                stock: r.p.madeToOrder ? <span className="text-world-muted">Made to order</span> : <span className={r.st === "SOLD_OUT" ? "text-house-oxblood" : r.st === "LOW" ? "text-world-accent" : ""}>{r.units} in stock</span>,
                status: <StatusBadge map={PRODUCT_STATUS} value={r.p.status} />,
                badges: badges(r),
              },
            }))}
            bulk={[
              { label: "Publish", action: bulkPublish },
              { label: "Unpublish", action: bulkUnpublish },
              { label: "Mark featured", action: bulkFeature },
              { label: "Move", action: bulkCategory, choose: { name: "categoryId", label: "To category", options: [...catOptions, ["none", "No category"]] } },
              { label: "Archive", action: bulkArchive },
              { label: "Delete", action: bulkDelete, variant: "danger", confirm: { title: "Delete these products?", body: "They are removed for good, with their sizes and reviews. Past orders keep their lines. Archive instead to hide them.", label: "Delete", danger: true } },
            ]}
            empty={<EmptyState icon={<ProductsIcon />} title={filtered ? "No products match" : "No products yet"} body={filtered ? "Try another search or filter." : "Add the first piece of the house."} action={<ButtonLink href="/admin/products/new" variant="primary">Add product</ButtonLink>} />}
          />
        )}
      </PageBody>
    </>
  );
}
