import "server-only";
import { db } from "@/lib/db";
import { ELEMENTS } from "@/lib/admin/constants";

/** The choices a product form offers: categories (children under their parents), collections, products. */
export async function productFormOptions() {
  const [cats, products] = await Promise.all([db.category.findMany({ orderBy: { sortOrder: "asc" } }), db.product.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } })]);
  const parents = cats.filter((c) => !c.parentId);
  const categories = parents.flatMap((p) => [[p.id, p.name] as const, ...cats.filter((c) => c.parentId === p.id).map((c) => [c.id, `— ${c.name}`] as const)]);
  return { categories, elements: Object.entries(ELEMENTS) as [string, string][], products };
}
