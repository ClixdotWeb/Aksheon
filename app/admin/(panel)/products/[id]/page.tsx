import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db, readJson } from "@/lib/db";
import type { Personalisation } from "@/lib/personalise";
import type { SizeChart } from "@/lib/size-engine";
import { requireAdmin } from "@/lib/admin/auth";
import { ActionButton } from "@/components/admin/forms";
import { CopyIcon, ExternalIcon, TrashIcon } from "@/components/admin/icons";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { ProductForm } from "@/components/admin/ProductForm";
import { ButtonLink } from "@/components/admin/ui";
import { deleteProduct, duplicateProduct, saveProduct } from "../actions";
import { productFormOptions } from "../options";

export const instant = false;

export async function generateMetadata({ params }: PageProps<"/admin/products/[id]">): Promise<Metadata> {
  const p = await db.product.findUnique({ where: { id: (await params).id }, select: { name: true } });
  return { title: p?.name ?? "Product" };
}

const str = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n));

export default async function EditProduct({ params }: PageProps<"/admin/products/[id]">) {
  await requireAdmin("products");
  const p = await db.product.findUnique({ where: { id: (await params).id }, include: { variants: { orderBy: { sortOrder: "asc" } } } });
  if (!p) notFound();
  const options = await productFormOptions();
  const extra = readJson<{ customizable?: boolean; subtitle?: string; stylingTip?: string; highlights?: { title: string; body: string }[]; availability?: string; earlyOrder?: { open: boolean; soonestDays: number }; personalise?: Personalisation; sizeChart?: SizeChart; tryOn?: { enabled: boolean } }>(p.extra, {});
  return (
    <>
      <PageHeader
        title={p.name}
        subtitle={`Last saved ${p.updatedAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })}`}
        back={{ href: "/admin/products", label: "Products" }}
        actions={
          <>
            {p.status === "ACTIVE" && (
              <ButtonLink href={`/product/${p.slug}`} external small>
                View on the shop <ExternalIcon />
              </ButtonLink>
            )}
            <ActionButton action={duplicateProduct} values={{ id: p.id }}>
              <CopyIcon /> Duplicate
            </ActionButton>
            <ActionButton action={deleteProduct} values={{ id: p.id }} variant="danger" confirm={{ title: `Delete ${p.name}?`, body: "It is removed for good, with its sizes and reviews. Past orders keep their lines. Archive it instead to hide it.", label: "Delete", danger: true }}>
              <TrashIcon /> Delete
            </ActionButton>
          </>
        }
      />
      <PageBody>
        <ProductForm
          action={saveProduct}
          {...options}
          values={{
            id: p.id, name: p.name, slug: p.slug, description: p.description, element: p.element, gender: p.gender, categoryId: p.categoryId ?? "",
            price: str(p.price), compareAtPrice: str(p.compareAtPrice), costPrice: str(p.costPrice), sku: p.sku ?? "", barcode: p.barcode ?? "",
            status: p.status, featured: p.featured, isNew: p.isNew, madeToOrder: p.madeToOrder, leadTimeDays: str(p.leadTimeDays),
            fabric: p.fabric ?? "", technique: p.technique ?? "", care: p.care ?? "", weightGrams: str(p.weightGrams), lengthCm: str(p.lengthCm), widthCm: str(p.widthCm), heightCm: str(p.heightCm),
            seoTitle: p.seoTitle ?? "", seoDescription: p.seoDescription ?? "", tags: readJson<string[]>(p.tags, []).join(", "),
            images: readJson(p.images, []), relatedIds: readJson(p.relatedIds, []), customizable: extra.customizable ?? true,
            subtitle: extra.subtitle ?? "", stylingTip: extra.stylingTip ?? "", highlights: (extra.highlights ?? []).map((h) => (h.body ? `${h.title}: ${h.body}` : h.title)).join("\n"),
            availability: extra.availability ?? "", early: extra.earlyOrder ? (extra.earlyOrder.open ? "OPEN" : "PAUSED") : "NONE", earlySoonest: extra.earlyOrder?.soonestDays?.toString() ?? "",
            personalise: extra.personalise?.options ?? [], sizeSurcharge: str(extra.personalise?.sizeSurcharge), sizeExtraDays: str(extra.personalise?.sizeExtraDays), sizeChart: extra.sizeChart ?? null, tryOn: extra.tryOn?.enabled !== false,
            variants: p.variants.map((v) => ({ id: v.id, size: v.size ?? "", color: v.color ?? "", material: v.material ?? "", sku: v.sku ?? "", price: str(v.price), stock: String(v.stock), tryOnImage: v.tryOnImage ?? undefined })),
          }}
        />
      </PageBody>
    </>
  );
}
