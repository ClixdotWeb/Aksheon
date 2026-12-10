// Splits the men's four pose sheets into one photograph per size and view (20 in all), for the
// made-to-measure model on men's pieces.
//   node scripts/split-men-poses.mjs [--preview]
// The sheets (mfront, mright, mback, mleft) are only ever read. Each holds the five sizes left to
// right, XS → XL. Every figure is lifted off its grey studio wall and floor and set on the same
// plain ground as the women's model (#F0E8DD), centred, soles on one line, at a height that keeps
// the sizes' true scale beside one another (taken from the front sheet), the same in every view.
// --preview: a copy of each on a loud green, to check the cut-out edges (scratch only).
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const DIR = "public/assets/collections/collection-banner/sizes";
const OUT = join(DIR, "men");
const SIZES = ["xs", "s", "m", "l", "xl"];
// The sheet each view comes from: side faces right (as the women's model does), return faces left.
const SHEETS = { front: "mfront.png", side: "mright.png", back: "mback.png", return: "mleft.png" };
// Rows at the top of each sheet holding the printed size names (between them and the heads): left out.
const LABELS = { "mfront.png": 159, "mleft.png": 157, "mright.png": 95, "mback.png": 108 };
// The row where the wall meets the floor on each sheet. Below it the floor's shadows and reflections are darker.
const FLOOR = { "mfront.png": 969, "mleft.png": 993, "mright.png": 855, "mback.png": 880 };
const GROUND = [240, 232, 221]; // #F0E8DD
const CANVAS = { width: 300, height: 700 };
const SOLES = 684; // where every sole rests on the canvas (as the women's)
const M_HEIGHT = 625; // crown to sole of size M, in px on the canvas (XL, the tallest, keeps clear of the frame's soft top)

// Wall and floor: grey, close to neutral, never dark. Skin is warm; cloth, hair and shoes are dark.
const BG_CHROMA = 20; // most (max − min channel) a background pixel has
const BG_LIGHT = 112; // least luminance a background pixel on the wall has
const FLOOR_LIGHT = 58; // … and on the floor, where the shoes reflect and cast shadow (the shoes themselves are darker)
const HOLE = 120; // px: a background-looking patch inside a figure smaller than this is the figure's own (a shine on a shoe)
const EDGE = 2; // px inside a figure's outline whose alpha is measured from the colour, not set to 1
const EDGE_FULL = 70; // colour distance from the wall at which an edge pixel counts as wholly figure

const SHOES = 45; // px above the floor line where the shoes begin
const SHINE = 7; // px: notches in the shoes' outline narrower than this, on the floor, are shine, not floor

const SHOE_BAND = 0.036; // of the figure's height, above the sole: the shoe below the trouser hem
const SHOE_DARK = 70; // luminance under which a pixel is the shoe's leather, not its shine

const preview = process.argv.includes("--preview");

/** The convex hull of points [x, y] (monotone chain), counter-clockwise in screen terms. */
function convexHull(points) {
  const p = [...new Map(points.map((q) => [q[0] * 100000 + q[1], q])).values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower.at(-2), lower.at(-1), q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper = [];
  for (const q of p.reverse()) {
    while (upper.length >= 2 && cross(upper.at(-2), upper.at(-1), q) <= 0) upper.pop();
    upper.push(q);
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}
/** Whether (x, y) is inside or on a convex hull. */
function inside(hull, x, y) {
  for (let k = 0; k < hull.length; k++) {
    const [ax, ay] = hull[k];
    const [bx, by] = hull[(k + 1) % hull.length];
    if ((bx - ax) * (y - ay) - (by - ay) * (x - ax) < 0) return false;
  }
  return true;
}

/** The figure closed: background reaching into it through a gap narrower than 2r + 1 px becomes figure. */
function close(bg, W, H, r) {
  // Dilate the figure (erode background), then erode the figure back (dilate background).
  const pass = (src, keep) => {
    // keep = 1: a pixel stays 1 only if every pixel within r is 1 (min filter); separable.
    const tmp = new Uint8Array(src.length);
    const out = new Uint8Array(src.length);
    for (let y = 0; y < H; y++) {
      const row = y * W;
      const ok = new Int32Array(W + 1);
      for (let x = 0; x < W; x++) ok[x + 1] = ok[x] + (src[row + x] === keep ? 1 : 0);
      for (let x = 0; x < W; x++) {
        const a = Math.max(0, x - r), b = Math.min(W - 1, x + r);
        tmp[row + x] = ok[b + 1] - ok[a] === b - a + 1 ? keep : 1 - keep;
      }
    }
    for (let x = 0; x < W; x++) {
      const ok = new Int32Array(H + 1);
      for (let y = 0; y < H; y++) ok[y + 1] = ok[y] + (tmp[y * W + x] === keep ? 1 : 0);
      for (let y = 0; y < H; y++) {
        const a = Math.max(0, y - r), b = Math.min(H - 1, y + r);
        out[y * W + x] = ok[b + 1] - ok[a] === b - a + 1 ? keep : 1 - keep;
      }
    }
    return out;
  };
  return pass(pass(bg, 1), 0);
}
const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;

async function cutSheet(file) {
  const { data, info } = await sharp(join(DIR, file)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const N = W * H;
  const top = LABELS[file];
  const px = (i, c) => data[i * 3 + c];

  const flood = (start, test, seen) => {
    const stack = [start];
    const got = [];
    seen[start] = 1;
    while (stack.length) {
      const i = stack.pop();
      got.push(i);
      const x = i % W;
      for (const n of [x + 1 < W ? i + 1 : -1, x ? i - 1 : -1, i + W < N ? i + W : -1, i - W]) {
        if (n < 0 || seen[n] || !test(n)) continue;
        seen[n] = 1;
        stack.push(n);
      }
    }
    return got;
  };

  // 1. Background: what looks like wall or floor, in every patch that touches the sheet's edge or is
  // too big to be a shine. `floorLight`: how light the floor has to be.
  const background = (floorLight) => {
    const looks = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      const r = px(i, 0), g = px(i, 1), b = px(i, 2);
      const floor = i >= FLOOR[file] * W;
      looks[i] = i < top * W || (Math.max(r, g, b) - Math.min(r, g, b) <= BG_CHROMA && lum(r, g, b) >= (floor ? floorLight : BG_LIGHT)) ? 1 : 0;
    }
    const bg = new Uint8Array(N);
    const seen = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      if (seen[i] || !looks[i]) continue;
      const got = flood(i, (n) => looks[n], seen);
      const edge = got.some((j) => j % W === 0 || j % W === W - 1 || j < W || j >= N - W);
      if (edge || got.length >= HOLE) for (const j of got) bg[j] = 1;
    }
    return bg;
  };

  // 2. On the floor a shadow is as dark as a shoe's shine is light, so the floor is taken loosely (the
  // shadows go, and the shines with them); then every notch in the outline narrower than SHINE is
  // closed, which gives the shines back. Only round the shoes: above them, such a gap is wall
  // (between an arm and the body).
  const bg = background(FLOOR_LIGHT);
  const closed = close(bg, W, H, SHINE);
  for (let i = (FLOOR[file] - SHOES) * W; i < N; i++) bg[i] = closed[i];

  // 3. The five figures: the five largest patches of what is left.
  const seen = new Uint8Array(N);
  const figures = [];
  for (let i = 0; i < N; i++) {
    if (seen[i] || bg[i]) continue;
    const got = flood(i, (n) => !bg[n], seen);
    let x0 = W, x1 = 0, y0 = H, y1 = 0;
    for (const j of got) {
      const x = j % W, y = (j / W) | 0;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    figures.push({ pixels: got, x0, x1, y0, y1 });
  }
  figures.sort((a, b) => b.pixels.length - a.pixels.length);
  const five = figures.slice(0, 5).sort((a, b) => a.x0 - b.x0);
  if (five.length < 5 || five[4].pixels.length < 20 * five[0].pixels.length / 100) throw new Error(`${file}: expected five figures`);
  const stray = figures.slice(5).reduce((n, f) => n + f.pixels.length, 0);

  // 3b. The shoes, whole. Polished leather throws a grey shine as light as the floor beside it, so the
  // floor's cut takes bites out of a shoe's edge. Each shoe is a convex shape: the band just above the
  // sole is filled out to the outline (convex hull) of the shoe's dark leather, and what that gives back
  // is held solid, not measured against the floor.
  const solid = new Uint8Array(N);
  for (const f of five) {
    const band = Math.round((f.y1 - f.y0) * SHOE_BAND);
    const y0 = f.y1 - band;
    const mine = new Uint8Array(N);
    for (const j of f.pixels) mine[j] = 1;
    const dark = (i) => mine[i] && lum(px(i, 0), px(i, 1), px(i, 2)) < SHOE_DARK;
    const done = new Uint8Array(N);
    for (let y = y0; y <= f.y1; y++)
      for (let x = f.x0; x <= f.x1; x++) {
        const start = y * W + x;
        if (done[start] || !dark(start)) continue;
        // One shoe: its dark leather within the band.
        const shoe = flood(start, (n) => { const ny = (n / W) | 0; return ny >= y0 && ny <= f.y1 && dark(n); }, done);
        if (shoe.length < 30) continue;
        const hull = convexHull(shoe.map((j) => [j % W, (j / W) | 0]));
        let hx0 = W, hx1 = 0, hy0 = H, hy1 = 0;
        for (const [x, y] of hull) { hx0 = Math.min(hx0, x); hx1 = Math.max(hx1, x); hy0 = Math.min(hy0, y); hy1 = Math.max(hy1, y); }
        for (let yy = hy0; yy <= hy1; yy++)
          for (let xx = hx0; xx <= hx1; xx++) {
            const i = yy * W + xx;
            if (!bg[i] || !inside(hull, xx, yy)) continue;
            bg[i] = 0;
            solid[i] = 1;
            f.pixels.push(i);
          }
      }
  }

  // 4. The wall behind each pixel: along its row, between the nearest wall on either side.
  const behind = new Float32Array(N * 3);
  for (let y = 0; y < H; y++) {
    let last = -1;
    for (let x = 0; x <= W; x++) {
      const i = y * W + x;
      if (x < W && !bg[i]) continue;
      // A run of figure from last + 1 to x − 1.
      for (let k = last + 1; k < x; k++) {
        const t = x === last + 1 ? 0 : (k - last) / (x - last);
        for (let c = 0; c < 3; c++) {
          const a = last >= 0 ? px(y * W + last, c) : x < W ? px(i, c) : 220;
          const b = x < W ? px(i, c) : a;
          behind[(y * W + k) * 3 + c] = a + (b - a) * t;
        }
      }
      if (x < W) for (let c = 0; c < 3; c++) behind[i * 3 + c] = px(i, c);
      last = x;
    }
  }

  // 5. Each figure as colour and alpha: solid inside, measured at the outline, the wall taken out of it.
  const cut = [];
  for (const [s, f] of five.entries()) {
    const mine = new Uint8Array(N);
    for (const j of f.pixels) mine[j] = 1;
    const w = f.x1 - f.x0 + 1, h = f.y1 - f.y0 + 1;
    const rgba = Buffer.alloc(w * h * 4);
    for (let y = f.y0; y <= f.y1; y++)
      for (let x = f.x0; x <= f.x1; x++) {
        const i = y * W + x;
        const o = ((y - f.y0) * w + (x - f.x0)) * 4;
        if (!mine[i]) continue;
        let near = false;
        for (let dy = -EDGE; dy <= EDGE && !near; dy++)
          for (let dx = -EDGE; dx <= EDGE && !near; dx++) {
            const n = (y + dy) * W + (x + dx);
            if (n >= 0 && n < N && bg[n]) near = true;
          }
        let a = 1;
        if (near && !solid[i]) {
          const d = Math.max(...[0, 1, 2].map((c) => Math.abs(px(i, c) - behind[i * 3 + c])));
          a = Math.min(1, d / EDGE_FULL);
        }
        for (let c = 0; c < 3; c++) {
          const v = a > 0.02 ? (px(i, c) - (1 - a) * behind[i * 3 + c]) / a : px(i, c);
          rgba[o + c] = Math.max(0, Math.min(255, Math.round(v)));
        }
        rgba[o + 3] = Math.round(a * 255);
      }
    cut.push({ size: SIZES[s], rgba, w, h, x: f.x0, area: f.pixels.length });
  }
  return { cut, stray, W, H };
}

mkdirSync(OUT, { recursive: true });
const sheets = {};
for (const [view, file] of Object.entries(SHEETS)) sheets[view] = await cutSheet(file);

// Heights: each size taller or shorter than M as on the front sheet, but by half as much in ratio (the
// sheet makes XL a tenth taller than XS; the side and back sheets not at all): the same in every view.
const front = sheets.front.cut;
const mH = front[2].h;
const target = Object.fromEntries(front.map((c) => [c.size, Math.round(M_HEIGHT * Math.sqrt(c.h / mH))]));

const report = [];
const guides = {};
for (const [view, { cut, stray }] of Object.entries(sheets)) {
  for (const c of cut) {
    const height = target[c.size];
    const width = Math.max(1, Math.round((c.w * height) / c.h));
    if (width > CANVAS.width - 4) throw new Error(`${c.size}-${view} is wider than its canvas`);
    const figure = await sharp(c.rgba, { raw: { width: c.w, height: c.h, channels: 4 } }).resize(width, height, { kernel: "lanczos3" }).png().toBuffer();
    const left = Math.round((CANVAS.width - width) / 2);
    const place = { input: figure, left, top: SOLES - height };
    const ground = (rgb) => sharp({ create: { ...CANVAS, channels: 3, background: { r: rgb[0], g: rgb[1], b: rgb[2] } } }).composite([place]);
    const name = `${c.size}-${view}`;
    // WebP: a fraction of the PNG's weight, so all twenty are in hand before the first turn.
    await ground(GROUND).webp({ quality: 90, smartSubsample: true }).toFile(join(OUT, `${name}.webp`));
    if (preview) await ground([0, 200, 80]).png().toFile(join(OUT, `${name}.preview.png`));
    if (view === "front") guides[c.size] = { top: +((100 * (SOLES - height)) / CANVAS.height).toFixed(1), bottom: +((100 * SOLES) / CANVAS.height).toFixed(1), figure, left };
    report.push({ pose: name, sheet: SHEETS[view], "figure px": `${c.w}×${c.h}`, "on canvas": `${width}×${height}`, "left out (specks)": stray });
  }
}
console.table(report);

// Where the guides fall on each front: the cloth's outer edge at chest, waist and hips, scanning out
// from the middle of the figure through dark cloth. Printed for lib/made-to-measure.ts.
const LINES = { bust: 0.24, waist: 0.37, hips: 0.47 }; // down the figure, crown to sole
const out = {};
for (const [size, g] of Object.entries(guides)) {
  const { data, info } = await sharp(g.figure).raw().toBuffer({ resolveWithObject: true });
  const row = {};
  for (const [id, at] of Object.entries(LINES)) {
    const y = Math.round(at * info.height);
    let x = Math.round(info.width / 2);
    const dark = (xx) => {
      const o = (y * info.width + xx) * 4;
      return data[o + 3] > 128 && lum(data[o], data[o + 1], data[o + 2]) < 60;
    };
    while (x > 0 && dark(x - 1)) x--;
    const canvasY = (SOLES - info.height + y) / CANVAS.height;
    row[id] = { y: +(100 * canvasY).toFixed(1), x: +((100 * (g.left + x)) / CANVAS.width).toFixed(1) };
  }
  out[size.toUpperCase()] = row;
}
console.log("Guides:", JSON.stringify(out));
console.log("Height:", JSON.stringify(Object.fromEntries(Object.entries(guides).map(([s, g]) => [s.toUpperCase(), { top: g.top, bottom: g.bottom }]))));
