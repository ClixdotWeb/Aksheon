// The Future's lookbook: every image and every line of copy in one place. Add a photograph to
// IMAGES and use it in a Shot; change any wording in COPY. Crops are object-position (and an
// optional zoom), so the same photograph can appear several times without looking repeated.
import type { StaticImageData } from "next/image";
import ftr1 from "@/public/assets/collections/collection-banner/ftr1.jpg";
import ftr2 from "@/public/assets/collections/collection-banner/ftr2.jpg";
import ftr3 from "@/public/assets/collections/collection-banner/ftr3.jpg";
import ftr4 from "@/public/assets/collections/collection-banner/ftr4.jpg";

export const IMAGES = {
  ftr1: { src: ftr1, alt: "A white sculpted bomber jacket with silver buckles, worn with wraparound silver glasses" },
  ftr2: { src: ftr2, alt: "A crisp white shirt under a black corset belt and wide black trousers, on a stone street" },
  ftr3: { src: ftr3, alt: "A white high-neck tunic and wide trousers among mirrored monoliths under a blue sky" },
  ftr4: { src: ftr4, alt: "A black and ivory tailored look with a sculpted curved panel, in a lit white corridor" },
} satisfies Record<string, { src: StaticImageData; alt: string }>;

export type ImageKey = keyof typeof IMAGES;
/** One use of a photograph: which one, where its crop sits, how close, and an optional link. */
export type Shot = { img: ImageKey; pos?: string; zoom?: number; href?: string };

export const COPY = {
  wordmark: "Akshéon",
  year: "2027",
  collection: "The Future",
  yearLine: ["2027", "The Future", "Collection"],
  pillSub: "The Future · 27 Collection",
  statement: [
    "Akshéon's The Future began with a simple question: what will we want to wear when tomorrow arrives? Fluid silhouettes, soft structure and quiet tailoring meet fabrics chosen to last, not to trend.",
    "Built on a calm palette of ivory, stone and mist, punctuated by deep shadow tones, each piece is designed to move with you, from today into whatever comes next.",
  ],
  script: "Future dream",
  runwayIntro:
    "The Future collection reimagines everyday dressing for the years ahead: clean lines, adaptable layers and considered details that feel as right tomorrow as they do today.",
  runwayOutro: "Soft neutrals meet deep charcoal and muted sage. Signature accents run through the season, a quiet nod to what comes next.",
  splitTitle: "Future",
  splitSub: "Akshéon · The Future Collection",
};

/** Where each photograph appears, section by section. */
export const SHOTS = {
  heroBackdrop: { img: "ftr1", pos: "50% 30%" },
  hero: { img: "ftr1", pos: "50% 26%" },
  twoUp: [
    { img: "ftr2", pos: "50% 40%" },
    { img: "ftr3", pos: "50% 45%" },
  ],
  cinema: { img: "ftr4", pos: "50% 38%" },
  editorialLeft: [
    { img: "ftr2", pos: "50% 18%", zoom: 1.25 },
    { img: "ftr1", pos: "50% 70%" },
  ],
  editorialRight: { img: "ftr3", pos: "40% 70%", zoom: 1.15 },
  printBackdrop: { img: "ftr4", pos: "50% 62%", zoom: 2.4 },
  print: { img: "ftr1", pos: "50% 30%" },
  runway: [
    { img: "ftr1", pos: "50% 35%" },
    { img: "ftr2", pos: "50% 55%" },
    { img: "ftr3", pos: "50% 50%" },
    { img: "ftr4", pos: "50% 45%" },
    { img: "ftr2", pos: "50% 22%", zoom: 1.3 },
    { img: "ftr3", pos: "65% 25%", zoom: 1.3 },
  ],
  split: [
    { img: "ftr3", pos: "50% 40%" },
    { img: "ftr4", pos: "50% 40%" },
  ],
  finaleBackdrop: { img: "ftr2", pos: "55% 46%", zoom: 2.6 },
  finale: { img: "ftr3", pos: "50% 38%" },
} satisfies Record<string, Shot | Shot[]>;
