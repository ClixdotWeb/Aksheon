"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import type { WindPiece } from "@/lib/seed/wind-pieces";

/**
 * Pieces hung from a branch, moving like cloth in a breeze.
 *
 * The photograph is shown without its garments (the plate); each garment is its own cut-out,
 * drawn on one WebGL canvas as a finely subdivided plane, so the picture itself bends:
 *  - pinned at the hanger: movement grows toward the hem (influence = v^1.6);
 *  - a spring pendulum about the hook: it swings both ways, overshoots and settles;
 *  - a cloth wave travelling down the fabric, with a little noise, and folds that darken
 *    where the wave turns away from the light;
 *  - the pieces hang still; the wind gets up only on the piece under the cursor — it is pushed
 *    the way the cursor is going (left or right), billows and keeps swinging while hovered, and
 *    after the cursor leaves the wind dies down slowly and it settles back to stillness.
 *
 * Phones: a tap gives the piece a gust. Reduced motion: they stay still. Without WebGL: the same pendulum
 * moves the cut-outs as plain images. The cut-outs are also what is painted before WebGL
 * has drawn its first frame, so the pieces are always there.
 */
export function HangingDresses({
  plate,
  aspect,
  items,
  alt,
}: {
  plate: string;
  /** width / height of the photograph */
  aspect: number;
  items: WindPiece[];
  alt: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const imgs = useRef<(HTMLImageElement | null)[]>([]);

  // Phones: the photograph is wider than the screen; start with its centre in view.
  useEffect(() => {
    const sc = scroller.current;
    if (sc) sc.scrollLeft = (sc.scrollWidth - sc.clientWidth) / 2;
  }, []);

  useEffect(() => {
    const st = stage.current;
    const cv = canvas.current;
    if (!st || !cv) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // ── The pendulums ──
    const K = 0.012; // stiffness: one swing ≈ 1s
    const DAMP = 0.985; // per 60fps frame: a few overshoots before it settles
    const IDLE = 0; // still air: the pieces only move when the wind gets up (a hover or a tap)
    const pieces = items.map((_, i) => ({
      angle: 0, // + = hem to the right
      vel: 0,
      wind: IDLE,
      target: IDLE,
      phase: 1.7 + i * 2.39,
      hovered: false,
    }));
    // Development only: the pendulums, for checking the motion from a test.
    if (process.env.NODE_ENV !== "production") (st as HTMLDivElement & { __pieces?: unknown }).__pieces = pieces;

    let w = 0, h = 0;
    const rectOf = (p: WindPiece) => ({ x: (p.x / 100) * w, y: (p.y / 100) * h, w: (p.w / 100) * w, h: (p.h / 100) * h, px: (p.hookX / 100) * w, py: (p.hookY / 100) * h });

    const push = (i: number, amount: number) => {
      const s = pieces[i];
      if (!s) return;
      s.vel = Math.max(-0.03, Math.min(0.03, s.vel + amount));
    };
    const gust = (i: number, amount: number) => push(i, amount);

    // ── WebGL ──
    const gl = cv.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: true });
    const SX = 24, SY = 64; // segments across and down
    let program: WebGLProgram | null = null;
    const tex: (WebGLTexture | null)[] = items.map(() => null);
    let loaded = 0;
    let shown = 0; // fade-in of the drawn pieces, once all are ready
    let indexCount = 0;
    const loc: Record<string, WebGLUniformLocation | null> = {};

    if (gl) {
      const vs = `
        attribute vec2 aUv;
        uniform vec4 uRect; uniform vec2 uPivot; uniform vec2 uRes;
        uniform float uAngle, uWind, uSwing, uTime, uPhase;
        varying vec2 vUv; varying float vShade;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
        }
        void main() {
          vUv = aUv;
          vec2 p = uRect.xy + aUv * uRect.zw;
          // Pinned at the hanger: nothing at the top, most at the hem.
          float inf = pow(aUv.y, 1.6);
          float ph = aUv.y * 6.0 - uTime * 3.0 + uPhase + aUv.x * 1.3;
          float n = noise(vec2(aUv.y * 3.0 + aUv.x * 0.8, uTime * 0.8 + uPhase)) - 0.5;
          float W = uRect.z;
          p.x += inf * uWind * (sin(ph) * 0.085 + n * 0.11) * W  // the cloth wave, travelling down
               + uSwing * inf * 0.1 * W;                           // leaning the way it swings
          p.y -= inf * uWind * abs(sin(ph)) * 0.008 * uRect.w;     // the hem lifts a little as it billows
          // The pendulum, about the hook.
          vec2 d = p - uPivot; float c = cos(uAngle), s = sin(uAngle);
          p = uPivot + vec2(c * d.x - s * d.y, s * d.x + c * d.y);
          // Folds: darker where the wave turns away from the light.
          vShade = 1.0 - 0.14 * inf * uWind * cos(ph);
          vec2 clip = p / uRes * 2.0 - 1.0;
          gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
        }`;
      const fs = `
        precision mediump float;
        uniform sampler2D uTex; uniform float uAlpha;
        varying vec2 vUv; varying float vShade;
        void main() {
          vec4 t = texture2D(uTex, vUv);
          gl_FragColor = vec4(t.rgb * vShade, t.a) * uAlpha;
        }`;
      const compile = (type: number, src: string) => {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, src);
        gl.compileShader(s);
        return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
      };
      const v = compile(gl.VERTEX_SHADER, vs);
      const f = compile(gl.FRAGMENT_SHADER, fs);
      if (v && f) {
        program = gl.createProgram()!;
        gl.attachShader(program, v);
        gl.attachShader(program, f);
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) program = null;
      }
      if (program) {
        gl.useProgram(program);
        // The subdivided plane, shared by every piece.
        const uv: number[] = [];
        for (let y = 0; y <= SY; y++) for (let x = 0; x <= SX; x++) uv.push(x / SX, y / SY);
        const idx: number[] = [];
        for (let y = 0; y < SY; y++)
          for (let x = 0; x < SX; x++) {
            const a = y * (SX + 1) + x, b = a + 1, c = a + SX + 1, d = c + 1;
            idx.push(a, c, b, b, c, d);
          }
        indexCount = idx.length;
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uv), gl.STATIC_DRAW);
        const aUv = gl.getAttribLocation(program, "aUv");
        gl.enableVertexAttribArray(aUv);
        gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
        for (const n of ["uRect", "uPivot", "uRes", "uAngle", "uWind", "uSwing", "uTime", "uPhase", "uAlpha", "uTex"]) loc[n] = gl.getUniformLocation(program, n);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        items.forEach((it, i) => {
          const im = new window.Image();
          im.decoding = "async";
          im.onload = () => {
            const t = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, t);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            tex[i] = t;
            loaded++;
          };
          im.src = it.src;
        });
      }
    }
    const webgl = !!(gl && program);
    // Without WebGL the cut-outs themselves swing (set their pivot once).
    if (!webgl)
      items.forEach((p, i) => {
        const el = imgs.current[i];
        if (el) el.style.transformOrigin = `${((p.hookX - p.x) / p.w) * 100}% ${((p.hookY - p.y) / p.h) * 100}%`;
      });

    const resize = () => {
      w = st.clientWidth;
      h = st.clientHeight;
      if (!webgl || !gl) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      gl.viewport(0, 0, cv.width, cv.height);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(st);

    // ── Input ──
    let lastX: number | null = null;
    let over = -1; // the piece under the cursor
    let lastT = 0;
    const hit = (x: number, y: number) => {
      // The piece under the pointer (in % of the photograph); the nearest if two boxes overlap.
      let best = -1, bestD = Infinity;
      items.forEach((p, i) => {
        if (x < p.x - 1 || x > p.x + p.w + 1 || y < p.y || y > p.y + p.h) return;
        const d = Math.abs(x - (p.x + p.w / 2));
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      });
      return best;
    };
    const onMove = (e: PointerEvent) => {
      if (reduced) return;
      const r = st.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * 100;
      const y = ((e.clientY - r.top) / r.height) * 100;
      const now = performance.now();
      const dt = Math.max(8, now - lastT);
      const vx = lastX == null ? 0 : ((e.clientX - lastX) / dt) * 16.7; // px per 60fps frame
      lastX = e.clientX;
      lastT = now;
      const i = hit(x, y);
      if (i >= 0 && i !== over && e.pointerType === "mouse") {
        // The wind arrives as the cursor reaches a piece: a push the way the cursor is going
        // (or away from the side it came in from, if it barely moved).
        const p = items[i];
        const dir = Math.abs(vx) > 0.5 ? Math.sign(vx) : x < p.x + p.w / 2 ? 1 : -1;
        push(i, dir * 0.0045);
      }
      over = i;
      pieces.forEach((s, k) => {
        s.hovered = k === i && e.pointerType === "mouse";
        s.target = s.hovered ? 1 : IDLE;
      });
      st.style.cursor = i >= 0 ? "pointer" : "";
      if (i >= 0) gust(i, Math.max(-0.004, Math.min(0.004, vx * 0.00012)));
    };
    const onLeave = () => {
      lastX = null;
      over = -1;
      pieces.forEach((s) => {
        s.hovered = false;
        s.target = IDLE;
      });
    };
    const onTap = (e: PointerEvent) => {
      if (reduced || e.pointerType === "mouse") return;
      const r = st.getBoundingClientRect();
      const i = hit(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100);
      if (i < 0) return;
      gust(i, (i % 2 ? 1 : -1) * 0.004);
      pieces[i].target = 1;
      window.setTimeout(() => (pieces[i].target = IDLE), 1400);
    };
    st.addEventListener("pointermove", onMove);
    st.addEventListener("pointerleave", onLeave);
    st.addEventListener("pointerup", onTap);


    // ── The loop: only while the section is on screen ──
    let raf = 0;
    let running = false;
    let drawnStill = false;
    let prev = performance.now();
    const t0 = prev;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const f = dt * 60;
      const t = (now - t0) / 1000;

      pieces.forEach((s) => {
        if (reduced) {
          s.angle = 0;
          s.wind = 0;
          return;
        }
        // While the wind is on a piece it keeps gusting, so it goes on swinging both ways.
        if (s.hovered) s.vel += 0.00035 * Math.sin(t * 2.3 + s.phase) * f;
        s.vel += -K * s.angle * f;
        // Once the wind has gone it settles a little faster: two or three swings, then still.
        s.vel *= Math.pow(s.hovered || s.wind > 0.3 ? DAMP : 0.972, f);
        s.angle += s.vel * f;
        const goal = s.target;
        const tau = goal > s.wind ? 0.2 : 0.6; // rises in ~0.6s, dies down over ~1.8s
        s.wind += (goal - s.wind) * (1 - Math.exp(-dt / tau));
        // Settled: come to rest exactly, so nothing drifts.
        if (!s.hovered && Math.abs(s.angle) < 0.0004 && Math.abs(s.vel) < 0.00004 && s.wind < 0.002) {
          s.angle = 0;
          s.vel = 0;
          s.wind = 0;
        }
      });
      // Nothing moving and already drawn at rest: leave the last frame on the canvas.
      const still = pieces.every((s) => !s.hovered && s.angle === 0 && s.vel === 0 && s.wind === 0);
      if (still && drawnStill && shown >= 1) {
        if (running) raf = requestAnimationFrame(frame);
        return;
      }
      drawnStill = still;

      if (webgl && gl && program) {
        const ready = loaded === items.length;
        if (ready) shown = Math.min(1, shown + dt / 0.6);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        if (ready) {
          gl.uniform2f(loc.uRes, w, h);
          gl.uniform1f(loc.uTime, t);
          gl.uniform1f(loc.uAlpha, shown);
          items.forEach((p, i) => {
            const r = rectOf(p);
            const s = pieces[i];
            gl.bindTexture(gl.TEXTURE_2D, tex[i]);
            gl.uniform4f(loc.uRect, r.x, r.y, r.w, r.h);
            gl.uniform2f(loc.uPivot, r.px, r.py);
            gl.uniform1f(loc.uAngle, -s.angle);
            gl.uniform1f(loc.uWind, s.wind);
            gl.uniform1f(loc.uSwing, reduced ? 0 : Math.max(-1, Math.min(1, s.vel * 60)));
            gl.uniform1f(loc.uPhase, s.phase);
            gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);
          });
          // The plain cut-outs step aside once the cloth is drawn.
          if (shown >= 1) imgs.current.forEach((el) => el && (el.style.visibility = "hidden"));
          else imgs.current.forEach((el) => el && (el.style.opacity = String(1 - shown)));
        }
      } else {
        // Without WebGL: the same pendulum, on the images.
        items.forEach((_, i) => {
          const el = imgs.current[i];
          const s = pieces[i];
          if (el) el.style.transform = `rotate(${(-s.angle * 180) / Math.PI}deg) skewX(${(s.vel * 60 * 2).toFixed(2)}deg)`;
        });
      }
      if (running) raf = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !running) {
        running = true;
        prev = performance.now();
        raf = requestAnimationFrame(frame);
      } else if (!e.isIntersecting) {
        running = false;
        cancelAnimationFrame(raf);
      }
    });
    io.observe(st);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      st.removeEventListener("pointermove", onMove);
      st.removeEventListener("pointerleave", onLeave);
      st.removeEventListener("pointerup", onTap);
      if (gl) {
        tex.forEach((t) => t && gl.deleteTexture(t));
        if (program) gl.deleteProgram(program);
      }
    };
  }, [items]);

  return (
    <div ref={scroller} className="overflow-x-auto [scrollbar-width:none] md:overflow-visible [&::-webkit-scrollbar]:hidden">
      <div
        ref={stage}
        className="relative w-[max(100%,calc(60svh*1.5))] touch-pan-x touch-pan-y [mask-image:linear-gradient(90deg,transparent,black_6%,black_94%,transparent),linear-gradient(180deg,transparent,black_7%,black_97%,transparent)] [mask-composite:intersect] md:w-full"
        style={{ aspectRatio: String(aspect) }}
      >
        <Image src={plate} alt={alt} fill sizes="(max-width: 767px) 150vw, 100vw" className="object-cover" />
        {/* Full width; only the very edges of the photograph melt into the wall, so no hem is faded away. */}
        {/* The plain cut-outs: shown until the cloth is drawn (and the fallback without WebGL) */}
        {items.map((p, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={p.src}
            ref={(el) => {
              imgs.current[i] = el;
            }}
            src={p.src}
            alt=""
            aria-hidden
            draggable={false}
            className="pointer-events-none absolute select-none will-change-transform"
            style={{ left: `${p.x}%`, top: `${p.y}%`, width: `${p.w}%`, height: `${p.h}%` }}
          />
        ))}
        <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />
      </div>
    </div>
  );
}
