// "New drops" lookbook for The Fit: full-length looks shot on light studio backgrounds, which
// the lookbook prints straight onto its paper. A look links to its piece when it shows one.
// Stand-in photography (credited in public/assets/stock/CREDITS.md, or supplied by the
// client); replace with Akshéon's own lookbook shoot.
import type { StaticImageData } from "next/image";
import { photo, type PhotoKey } from "@/lib/media";
import studioTee from "@/public/assets/collections/collection-banner/thefit1.jpg";
import studioPair from "@/public/assets/collections/collection-banner/thefit2.jpg";
import studioChair from "@/public/assets/collections/collection-banner/thefitbanner.jpg";
// fit-blazer-shades with its grey studio keyed to white, so it prints cleanly on the paper
import blazerOnPaper from "@/public/assets/stock/fit-blazer-shades-paper.jpg";

export type LookbookProduct = {
  id: string;
  image: string | StaticImageData;
  alt: string;
  /** When the look shows a piece in the shop: its page, name and price. */
  slug?: string;
  name?: string;
  price?: number;
  /**
   * "cutout" (default): the light studio vanishes into the paper and the model is printed
   * straight on it; `lift` brightens a pale-grey studio to paper white (≈ 255 ÷ its grey).
   * "photo": a darker studio is shown as a mounted print inside the page's margins.
   */
  print?: "cutout" | "photo";
  lift?: number;
};

const piece = (id: string, key: PhotoKey, slug: string, name: string, price: number, lift?: number): LookbookProduct => {
  const p = photo(key);
  return { id, image: p.src, alt: p.alt, slug, name, price, lift };
};

export const fitLookbook: LookbookProduct[] = [
  piece("nd-1", "fit-suit-jump", "fit-easy-bandhgala", "The Olive Easy Suit", 32000),
  { ...piece("nd-2", "fit-blazer-shades", "fit-blazer-dress", "The Blazer Dress", 29000), image: blazerOnPaper },
  { id: "nd-3", image: studioPair, alt: "Two models in brown sweatshirts and cream wide-leg trousers, studio", print: "photo" },
  piece("nd-4", "fit-olive-suit", "fit-easy-bandhgala", "The Olive Easy Suit", 32000),
  { id: "nd-5", image: studioChair, alt: "A black pin-dot blazer draped over a chrome chair, studio", print: "photo" },
  piece("nd-6", "fit-olive-suit-pose", "fit-easy-bandhgala", "The Olive Easy Suit", 32000),
  { id: "nd-7", image: studioTee, alt: "The back of an oversized cream T-shirt, worn with black trousers, studio", print: "photo" },
];
