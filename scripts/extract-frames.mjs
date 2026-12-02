// Turns the Fitting Room turnaround (public/custom-fit/turn.mp4, front → side → front) into the
// frame sequence the Custom Fit page scrubs through, and notes it in data/custom-fit-frames.json.
//
//   node scripts/extract-frames.mjs            about 120 frames
//   node scripts/extract-frames.mjs --frames 150
//
// Needs ffmpeg: on PATH (winget install Gyan.FFmpeg), at FFMPEG_PATH, or the ffmpeg-static package.
// Writes public/custom-fit/frames/0001.webp … (1200px tall, quality 75) and
//        public/custom-fit/frames-600/0001.webp … (600px tall, for phones).
// Frames already there are replaced. turn.mp4 and idle.mp4 are only ever read.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const DIR = "public/custom-fit";
const SOURCE = join(DIR, "turn.mp4");
const SETS = [
  { dir: join(DIR, "frames"), height: 1200 },
  { dir: join(DIR, "frames-600"), height: 600 },
];
const QUALITY = 75;
const arg = process.argv.indexOf("--frames");
const WANT = arg > 0 ? Number(process.argv[arg + 1]) : 120;

async function findFfmpeg() {
  if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;
  try {
    const mod = await import("ffmpeg-static");
    if (mod.default) return mod.default;
  } catch {}
  return "ffmpeg";
}

if (!existsSync(SOURCE)) {
  console.error(`No ${SOURCE}. Put the turnaround there first.`);
  process.exit(1);
}
const ffmpeg = await findFfmpeg();
try {
  execFileSync(ffmpeg, ["-version"], { stdio: "ignore" });
} catch {
  console.error("ffmpeg was not found. Install it (winget install Gyan.FFmpeg), or set FFMPEG_PATH to ffmpeg.exe.");
  process.exit(1);
}

// How long the turn lasts: ffmpeg prints "Duration: 00:00:08.00" for any input.
let seconds = 8;
try {
  execFileSync(ffmpeg, ["-i", SOURCE], { stdio: "pipe" });
} catch (e) {
  const m = String(e.stderr).match(/Duration: (\d+):(\d+):([\d.]+)/);
  if (m) seconds = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}
const fps = WANT / seconds;
console.log(`turn.mp4: ${seconds.toFixed(2)}s, taking ${fps.toFixed(3)} frames a second for about ${WANT} frames`);

for (const set of SETS) {
  rmSync(set.dir, { recursive: true, force: true });
  mkdirSync(set.dir, { recursive: true });
  execFileSync(
    ffmpeg,
    ["-loglevel", "error", "-i", SOURCE, "-vf", `fps=${fps},scale=-2:${set.height}:flags=lanczos`, "-c:v", "libwebp", "-quality", String(QUALITY), "-compression_level", "6", "-frames:v", String(WANT), join(set.dir, "%04d.webp")],
    { stdio: "inherit" },
  );
  console.log(`${set.dir}: ${readdirSync(set.dir).length} frames`);
}

const count = Math.min(...SETS.map((s) => readdirSync(s.dir).filter((f) => f.endsWith(".webp")).length));
const first = await sharp(join(SETS[0].dir, "0001.webp")).metadata();
const manifest = {
  count,
  aspect: Number((first.width / first.height).toFixed(5)),
  desktop: "/custom-fit/frames",
  mobile: "/custom-fit/frames-600",
  idle: existsSync(join(DIR, "idle.mp4")) ? "/custom-fit/idle.mp4" : null,
  placeholder: false,
  version: Date.now(),
};
mkdirSync("data", { recursive: true });
writeFileSync("data/custom-fit-frames.json", JSON.stringify(manifest, null, 2) + "\n");
console.log("data/custom-fit-frames.json:", manifest);
console.log("If the count changed, open /bespoke?calibrate=1 and fit the tapes again.");
