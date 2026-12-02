// Development seed data for The Fit, The Earth, The Art and The Future (CLAUDE.md §11.5),
// so each world's page shows its own pieces — plus The Couture's bridal lehengas and
// sherwanis beside the Swarnamayura collection. Real content lives in the CMS.
// PRICES ARE PLACEHOLDERS and photographs are stand-ins (lib/media.ts) until product shoots.
import type { ElementId } from "@/themes/types";
import type { Product } from "@/lib/types";
import { photo, type PhotoKey } from "@/lib/media";

type Piece = {
  slug: string;
  name: string;
  category: string;
  gender: Product["gender"];
  price: number;
  description: string;
  fabric: string;
  technique: string;
  sizes: string[];
  madeToOrder?: number; // lead time in days
  shots: [PhotoKey, PhotoKey];
};

const pieces: Partial<Record<ElementId, Piece[]>> = {
  couture: [
    { slug: "couture-palace-bridal-lehenga", name: "The Palace Bridal Lehenga", category: "Lehengas", gender: "women", price: 285000, description: "Red silk worked edge to edge in gold zardozi, made for the vows in a palace courtyard.", fabric: "Silk", technique: "Zardozi, hand embroidery", sizes: ["XS", "S", "M", "L"], madeToOrder: 75, shots: ["bridal-palace", "bridal-gold-veil"] },
    { slug: "couture-maroon-velvet-lehenga", name: "Maroon Velvet Lehenga", category: "Lehengas", gender: "women", price: 245000, description: "Deep maroon velvet with a heavy gold border, cut to move slowly and catch candlelight.", fabric: "Silk velvet", technique: "Gold zari embroidery", sizes: ["XS", "S", "M", "L"], madeToOrder: 70, shots: ["maroon-bridal", "red-gold-detail"] },
    { slug: "couture-durbar-night-lehenga", name: "The Durbar Night Lehenga", category: "Lehengas", gender: "women", price: 225000, description: "A red bridal lehenga for the evening, its embroidery built to glow under lamplight.", fabric: "Silk", technique: "Hand embroidery", sizes: ["XS", "S", "M", "L"], madeToOrder: 65, shots: ["lehenga-night", "red-gold-bride"] },
    { slug: "couture-ivory-zardozi-sherwani", name: "Ivory Zardozi Sherwani", category: "Sherwanis", gender: "men", price: 165000, description: "Ivory raw silk embroidered in tonal zardozi, worn with a red safa and stole.", fabric: "Raw silk", technique: "Zardozi, hand embroidery", sizes: ["S", "M", "L", "XL"], madeToOrder: 55, shots: ["white-sherwani-turban", "cream-sherwani-door"] },
    { slug: "couture-gilded-cream-sherwani", name: "Gilded Cream Sherwani", category: "Sherwanis", gender: "men", price: 148000, description: "Cream silk with a gilded floral trellis, finished by hand at the collar and cuffs.", fabric: "Silk", technique: "Hand embroidery", sizes: ["S", "M", "L", "XL"], madeToOrder: 50, shots: ["cream-sherwani-door", "white-sherwani-window"] },
  ],
  fit: [
    { slug: "fit-easy-bandhgala", name: "The Olive Easy Suit", category: "Jackets", gender: "men", price: 32000, description: "A soft-shouldered olive jacket cut loose, worn over a striped shirt or a plain tee.", fabric: "Wool blend", technique: "Tailored, half-lined", sizes: ["S", "M", "L", "XL"], shots: ["fit-olive-suit", "fit-olive-suit-pose"] },
    { slug: "fit-night-pantsuit", name: "The Night Pantsuit", category: "Co-ords", gender: "women", price: 46000, description: "A sharp black pantsuit with a deep lapel and a wide, easy trouser, from desk to dinner.", fabric: "Wool crepe", technique: "Tailored", sizes: ["XS", "S", "M", "L"], shots: ["fit-pantsuit", "fit-blazer-shades"] },
    { slug: "fit-teal-pinstripe-blazer", name: "Teal Pinstripe Blazer", category: "Jackets", gender: "women", price: 34000, description: "Teal with a fine chalk stripe, cut a little long to wear over everything.", fabric: "Wool blend", technique: "Tailored", sizes: ["XS", "S", "M", "L"], shots: ["fit-teal-pinstripe", "fit-pantsuit"] },
    { slug: "fit-blazer-dress", name: "The Blazer Dress", category: "Co-ords", gender: "women", price: 29000, description: "An oversized black blazer worn as a dress, belted at the waist, with boots.", fabric: "Wool blend", technique: "Tailored", sizes: ["XS", "S", "M", "L"], shots: ["fit-blazer-shades", "fit-teal-pinstripe"] },
    { slug: "fit-easy-biker", name: "The Easy Biker", category: "Jackets", gender: "women", price: 38000, description: "A soft black leather biker, worn with denim and a smile.", fabric: "Lambskin leather", technique: "Hand finished", sizes: ["XS", "S", "M", "L"], shots: ["fit-leather-jacket", "fit-street-crouch"] },
  ],
  // The Earth: natural fibres, undyed or plant-dyed, made slowly.
  earth: [
    { slug: "earth-linen-pinafore", name: "Linen Pinafore Dress", category: "Dresses", gender: "women", price: 24000, description: "Natural linen, cut loose and tied in a soft bow at the back.", fabric: "Handwoven linen", technique: "Handloom", sizes: ["XS", "S", "M", "L"], madeToOrder: 25, shots: ["earth-linen-pinafore", "earth-linen-pinafore-detail"] },
    { slug: "earth-ivory-slip", name: "Raw Silk Slip Dress", category: "Dresses", gender: "women", price: 32000, description: "Undyed raw silk, cut on the bias so it moves like water.", fabric: "Raw silk", technique: "Bias cut", sizes: ["XS", "S", "M", "L"], madeToOrder: 30, shots: ["earth-ivory-slip", "earth-ivory-slip-detail"] },
    { slug: "earth-hand-knit", name: "Hand-Knit Oatmeal Jumper", category: "Knitwear", gender: "unisex", price: 18000, description: "Undyed wool, knitted by hand in an easy, generous shape.", fabric: "Undyed wool", technique: "Hand-knit", sizes: ["S", "M", "L"], madeToOrder: 21, shots: ["earth-hand-knit", "earth-hand-knit-detail"] },
    { slug: "earth-wool-coat", name: "Ivory Wool Coat", category: "Coats", gender: "women", price: 46000, description: "A long coat in undyed ivory wool, cut to be worn open.", fabric: "Undyed wool", technique: "Hand finished", sizes: ["XS", "S", "M", "L"], madeToOrder: 35, shots: ["earth-wool-coat", "earth-wool-coat-detail"] },
  ],
  // The Art: sculptural pieces, made and finished by hand (the same works that hang in its museum).
  art: [
    { slug: "art-vermilion-bloom", name: "Vermilion Bloom Gown", category: "Gowns", gender: "women", price: 168000, description: "Silk organza pleated by hand and wound into a single sculpted bloom at the hip.", fabric: "Silk organza", technique: "Hand pleating", sizes: ["XS", "S", "M", "L"], madeToOrder: 60, shots: ["art-red-pleats", "art-red-pleats-detail"] },
    { slug: "art-sea-foam", name: "Sea Foam Gown", category: "Gowns", gender: "women", price: 152000, description: "Ivory tulle set in hundreds of fine pleats that break over the body like surf.", fabric: "Silk tulle", technique: "Hand pleating", sizes: ["XS", "S", "M", "L"], madeToOrder: 55, shots: ["art-white-pleats", "art-white-pleats-detail"] },
    { slug: "art-blue-hour", name: "Blue Hour Dress", category: "Dresses", gender: "women", price: 96000, description: "Silk painted by hand in washes of blue and violet, then gathered into soft relief.", fabric: "Silk", technique: "Hand-painted", sizes: ["XS", "S", "M", "L"], madeToOrder: 40, shots: ["art-painted-blue", "art-painted-blue-detail"] },
    { slug: "art-rose-mantle", name: "Rose Mantle Dress", category: "Dresses", gender: "women", price: 118000, description: "Rose taffeta built up in ruffles to a sculpted mantle at the shoulders.", fabric: "Silk taffeta", technique: "Hand-ruffled", sizes: ["XS", "S", "M", "L"], madeToOrder: 50, shots: ["art-rose-ruffles", "art-rose-ruffles-detail"] },
    { slug: "art-flight-coat", name: "Flight Coat", category: "Coats", gender: "unisex", price: 134000, description: "A long coat layered with feathered silk, made to move as you walk.", fabric: "Silk", technique: "Hand-cut feathering", sizes: ["S", "M", "L"], madeToOrder: 45, shots: ["art-feather-coat", "art-feather-coat-detail"] },
    { slug: "art-garden-of-mirrors", name: "Garden of Mirrors Suit", category: "Suits", gender: "women", price: 88000, description: "A black suit cut close and finished by hand, worn with sculpted red gloves.", fabric: "Wool", technique: "Hand tailoring", sizes: ["XS", "S", "M", "L"], madeToOrder: 35, shots: ["art-green-room", "art-green-room-detail"] },
    { slug: "art-harlequin", name: "Harlequin Dress", category: "Dresses", gender: "women", price: 124000, description: "Organza in a harlequin of beaded panels, with balloon sleeves set by hand.", fabric: "Organza", technique: "Hand beadwork", sizes: ["XS", "S", "M", "L"], madeToOrder: 50, shots: ["art-harlequin", "art-harlequin-detail"] },
    { slug: "art-tidewater", name: "Tidewater Gown", category: "Gowns", gender: "women", price: 176000, description: "Teal organza cut in fine ribbons and pleated into waves around the body.", fabric: "Silk organza", technique: "Hand pleating", sizes: ["XS", "S", "M", "L"], madeToOrder: 65, shots: ["art-teal-pleats", "art-teal-pleats-detail"] },
  ],
  // The Future: sculpted, metallic, experimental.
  future: [
    { slug: "future-white-bomber", name: "Sculpted White Bomber", category: "Jackets", gender: "unisex", price: 92000, description: "A white bomber cut in sculpted panels and fastened with silver buckles.", fabric: "Structured cloth", technique: "Precision tailoring", sizes: ["S", "M", "L"], madeToOrder: 45, shots: ["future-white-bomber", "future-white-bomber-detail"] },
    { slug: "future-white-column", name: "The White Column Set", category: "Co-ords", gender: "women", price: 78000, description: "A high-neck tunic and wide trousers in one clean line of white, drawn close at the waist.", fabric: "Structured cloth", technique: "Precision tailoring", sizes: ["XS", "S", "M", "L"], madeToOrder: 35, shots: ["future-white-column", "future-white-column-detail"] },
    { slug: "future-white-spines", name: "Spine Bodice", category: "Bodices", gender: "women", price: 118000, description: "A white sculpted bodice set by hand with translucent spines.", fabric: "Neoprene and resin", technique: "Hand set", sizes: ["XS", "S", "M", "L"], madeToOrder: 60, shots: ["future-white-spines", "future-white-spines-detail"] },
    { slug: "future-metallic-suit", name: "Mirror Visor Suit", category: "Suits", gender: "unisex", price: 104000, description: "A close metallic suit worn with a mirrored visor.", fabric: "Metallic weave", technique: "Bonded seams", sizes: ["S", "M", "L"], madeToOrder: 50, shots: ["future-metallic-suit", "future-metallic-suit-detail"] },
  ],
};


// The Luxe Linen Set: a photograph per size, as cutouts taken from the size chart (the chart's plain
// crops, size-*.jpg, come from scripts/split-size-chart.mjs). Its price is a placeholder, as all are.
const LINEN = "/assets/products/luxe-linen-set";
const luxeLinenSet: Product = {
  id: "prd_the_luxe_linen_set",
  slug: "the-luxe-linen-set",
  name: "The Luxe Linen Set",
  element: "earth",
  category: "Co-ords",
  gender: "women",
  price: 28000,
  description:
    "A relaxed shirt and wide-leg trousers in soft cream linen. The shirt has an open collar, two chest pockets and sleeves made to be rolled; the trousers sit high at the waist and fall straight to the floor. Worn together, or apart.",
  variants: ["XS", "S", "M", "L", "XL"].map((size) => ({ id: `v_${size}`, size, available: true })),
  fabric: "Cream linen",
  technique: "Relaxed tailoring",
  care: "Dry clean only",
  madeToOrder: true,
  leadTimeDays: 25,
  tags: ["luxe linen set", "linen set", "linen", "co-ord set", "luxe"],
  images: {
    front: { src: `${LINEN}/size-m.jpg`, alt: "A relaxed cream linen shirt and matching wide-leg trousers, worn with gold hoops and cuffs" },
    sizes: {
      XS: `${LINEN}/size-xs.webp`,
      S: `${LINEN}/size-s.webp`,
      M: `${LINEN}/size-m.webp`,
      L: `${LINEN}/size-l.webp`,
      XL: `${LINEN}/size-xl.webp`,
    },
  },
  completeTheLookIds: [],
  customizable: true,
};

// The Red Banarasi Silk Saree: photographed in every size, front, side and back (XS1, XS2, XS3 …).
const BANARASI = "/assets/collections/collection-banner/productsize";
const BANARASI_SIZES = ["XS", "S", "M", "L", "XL"];
const BANARASI_STAGE = "/assets/collections/couture/red-banarasi-saree/cutouts-v5";
export const redBanarasiSaree: Product = {
  id: "prd_red_banarasi_silk_saree",
  slug: "red-banarasi-silk-saree",
  name: "Red Banarasi Silk Saree", // TODO: final name
  element: "couture",
  category: "Sarees",
  gender: "women",
  price: null, // TODO: price in whole rupees
  description: "TODO: description of the Red Banarasi Silk Saree.",
  variants: BANARASI_SIZES.map((size) => ({ id: `v_${size}`, size, available: true })),
  fabric: "Banarasi silk",
  madeToOrder: false,
  availability: "Availability to be confirmed", // TODO: ready to ship, or made to order and in how long
  images: {
    front: { src: `${BANARASI}/M1.jpeg`, alt: "Red Banarasi Silk Saree in size M, front view" },
    back: { src: `${BANARASI}/M3.jpeg`, alt: "Red Banarasi Silk Saree in size M, back view" },
  },
  // The stage: the models cut out of the campaign photographs (XS1 … XL3), all the same height on one
  // canvas, feet on one floor line, as the Luxe Linen Set's cutouts are.
  modelStage: {
    defaultSize: "M",
    modelAspect: "520 / 876",
    sizes: Object.fromEntries(
      BANARASI_SIZES.map((size) => [
        size,
        (["front", "side", "back"] as const).map((view) => ({
          src: `${BANARASI_STAGE}/${size.toLowerCase()}-${view}.webp`,
          alt: `Red Banarasi silk saree with a gold zari border and gold butta, worn in size ${size}, ${view} view`,
        })),
      ]),
    ),
  },
  completeTheLookIds: [],
  customizable: true,
};

const worldPieces: Product[] = (Object.keys(pieces) as ElementId[]).flatMap((element) =>
  (pieces[element] ?? []).map((p) => ({
    id: `prd_${p.slug.replace(/-/g, "_")}`,
    slug: p.slug,
    name: p.name,
    element,
    category: p.category,
    gender: p.gender,
    price: p.price,
    description: p.description,
    variants: p.sizes.map((size) => ({ id: `v_${size}`, size, available: true })),
    fabric: p.fabric,
    technique: p.technique,
    care: "Dry clean only",
    madeToOrder: Boolean(p.madeToOrder),
    leadTimeDays: p.madeToOrder,
    images: { front: photo(p.shots[0]), back: photo(p.shots[1]) },
    completeTheLookIds: [],
    customizable: true,
  })),
);

// The Red Banarasi Silk Saree leads the house's catalogue: lib/commerce puts it first.
export const worldProducts: Product[] = [redBanarasiSaree, ...worldPieces, luxeLinenSet];
