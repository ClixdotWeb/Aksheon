import { notFound } from "next/navigation";
import { worlds } from "@/themes";
import { getProduct } from "@/lib/commerce";
import { WorldFrame } from "@/components/house/WorldFrame";

// A product page wears the skin of the Element it belongs to.
export default async function ProductLayout({ children, params }: LayoutProps<"/product/[slug]">) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();
  return <WorldFrame theme={worlds[product.element]}>{children}</WorldFrame>;
}
