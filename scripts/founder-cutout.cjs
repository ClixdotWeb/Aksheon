// Usage: node scripts/founder-cutout.cjs public/assets/founder/akshat-nair-mono.jpg public/assets/founder/akshat-nair-cutout.webp [preview.png]
// Lifts Akshat Nair off the pale wall of the black-and-white portrait: the wall becomes transparent.
const sharp = require("sharp");
const [src, out, preview] = process.argv.slice(2);
(async () => {
  const { data, info } = await sharp(src).greyscale().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, N = W * H;
  const WALL = 150; // lighter than this, touching the edge: wall
  // Round the face, the skin is nearly as light as the wall (which is an even ~202): only the brightest is wall there.
  const nearFace = (x, y) => x > 370 && x < 1010 && y > 380 && y < 1000;
  const face = () => false;
  const wall = new Uint8Array(N);
  const stack = [];
  const seed = (i) => { if (!wall[i] && data[i] >= (nearFace(i % W, (i / W) | 0) ? 194 : WALL)) { wall[i] = 1; stack.push(i); } };
  for (let x = 0; x < W; x++) seed(x);
  for (let y = 0; y < H; y++) { seed(y * W); seed(y * W + W - 1); }
  while (stack.length) {
    const i = stack.pop(); const x = i % W;
    for (const n of [x + 1 < W ? i + 1 : -1, x ? i - 1 : -1, i + W < N ? i + W : -1, i - W]) if (n >= 0) seed(n);
  }
  // The wall's own brightness behind each figure pixel: the nearest wall pixel along the row.
  const bgL = new Float32Array(N).fill(215);
  for (let y = 0; y < H; y++) {
    let last = -1;
    for (let x = 0; x < W; x++) { const i = y * W + x; if (wall[i]) last = data[i]; else if (last >= 0) bgL[i] = last; }
    last = -1;
    for (let x = W - 1; x >= 0; x--) { const i = y * W + x; if (wall[i]) last = data[i]; else if (last >= 0) bgL[i] = Math.max(bgL[i] === 215 ? 0 : bgL[i], last); }
  }
  const rgba = Buffer.alloc(N * 4);
  const EDGE = 3;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x, o = i * 4;
      let a = 1, v = data[i];
      if (wall[i]) a = 0;
      else {
        let near = false;
        for (let dy = -EDGE; dy <= EDGE && !near; dy++)
          for (let dx = -EDGE; dx <= EDGE && !near; dx++) {
            const xx = x + dx, yy = y + dy;
            if (xx >= 0 && xx < W && yy >= 0 && yy < H && wall[yy * W + xx]) near = true;
          }
        if (near) {
          const b = bgL[i];
          a = Math.min(1, Math.max(0, (b - v) / Math.max(30, b - 40)));
          if (a > 0.03) v = Math.max(0, Math.min(255, (v - (1 - a) * b) / a));
        }
      }
      rgba[o] = rgba[o + 1] = rgba[o + 2] = v; rgba[o + 3] = Math.round(a * 255);
    }
  const img = sharp(rgba, { raw: { width: W, height: H, channels: 4 } });
  // Cropped from just above his hair to his forearms: the card cuts it there.
  await img.clone().extract({ left: 0, top: 90, width: W, height: 1960 }).resize({ width: 1200 }).webp({ quality: 88, alphaQuality: 95 }).toFile(out);
  if (preview) await img.clone().resize({ width: 500 }).flatten({ background: "#f2e6cf" }).png().toFile(preview);
  console.log("ok", W, H);
})();
