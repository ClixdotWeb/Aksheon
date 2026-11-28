// Builds the vertical, transparent Akshéon ribbon from the horizontal studio photograph.
//   node scripts/ribbon-vertical.mjs [stretch=1.25]
// 1. Rotate 90° clockwise: the ribbon runs top → bottom and "Akshéon" reads downward.
// 2. Luminance → alpha (the backdrop is near-black): fully transparent below LO, opaque above HI,
//    and the colour is "un-mixed" from the black (c / a) so soft edges keep no dark halo.
// 3. Trim, stretch vertically (non-uniform, ≤ 1.25×), cap at 1800px tall, export WebP + PNG,
//    plus a horizontal WebP for phones.
import sharp from "sharp";
import { join } from "node:path";

const dir = "public/assets/collections/collection-banner";
const stretch = Math.min(1.25, Math.max(1, Number(process.argv[2] ?? 1.25)));
const LO = 34; // the backdrop (with its vignette and noise) measures ≤ 30; the ribbon's edge starts ≈ 65
const HI = 92; // ribbon body, including the shaded backs of the twists, sits above this

const { data, info } = await sharp(join(dir, "ribbon.jpeg"))
  .rotate(90)
  .removeAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });

const { width, height } = info;
const out = Buffer.alloc(width * height * 4);
for (let i = 0, j = 0; i < data.length; i += 3, j += 4) {
  const r = data[i], g = data[i + 1], b = data[i + 2];
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  let a = (L - LO) / (HI - LO);
  a = a <= 0 ? 0 : a >= 1 ? 1 : a * a * (3 - 2 * a); // smoothstep: soft, clean edge
  if (a > 0) {
    // Remove the black that was mixed into partially covered pixels.
    out[j] = Math.min(255, r / a);
    out[j + 1] = Math.min(255, g / a);
    out[j + 2] = Math.min(255, b / a);
  }
  out[j + 3] = Math.round(a * 255);
}

const trimmed = await sharp(out, { raw: { width, height, channels: 4 } })
  .trim({ threshold: 1 })
  .png()
  .toBuffer({ resolveWithObject: true });

let w = trimmed.info.width;
let h = Math.round(trimmed.info.height * stretch);
if (h > 1800) {
  w = Math.round((w * 1800) / h);
  h = 1800;
}
const img = sharp(trimmed.data).resize(w, h, { fit: "fill", kernel: "lanczos3" });
await img.clone().webp({ quality: 88, alphaQuality: 100, effort: 6 }).toFile(join(dir, "ribbon-vertical.webp"));
await img.clone().png({ compressionLevel: 9 }).toFile(join(dir, "ribbon-vertical.png"));
// Phones: the same ribbon laid across the seam, reading left → right.
const flat = await img.clone().png().toBuffer();
await sharp(flat).rotate(-90).webp({ quality: 88, alphaQuality: 100, effort: 6 }).toFile(join(dir, "ribbon-horizontal.webp"));
console.log(`ribbon-vertical: ${w}x${h} (trimmed ${trimmed.info.width}x${trimmed.info.height}, stretch ${stretch}x) + ribbon-horizontal ${h}x${w}`);
