// The branch of hanging pieces (The Earth): cuts each garment out of the still photograph with
// a soft matte, and paints a clean plate — the same photograph with the garments lifted out and
// the wall filled in — so the garments can move over it without leaving a ghost behind.
//
//   node scripts/wind-pieces.mjs
//
// In:  public/assets/collections/collection-banner/wind1.jpeg
// Out: public/assets/collections/collection-banner/wind-pieces/{plate.jpg, piece-N.webp}
//      lib/seed/wind-pieces.ts (each piece's box and hanger point, in % of the photograph)
import sharp from "sharp";
import { mkdirSync, writeFileSync } from "node:fs";

sharp.cache(false);
const SRC = "public/assets/collections/collection-banner/wind1.jpeg";
const OUT = "public/assets/collections/collection-banner/wind-pieces";
mkdirSync(OUT, { recursive: true });

const { data, info } = await sharp(SRC).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width;
const H = info.height;
const N = W * H;
const px = (xPct) => Math.round((xPct / 100) * W);
const py = (yPct) => Math.round((yPct / 100) * H);

// Where to look for each piece (% of the photograph): from its hanger hook down past its hem.
// `maxX(y%)` splits two pieces that touch (the shirt and the slip dress).
// Where the shirt ends and the slip dress begins: in the gap between them, then along the
// slant of the shirt's cuff, which hangs in front of the dress; below the dress's hem, all shirt.
const seam = (y) => (y < 68 ? 49.4 : y < 80.8 ? 49.4 + ((y - 68) / 12.8) * 1.5 : 51.9);

const PIECES = [
  { name: "Sheer ruffled top", x0: 13.5, x1: 25.0, y0: 36.2, y1: 77.5 },
  { name: "Ivory draped blouse", x0: 25.3, x1: 38.4, y0: 26.8, y1: 62.5, solid: [26.2, 37.9, 29.5, 61.2] },
  { name: "Cocoa shirt", x0: 36.6, x1: 51.9, y0: 46.8, y1: 89.0, maxX: (y) => seam(y) },
  { name: "Cocoa slip dress", x0: 48.3, x1: 58.2, y0: 16.4, y1: 81.5, minX: (y) => (y < 45 ? 48.3 : seam(y)) },
  { name: "Sheer black dress", x0: 60.0, x1: 72.6, y0: 30.8, y1: 93.8 },
  { name: "Ink-dyed blouse", x0: 76.0, x1: 89.6, y0: 40.4, y1: 81.0 },
];

const lum = new Float32Array(N);
for (let i = 0; i < N; i++) lum[i] = 0.299 * data[i * 3] + 0.587 * data[i * 3 + 1] + 0.114 * data[i * 3 + 2];
const chroma = (i) => Math.max(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]) - Math.min(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]);
const greenish = (i) => data[i * 3 + 1] > data[i * 3] + 6 && data[i * 3 + 1] > data[i * 3 + 2] + 6;

function dilate(mask, r) {
  // Separable max filter (square), r px.
  const tmp = new Uint8Array(N);
  const out = new Uint8Array(N);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let m = 0;
      for (let k = -r; k <= r && !m; k++) {
        const xx = x + k;
        if (xx >= 0 && xx < W && mask[y * W + xx]) m = 1;
      }
      tmp[y * W + x] = m;
    }
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let m = 0;
      for (let k = -r; k <= r && !m; k++) {
        const yy = y + k;
        if (yy >= 0 && yy < H && tmp[yy * W + x]) m = 1;
      }
      out[y * W + x] = m;
    }
  return out;
}

const erode = (mask, r) => Uint8Array.from(dilate(Uint8Array.from(mask, (v) => (v ? 0 : 1)), r), (v) => (v ? 0 : 1));

/** Push-pull fill: every pixel not `known` is painted smoothly from the known pixels around it. */
function pushPull(rgb, known) {
  const levels = [{ w: W, h: H, c: Float32Array.from(rgb), k: Float32Array.from(known) }];
  while (levels.at(-1).w > 2 && levels.at(-1).h > 2) {
    const L = levels.at(-1);
    const w = Math.ceil(L.w / 2);
    const h = Math.ceil(L.h / 2);
    const c = new Float32Array(w * h * 3);
    const k = new Float32Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let s = 0;
        let r = 0, g = 0, b = 0;
        for (let dy = 0; dy < 2; dy++)
          for (let dx = 0; dx < 2; dx++) {
            const X = Math.min(L.w - 1, x * 2 + dx);
            const Y = Math.min(L.h - 1, y * 2 + dy);
            const j = Y * L.w + X;
            const wt = L.k[j];
            s += wt;
            r += L.c[j * 3] * wt;
            g += L.c[j * 3 + 1] * wt;
            b += L.c[j * 3 + 2] * wt;
          }
        const i = y * w + x;
        if (s > 0) {
          c[i * 3] = r / s;
          c[i * 3 + 1] = g / s;
          c[i * 3 + 2] = b / s;
        }
        k[i] = Math.min(1, s);
      }
    levels.push({ w, h, c, k });
  }
  for (let l = levels.length - 2; l >= 0; l--) {
    const L = levels[l];
    const C = levels[l + 1];
    for (let y = 0; y < L.h; y++)
      for (let x = 0; x < L.w; x++) {
        const i = y * L.w + x;
        if (L.k[i] >= 1) continue;
        // Bilinear sample of the coarser level
        const fx = Math.min(C.w - 1, Math.max(0, (x + 0.5) / 2 - 0.5));
        const fy = Math.min(C.h - 1, Math.max(0, (y + 0.5) / 2 - 0.5));
        const x0 = Math.floor(fx), y0 = Math.floor(fy);
        const x1 = Math.min(C.w - 1, x0 + 1), y1 = Math.min(C.h - 1, y0 + 1);
        const tx = fx - x0, ty = fy - y0;
        for (let ch = 0; ch < 3; ch++) {
          const v =
            (C.c[(y0 * C.w + x0) * 3 + ch] * (1 - tx) + C.c[(y0 * C.w + x1) * 3 + ch] * tx) * (1 - ty) +
            (C.c[(y1 * C.w + x0) * 3 + ch] * (1 - tx) + C.c[(y1 * C.w + x1) * 3 + ch] * tx) * ty;
          L.c[i * 3 + ch] = L.c[i * 3 + ch] * L.k[i] + v * (1 - L.k[i]);
        }
        L.k[i] = 1;
      }
  }
  return levels[0].c;
}

// ── 1. The wall: anything that is clearly not wall is set aside, the wall is filled across it ──
const inWin = new Int8Array(N).fill(-1);
PIECES.forEach((p, n) => {
  for (let y = py(p.y0); y < py(p.y1); y++)
    for (let x = px(p.x0); x < px(p.x1); x++) {
      if (p.maxX && x >= px(p.maxX((y / H) * 100))) continue;
      if (p.minX && x < px(p.minX((y / H) * 100))) continue;
      inWin[y * W + x] = n;
    }
});
const rough = new Uint8Array(N);
for (let i = 0; i < N; i++) {
  const ivory = inWin[i] === 1 && lum[i] > 228;
  rough[i] = lum[i] < 178 || chroma(i) > 30 || ivory ? 1 : 0;
}
for (const p of PIECES) {
  if (!p.solid) continue;
  const [a, b, c, d] = p.solid;
  for (let y = py(c); y < py(d); y++) for (let x = px(a); x < px(b); x++) rough[y * W + x] = 1;
}
const roughD = dilate(rough, 7);
const rgb = Float32Array.from(data);
const wall = pushPull(rgb, Float32Array.from(roughD, (v) => (v ? 0 : 1)));

// ── 2. Each piece's matte: how far each pixel is from the wall behind it ──
const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const alphaAll = new Float32Array(N);
const meta = [];
for (let n = 0; n < PIECES.length; n++) {
  const p = PIECES[n];
  const a = new Float32Array(N);
  const bin = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    if (inWin[i] !== n || greenish(i)) continue;
    const wl = 0.299 * wall[i * 3] + 0.587 * wall[i * 3 + 1] + 0.114 * wall[i * 3 + 2];
    const dl = wl - lum[i];
    const dr = data[i * 3] - wall[i * 3], dg = data[i * 3 + 1] - wall[i * 3 + 1], db = data[i * 3 + 2] - wall[i * 3 + 2];
    const dc = Math.max(0, Math.hypot(dr, dg, db) - Math.abs(dl) * 1.7);
    let v = Math.max(smooth(13, 40, dl), smooth(6, 17, -dl), smooth(16, 38, dc));
    // An ivory piece is no brighter than the wall, only warmer (more yellow): judge it by that.
    if (p.solid) v = Math.max(v, smooth(4, 10, data[i * 3] - data[i * 3 + 2] - (wall[i * 3] - wall[i * 3 + 2])));
    a[i] = v;
    bin[i] = v > 0.4 ? 1 : 0;
  }
  // Keep the largest connected shape (the garment and its hanger).
  const label = new Int32Array(N).fill(0);
  let best = 0, bestSize = 0, cur = 0;
  const stack = [];
  for (let i = 0; i < N; i++) {
    if (!bin[i] || label[i]) continue;
    cur++;
    let size = 0;
    stack.push(i);
    label[i] = cur;
    while (stack.length) {
      const j = stack.pop();
      size++;
      const x = j % W, y = (j - x) / W;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          const k = yy * W + xx;
          if (bin[k] && !label[k]) {
            label[k] = cur;
            stack.push(k);
          }
        }
    }
    if (size > bestSize) {
      bestSize = size;
      best = cur;
    }
  }
  const comp = new Uint8Array(N);
  for (let i = 0; i < N; i++) comp[i] = label[i] === best ? 1 : 0;
  if (p.solid) {
    // Solid cloth: close the gaps in its folds and fill its outline, so it is opaque throughout.
    const closed = erode(dilate(comp, 9), 9);
    const outside = new Uint8Array(N);
    const q = [];
    for (let x = 0; x < W; x++) q.push(x, (H - 1) * W + x);
    for (let y = 0; y < H; y++) q.push(y * W, y * W + W - 1);
    for (const i of q) outside[i] = closed[i] ? 0 : 1;
    while (q.length) {
      const j = q.pop();
      if (!outside[j]) continue;
      const x = j % W, y = (j - x) / W;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        const k = yy * W + xx;
        if (!outside[k] && !closed[k]) {
          outside[k] = 1;
          q.push(k);
        }
      }
    }
    const core = erode(Uint8Array.from(outside, (o) => (o ? 0 : 1)), 2);
    for (let i = 0; i < N; i++) {
      if (!outside[i]) comp[i] = 1;
      if (core[i]) a[i] = 1;
    }
  }
  const keep = dilate(comp, 3);
  let minX = W, minY = H, maxX = 0, maxY = 0;
  for (let i = 0; i < N; i++) {
    a[i] *= keep[i];
    if (a[i] > 0.02) {
      const x = i % W, y = (i - x) / W;
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      alphaAll[i] = Math.max(alphaAll[i], a[i]);
    }
  }
  // The hanger point: the top of the shape — the hook.
  let hookX = 0, hookN = 0;
  for (let x = minX; x <= maxX; x++)
    for (let y = minY; y < minY + 4; y++)
      if (a[y * W + x] > 0.3) {
        hookX += x;
        hookN++;
      }
  hookX = hookN ? hookX / hookN : (minX + maxX) / 2;

  // The cut-out, with the wall un-mixed from its soft edges.
  const pad = 2;
  const x0 = Math.max(0, minX - pad), y0 = Math.max(0, minY - pad);
  const x1 = Math.min(W - 1, maxX + pad), y1 = Math.min(H - 1, maxY + pad);
  const cw = x1 - x0 + 1, chh = y1 - y0 + 1;
  const out = Buffer.alloc(cw * chh * 4);
  for (let y = 0; y < chh; y++)
    for (let x = 0; x < cw; x++) {
      const i = (y + y0) * W + (x + x0);
      const o = (y * cw + x) * 4;
      const al = a[i];
      for (let ch = 0; ch < 3; ch++) {
        const c = data[i * 3 + ch];
        const un = al > 0.08 ? (c - (1 - al) * wall[i * 3 + ch]) / al : c;
        out[o + ch] = Math.max(0, Math.min(255, Math.round(un)));
      }
      out[o + 3] = Math.round(al * 255);
    }
  await sharp(out, { raw: { width: cw, height: chh, channels: 4 } }).webp({ quality: 90, alphaQuality: 100 }).toFile(`${OUT}/piece-${n + 1}.webp`);
  const r = (v) => Math.round(v * 1000) / 1000;
  meta.push({
    name: p.name,
    src: `/assets/collections/collection-banner/wind-pieces/piece-${n + 1}.webp`,
    x: r((x0 / W) * 100), y: r((y0 / H) * 100), w: r((cw / W) * 100), h: r((chh / H) * 100),
    hookX: r((hookX / W) * 100), hookY: r((minY / H) * 100),
  });
  console.log(p.name, `${cw}x${chh}`, "hook", meta.at(-1).hookX, meta.at(-1).hookY);
}

// ── 3. The clean plate: the photograph, with the garments lifted out and the wall filled in ──
const lift = new Uint8Array(N);
for (let i = 0; i < N; i++) lift[i] = alphaAll[i] > 0.03 ? 1 : 0;
const liftD = dilate(lift, 8);
const plate = pushPull(rgb, Float32Array.from(liftD, (v) => (v ? 0 : 1)));
await sharp(Buffer.from(Uint8ClampedArray.from(plate)), { raw: { width: W, height: H, channels: 3 } }).jpeg({ quality: 88, mozjpeg: true }).toFile(`${OUT}/plate.jpg`);

writeFileSync(
  "lib/seed/wind-pieces.ts",
  `// Generated by scripts/wind-pieces.mjs — the pieces cut from wind1.jpeg: each one's box and its
// hanger point (the hook), in % of the photograph. The plate is the photograph without them.
export type WindPiece = { name: string; src: string; x: number; y: number; w: number; h: number; hookX: number; hookY: number };

export const WIND_PLATE = "/assets/collections/collection-banner/wind-pieces/plate.jpg";
export const WIND_ASPECT = ${W} / ${H};

export const WIND_PIECES: WindPiece[] = ${JSON.stringify(meta, null, 2)};
`,
);
console.log("done");
