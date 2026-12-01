// Splits the pose sheet into one photograph per size and pose (12 in all).
//   node scripts/split-poses.mjs
// The sheet (poses.jpeg) is only ever read. Nothing is resized, so the sizes keep their true scale
// beside one another; every figure is centred on its canvas, soles on the same line.
//
// The boxes say where each figure is. Four of their edges run through a figure (S's fingertip at
// 533, M's hem at 1011, L's bun at 1300, L's hems at 1394), so a straight cut would leave part of one
// in the next. Each figure is therefore traced, and a crop takes only what belongs to its own.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const DIR = "public/assets/collections/collection-banner";
const SOURCE = join(DIR, "poses.jpeg");
const OUT = join(DIR, "sizes");
const GROUND = [240, 232, 221]; // #F0E8DD

// All of these are measured on a 1536 × 1024 sheet; any other size is scaled to.
const SHEET = { width: 1536, height: 1024 };
const BOXES = [
  ["xs-front", 0, 152], ["xs-side", 152, 252], ["xs-back", 252, 375],
  ["s-front", 375, 533], ["s-side", 533, 632], ["s-back", 632, 753],
  ["m-front", 753, 912], ["m-side", 912, 1011], ["m-back", 1011, 1138],
  ["l-front", 1138, 1300], ["l-side", 1300, 1394], ["l-back", 1394, 1536],
];
const TOP = 215;
const BOTTOM = 900;
const CANVAS = { width: 300, height: 700 };
const SOLES = 684; // where every sole rests on the canvas
// L's side and back touch at the hem: here they are parted by hand.
const SEAMS = [{ x: 1394, from: 745, to: 827 }];

const INK = 24; // further than this from the ground colour: figure
const SOLE_INK = 90; // dark enough to be a sole, not its shadow
const KEEP = 4; // px round a figure kept as photographed (its soft edge) …
const FADE = 20; // … then eased into the plain ground over this many
const SPECK = 150; // px: anything smaller is part of the figure nearest it

const { data, info } = await sharp(SOURCE).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
const kx = W / SHEET.width;
const ky = H / SHEET.height;
const X = (n) => Math.round(n * kx);
const Y = (n) => Math.round(n * ky);
const top = Y(TOP);
const bottom = Math.min(H, Y(BOTTOM));
const off = (i) => Math.max(...GROUND.map((g, c) => Math.abs(data[i * 3 + c] - g)));

const seam = new Uint8Array(W * H);
for (const s of SEAMS) for (let y = Y(s.from); y <= Y(s.to); y++) seam[y * W + X(s.x)] = 1;

// 1. Trace: every connected patch of figure.
const patch = new Int32Array(W * H);
const patches = [];
for (let y = top; y < bottom; y++)
  for (let x = 0; x < W; x++) {
    const start = y * W + x;
    if (patch[start] || seam[start] || off(start) < INK) continue;
    const p = { id: patches.length + 1, area: 0, x0: W, x1: 0 };
    patches.push(p);
    patch[start] = p.id;
    const stack = [start];
    while (stack.length) {
      const i = stack.pop();
      const px = i % W;
      const py = (i / W) | 0;
      p.area++;
      p.x0 = Math.min(p.x0, px);
      p.x1 = Math.max(p.x1, px);
      for (const [nx, ny] of [[px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]]) {
        const n = ny * W + nx;
        if (nx < 0 || nx >= W || ny < top || ny >= bottom || patch[n] || seam[n] || off(n) < INK) continue;
        patch[n] = p.id;
        stack.push(n);
      }
    }
  }

// 2. Name: the box a figure mostly stands in is its pose.
const figures = patches.filter((p) => p.area > SPECK * kx * ky);
const named = new Map(); // patch id → box index
for (const f of figures) {
  const mid = (f.x0 + f.x1) / 2;
  const box = BOXES.findIndex(([, a, b]) => mid >= X(a) && mid < X(b));
  if (box < 0 || [...named.values()].includes(box)) throw new Error(`The figure at x ${f.x0}–${f.x1} has no box of its own: the sheet has changed, or two figures touch (see SEAMS)`);
  named.set(f.id, box);
}
if (named.size !== BOXES.length) throw new Error(`Found ${named.size} figures, expected ${BOXES.length}`);

// 3. Own: each pixel belongs to the figure nearest it, and knows how far away that is.
const owner = new Int8Array(W * H).fill(-1);
const far = new Float32Array(W * H).fill(Infinity);
let edge = [];
for (let i = 0; i < W * H; i++) {
  if (!named.has(patch[i])) continue;
  owner[i] = named.get(patch[i]);
  far[i] = 0;
  edge.push(i);
}
for (let d = 1; edge.length; d++) {
  const next = [];
  for (const i of edge) {
    const px = i % W;
    for (const n of [px + 1 < W ? i + 1 : -1, px ? i - 1 : -1, i + W, i - W]) {
      if (n < 0 || n >= W * H || owner[n] >= 0) continue;
      owner[n] = owner[i];
      far[n] = d;
      next.push(n);
    }
  }
  edge = next;
}

// 4. Cut: own pixels only, on the plain ground.
mkdirSync(OUT, { recursive: true });
const cw = X(CANVAS.width);
const ch = Y(CANVAS.height);
const report = [];
for (const [index, [name, a, b]] of BOXES.entries()) {
  const id = [...named].find(([, box]) => box === index)[0];
  const f = patches[id - 1];
  let sole = 0;
  let stray = 0; // a neighbour, inside the straight box
  let beyond = 0; // its own, outside it
  for (let y = top; y < bottom; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const inside = x >= X(a) && x < X(b);
      if (patch[i] === id) {
        if (off(i) >= SOLE_INK) sole = y;
        if (!inside) beyond++;
      } else if (inside && named.has(patch[i])) stray++;
    }
  const dx = Math.round((cw - 1) / 2 - (f.x0 + f.x1) / 2);
  const dy = Y(SOLES) - sole;
  if (f.x0 + dx < 1 || f.x1 + dx > cw - 2) throw new Error(`${name} is wider than its canvas`);

  const out = Buffer.alloc(cw * ch * 3);
  for (let y = 0; y < ch; y++)
    for (let x = 0; x < cw; x++) {
      const sx = x - dx;
      const sy = y - dy;
      const i = sy * W + sx;
      const mine = sx >= 0 && sx < W && sy >= top && sy < bottom && owner[i] === index;
      const t = mine ? Math.min(1, Math.max(0, 1 - (far[i] - KEEP * kx) / (FADE * kx))) : 0;
      for (let c = 0; c < 3; c++) out[(y * cw + x) * 3 + c] = Math.round(GROUND[c] + (t ? (data[i * 3 + c] - GROUND[c]) * t : 0));
    }

  // Check the result: one figure on the canvas, all of it, with clear ground on every side.
  let left = cw;
  let right = -1;
  let area = 0;
  let border = 0;
  for (let y = 0; y < ch; y++)
    for (let x = 0; x < cw; x++) {
      const d = Math.max(...GROUND.map((g, c) => Math.abs(out[(y * cw + x) * 3 + c] - g)));
      if (d < INK) continue;
      area++;
      left = Math.min(left, x);
      right = Math.max(right, x);
      if (!x || !y || x === cw - 1 || y === ch - 1) border++;
    }
  if (border || area < f.area || area > f.area + SPECK * 2) throw new Error(`${name}: the cut holds ${area}px of figure, traced ${f.area}px (${border}px at the edge)`);

  const file = join(OUT, `${name}.png`);
  await sharp(out, { raw: { width: cw, height: ch, channels: 3 } }).png({ compressionLevel: 9 }).toFile(file);
  report.push({ pose: name, figure: `${f.x0}–${f.x1}`, onCanvas: `${left}–${right}`, "neighbour removed": stray, "own kept beyond box": beyond });
}
console.log(`${SOURCE} (${W} × ${H}) → ${OUT} (${cw} × ${ch})`);
console.table(report);
