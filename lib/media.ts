// Stand-in photography (Unsplash License) until Akshéon's own campaign and product
// images arrive. Replace a file in /public/assets/stock (or point a key at a new file)
// and every layout using it updates. Credits: /public/assets/stock/CREDITS.md.

const photos = {
  "ivory-sari": "Ivory sari with a gold border and a statement necklace",
  "cream-sherwani-door": "Cream embroidered sherwani hanging before a golden door and flowers",
  "white-sherwani-window": "White embroidered sherwani with an emerald necklace, before a gilded window",
  "forest-saree": "A patterned saree in dappled forest light",
  "saree-between-trees": "Pink and orange silk saree with gold jewellery, between two trees",
  "seaside-saree": "Silk saree in coral and gold beside the sea",
  "green-silk-saree": "Sage green silk saree with layered gold jewellery",
  "blush-lehenga": "Blush pink embroidered lehenga with a matching veil",
  "white-sherwani-turban": "White embroidered sherwani with a red turban and stole",
  "kundan-portrait": "Kundan necklace and maang tikka with a red bridal drape",
  "lehenga-archway": "Embroidered lehenga in an old stone archway",
  "turmeric-lehenga": "Turmeric yellow and maroon lehenga with a sheer dupatta",
  "couple-ivory-gold": "Bride and groom in red and ivory-gold, a carved white palace behind",
  "bridal-palace": "Red bridal lehenga, full length, in a palace courtyard",
  "maroon-bridal": "Maroon velvet bridal lehenga with gold embroidery",
  "lehenga-night": "Red bridal lehenga at night, lights behind",
  "bridal-gold-veil": "Bridal portrait with a gold-embroidered veil",
  "red-gold-bride": "Red and gold bridal drape with heirloom jewellery",
  "bride-looking-down": "Bride in a red and gold sari, looking down",
  "bride-nath": "Bridal portrait with a gold nath and choker",
  "bridal-mehndi": "Bridal portrait with mehndi and a gold nath",
  "bridal-closeup": "Close portrait of bridal makeup and jewellery",
  "red-gold-sari": "Red and gold sari before a gilded backdrop",
  "purple-gold-sari": "Purple and gold silk sari, studio",
  "couple-turban": "Groom in a saffron turban beside the bride",
  "couple-road": "Bride and groom on a tree-lined road",
  "groom-garden": "Groom in an ivory sherwani in a white garden",
  "green-jacket": "Olive bandhgala with a red stole",
  "gold-embroidery-dark": "Gold metallic floral embroidery on dark silk",
  "gold-medallion-fabric": "Gold medallion brocade, close",
  "red-gold-detail": "Detail of red silk with gold zari embroidery",
  "red-gold-embroidery": "Red silk densely embroidered in gold, close",
  "makeup-eye": "A makeup artist applying gold eyeshadow",
  "makeup-blush": "A makeup artist at work in soft daylight",
  "glow-portrait": "Luminous skin, red lip and gold hoops",
  "atelier-mannequin": "A dress adjusted on a mannequin in the atelier",
  "atelier-cutting": "Cutting ivory fabric at the atelier table",
  // The five worlds (client-supplied art direction)
  // The Fit: young, energetic, confident, effortless — studio and street.
  "fit-suit-jump": "A young man in an olive suit and cargo trousers, mid-jump in a white studio",
  "fit-olive-suit": "An olive suit jacket worn loose over a striped shirt and tie, white studio",
  "fit-olive-suit-pose": "The olive suit jacket and cargo trousers, hands in the pockets, white studio",
  "fit-pantsuit": "A woman in a black tailored pantsuit against a dark painted backdrop",
  "fit-leather-jacket": "A smiling woman in a black leather jacket and pale blue jeans outdoors",
  "fit-street-crouch": "A woman in a red cutwork top and black trousers crouching on a tree-lined path",
  "fit-graffiti-wall": "A young woman in a navy puff-sleeve dress before a graffiti brick wall",
  "fit-indigo-kurta": "A man in an indigo kurta and straight trousers, studio",
  "fit-rose-kurta": "A man in a rose linen kurta shirt with a pen in the pocket",
  "fit-teal-pinstripe": "A woman in a teal pinstripe blazer beside a clothing rack, dark studio",
  "fit-blazer-shades": "A woman in an oversized black blazer, sunglasses and boots, studio",
  // The Art: sculptural, hand-finished pieces (Pexels; see CREDITS.md), each with a close detail
  "art-red-pleats": "A vermilion gown of hand-pleated organza wound into a sculpted bloom",
  "art-red-pleats-detail": "Vermilion organza in fine hand-set pleats, close",
  "art-white-pleats": "An ivory gown of hand-pleated tulle sweeping around the body in waves",
  "art-white-pleats-detail": "Ivory tulle pleats breaking like surf, close",
  "art-painted-blue": "A short dress painted by hand in washes of blue and violet, against a smoky backdrop",
  "art-painted-blue-detail": "Hand-painted blue and violet silk gathered in soft relief, close",
  "art-rose-ruffles": "A rose taffeta dress rising to a sculpted ruffled mantle, before an iron door",
  "art-rose-ruffles-detail": "Rose taffeta ruffles at the shoulders, close",
  "art-feather-coat": "A long coat layered with feathered silk, caught in motion",
  "art-feather-coat-detail": "Feathered silk panels of the coat in motion, close",
  "art-green-room": "A black tailored suit with sculpted red gloves in a green room with a bare branch",
  "art-green-room-detail": "The tailored black suit and red gloves, close",
  "art-harlequin": "A harlequin dress of beaded organza panels with balloon sleeves, in black and white",
  "art-harlequin-detail": "Beaded harlequin panels and a balloon sleeve, close",
  "art-teal-pleats": "A teal organza gown cut in fine ribbons and pleated into waves, on a dress form",
  "art-teal-pleats-detail": "Teal organza pleats rippling outward, close",
  // The Earth: natural fibres, made slowly (Pexels; see CREDITS.md)
  "earth-linen-pinafore": "A natural linen pinafore dress tied in a bow at the back",
  "earth-linen-pinafore-detail": "The linen bow and gathers at the back, close",
  "earth-ivory-slip": "An ivory slip dress in raw silk, in a sunlit room",
  "earth-ivory-slip-detail": "The ivory slip dress and its fine straps, close",
  "earth-hand-knit": "A hand-knit jumper in undyed oatmeal wool",
  "earth-hand-knit-detail": "The hand-knit stitch of the oatmeal jumper, close",
  "earth-wool-coat": "A long coat in undyed ivory wool, worn open",
  "earth-wool-coat-detail": "The ivory wool of the coat at the collar, close",
  // The Future: sculpted, metallic, experimental (Pexels; see CREDITS.md)
  "future-silver-sculpt": "A sculpted silver bodysuit traced with raised lines, on a blue ground",
  "future-silver-sculpt-detail": "The raised silver lines of the sculpted bodysuit, close",
  "future-silver-lame": "A silver lamé jacket and thigh-high boots, in a grey studio",
  "future-silver-lame-detail": "The silver lamé jacket, close",
  "future-white-spines": "A white sculptural bodice set with translucent spines, on black",
  "future-white-spines-detail": "The translucent spines of the white bodice, close",
  "future-metallic-suit": "A metallic suit and mirrored visor, in a volcanic landscape",
  "future-metallic-suit-detail": "The metallic suit and mirrored visor, close",
  "world-couture":"A palace room of gilded lattice; a figure in ivory and gold reclines before a framed portrait",
  "world-fit": "A figure in a dark tailored suit stands beside a bare driftwood branch and stones in a pale studio",
  "world-earth": "Mirrored monoliths stand in desert sand, draped with handwoven rugs",
  "world-earth-garden": "A rope swing hanging before a wall of ferns, palms and moss on a patch of grass, lit softly in a dark studio",
  "world-art": "A figure faces a painted backdrop of wild grasses under a studio light",
  "world-future": "A dress form stands alone among dark, sculpted drapes",
} as const;

export type PhotoKey = keyof typeof photos;

export function photo(key: PhotoKey) {
  return { src: `/assets/stock/${key}.jpg`, alt: photos[key] };
}

/** Stand-in imagery per world until each world's campaign is shot (CLAUDE.md §12). */
export const WORLD_PHOTO = {
  couture: "world-couture",
  fit: "world-fit",
  earth: "world-earth-garden",
  art: "world-art",
  future: "world-future",
} as const satisfies Record<string, PhotoKey>;

/** Stand-in imagery for the Swarnamayura looks, in look order. */
export const LOOK_PHOTOS: PhotoKey[] = ["turmeric-lehenga", "white-sherwani-window", "couple-ivory-gold"];
