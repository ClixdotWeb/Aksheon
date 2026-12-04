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

// The Pure Khadi Cotton Co-ord Set, for women and for men: a beige V-neck top over emerald wide-leg
// pants with a hand-painted leaf print, photographed in a sunlit courtyard. Handcrafted to order, so it
// can be asked for sooner (earlyOrder) and the atelier says whether it can be done. Price to be confirmed.
const KHADI = "/assets/products/theearth";
const khadiShared = {
  element: "earth",
  category: "Co-ords",
  price: null, // TODO: price in whole rupees
  fabric: "Pure handwoven khadi cotton",
  technique: "Hand-painted leaf print",
  care: "Gentle hand wash in cold water; dry in shade",
  madeToOrder: true,
  leadTimeDays: 21,
  availability: "Handcrafted to order: dispatched in 2 to 3 weeks",
  earlyOrder: { open: true, soonestDays: 7 },
  completeTheLookIds: [],
  customizable: true,
  stylingTip:
    "Complete the look with chunky wooden bead jewellery, a woven tote bag, and tan leather flat sandals for an effortlessly grounded, bohemian aesthetic.",
} satisfies Partial<Product>;
const khadiHighlights = (who: "women" | "men"): Product["highlights"] => [
  { title: "Authentic fabric", body: "Made from 100% pure, sustainable khadi cotton that softens with every wash." },
  { title: "Artisan crafted", body: "Bespoke hand-painted leaf motifs: no two pieces are exactly alike." },
  {
    title: "Comfort-first design",
    body: who === "women" ? "Stretchy paperbag waist, breathable loose fit, and convenient side pockets." : "Smocked elastic waist, breathable loose fit, and deep side pockets.",
  },
  { title: "Versatile styling", body: "Ideal for summer travel, casual workdays, resort wear, or lounging in style." },
];
const khadiWomen: Product = {
  ...khadiShared,
  id: "prd_pure_khadi_coord_women",
  slug: "pure-khadi-cotton-coord-set-women",
  name: "Pure Khadi Cotton Co-ord Set for Women",
  subtitle: "Hand-painted leaf print wide-leg pants & V-neck kimono top",
  seoTitle: "Pure Khadi Cotton Co-ord Set for Women | Hand-Painted Leaf Print Wide-Leg Pants & V-Neck Kimono Top",
  gender: "women",
  description:
    "Elevate your everyday wardrobe with this eco-friendly, pure khadi co-ord set. Crafted from breathable, handwoven khadi fabric, this two-piece outfit features a chic beige V-neck top with wide elbow-length sleeves and high-waisted emerald-green wide-leg pants. Subtle, hand-painted leaf prints add an organic, artisanal touch to the trousers, while the smocked elastic waistband and spacious pockets ensure all-day comfort.",
  highlights: khadiHighlights("women"),
  variants: ["XS", "S", "M", "L", "XL"].map((size) => ({ id: `v_${size}`, size, available: true })),
  tags: ["khadi", "khadi cotton", "co-ord set", "leaf print", "hand-painted", "kimono top", "wide-leg pants", "green", "beige", "women"],
  images: {
    front: { src: `${KHADI}/the-erthw1.png`, alt: "Beige khadi V-neck kimono top with elbow-length sleeves over emerald-green wide-leg pants with a hand-painted leaf print, front view" },
    back: { src: `${KHADI}/the-erthw4.png`, alt: "The khadi co-ord set from the back: the loose beige top and the smocked waist of the emerald pants" },
    details: [
      { src: `${KHADI}/the-erthw2.png`, alt: "The khadi co-ord set in movement, the emerald wide-leg pants swinging with each step" },
      { src: `${KHADI}/the-erthw3.png`, alt: "The khadi co-ord set from the side, a hand in the pocket of the emerald wide-leg pants" },
    ],
  },
};
const khadiMen: Product = {
  ...khadiShared,
  id: "prd_pure_khadi_coord_men",
  slug: "pure-khadi-cotton-coord-set-men",
  name: "Pure Khadi Cotton Co-ord Set for Men",
  subtitle: "Hand-painted leaf print wide-leg pants & V-neck top",
  seoTitle: "Pure Khadi Cotton Co-ord Set for Men | Hand-Painted Leaf Print Wide-Leg Pants & V-Neck Top",
  gender: "men",
  description:
    "An easy, eco-friendly co-ord set in pure khadi. Crafted from breathable, handwoven khadi fabric, this two-piece outfit pairs a relaxed beige V-neck top with wide short sleeves and emerald-green wide-leg pants. Subtle, hand-painted leaf prints add an organic, artisanal touch to the trousers, while the smocked elastic waistband and deep pockets keep it comfortable all day.",
  highlights: khadiHighlights("men"),
  variants: ["S", "M", "L", "XL"].map((size) => ({ id: `v_${size}`, size, available: true })),
  tags: ["khadi", "khadi cotton", "co-ord set", "leaf print", "hand-painted", "wide-leg pants", "green", "beige", "men", "menswear"],
  images: {
    front: { src: `${KHADI}/the-erthm1.png`, alt: "Relaxed beige khadi V-neck top with wide short sleeves over emerald-green wide-leg pants with a hand-painted leaf print, front view" },
    back: { src: `${KHADI}/the-erthm2.png`, alt: "The men's khadi co-ord set from the back: the loose beige top and the smocked waist of the emerald pants" },
    details: [{ src: `${KHADI}/the-erthm3.png`, alt: "The men's khadi co-ord set, seated on a stone wall, the emerald pants falling loose" }],
  },
};

// Indigo Bloom: an oatmeal khadi tunic embroidered in indigo, over midnight-indigo wide-leg trousers with
// embroidered hems. Front, side and back, photographed against a blue wall. Price to be confirmed.
const indigoBloom: Product = {
  ...khadiShared,
  id: "prd_indigo_bloom_coord_women",
  slug: "indigo-bloom-khadi-coord-set-women",
  name: "Indigo Bloom Pure Khadi Co-ord Set for Women",
  subtitle: "Hand-embroidered V-neck tunic & wide-leg palazzo trousers",
  seoTitle: "Indigo Bloom Hand-Embroidered Pure Khadi Women Co-Ord Set",
  gender: "women",
  description:
    "Rooted in heritage and designed for effortless everyday luxury, this two-piece co-ord set brings together the breathable, textured charm of pure handspun khadi with intricate artisanal embroidery. Featuring a relaxed tunic paired with flowing wide-leg trousers, this ensemble moves seamlessly from slow mornings to creative afternoons.",
  fabric: "100% pure handspun, handwoven khadi cotton",
  technique: "Hand embroidery",
  highlights: [
    { title: "Fabric", body: "100% pure handspun, handwoven khadi cotton. Naturally breathable, lightweight, and softer with every wash." },
    { title: "Colour palette", body: "An unbleached oatmeal, raw ecru top paired with deep midnight-indigo trousers." },
    { title: "Style & silhouette", body: "A relaxed, boxy tunic with a deep V-neckline, drop shoulders and wide three-quarter sleeves, over high-waisted wide-leg palazzo trousers with side pockets." },
    { title: "Embroidery", body: "Delicate folk-inspired floral and vine motifs in contrasting indigo thread along the V-neckline and sleeve cuffs, with statement border work along the trouser hems." },
  ],
  stylingTip:
    "For the day, keep it grounded with worn-in white canvas sneakers and a matching embroidered indigo sling or tote. To elevate it, swap the sneakers for tan leather kolhapuris or strappy block heels, and layer oxidised silver jhumkas and a chunky tribal necklace to frame the V-neckline.",
  variants: ["XS", "S", "M", "L", "XL"].map((size) => ({ id: `v_${size}`, size, available: true })),
  tags: ["khadi", "khadi cotton", "co-ord set", "indigo", "embroidered", "hand embroidery", "palazzo", "wide-leg", "tunic", "ecru", "oatmeal", "women"],
  images: {
    front: { src: `${KHADI}/indigo-bloom-1.png`, alt: "Oatmeal khadi tunic with indigo floral embroidery at the V-neckline and cuffs, over midnight-indigo wide-leg trousers with embroidered hems, front view" },
    back: { src: `${KHADI}/indigo-bloom-3.png`, alt: "The Indigo Bloom co-ord set from the back: the boxy ecru tunic and the indigo trousers' embroidered border" },
    details: [{ src: `${KHADI}/indigo-bloom-2.png`, alt: "The Indigo Bloom co-ord set from the side, a hand in the pocket of the indigo palazzo trousers" }],
  },
};

// Indigo Trim: a sand khadi pullover with indigo geometric borders, over indigo knee-length shorts with an
// embroidered hem. Front, side and back, against the same blue wall as Indigo Bloom. Price to be confirmed.
const indigoTrim: Product = {
  ...khadiShared,
  id: "prd_indigo_trim_coord_men",
  slug: "indigo-trim-khadi-shirt-shorts-men",
  name: "Indigo Trim Pure Khadi Shirt & Shorts for Men",
  subtitle: "Relaxed embroidered crew-neck shirt & drawstring shorts",
  seoTitle: "Indigo Trim Pure Khadi Relaxed Men Shirt & Shorts Co-Ord",
  gender: "men",
  description:
    "Effortless, grounded, and built for warm-weather comfort, this men’s co-ord set reimagines traditional khadi for a modern, laid-back wardrobe. Crafted from pure, airy khadi cotton, the relaxed silhouette and subtle geometric embroidery offer a refined yet easygoing aesthetic for resort days, weekend lounging, or coastal getaways.",
  fabric: "100% pure handspun, handwoven khadi cotton",
  technique: "Hand embroidery",
  highlights: [
    { title: "Fabric", body: "100% pure handspun, handwoven khadi cotton, prized for its organic slub texture, breathability and temperature-regulating comfort." },
    { title: "Colour palette", body: "A natural unbleached ecru, sand top paired with deep indigo-blue shorts." },
    { title: "Style & silhouette", body: "A relaxed, drop-shoulder crew-neck pullover with three-quarter sleeves and a curved hem, over tailored-yet-relaxed knee-length shorts with an elasticated drawstring waist and deep side pockets." },
    { title: "Embroidery", body: "Clean, minimalist geometric borders in contrasting indigo along the neckline, cuffs and shirt hem, mirrored by a delicate floral-geometric trim along the hem of the shorts." },
  ],
  stylingTip:
    "For resort and beach days, pair it with off-white woven leather mules, espadrilles or tan leather slides, and layered oxidised silver chains. Or wear the pieces apart: the embroidered ecru top with relaxed linen trousers or light-wash denim, the indigo shorts with a crisp white linen shirt.",
  variants: ["S", "M", "L", "XL"].map((size) => ({ id: `v_${size}`, size, available: true })),
  tags: ["khadi", "khadi cotton", "co-ord set", "indigo", "embroidered", "hand embroidery", "shorts", "shirt", "resort", "ecru", "sand", "men", "menswear"],
  images: {
    front: { src: `${KHADI}/indigo-trim-1.png`, alt: "Sand khadi crew-neck shirt with indigo geometric borders at the neck, cuffs and hem, over indigo knee-length shorts with an embroidered hem, front view" },
    back: { src: `${KHADI}/indigo-trim-3.png`, alt: "The Indigo Trim co-ord from the back: the relaxed ecru shirt with its curved hem, and the indigo shorts' embroidered trim" },
    details: [{ src: `${KHADI}/indigo-trim-2.png`, alt: "The Indigo Trim co-ord from the side, a hand in the pocket of the indigo drawstring shorts" }],
  },
};

// The Maroon Kurta Set: a sleeveless maroon khadi kurta with cream and rust yoke embroidery, over ecru
// wide-leg trousers. Front, side and back, in a red-brick lane. Price to be confirmed.
const maroonKurta: Product = {
  ...khadiShared,
  id: "prd_maroon_kurta_set_men",
  slug: "maroon-embroidered-khadi-kurta-set-men",
  name: "Maroon Embroidered Khadi Kurta Set for Men",
  subtitle: "Sleeveless embroidered kurta & wide-leg ecru trousers",
  seoTitle: "Men Maroon Embroidered Sleeveless Khadi Kurta & Trousers Set",
  gender: "men",
  description:
    "Designed for warm-weather ease and statement craft, this relaxed men’s co-ord pairs a sleeveless deep maroon kurta with breezy, wide-leg ecru trousers. Detailed with bold folk-inspired neckline embroidery in earthy cream and rust tones.",
  fabric: "100% pure handspun, handwoven khadi cotton",
  technique: "Hand embroidery",
  highlights: [
    { title: "Fabric", body: "100% pure handspun, handwoven khadi cotton." },
    { title: "Colour", body: "Deep maroon and natural ecru." },
    { title: "Style & embroidery", body: "A relaxed sleeveless slit-neck tunic with ornate yoke embroidery, paired with straight wide-leg khadi pants." },
  ],
  stylingTip: "Pair with tan leather kolhapuri sandals and layered beaded or oxidised silver jewellery for a grounded, contemporary look.",
  variants: ["S", "M", "L", "XL"].map((size) => ({ id: `v_${size}`, size, available: true })),
  tags: ["khadi", "khadi cotton", "kurta", "kurta set", "sleeveless", "maroon", "ecru", "embroidered", "hand embroidery", "wide-leg", "men", "menswear"],
  images: {
    front: { src: `${KHADI}/maroon-kurta-1.png`, alt: "Sleeveless maroon khadi kurta with cream and rust folk embroidery at the slit neckline and yoke, over ecru wide-leg trousers, front view" },
    back: { src: `${KHADI}/maroon-kurta-3.png`, alt: "The maroon kurta set from the back: the plain maroon kurta and the loose ecru trousers" },
    details: [{ src: `${KHADI}/maroon-kurta-2.png`, alt: "The maroon kurta set from the side, leaning on a brick wall, a hand in the pocket of the ecru trousers" }],
  },
};

// The Maroon Halter Set: a maroon khadi halter with ivory and rust floral embroidery and a tasselled
// handkerchief hem, over an ecru tiered maxi skirt. Front, side (seated) and back, in the same red-brick
// lane as the men's kurta set. Price to be confirmed.
const maroonHalter: Product = {
  ...khadiShared,
  id: "prd_maroon_halter_set_women",
  slug: "maroon-embroidered-khadi-halter-skirt-set-women",
  name: "Maroon Embroidered Khadi Halter & Skirt Set for Women",
  subtitle: "Folk-embroidered halter top & tiered maxi skirt",
  seoTitle: "Women Maroon Folk-Embroidered Khadi Halter & Tiered Skirt Set",
  gender: "women",
  description:
    "Bohemian ease meets artisanal heritage in this breathable two-piece co-ord. Featuring a rich maroon halter-neck crop top with intricate floral embroidery and tassel trim, paired with a flowing, unbleached ecru tiered maxi skirt with a drawstring waist.",
  fabric: "100% pure handspun, handwoven khadi cotton",
  technique: "Hand embroidery",
  highlights: [
    { title: "Fabric", body: "100% pure handspun, handwoven khadi cotton." },
    { title: "Colour", body: "Deep maroon and raw ecru." },
    { title: "Style & embroidery", body: "A handkerchief-hem halter top with warm ivory and rust floral threadwork and tassel trim, over an airy tiered maxi skirt with a drawstring waist." },
  ],
  stylingTip: "Style with oxidised silver chokers, stacked bangles and tan gladiator sandals for an effortless festival or resort look.",
  variants: ["XS", "S", "M", "L", "XL"].map((size) => ({ id: `v_${size}`, size, available: true })),
  tags: ["khadi", "khadi cotton", "co-ord set", "halter", "crop top", "tiered skirt", "maxi skirt", "maroon", "ecru", "embroidered", "hand embroidery", "boho", "women"],
  images: {
    front: { src: `${KHADI}/maroon-halter-1.png`, alt: "Maroon khadi halter top with ivory and rust floral embroidery and a tasselled handkerchief hem, over an ecru tiered maxi skirt, front view" },
    back: { src: `${KHADI}/maroon-halter-3.png`, alt: "The maroon halter set from the back: the halter tied at the neck and waist, and the ecru tiered skirt" },
    details: [{ src: `${KHADI}/maroon-halter-2.png`, alt: "The maroon halter set seated against a brick wall, the ecru tiered skirt falling in soft folds" }],
  },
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

// The Red Banarasi Silk Saree leads the house's catalogue: lib/commerce puts it first. The khadi
// co-ord sets (Indigo Bloom first) lead The Earth.
export const worldProducts: Product[] = [redBanarasiSaree, maroonHalter, maroonKurta, indigoTrim, indigoBloom, khadiWomen, khadiMen, ...worldPieces, luxeLinenSet];
