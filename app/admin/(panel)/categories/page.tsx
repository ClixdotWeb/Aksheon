import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/auth";
import { ImageField } from "@/components/admin/editors";
import { ActionButton, ActionForm, FieldGrid, Input, Select, SubmitButton, Textarea, Toggle } from "@/components/admin/forms";
import { CategoriesIcon, EyeIcon, EyeOffIcon, TrashIcon } from "@/components/admin/icons";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { SortableList } from "@/components/admin/SortableList";
import { Badge, ButtonLink, Card, EmptyState, Thumb } from "@/components/admin/ui";
import { deleteCategory, reorderCategories, saveCategory, toggleCategory } from "./actions";

export const instant = false;
export const metadata: Metadata = { title: "Categories" };

export default async function CategoriesPage({ searchParams }: PageProps<"/admin/categories">) {
  await requireAdmin("categories");
  const editing = String((await searchParams).edit ?? "");
  const cats = await db.category.findMany({ orderBy: { sortOrder: "asc" }, include: { _count: { select: { products: true } } } });
  const parents = cats.filter((c) => !c.parentId);
  const childrenOf = (id: string) => cats.filter((c) => c.parentId === id);
  const total = (id: string) => (cats.find((c) => c.id === id)?._count.products ?? 0) + childrenOf(id).reduce((n, c) => n + c._count.products, 0);
  const current = editing && editing !== "new" ? cats.find((c) => c.id === editing) : undefined;

  const row = (c: (typeof cats)[number], child = false) => (
    <div className={`flex items-center gap-3 py-2.5 ${child ? "" : ""}`}>
      <Thumb src={c.image} size="size-9" />
      <div className="min-w-0 flex-1">
        <Link href={`/admin/categories?edit=${c.id}`} scroll={false} className={`block truncate hover:underline ${current?.id === c.id ? "font-medium" : ""}`}>
          {c.name}
        </Link>
        <span className="text-[0.78rem] text-world-muted">
          /{c.slug} · {child ? c._count.products : total(c.id)} {(child ? c._count.products : total(c.id)) === 1 ? "product" : "products"}
        </span>
      </div>
      {!c.visible && <Badge>Hidden</Badge>}
      <ActionButton action={toggleCategory} values={{ id: c.id }} variant="ghost" title={c.visible ? "Hide" : "Show"}>
        {c.visible ? <EyeIcon /> : <EyeOffIcon />}
      </ActionButton>
    </div>
  );

  return (
    <>
      <PageHeader title="Categories" subtitle="How the house's pieces are grouped: drag to set the order they appear in." actions={<ButtonLink href="/admin/categories?edit=new" variant="primary" small>Add category</ButtonLink>} />
      <PageBody className={`grid gap-6 ${editing ? "xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]" : "max-w-4xl"}`}>
        <Card title="All categories" bodyClassName="px-3 py-2 md:px-4">
          {parents.length === 0 ? (
            <EmptyState icon={<CategoriesIcon />} title="No categories yet" body="Group the pieces, e.g. Clothing, with Sarees and Lehengas inside." action={<ButtonLink href="/admin/categories?edit=new" variant="primary">Add category</ButtonLink>} />
          ) : (
            <SortableList
              label="Top-level categories"
              save={reorderCategories}
              items={parents.map((p) => ({
                id: p.id,
                node: (
                  <div>
                    {row(p)}
                    {childrenOf(p.id).length > 0 && (
                      <div className="mb-2 ml-6 border-l border-world-text/10 pl-2">
                        <SortableList label={`Inside ${p.name}`} save={reorderCategories} items={childrenOf(p.id).map((c) => ({ id: c.id, node: row(c, true) }))} />
                      </div>
                    )}
                  </div>
                ),
              }))}
            />
          )}
        </Card>

        {(editing === "new" || current) && (
          <Card
            key={current?.id ?? "new"}
            title={current ? `Edit ${current.name}` : "New category"}
            action={
              <Link href="/admin/categories" scroll={false} className="text-[0.84rem] text-world-muted hover:text-world-text">
                Close
              </Link>
            }
            className="self-start xl:sticky xl:top-24"
          >
            <ActionForm action={saveCategory} className="flex flex-col gap-5">
              {current && <input type="hidden" name="id" value={current.id} />}
              <FieldGrid>
                <Input label="Name" name="name" defaultValue={current?.name} />
                <Input label="Address" name="slug" defaultValue={current?.slug} placeholder="From the name" />
              </FieldGrid>
              <Select label="Inside" name="parentId" defaultValue={current?.parentId ?? ""} placeholder="Top level" options={parents.filter((p) => p.id !== current?.id).map((p) => [p.id, p.name] as const)} />
              <Textarea label="Description" name="description" rows={3} defaultValue={current?.description ?? ""} />
              <ImageField name="image" label="Image or banner" defaultValue={current?.image} />
              <Toggle label="Shown on the shop" name="visible" defaultChecked={current?.visible ?? true} />
              <FieldGrid>
                <Input label="SEO title" name="seoTitle" defaultValue={current?.seoTitle ?? ""} />
                <Input label="SEO description" name="seoDescription" defaultValue={current?.seoDescription ?? ""} />
              </FieldGrid>
              <SubmitButton>{current ? "Save category" : "Add category"}</SubmitButton>
            </ActionForm>
            {current && (
              <div className="mt-5 border-t border-world-text/8 pt-5">
                <ActionButton
                  action={deleteCategory}
                  values={{ id: current.id }}
                  variant="danger"
                  confirm={{
                    title: `Delete ${current.name}?`,
                    body: total(current.id)
                      ? `${total(current.id)} ${total(current.id) === 1 ? "product is" : "products are"} still in it. They will be left without a category${childrenOf(current.id).length ? ", and its sub-categories move up a level" : ""}. Move them first if you want to keep them grouped.`
                      : "Nothing is in it, so nothing else changes.",
                    label: "Delete",
                    danger: true,
                  }}
                >
                  <TrashIcon /> Delete category
                </ActionButton>
              </div>
            )}
          </Card>
        )}
      </PageBody>
    </>
  );
}
