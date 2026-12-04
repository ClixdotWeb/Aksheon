"use client";

import { useState } from "react";
import type { Action } from "./forms";
import { ActionForm, Checkbox, FieldGrid, Input, Select, SubmitButton, Textarea, Toggle } from "./forms";
import { ImagesEditor, ProductPicker, RichText, VariantsEditor, type Img, type VariantRow } from "./editors";
import { Card } from "./ui";

export type ProductFormValues = {
  id?: string;
  name: string;
  slug: string;
  description: string;
  element: string;
  gender: string;
  categoryId: string;
  price: string;
  compareAtPrice: string;
  costPrice: string;
  sku: string;
  barcode: string;
  status: string;
  featured: boolean;
  isNew: boolean;
  madeToOrder: boolean;
  leadTimeDays: string;
  fabric: string;
  technique: string;
  care: string;
  weightGrams: string;
  lengthCm: string;
  widthCm: string;
  heightCm: string;
  seoTitle: string;
  seoDescription: string;
  tags: string;
  images: Img[];
  variants: VariantRow[];
  relatedIds: string[];
  customizable: boolean;
  subtitle: string;
  stylingTip: string;
  /** One a line: "Title: what it means" */
  highlights: string;
  availability: string;
  /** NONE: no early requests; OPEN: taking them; PAUSED: shown as paused (atelier full) */
  early: "NONE" | "OPEN" | "PAUSED";
  earlySoonest: string;
};

/**
 * Add or edit a product: the story and photographs on the left; price, organisation and
 * visibility on the right; then sizes and stock, shipping and search. One Save for all of it.
 */
export function ProductForm({
  values,
  action,
  categories,
  elements,
  products,
  footer,
}: {
  values: ProductFormValues;
  action: Action;
  categories: readonly (readonly [string, string])[];
  elements: readonly (readonly [string, string])[];
  products: { id: string; name: string }[];
  footer?: React.ReactNode;
}) {
  const [mto, setMto] = useState(values.madeToOrder);
  const [title, setTitle] = useState(values.name);
  const [slug, setSlug] = useState(values.slug);
  const autoSlug = title.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  return (
    <ActionForm action={action} className="grid gap-6 xl:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <div className="flex min-w-0 flex-col gap-6">
        <Card title="The piece">
          <div className="flex flex-col gap-5">
            <Input label="Title" name="name" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Pure Khadi Cotton Co-ord Set" />
            <Input
              label="Address"
              name="slug"
              value={slug}
              placeholder={autoSlug || "made-from-the-title"}
              onChange={(e) => setSlug(e.target.value)}
              hint={`The page: /product/${slug || autoSlug || "…"}`}
            />
            <Input label="Line under the name" name="subtitle" defaultValue={values.subtitle} placeholder="e.g. Hand-painted leaf print wide-leg pants & V-neck kimono top" />
            <RichText label="Description" name="description" defaultValue={values.description} rows={7} />
          </div>
        </Card>

        <Card title="On the product page">
          <div className="flex flex-col gap-5">
            <Textarea label="Highlights" name="highlights" rows={4} defaultValue={values.highlights} hint="One a line, as Title: what it means. E.g. Artisan crafted: hand-painted leaf motifs." />
            <Textarea label="Styling note" name="stylingTip" rows={2} defaultValue={values.stylingTip} hint="How the house would wear it." />
          </div>
        </Card>

        <Card title="Photographs">
          <ImagesEditor name="images" label="" defaultValue={values.images} />
        </Card>

        <Card title="Sizes, variants & stock">
          <VariantsEditor name="variants" defaultValue={values.variants} />
        </Card>

        <Card title="Details">
          <div className="flex flex-col gap-5">
            <FieldGrid cols={3}>
              <Input label="Fabric" name="fabric" defaultValue={values.fabric} />
              <Input label="Technique" name="technique" defaultValue={values.technique} />
              <Input label="Care" name="care" defaultValue={values.care} />
            </FieldGrid>
            <p className="label-caps -mb-2 text-[0.6rem] text-world-muted">Weight & parcel</p>
            <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
              <Input label="Weight (g)" name="weightGrams" inputMode="numeric" defaultValue={values.weightGrams} />
              <Input label="Length (cm)" name="lengthCm" inputMode="numeric" defaultValue={values.lengthCm} />
              <Input label="Width (cm)" name="widthCm" inputMode="numeric" defaultValue={values.widthCm} />
              <Input label="Height (cm)" name="heightCm" inputMode="numeric" defaultValue={values.heightCm} />
            </div>
          </div>
        </Card>

        <Card title="Search engines">
          <div className="flex flex-col gap-5">
            <Input label="SEO title" name="seoTitle" defaultValue={values.seoTitle} placeholder={title} hint="Up to about 60 characters." />
            <Input label="SEO description" name="seoDescription" defaultValue={values.seoDescription} hint="Up to about 155 characters." />
          </div>
        </Card>
      </div>

      <div className="flex min-w-0 flex-col gap-6">
        <Card title="Visibility">
          <div className="flex flex-col gap-4">
            <Select
              label="Status"
              name="status"
              defaultValue={values.status}
              options={[
                ["ACTIVE", "Active: on the shop"],
                ["DRAFT", "Draft: hidden"],
                ["ARCHIVED", "Archived: hidden, kept for records"],
              ]}
            />
            <Toggle label="Featured" name="featured" defaultChecked={values.featured} hint="Shown among the featured pieces." />
            <Toggle label="Marked new" name="isNew" defaultChecked={values.isNew} />
          </div>
        </Card>

        <Card title="Price">
          <div className="flex flex-col gap-5">
            <Input label="Price (₹)" name="price" inputMode="numeric" defaultValue={values.price} placeholder="e.g. 28000" hint="Whole rupees, tax included." />
            <Checkbox label="Price on request (shows “Price to be confirmed”)" name="priceOnRequest" defaultChecked={values.id !== undefined && values.price === ""} />
            <FieldGrid>
              <Input label="Compare-at (₹)" name="compareAtPrice" inputMode="numeric" defaultValue={values.compareAtPrice} hint="The earlier price, if any." />
              <Input label="Cost (₹)" name="costPrice" inputMode="numeric" defaultValue={values.costPrice} hint="Never shown." />
            </FieldGrid>
            <FieldGrid>
              <Input label="SKU" name="sku" defaultValue={values.sku} />
              <Input label="Barcode" name="barcode" defaultValue={values.barcode} />
            </FieldGrid>
          </div>
        </Card>

        <Card title="Organisation">
          <div className="flex flex-col gap-5">
            <Select label="Collection" name="element" defaultValue={values.element} options={elements} />
            <Select label="Category" name="categoryId" defaultValue={values.categoryId} placeholder="No category" options={categories} />
            <Select
              label="For"
              name="gender"
              defaultValue={values.gender}
              options={[
                ["women", "Women"],
                ["men", "Men"],
                ["unisex", "Everyone"],
              ]}
            />
            <Input label="Tags" name="tags" defaultValue={values.tags} hint="Separated by commas: help the search find it." />
          </div>
        </Card>

        <Card title="Making">
          <div className="flex flex-col gap-4">
            <Toggle label="Made to order" name="madeToOrder" defaultChecked={values.madeToOrder} onChange={setMto} hint="Made when ordered: never sold out." />
            {mto && <Input label="Making time (days)" name="leadTimeDays" inputMode="numeric" defaultValue={values.leadTimeDays} />}
            <Input label="Dispatch line" name="availability" defaultValue={values.availability} placeholder={mto ? "Made to order: ready in about … days" : "Ready to ship"} hint="Shown above the buttons. Empty: written from the making time." />
            {mto && (
              <>
                <Select
                  label="Request early order"
                  name="early"
                  defaultValue={values.early}
                  options={[
                    ["NONE", "Not offered"],
                    ["OPEN", "Open: clients may ask for it sooner"],
                    ["PAUSED", "Paused: the atelier is full"],
                  ]}
                />
                <Input label="Soonest it can be made (days)" name="earlySoonest" inputMode="numeric" defaultValue={values.earlySoonest} hint="The earliest date a client may ask for. Requests arrive in Custom orders → Early orders." />
              </>
            )}
            <Toggle label="Offer made to measure" name="customizable" defaultChecked={values.customizable} hint="Adds Custom size on the product page." />
          </div>
        </Card>

        <Card title="Complete the look">
          <ProductPicker name="relatedIds" label="Related pieces" options={products.filter((p) => p.id !== values.id)} defaultValue={values.relatedIds} />
        </Card>

        <div className="sticky bottom-4 z-10 flex flex-wrap items-center gap-2 rounded-2xl border border-world-text/10 bg-world-bg/95 p-3 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.4)] backdrop-blur">
          <SubmitButton className="flex-1">{values.id ? "Save changes" : "Create product"}</SubmitButton>
          {footer}
        </div>
      </div>
    </ActionForm>
  );
}
