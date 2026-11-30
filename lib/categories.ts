// The Season's Edit: the four categories on the home page, each with a page of its own
// (/shop/gowns …). TODO: CMS.
import type { StaticImageData } from "next/image";
import type { Product } from "@/lib/types";
import gowns from "@/public/assets/collections/collection-banner/earthbanner.jpg";
import coats from "@/public/assets/collections/collection-banner/sld4.jpg";
import suits from "@/public/assets/collections/collection-banner/erthn2.jpg";

export type Category = {
  slug: string;
  name: string;
  line: string;
  image: { src: string; alt: string };
  /** Where the crop sits, as a Tailwind object-position class written out in full. */
  crop: string;
  includes: (p: Product) => boolean;
};

const image = (photo: StaticImageData, alt: string) => ({ src: photo.src, alt });

export const CATEGORIES: Category[] = [
  {
    slug: "gowns",
    name: "Gowns",
    line: "Pleated, sculpted and finished by hand, for the evenings that are remembered.",
    image: image(gowns, "A sculptural gown of moss-green organza and trailing fronds on a dress form"),
    crop: "object-[50%_30%]",
    includes: (p) => p.category === "Gowns",
  },
  {
    slug: "coats",
    name: "Coats",
    line: "Long lines and quiet cloth, cut to be worn open and kept for years.",
    image: image(coats, "A long tan coat with a dark collar, worn in a bright fitting room"),
    crop: "object-[50%_30%]",
    includes: (p) => p.category === "Coats",
  },
  {
    slug: "suits",
    name: "Suits",
    line: "Soft shoulders and easy trousers, tailored to move with you.",
    image: image(suits, "A loose sage linen suit with a gold leaf brooch on the lapel, between tall hedges"),
    crop: "object-[50%_42%]",
    includes: (p) => /suit\b/i.test(p.name) && p.category !== "Bodysuits",
  },
  {
    slug: "knitwear",
    name: "Knitwear",
    line: "Undyed wool, knitted by hand in generous shapes.",
    image: { src: "/assets/stock/earth-hand-knit.jpg", alt: "A hand-knit jumper in undyed oatmeal wool" },
    crop: "object-[50%_30%]",
    includes: (p) => p.category === "Knitwear",
  },
];

/** The Couture's pieces keep to its own pages. */
export const piecesIn = (category: Category, products: Product[]) => products.filter((p) => p.element !== "couture" && category.includes(p));
