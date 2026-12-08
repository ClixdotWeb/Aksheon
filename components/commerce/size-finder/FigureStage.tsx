"use client";

import { useEffect, useRef, useState } from "react";
import type { GarmentSpec } from "@/lib/garment";
import type { FigureScene, FigureState, Swatch } from "./figure-scene";
import { FlatFigure } from "./FlatFigure";

/**
 * The size finder's stage: the figure (figure-scene, three.js, fetched only now) wearing the piece in
 * its own cloth: two swatches cut from its photograph, one above the waist and one below. Where
 * WebGL is missing or switched off, the same mannequin is drawn flat instead (FlatFigure).
 */
export function FigureStage({ state, garment, photo, reduced, className = "", label, bare = false }: { state: FigureState; garment: GarmentSpec; photo?: string; reduced: boolean; className?: string; label: string; /** The mannequin alone, without the piece. */ bare?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<FigureScene | null>(null);
  const latest = useRef(state);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    latest.current = state;
    scene.current?.set(state);
  }, [state]);

  useEffect(() => {
    let gone = false;
    let made: FigureScene | null = null;
    (async () => {
      try {
        // No WebGL here: the flat mannequin, without asking three.js (which would log an error)
        if (!webglAvailable()) {
          if (!gone) setFailed(true);
          return;
        }
        const { FigureScene } = await import("./figure-scene");
        if (gone || !host.current) return;
        const plain = { colour: "#d8c8ad" };
        made = new FigureScene(host.current, garment, { upper: plain, lower: plain }, latest.current, reduced, bare);
        scene.current = made;
        setReady(true);
        if (photo && !bare) {
          const swatches = await cutSwatches(photo, garment.kind);
          if (!gone && swatches) made.setSwatches(swatches);
        }
      } catch {
        if (!gone) setFailed(true);
      }
    })();
    return () => {
      gone = true;
      made?.dispose();
      scene.current = null;
    };
  }, [garment, photo, reduced, bare]);

  return (
    <div role="img" aria-label={label} className={`relative ${className}`}>
      <div ref={host} className={`absolute inset-0 transition-opacity duration-700 ${ready ? "opacity-100" : "opacity-0"}`} />
      {ready && <p className="pointer-events-none absolute bottom-4 right-4 hidden text-[0.72rem] text-house-ink/45 md:block">Drag to turn</p>}
      {!ready && !failed && <span aria-hidden className="absolute inset-x-0 bottom-[12%] mx-auto h-px w-16 animate-pulse bg-house-gold" />}
      {failed && (
        <div className="absolute inset-0">
          <FlatFigure state={state} reduced={reduced} />
        </div>
      )}
    </div>
  );
}

/** Whether this browser can draw in WebGL at all (it may be switched off, or blocked by the graphics driver). */
function webglAvailable(): boolean {
  try {
    const c = document.createElement("canvas");
    const gl = (c.getContext("webgl2") ?? c.getContext("webgl")) as WebGLRenderingContext | null;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return Boolean(gl);
  } catch {
    return false;
  }
}

/**
 * The piece's cloth, from its photograph (a person standing full length, as the house shoots its
 * pieces): a square from the chest, and one from a leg below the knee line. Several places are tried
 * in each and the evenest kept, so a necklace, a waistband or the gap between the legs is left out
 * while a print or embroidery that covers the cloth stays. The square is mirrored into a 2×2 tile so
 * it repeats without a seam. A square that is mostly transparent (a cutout's edge) gives its colour only.
 */
const CUTS = {
  upper: { xs: [0.46, 0.5, 0.54], ys: [0.33, 0.355, 0.38] },
  /** A long top (kurta, dress, gown, jacket) also has its plain cloth below the yoke to offer. */
  upperLong: { xs: [0.46, 0.5, 0.54], ys: [0.33, 0.355, 0.38, 0.43, 0.47] },
  lower: { xs: [0.42, 0.45, 0.55, 0.58], ys: [0.66, 0.7, 0.74] },
};
const LONG: GarmentSpec["kind"][] = ["kurta", "dress", "gown", "jacket"];
const SIDE = 0.085; // of the photograph's width

async function cutSwatches(src: string, kind: GarmentSpec["kind"]): Promise<{ upper: Swatch; lower: Swatch } | null> {
  const img = new Image();
  img.decoding = "async";
  img.src = src;
  await img.decode();
  const W = img.naturalWidth;
  const H = img.naturalHeight;
  if (!W || !H) return null;
  /** How uneven a square is: the spread of its pixels' brightness and colour. Transparent: unusable. */
  const probe = document.createElement("canvas");
  probe.width = probe.height = 24;
  const pg = probe.getContext("2d", { willReadFrequently: true });
  const unevenness = (x: number, y: number) => {
    if (!pg) return 0;
    const side = W * SIDE;
    pg.clearRect(0, 0, 24, 24);
    pg.drawImage(img, W * x - side / 2, H * y - side / 2, side, side, 0, 0, 24, 24);
    const { data } = pg.getImageData(0, 0, 24, 24);
    const ch = [0, 1, 2].map(() => ({ s: 0, q: 0 }));
    let k = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 200) return Infinity;
      k++;
      for (let c = 0; c < 3; c++) {
        ch[c].s += data[i + c];
        ch[c].q += data[i + c] ** 2;
      }
    }
    return ch.reduce((n, { s, q }) => n + q / k - (s / k) ** 2, 0);
  };
  const best = ({ xs, ys }: { xs: number[]; ys: number[] }) => {
    let at = { x: xs[0], y: ys[0], v: Infinity };
    for (const x of xs)
      for (const y of ys) {
        const v = unevenness(x, y);
        if (v < at.v) at = { x, y, v };
      }
    return at;
  };
  const cut = ({ x, y }: { x: number; y: number }): Swatch | null => {
    const side = Math.round(W * SIDE);
    const sx = Math.round(W * x - side / 2);
    const sy = Math.round(H * y - side / 2);
    const n = 96;
    const c = document.createElement("canvas");
    c.width = c.height = n * 2;
    const g = c.getContext("2d", { willReadFrequently: true });
    if (!g) return null;
    g.drawImage(img, sx, sy, side, side, 0, 0, n, n);
    const { data } = g.getImageData(0, 0, n, n);
    let r = 0, gr = 0, b = 0, k = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 200) continue;
      r += data[i];
      gr += data[i + 1];
      b += data[i + 2];
      k++;
    }
    if (!k) return null;
    const hex = (v: number) => Math.round(v / k).toString(16).padStart(2, "0");
    const colour = `#${hex(r)}${hex(gr)}${hex(b)}`;
    if (k < n * n * 0.7) return { colour }; // mostly transparent: a cutout's edge, not cloth
    // Mirror into a seamless tile
    for (const [fx, fy] of [[-1, 1], [1, -1], [-1, -1]] as const) {
      g.save();
      g.translate(fx < 0 ? n * 2 : 0, fy < 0 ? n * 2 : 0);
      g.scale(fx, fy);
      g.drawImage(c, 0, 0, n, n, 0, 0, n, n);
      g.restore();
    }
    return { canvas: c, colour };
  };
  const upper = cut(best(LONG.includes(kind) ? CUTS.upperLong : CUTS.upper));
  const lower = cut(best(CUTS.lower));
  if (!upper && !lower) return null;
  return { upper: upper ?? lower!, lower: lower ?? upper! };
}
