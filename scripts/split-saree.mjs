// Cuts the red Banarasi saree sheet into its 15 photographs (5 sizes × 3 poses).
//   node scripts/split-saree.mjs
// The sheet (ctrps1.jpeg) is only ever read. Crop only: nothing is resized or retouched.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const SOURCE = "public/assets/collections/collection-banner/ctrps1.jpeg";
const OUT = "public/assets/collections/couture/red-banarasi-saree";

// Measured on a 1536 × 1024 sheet; any other size is scaled to. The boxes miss the dividers and,
// in row 1, the printed size names.
const SHEET = { width: 1536, height: 1024 };
const COLUMNS = { xs: [0, 306], s: [312, 612], m: [616, 920], l: [925, 1228], xl: [1234, 1536] };
const ROWS = [[62, 356], [362, 690], [696, 1024]]; // side, front, back

const { width, height } = await sharp(SOURCE).metadata();
const X = (n) => Math.round((n * width) / SHEET.width);
const Y = (n) => Math.round((n * height) / SHEET.height);
const { data, info } = await sharp(SOURCE).removeAlpha().raw().toBuffer({ resolveWithObject: true });

/** The share of an edge (a column or row of pixels) as pale as a divider line. */
function pale(x0, y0, x1, y1) {
  let n = 0;
  let all = 0;
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const i = (y * info.width + x) * 3;
      all++;
      if (Math.min(data[i], data[i + 1], data[i + 2]) > 85) n++;
    }
  return n / all;
}

mkdirSync(OUT, { recursive: true });
for (const [size, [a, b]] of Object.entries(COLUMNS))
  for (const [i, [c, d]] of ROWS.entries()) {
    const [l, r, t, u] = [X(a), X(b), Y(c), Y(d)];
    // A divider runs the whole length of an edge; nothing in the photographs does.
    const worst = Math.max(pale(l, t, l + 1, u), pale(r - 1, t, r, u), pale(l, t, r, t + 1), pale(l, u - 1, r, u));
    if (worst > 0.5) throw new Error(`${size}-${i + 1}: a divider line shows at the edge of the crop`);
    const file = join(OUT, `${size}-${i + 1}.jpg`);
    await sharp(SOURCE)
      .extract({ left: l, top: t, width: r - l, height: u - t })
      .jpeg({ quality: 95, chromaSubsampling: "4:4:4" })
      .toFile(file);
    console.log(`${file}  x ${l}–${r}, y ${t}–${u}  (${r - l} × ${u - t}), palest edge ${(worst * 100).toFixed(0)}%`);
  }
