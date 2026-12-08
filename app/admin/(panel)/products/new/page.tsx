import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin/auth";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { ProductForm } from "@/components/admin/ProductForm";
import { saveProduct } from "../actions";
import { productFormOptions } from "../options";

export const instant = false;
export const metadata: Metadata = { title: "Add product" };

export default async function NewProduct() {
  await requireAdmin("products");
  const options = await productFormOptions();
  return (
    <>
      <PageHeader title="Add product" subtitle="A new piece: saved as a draft until you make it active." back={{ href: "/admin/products", label: "Products" }} />
      <PageBody>
        <ProductForm
          action={saveProduct}
          {...options}
          values={{
            name: "", slug: "", description: "", element: "couture", gender: "women", categoryId: "", price: "", compareAtPrice: "", costPrice: "", sku: "", barcode: "",
            status: "DRAFT", featured: false, isNew: true, madeToOrder: false, leadTimeDays: "", fabric: "", technique: "", care: "", weightGrams: "", lengthCm: "", widthCm: "", heightCm: "",
            seoTitle: "", seoDescription: "", tags: "", images: [], variants: [], relatedIds: [], customizable: true,
            subtitle: "", stylingTip: "", highlights: "", availability: "", early: "NONE", earlySoonest: "", personalise: [], sizeSurcharge: "", sizeExtraDays: "", sizeChart: null, tryOn: true,
          }}
        />
      </PageBody>
    </>
  );
}
