import type { Product } from "@/lib/types";

/**
 * How a piece is drawn on the size finder's figure: its cut (from the category and name), its sleeves,
 * and whether it carries a gold border. The colour is read from its photograph in the browser.
 */
export type GarmentKind = "saree" | "lehenga" | "gown" | "dress" | "kurta" | "shirt" | "blouse" | "jacket" | "trousers" | "set";
export type Sleeves = "long" | "elbow" | "short" | "none";
export type GarmentSpec = { kind: GarmentKind; sleeves: Sleeves; zari: boolean };

const RULES: [RegExp, GarmentKind][] = [
  [/saree|sari\b/i, "saree"],
  [/lehenga|ghagra/i, "lehenga"],
  [/gown|anarkali/i, "gown"],
  [/co-?ord|set\b|suit/i, "set"],
  [/dress|kaftan/i, "dress"],
  [/kurta|kurti|sherwani|tunic|bandhgala|achkan/i, "kurta"],
  [/blazer|jacket|coat|nehru/i, "jacket"],
  [/trouser|pant|palazzo|dhoti|skirt|salwar|jean/i, "trousers"],
  [/blouse|bodice|crop/i, "blouse"],
  [/shirt|top|knit|tee|vest/i, "shirt"],
];

export function garmentFor(product: Pick<Product, "category" | "name" | "subtitle" | "fabric" | "technique" | "description">): GarmentSpec {
  const said = `${product.category} ${product.name} ${product.subtitle ?? ""}`;
  // A name that says what the piece is ("Kurta Set", "Silk Saree") wins over a broad category ("Co-ords")
  const STRONG: GarmentKind[] = ["saree", "lehenga", "gown", "kurta"];
  const named = RULES.find(([re, k]) => STRONG.includes(k) && re.test(`${product.name} ${product.subtitle ?? ""}`))?.[1];
  const kind = named ?? RULES.find(([re]) => re.test(product.category))?.[1] ?? RULES.find(([re]) => re.test(said))?.[1] ?? "shirt";
  const all = `${said} ${product.fabric ?? ""} ${product.technique ?? ""}`;
  const zari = /zari|kasavu|banarasi|gold|tissue/i.test(all);
  const sleeves: Sleeves = /sleeveless|strapless/i.test(all)
    ? "none"
    : /short sleeve|cap sleeve|half sleeve/i.test(all)
      ? "short"
      : /elbow|three-quarter|3\/4/i.test(all)
        ? "elbow"
        : kind === "saree" || kind === "lehenga" || kind === "blouse"
          ? "short"
          : kind === "trousers"
            ? "none"
            : "long";
  return { kind, sleeves, zari };
}
