// Brings The Fit's photographs (Unsplash License, credited in public/assets/stock/CREDITS.md)
// into the stock library at web size.
//   node scripts/fit-assets.mjs <folder with the downloaded originals>
// (The hero photo is shot on white; the page blends it with `multiply` instead of cutting it
// out — a cut-out lost the white sneaker soles to the white studio.)
import sharp from "sharp";
import { join } from "node:path";

const src = process.argv[2];
if (!src) throw new Error("usage: node scripts/fit-assets.mjs <download folder>");
const out = "public/assets/stock";

const PICKS = {
  "52zk40FRGQk": "fit-suit-jump",
  "OErXluZjZ28": "fit-olive-suit",
  "vEuokDIroSo": "fit-olive-suit-pose",
  "zDfYD7jkeks": "fit-pantsuit",
  "hGk3QNDdd6Q": "fit-leather-jacket",
  "4cCbxdO_7zM": "fit-street-crouch",
  "dxC8VXavT00": "fit-graffiti-wall",
  "sLRFg-VC2FY": "fit-indigo-kurta",
  "gLkRkNGKPss": "fit-rose-kurta",
  "QA5Z9_oiR-M": "fit-teal-pinstripe",
  "G8-CviDl3no": "fit-blazer-shades",
};

for (const [id, name] of Object.entries(PICKS)) {
  const info = await sharp(join(src, `${id}.jpg`))
    .resize({ width: 1400, withoutEnlargement: true })
    .jpeg({ quality: 80, mozjpeg: true })
    .toFile(join(out, `${name}.jpg`));
  console.log(`${name}.jpg ${info.width}x${info.height} ${Math.round(info.size / 1024)}KB`);
}
