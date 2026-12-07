import { getProducts } from "@/lib/commerce";
import { HomeHero } from "@/components/home/HomeHero";
import { LiveBanner } from "@/components/house/LiveBanner";
import { loadBanners } from "@/lib/commerce/house";
import { StylingRibbonSection } from "@/components/house/StylingRibbonSection";
import { BannerStage } from "@/components/home/BannerStage";
import { CollectionsCarousel } from "@/components/CollectionsCarousel";
import { BeautyBanner } from "@/components/home/BeautyBanner";
import {
  CuratedSeason,
  Designer,
  HeritageStatement,
  NewArrivals,
} from "@/components/home/sections";

// Home — "The Maison" (CLAUDE.md §4.1). World: house, opening in The Couture.
// TODO: first-visit Entrance (logo light-sweep) — components/house/Entrance.tsx.
export default async function HomePage() {
  // New arrivals: two from each collection but The Couture, whose pieces keep to their own pages.
  const banners = await loadBanners("HOME");
  const worlds = await Promise.all((["art", "fit", "earth", "future"] as const).map((element) => getProducts({ element })));
  const arrivals = [0, 1].flatMap((i) => worlds.flatMap((list) => list[i] ?? []));
  return (
    <>
      <HomeHero />
      <HeritageStatement />
      <LiveBanner banners={banners} />
      <CuratedSeason />
      <CollectionsCarousel />
      <NewArrivals products={arrivals} />
      {/* The Style, then Beauty wiping in over it as the page scrolls */}
      <BannerStage first={<StylingRibbonSection />} second={<BeautyBanner />} />
      <Designer />
    </>
  );
}
