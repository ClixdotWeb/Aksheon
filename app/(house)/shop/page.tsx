import { getProducts } from "@/lib/commerce";
import { ELEMENT_IDS } from "@/themes/types";
import { worlds } from "@/themes";
import { ShopCatalogue } from "@/components/commerce/ShopCatalogue";

export const metadata = { title: "Shop" };

// Shop — every piece across the five collections, as the house's catalogue. World: house.
export default async function ShopPage() {
  const products = await getProducts();
  return <ShopCatalogue products={products} collections={ELEMENT_IDS.map((id) => ({ id, name: worlds[id].shortName }))} />;
}
