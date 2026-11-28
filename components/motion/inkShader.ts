/**
 * Scene dissolve for chapter changes (WebGL, no dependencies).
 *
 * Draws BOTH chapter photographs and dissolves one into the other through animated,
 * domain-warped noise with a warm haze at the seam — no dark fill at any point.
 *
 * Each photograph is sampled with exactly the transforms the page applies to it
 * (object-fit: cover + object-position, the 4% parallax overscan, the ambient drift,
 * the parallax offset and the camera scale), so the canvas can take over on ANY frame —
 * including mid-drift — and hand back invisibly.
 *
 * The dissolve is driven by a threshold on   value = 0.5·fbm + 0.15·detail + 0.45·radius.
 * The caller maps an eased progress through the value distribution (see `thresholdFor`),
 * so the uncovered AREA follows the ease rather than bursting through the dense middle.
 *
 * Textures are uploaded ahead of time with `prepare()` (idle time, decoded images);
 * a chapter change only binds them.
 */

const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG = `
precision highp float;
uniform vec2 uRes;      // canvas pixels
uniform vec2 uCss;      // viewport CSS pixels
uniform float uBoost;   // parallax overscan (1.04)
uniform sampler2D uFrom;
uniform sampler2D uTo;
uniform vec2 uFromSize;
uniform vec2 uToSize;
uniform vec2 uFromFocus;
uniform vec2 uToFocus;
uniform float uFromScale;
uniform float uToScale;
uniform vec3 uFromAmb;  // ambient: scale, xPercent, yPercent
uniform vec3 uToAmb;
uniform vec2 uFromPar;  // parallax offset, CSS px
uniform vec2 uToPar;
uniform float uFromBright;
uniform float uToBright;
uniform float uThreshold;
uniform float uSeed;
uniform float uTime;
uniform vec3 uGlow;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 r = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = r * p * 2.03 + 11.7; a *= 0.5; }
  return v;
}

// Screen uv (y up) → image uv (y down), undoing the page's transforms innermost-last:
// camera scale (about the centre) → parallax translate → ambient translate+scale → cover.
vec2 sceneUV(vec2 uv, vec2 imgSize, vec2 focus, float camScale, vec3 amb, vec2 par) {
  vec2 C = uCss * 0.5;
  vec2 P = vec2(uv.x, 1.0 - uv.y) * uCss;
  P = C + (P - C) / camScale;
  P -= par;
  vec2 box = uCss * uBoost;
  vec2 T = amb.yz * box / 100.0;
  P = C + (P - C - T) / amb.x;
  vec2 b = (P - (C - box * 0.5)) / box;
  float ra = box.x / box.y;
  float ia = imgSize.x / imgSize.y;
  vec2 frac = vec2(min(1.0, ra / ia), min(1.0, ia / ra));
  return (1.0 - frac) * focus + b * frac;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  float aspect = uRes.x / uRes.y;
  vec2 p = vec2(uv.x * aspect, uv.y);
  vec2 s = vec2(uSeed * 17.31, uSeed * 9.73);

  vec2 warp = vec2(fbm(p * 1.8 + s + uTime * 0.06), fbm(p * 1.8 - s - uTime * 0.05));
  float n = fbm(p * 2.4 + warp * 1.6 + s);
  float detail = fbm(p * 7.5 - uTime * 0.09 + s * 1.7);

  vec2 c = uv - 0.5; c.x *= aspect;
  float r = length(c) / length(vec2(0.5 * aspect, 0.5));
  float v = 0.50 * n + 0.15 * detail + 0.45 * r;

  float soft = 0.09;
  float t = uThreshold;
  float m = smoothstep(t, t + soft, v);                       // 1 = new scene
  float edge = 1.0 - clamp(abs(v - (t + soft * 0.5)) / 0.11, 0.0, 1.0);
  edge *= edge;

  // Smoky refraction where the two worlds meet (cheap: plain noise, not fbm).
  vec2 bend = (vec2(noise(p * 9.0 + s), noise(p * 9.0 - s)) - 0.5) * 0.035 * edge;

  vec3 a = texture2D(uFrom, sceneUV(uv + bend, uFromSize, uFromFocus, uFromScale, uFromAmb, uFromPar)).rgb * uFromBright;
  vec3 b = texture2D(uTo, sceneUV(uv - bend, uToSize, uToFocus, uToScale, uToAmb, uToPar)).rgb * uToBright;
  vec3 col = mix(a, b, m);
  col += uGlow * edge * (0.22 + 0.18 * detail);
  gl_FragColor = vec4(col, 1.0);
}
`;

/** Live values for one frame of the dissolve. */
export type SceneState = {
  threshold: number;
  seed: number;
  fromScale: number;
  toScale: number;
  fromBright: number;
  toBright: number;
  fromAmb: [number, number, number];
  toAmb: [number, number, number];
  fromPar: [number, number];
  toPar: [number, number];
};

/**
 * Maps an eased progress 0..1 to a threshold so the revealed AREA follows the ease.
 * `value` is roughly normal (mean ≈ 0.575, sd ≈ 0.12); a logistic approximation of its
 * quantile keeps the seam (and its haze) fully outside the picture at both ends.
 */
export function thresholdFor(eased: number) {
  const p = Math.min(1 - 1e-5, Math.max(1e-5, 1 - eased));
  return 0.575 + (0.12 * Math.log(p / (1 - p))) / 1.702;
}

export type SceneDissolve = {
  /** Upload a decoded image for a chapter ahead of time (keeps up to `keep` chapters). */
  prepare: (key: number, img: HTMLImageElement, keep: number[]) => boolean;
  has: (key: number) => boolean;
  /** Bind two prepared chapters for a change. */
  use: (from: number, to: number, focus: { from: [number, number]; to: [number, number] }) => boolean;
  draw: (s: SceneState, time: number) => void;
  resize: () => void;
  destroy: () => void;
};

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const sh = gl.createShader(type)!;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh);
    gl.deleteShader(sh);
    throw new Error(`scene shader: ${log}`);
  }
  return sh;
}

/** Returns null when WebGL is unavailable (callers fall back to a crossfade). */
export function createSceneDissolve(
  canvas: HTMLCanvasElement,
  glow: [number, number, number],
  overscan = 1,
): SceneDissolve | null {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: false, alpha: false, antialias: false, powerPreference: "high-performance" });
  if (!gl) return null;

  let program: WebGLProgram;
  try {
    program = gl.createProgram()!;
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  } catch {
    return null;
  }
  gl.useProgram(program);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(program, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const U = (name: string) => gl.getUniformLocation(program, name);
  const u = {
    res: U("uRes"), css: U("uCss"), boost: U("uBoost"), from: U("uFrom"), to: U("uTo"),
    fromSize: U("uFromSize"), toSize: U("uToSize"), fromFocus: U("uFromFocus"), toFocus: U("uToFocus"),
    fromScale: U("uFromScale"), toScale: U("uToScale"), fromAmb: U("uFromAmb"), toAmb: U("uToAmb"),
    fromPar: U("uFromPar"), toPar: U("uToPar"), fromBright: U("uFromBright"), toBright: U("uToBright"),
    threshold: U("uThreshold"), seed: U("uSeed"), time: U("uTime"), glow: U("uGlow"),
  };
  gl.uniform3f(u.glow, glow[0], glow[1], glow[2]);
  gl.uniform1f(u.boost, overscan);
  gl.uniform1i(u.from, 0);
  gl.uniform1i(u.to, 1);

  // ── Texture cache: one texture per prepared chapter ──
  const cache = new Map<number, { tex: WebGLTexture; w: number; h: number }>();
  const prepare = (key: number, img: HTMLImageElement, keep: number[]) => {
    if (!img.complete || !img.naturalWidth) return false;
    let entry = cache.get(key);
    if (!entry) {
      const tex = gl.createTexture()!;
      entry = { tex, w: 0, h: 0 };
      cache.set(key, entry);
    }
    if (entry.w !== img.naturalWidth || entry.h !== img.naturalHeight) {
      gl.activeTexture(gl.TEXTURE2); // a spare unit, so the bound pair is untouched
      gl.bindTexture(gl.TEXTURE_2D, entry.tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      } catch {
        return false;
      }
      entry.w = img.naturalWidth;
      entry.h = img.naturalHeight;
    }
    // Keep GPU memory small: only the chapters we may need next.
    for (const k of [...cache.keys()]) {
      if (!keep.includes(k)) {
        gl.deleteTexture(cache.get(k)!.tex);
        cache.delete(k);
      }
    }
    return true;
  };

  const resize = () => {
    // Capped resolution: sharp enough to match the photo at the hand-overs, cheap enough
    // for a steady 60fps on phones (5-octave noise, one draw per frame).
    const scale = Math.min(window.devicePixelRatio || 1, 1.25);
    const w = Math.max(1, Math.round(canvas.clientWidth * scale));
    const h = Math.max(1, Math.round(canvas.clientHeight * scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.uniform2f(u.res, w, h);
    gl.uniform2f(u.css, canvas.clientWidth, canvas.clientHeight);
  };
  resize();

  return {
    prepare,
    has: (key) => cache.has(key),
    use(from, to, focus) {
      const a = cache.get(from);
      const b = cache.get(to);
      if (!a || !b) return false;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, a.tex);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, b.tex);
      gl.uniform2f(u.fromSize, a.w, a.h);
      gl.uniform2f(u.toSize, b.w, b.h);
      gl.uniform2f(u.fromFocus, focus.from[0], focus.from[1]);
      gl.uniform2f(u.toFocus, focus.to[0], focus.to[1]);
      return true;
    },
    draw(s, time) {
      gl.uniform1f(u.threshold, s.threshold);
      gl.uniform1f(u.seed, s.seed);
      gl.uniform1f(u.time, time);
      gl.uniform1f(u.fromScale, s.fromScale);
      gl.uniform1f(u.toScale, s.toScale);
      gl.uniform3f(u.fromAmb, s.fromAmb[0], s.fromAmb[1], s.fromAmb[2]);
      gl.uniform3f(u.toAmb, s.toAmb[0], s.toAmb[1], s.toAmb[2]);
      gl.uniform2f(u.fromPar, s.fromPar[0], s.fromPar[1]);
      gl.uniform2f(u.toPar, s.toPar[0], s.toPar[1]);
      gl.uniform1f(u.fromBright, s.fromBright);
      gl.uniform1f(u.toBright, s.toBright);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    resize,
    destroy() {
      // Keep the context alive: the same canvas is reused on remount (React dev mounts twice).
      cache.forEach((e) => gl.deleteTexture(e.tex));
      cache.clear();
      gl.deleteBuffer(buf);
      gl.deleteProgram(program);
    },
  };
}
