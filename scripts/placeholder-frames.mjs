// Stand-in frames for the Fitting Room until turn.mp4 arrives (then run scripts/extract-frames.mjs).
//   node scripts/placeholder-frames.mjs
// Made from the made-to-measure size photographs (size M, front and side): 120 frames that turn her
// front → side → front, at their own 700px (never enlarged). There is no three-quarter photograph, so
// she never shows two at once: she narrows as if turning, the side takes over in a couple of frames at
// her narrowest, and she widens again. She is in profile from about frame 13 to 107.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const SRC = "public/assets/collections/collection-banner/sizes";
const OUT = "public/custom-fit";
const COUNT = 120;
const SETS = [
  { dir: join(OUT, "frames"), height: 700 },
  { dir: join(OUT, "frames-600"), height: 600 },
];

const load = (pose) => sharp(join(SRC, `m-${pose}.png`)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const [front, side] = await Promise.all([load("front"), load("side")]);
const { width: W, height: H } = front.info;
const GROUND = [240, 232, 221];

for (const set of SETS) {
  rmSync(set.dir, { recursive: true, force: true });
  mkdirSync(set.dir, { recursive: true });
}

for (let i = 0; i < COUNT; i++) {
  const turn = i / (COUNT - 1); // 0 front, 0.5 side, 1 front
  // The two turns: 0.05–0.15 to the side, 0.85–0.95 back to the front.
  const window = (a, b) => Math.min(1, Math.max(0, (turn - a) / (b - a)));
  const u = turn < 0.5 ? window(0.05, 0.15) : 1 - window(0.85, 0.95); // 0 front … 1 side
  const w = Math.min(1, Math.max(0, (u - 0.46) / 0.08)); // the swap, at her narrowest only
  const squeeze = 1 - 0.32 * Math.sin(u * Math.PI);
  const out = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const sx = W / 2 + (x - W / 2) / squeeze;
      const x0 = Math.floor(sx);
      const t = sx - x0;
      for (let c = 0; c < 3; c++) {
        const px = (buf, xx) => (xx < 0 || xx >= W ? GROUND[c] : buf[(y * W + xx) * 3 + c]);
        const f = px(front.data, x0) * (1 - t) + px(front.data, x0 + 1) * t;
        const s = px(side.data, x0) * (1 - t) + px(side.data, x0 + 1) * t;
        out[(y * W + x) * 3 + c] = Math.round(f * (1 - w) + s * w);
      }
    }
  const name = `${String(i + 1).padStart(4, "0")}.webp`;
  for (const set of SETS) {
    await sharp(out, { raw: { width: W, height: H, channels: 3 } })
      .resize({ height: set.height, withoutEnlargement: true })
      .webp({ quality: 80 })
      .toFile(join(set.dir, name));
  }
}

mkdirSync("data", { recursive: true });
writeFileSync(
  "data/custom-fit-frames.json",
  JSON.stringify({ count: COUNT, aspect: Number((W / H).toFixed(5)), desktop: "/custom-fit/frames", mobile: "/custom-fit/frames-600", idle: null, placeholder: true, version: Date.now() }, null, 2) + "\n",
);
console.log(`${COUNT} stand-in frames in ${SETS.map((s) => s.dir).join(", ")}`);
