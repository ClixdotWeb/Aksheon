// Builds the transparent scroll artwork for The Couture's "royal scroll" section.
//   node scripts/scroll-assets.mjs
// vintagescroll1 (rolled, standing)  → scroll-closed.webp  (laid horizontally)
// vintagescroll2 (open, rollers top/bottom) → scroll-open.webp
// The white studio background is removed by a flood fill from the edges (so the cream
// parchment inside is never touched), with a soft, un-mixed edge (no white fringe).
// Prints the open scroll's row profile so the roller boundaries can be checked.
import sharp from "sharp";
import { join } from "node:path";

const dir = "public/assets/collections/collection-banner";

async function cutOut(file, rotate = 0) {
  const { data, info } = await sharp(join(dir, file)).rotate(rotate).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const n = W * H;
  // "Distance from white" per pixel.
  const d = new Uint8Array(n);
  for (let i = 0; i < n; i++) d[i] = 255 - Math.min(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]);
  // Flood fill the near-white region connected to the border.
  const bg = new Uint8Array(n);
  const stack = [];
  const push = (i) => { if (!bg[i] && d[i] < 26) { bg[i] = 1; stack.push(i); } };
  for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x); }
  for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
  while (stack.length) {
    const i = stack.pop();
    const x = i % W, y = (i / W) | 0;
    if (x > 0) push(i - 1);
    if (x < W - 1) push(i + 1);
    if (y > 0) push(i - W);
    if (y < H - 1) push(i + W);
  }
  const out = Buffer.alloc(n * 4);
  for (let i = 0; i < n; i++) {
    // Background pixels fade by how far they are from white (the anti-aliased rim).
    let a = bg[i] ? Math.min(1, Math.max(0, (d[i] - 8) / 18)) : 1;
    a = a * a * (3 - 2 * a);
    for (let c = 0; c < 3; c++) {
      const v = data[i * 3 + c];
      out[i * 4 + c] = a > 0 ? Math.max(0, Math.min(255, Math.round((v - (1 - a) * 255) / a))) : 0;
    }
    out[i * 4 + 3] = Math.round(a * 255);
  }
  return sharp(out, { raw: { width: W, height: H, channels: 4 } }).trim({ threshold: 1 }).png().toBuffer({ resolveWithObject: true });
}

const open = await cutOut("vintagescroll2.jpeg");
await sharp(open.data).webp({ quality: 90, alphaQuality: 100 }).toFile(join(dir, "scroll-open.webp"));
const closed = await cutOut("vintagescroll1.jpeg", 90); // lie the rolled scroll down horizontally
await sharp(closed.data).webp({ quality: 90, alphaQuality: 100 }).toFile(join(dir, "scroll-closed.webp"));
console.log(`scroll-open ${open.info.width}x${open.info.height}, scroll-closed ${closed.info.width}x${closed.info.height}`);
// Desktop: the scroll lies sideways — rollers left and right (top roller → left), and the
// closed roll stands upright.
const openH = await sharp(open.data).rotate(-90).webp({ quality: 90, alphaQuality: 100 }).toBuffer({ resolveWithObject: true });
await sharp(openH.data).toFile(join(dir, "scroll-open-h.webp"));
const closedV = await sharp(closed.data).rotate(-90).webp({ quality: 90, alphaQuality: 100 }).toBuffer({ resolveWithObject: true });
await sharp(closedV.data).toFile(join(dir, "scroll-closed-v.webp"));
console.log(`scroll-open-h ${openH.info.width}x${openH.info.height}, scroll-closed-v ${closedV.info.width}x${closedV.info.height}`);

// Row profile of the open scroll: share of bluish (roller) pixels among opaque ones.
const { data, info } = await sharp(open.data).raw().toBuffer({ resolveWithObject: true });
const rows = [];
for (let y = 0; y < info.height; y++) {
  let op = 0, blue = 0, x0 = info.width, x1 = 0;
  for (let x = 0; x < info.width; x++) {
    const i = (y * info.width + x) * 4;
    if (data[i + 3] < 200) continue;
    op++;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x);
    if (data[i + 2] > data[i] + 6) blue++;
  }
  rows.push({ y, blue: op ? blue / op : 0, x0, x1 });
}
const step = 8;
console.log(rows.filter((r) => r.y % step === 0).map((r) => `${r.y}:${(r.blue * 100).toFixed(0)}%[${r.x0}-${r.x1}]`).join(" "));
