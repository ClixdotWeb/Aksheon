// Splits the Luxe Linen Set's size chart into one photograph per size.
//   node scripts/split-size-chart.mjs            crop just above the printed labels
//   node scripts/split-size-chart.mjs --labels   keep the label and measurements in the crop
//   … --out <folder>                             write somewhere else (to compare)
// The chart itself (sizechrt.jpeg, 1536 × 1024) is only ever read.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const SOURCE = "public/assets/collections/collection-banner/sizechrt.jpeg";
const args = process.argv.slice(2);
const labels = args.includes("--labels");
const out = args.includes("--out") ? args[args.indexOf("--out") + 1] : "public/assets/products/luxe-linen-set";

// Measured on the chart: where each model starts and ends (sleeve to bracelet), left to right.
const MODELS = [
  { size: "xs", left: 121, right: 292 },
  { size: "s", left: 397, right: 579 },
  { size: "m", left: 677, right: 860 },
  { size: "l", left: 943, right: 1138 },
  { size: "xl", left: 1220, right: 1433 },
];
// Every crop is the same width, so the sizes keep their true scale beside one another. 264px, centred
// on its model, holds the widest (XL, 214px) and stays inside the gaps between neighbours.
const WIDTH = 264;
const TOP = 128; // below the chart's title and its rule (heads begin at 145)
const BOTTOM = labels ? 964 : 820; // feet end at 805; labels run 832–952; the note begins at 988

const SCALE = 2; // the crops are small: doubled with a clean resample
const ASPECT = 4 / 5; // the product page's frame

const height = BOTTOM - TOP;
const full = Math.round(height * ASPECT);
const side = Math.round((full - WIDTH) / 2);
mkdirSync(out, { recursive: true });

/** The plain backdrop at the crop's edge, carried on sideways to fill the frame. */
const backdrop = (left) => sharp(SOURCE).extract({ left, top: TOP, width: 6, height }).resize({ width: 1, height, kernel: "cubic", fit: "fill" }).toBuffer().then((b) => sharp(b).resize({ width: side + 1, height, fit: "fill" }).blur(2).png().toBuffer());

for (const [i, m] of MODELS.entries()) {
  const left = Math.round((m.left + m.right) / 2 - WIDTH / 2);
  const right = left + WIDTH;
  const before = MODELS[i - 1]?.right ?? -1;
  const after = MODELS[i + 1]?.left ?? 1536;
  if (left <= before || right >= after || left > m.left || right < m.right) throw new Error(`${m.size}: the crop ${left}–${right} cuts a model or takes in a neighbour`);

  const model = await sharp(SOURCE).extract({ left, top: TOP, width: WIDTH, height }).png().toBuffer();
  const framed = await sharp({ create: { width: WIDTH + side * 2, height, channels: 3, background: "#e9e1db" } })
    .composite([
      { input: await backdrop(left), left: 0, top: 0 },
      { input: await backdrop(right - 6), left: side + WIDTH - 1, top: 0 },
      { input: model, left: side, top: 0 },
    ])
    .png()
    .toBuffer();
  const file = join(out, `size-${m.size}.jpg`);
  const { width, height: h } = await sharp(framed).resize({ width: (WIDTH + side * 2) * SCALE, kernel: "lanczos3" }).sharpen({ sigma: 0.8, m1: 0.3, m2: 1 }).jpeg({ quality: 90 }).toFile(file);
  console.log(`${m.size.toUpperCase().padEnd(2)} crop x ${left}–${right}, y ${TOP}–${BOTTOM} → ${file} (${width} × ${h})`);
}
