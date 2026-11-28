import { getProducts } from "@/lib/commerce";
import { HomeHero } from "@/components/home/HomeHero";
import { StylingRibbonSection } from "@/components/house/StylingRibbonSection";
import {
  CuratedSeason,
  Designer,
  FiveWorlds,
  HeritageStatement,
  NewArrivals,
  BeautyFeature,
} from "@/components/home/sections";

// Home — "The Maison" (CLAUDE.md §4.1). World: house, opening in The Couture.
// TODO: first-visit Entrance (logo light-sweep) — components/house/Entrance.tsx.
export default async function HomePage() {
  const products = await getProducts();
  return (
    <>
      <HomeHero />
      <HeritageStatement />
      <CuratedSeason />
      <FiveWorlds />
      <NewArrivals products={products.slice(0, 8)} />
      <StylingRibbonSection />
      <BeautyFeature />
      <Designer />
    </>
  );
}
