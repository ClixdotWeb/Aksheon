import { notFound } from "next/navigation";
import { house, worlds } from "@/themes";
import { getProduct } from "@/lib/commerce";
import { WorldFrame } from "@/components/house/WorldFrame";

// A product page wears the skin of the Element it belongs to.
export default async function ProductLayout({ children, params }: LayoutProps<"/product/[slug]">) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();
  // The Couture's pages are ivory; its dark palette is kept for its scroll and campaign art.
  return <WorldFrame theme={product.element === "couture" ? house : worlds[product.element]}>{children}</WorldFrame>;
}
