import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { GarmentSpec } from "@/lib/garment";
import type { Sex } from "@/lib/size-engine";

/**
 * The size finder's figure, in three.js: a faceless atelier mannequin built from rings (lofts), shaped
 * by a person's height, chest, waist and hips, wearing the piece as a cloth shell cut by its kind.
 * Changing the body or the size glides between shapes; the figure turns slowly, and can be turned by
 * hand. Loaded only when the size finder opens (dynamic import), so no other page carries three.js.
 */

export type FigureBody = { heightCm: number; chest: number; waist: number; hip: number };
/** The piece's own measures (cm) for the size tried on; null: cut to the body with ordinary ease. */
export type FigureFit = { chest: number; waist: number; hip: number; lengthAdj: number } | null;
export type FigureState = { sex: Sex; body: FigureBody; fit: FigureFit };

// ── Lofts: a surface through horizontal ellipses ────────────────────────────

type Ring = { y: number; a: number; b: number; z?: number; wave?: number };
const SEG = 48;
const START = -Math.PI / 2; // the seam at the back

const catmull = (p0: number, p1: number, p2: number, p3: number, t: number) =>
  0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);

function resample(rings: Ring[], sub: number): Ring[] {
  if (rings.length < 3) return rings;
  const out: Ring[] = [];
  const at = (i: number) => rings[Math.max(0, Math.min(rings.length - 1, i))];
  for (let i = 0; i < rings.length - 1; i++) {
    for (let s = 0; s < sub; s++) {
      const t = s / sub;
      const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      const f = (k: keyof Ring) => catmull((p0[k] as number) ?? 0, (p1[k] as number) ?? 0, (p2[k] as number) ?? 0, (p3[k] as number) ?? 0, t);
      out.push({ y: f("y"), a: Math.max(0.002, f("a")), b: Math.max(0.002, f("b")), z: f("z"), wave: Math.max(0, f("wave")) });
    }
  }
  out.push(rings[rings.length - 1]);
  return out;
}

/** The size (m) a fabric swatch covers on the figure: the cloth is tiled at about its real scale. */
const TILE = 0.28;

function loft(raw: Ring[], { sub = 4, capTop = false, capBottom = false, waves = 0 } = {}): THREE.BufferGeometry {
  const rings = resample(raw, sub);
  // Round the body by the average girth, up by height: the weave keeps its size wherever it falls
  const around = rings.reduce((n, r) => n + Math.PI * (r.a + r.b), 0) / rings.length / TILE;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  rings.forEach((r) => {
    for (let j = 0; j <= SEG; j++) {
      const th = START + (j / SEG) * Math.PI * 2;
      const w = 1 + (r.wave ?? 0) * Math.sin(th * waves);
      pos.push(Math.cos(th) * r.a * w, r.y, Math.sin(th) * r.b * w + (r.z ?? 0));
      uv.push((j / SEG) * around, r.y / TILE);
    }
  });
  for (let i = 0; i < rings.length - 1; i++)
    for (let j = 0; j < SEG; j++) {
      const a = i * (SEG + 1) + j;
      const b = a + SEG + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const cap = (r: Ring, up: boolean) => {
    const c = pos.length / 3;
    pos.push(0, r.y, r.z ?? 0);
    uv.push(0.5, up ? 1 : 0);
    for (let j = 0; j <= SEG; j++) {
      const th = START + (j / SEG) * Math.PI * 2;
      pos.push(Math.cos(th) * r.a, r.y, Math.sin(th) * r.b + (r.z ?? 0));
      uv.push(j / SEG, up ? 1 : 0);
    }
    for (let j = 0; j < SEG; j++) idx.push(...(up ? [c, c + 2 + j, c + 1 + j] : [c, c + 1 + j, c + 2 + j]));
  };
  if (capBottom) cap(rings[0], false);
  if (capTop) cap(rings[rings.length - 1], true);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A band along a path: the pallu. Points from start to end, with the outward direction at each. */
function strip(points: THREE.Vector3[], outs: THREE.Vector3[], widths: number[], from = -0.5, to = 0.5, lift = 0): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let along = 0;
  points.forEach((p, i) => {
    if (i) along += p.distanceTo(points[i - 1]);
    const next = points[Math.min(points.length - 1, i + 1)];
    const prev = points[Math.max(0, i - 1)];
    const t = next.clone().sub(prev).normalize();
    const side = new THREE.Vector3().crossVectors(t, outs[i]).normalize().multiplyScalar(widths[i]);
    const up = outs[i].clone().multiplyScalar(lift);
    const l = p.clone().addScaledVector(side, from).add(up);
    const r = p.clone().addScaledVector(side, to).add(up);
    pos.push(l.x, l.y, l.z, r.x, r.y, r.z);
    uv.push((from * widths[i]) / TILE, along / TILE, (to * widths[i]) / TILE, along / TILE);
    if (i < points.length - 1) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ── The body's proportions ──────────────────────────────────────────────────

/** Half-width and half-depth (m) of an ellipse with this circumference (cm) and depth ratio. */
const ellipse = (cm: number, k: number) => {
  const a = cm / 100 / (Math.PI * (1 + k));
  return { a, b: a * k };
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

type Frame = ReturnType<typeof frame>;
/** Every height and girth the figure and its clothes are built from. */
function frame(sex: Sex, { heightCm, chest, waist, hip }: FigureBody) {
  const H = heightCm / 100;
  const w = sex === "women";
  const depth = { hip: w ? 0.8 : 0.74, waist: 0.78, chest: w ? 0.72 : 0.64 };
  const shoulderHalf = (chest / 100) * (w ? 0.205 : 0.225);
  return {
    H,
    w,
    y: { crotch: 0.47 * H, hip: 0.52 * H, highHip: 0.575 * H, waist: 0.625 * H, under: 0.685 * H, chest: 0.725 * H, upper: 0.775 * H, shoulder: 0.815 * H, neck: 0.835 * H, chin: 0.875 * H, knee: 0.285 * H, ankle: 0.05 * H },
    chest,
    waist,
    hip,
    depth,
    shoulderHalf,
    neckCm: chest * (w ? 0.37 : 0.41),
    legX: ellipse(hip, depth.hip).a * 0.48,
    armX: shoulderHalf * 0.86,
  };
}

/** The torso's rings, from the crotch to the neck; `ease` (cm) adds to each girth, for clothes. */
function torsoRings(f: Frame, ease = 0, from = f.y.crotch, to = f.y.neck): Ring[] {
  const { y, depth } = f;
  const g = (cm: number, k: number, yy: number, z = 0): Ring => ({ y: yy, ...ellipse(cm + ease, k), z });
  const under = lerp(f.waist, f.chest, f.w ? 0.62 : 0.72);
  const neck = ellipse(f.neckCm + ease, 0.9);
  const all: Ring[] = [
    g(f.hip * 0.9, depth.hip, y.crotch),
    g(f.hip, depth.hip, y.hip, f.w ? -0.008 : 0),
    g(lerp(f.hip, f.waist, 0.55), (depth.hip + depth.waist) / 2, y.highHip),
    g(f.waist, depth.waist, y.waist),
    g(under, depth.chest, y.under, f.w ? 0.004 : 0),
    g(f.chest, depth.chest, y.chest, f.w ? 0.012 : 0.004),
    g(f.chest * 0.96, depth.chest * 0.92, y.upper),
    { y: y.shoulder, a: f.shoulderHalf + ease / 400, b: f.shoulderHalf * 0.42 + ease / 400, z: -0.004 },
    // The slope from shoulder to neck, so the shoulders fall instead of standing square
    { y: lerp(y.shoulder, y.neck, 0.6), a: lerp(f.shoulderHalf, neck.a, 0.62) + ease / 500, b: lerp(f.shoulderHalf * 0.42, neck.b, 0.5) + ease / 500, z: -0.007 },
    { y: y.neck, ...ellipse(f.neckCm + ease, 0.9), z: -0.008 },
  ];
  return all.filter((r) => r.y >= from - 1e-6 && r.y <= to + 1e-6);
}

function legRings(f: Frame, ease = 0, flare = 0, hemY = f.y.ankle): Ring[] {
  const { y, hip } = f;
  const k = (cm: number, yy: number, kk = 0.95) => ({ y: yy, ...ellipse(cm + ease, kk) });
  const rings = [
    k(hip * 0.22 + flare * 2.2, y.ankle),
    k(hip * 0.36 + flare * 1.5, 0.19 * f.H),
    k(hip * 0.37 + flare, y.knee),
    k(hip * 0.5 + flare * 0.5, 0.39 * f.H),
    k(hip * 0.6, f.y.crotch + 0.02 * f.H),
  ];
  return rings.filter((r) => r.y >= hemY - 1e-6);
}

function armRings(f: Frame, ease = 0, length = 1): Ring[] {
  const L = 0.36 * f.H;
  const c = f.chest;
  const r = (cm: number, at: number) => ({ y: -at * L, ...ellipse(cm + ease, 0.92) });
  const all = [r(c * 0.15, 1), r(c * 0.2, 0.72), r(c * 0.22, 0.52), r(c * 0.27, 0.25), r(c * 0.31, 0.04)];
  return all.filter((x) => -x.y <= length * L + 1e-6);
}

// ── Materials ───────────────────────────────────────────────────────────────

/**
 * A piece of the cloth: a swatch cut from its photograph (FigureStage), tiled; or, until it arrives,
 * its colour with a faint weave. colour: the swatch's average, for the sheen and the mannequin's tone.
 */
export type Swatch = { canvas?: HTMLCanvasElement; colour: string };

function swatchTexture({ canvas, colour }: Swatch) {
  let c = canvas;
  if (!c) {
    c = document.createElement("canvas");
    c.width = c.height = 128;
    const x = c.getContext("2d")!;
    x.fillStyle = colour;
    x.fillRect(0, 0, 128, 128);
    x.globalAlpha = 0.03;
    for (let i = 0; i < 128; i += 2) {
      x.fillStyle = i % 4 ? "#000" : "#fff";
      x.fillRect(0, i, 128, 1);
      x.fillRect(i, 0, 1, 128);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

const cloth = (s: Swatch) =>
  new THREE.MeshPhysicalMaterial({
    map: swatchTexture(s),
    roughness: 0.85,
    sheen: 0.6,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(s.colour).lerp(new THREE.Color("#fff6e0"), 0.4),
    side: THREE.DoubleSide,
  });

const luminance = (hex: string) => {
  const c = new THREE.Color(hex);
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
};
/** The dress form takes the tone the clothes stand out against: deep umber under light cloth, pale under dark. */
/** The bare mannequin: a warm stone, a shade deeper than the cream it stands on. */
const BARE_TONE = "#cbb89b";
const formTone = (cloth: string) => (luminance(cloth) > 0.45 ? "#6e5c4c" : "#ddd0bd");

// ── The scene ───────────────────────────────────────────────────────────────

const near = (a: number, b: number) => Math.abs(a - b) < 0.02;
const sameBody = (a: FigureBody, b: FigureBody) => near(a.heightCm, b.heightCm) && near(a.chest, b.chest) && near(a.waist, b.waist) && near(a.hip, b.hip);
const sameFit = (a: FigureFit, b: FigureFit) => (!a || !b ? a === b : near(a.chest, b.chest) && near(a.waist, b.waist) && near(a.hip, b.hip) && near(a.lengthAdj, b.lengthAdj));

/** How clothes sit by default (cm over the body), and how much a size's difference is drawn larger, to be seen. */
const EASE = 5;
const GAIN = 2.2;
const ROOM = 0.6; // cm: never closer to the body than this

export class FigureScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  private turn = new THREE.Group();
  private bodyGroup = new THREE.Group();
  private clothGroup = new THREE.Group();
  private skin: THREE.MeshStandardMaterial;
  /** The cloth above the waist (tops, sleeves, the pallu) and below it (skirts, trousers). */
  private upper: THREE.MeshPhysicalMaterial;
  private lower: THREE.MeshPhysicalMaterial;
  private gold: THREE.MeshStandardMaterial;
  private current: FigureState;
  private target: FigureState;
  private raf = 0;
  private last = 0;
  private angle = 0.35;
  private spin: number;
  private dragging: { x: number; angle: number } | null = null;
  private idleAt = 0;
  private resize: ResizeObserver;
  private dirty = true;

  constructor(
    private host: HTMLElement,
    private garment: GarmentSpec,
    swatches: { upper: Swatch; lower: Swatch },
    state: FigureState,
    private reduced: boolean,
    /** The mannequin alone, in its own quiet tone, wearing nothing. */
    private bare = false,
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:pan-y;cursor:grab";
    host.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.45;
    pmrem.dispose();

    this.scene.add(new THREE.HemisphereLight("#fff5e6", "#4f3f2e", 1.1));
    const key = new THREE.DirectionalLight("#fff1dc", 2.2);
    key.position.set(2.5, 4, 3.5);
    const rim = new THREE.DirectionalLight("#e8cf94", 1.6);
    rim.position.set(-3, 2.5, -3);
    const fill = new THREE.DirectionalLight("#f2e6cf", 0.5);
    fill.position.set(-2, 1, 3);
    this.scene.add(key, rim, fill);

    this.skin = new THREE.MeshStandardMaterial({ color: bare ? BARE_TONE : formTone(this.toneFrom(swatches)), roughness: 0.55, metalness: 0 });
    this.upper = cloth(swatches.upper);
    this.lower = cloth(swatches.lower);
    this.gold = new THREE.MeshStandardMaterial({ color: "#c9a56a", metalness: 1, roughness: 0.35 });

    // The floor: a soft pool of shadow under the feet
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "rgba(40,28,16,0.42)");
    grad.addColorStop(1, "rgba(40,28,16,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.7), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.001;
    this.scene.add(floor);

    this.turn.add(this.bodyGroup, this.clothGroup);
    this.scene.add(this.turn);
    this.current = state;
    this.target = state;
    this.spin = reduced ? 0 : 0.32;

    this.resize = new ResizeObserver(() => this.fit());
    this.resize.observe(host);
    this.fit();
    this.build();

    const el = this.renderer.domElement;
    el.addEventListener("pointerdown", this.down);
    window.addEventListener("pointermove", this.move);
    window.addEventListener("pointerup", this.up);
    this.raf = requestAnimationFrame(this.frame);
  }

  set(state: FigureState) {
    if (state.sex !== this.target.sex) this.current = { ...this.current, sex: state.sex };
    this.target = state;
    if (this.reduced) this.current = state;
    this.dirty = true;
  }

  /** The cloth itself, cut from the photograph. */
  setSwatches(swatches: { upper: Swatch; lower: Swatch }) {
    for (const [m, sw] of [
      [this.upper, swatches.upper],
      [this.lower, swatches.lower],
    ] as const) {
      m.map?.dispose();
      m.map = swatchTexture(sw);
      m.sheenColor = new THREE.Color(sw.colour).lerp(new THREE.Color("#fff6e0"), 0.4);
      m.needsUpdate = true;
    }
    this.skin.color.set(formTone(this.toneFrom(swatches)));
    this.dirty = true;
  }

  /** The cloth most of the figure wears: the lower for trousers alone, else the upper. */
  private toneFrom(sw: { upper: Swatch; lower: Swatch }) {
    return this.garment.kind === "trousers" ? sw.lower.colour : sw.upper.colour;
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.resize.disconnect();
    this.renderer.domElement.removeEventListener("pointerdown", this.down);
    window.removeEventListener("pointermove", this.move);
    window.removeEventListener("pointerup", this.up);
    this.clear(this.bodyGroup);
    this.clear(this.clothGroup);
    for (const m of [this.skin, this.upper, this.lower, this.gold]) {
      (m as THREE.MeshPhysicalMaterial).map?.dispose();
      m.dispose();
    }
    this.scene.environment?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  // Turning by hand
  private down = (e: PointerEvent) => {
    this.dragging = { x: e.clientX, angle: this.angle };
    this.renderer.domElement.style.cursor = "grabbing";
  };
  private move = (e: PointerEvent) => {
    if (!this.dragging) return;
    this.angle = this.dragging.angle + (e.clientX - this.dragging.x) * 0.012;
    this.idleAt = performance.now();
    this.dirty = true;
  };
  private up = () => {
    if (!this.dragging) return;
    this.dragging = null;
    this.idleAt = performance.now();
    this.renderer.domElement.style.cursor = "grab";
  };

  private fit() {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // The tallest a person can be (2.1 m) always fits, so a taller body stands taller.
    const half = THREE.MathUtils.degToRad(this.camera.fov / 2);
    const tall = 2.16;
    const wide = 1.0;
    const d = Math.max(tall / 2 / Math.tan(half), wide / 2 / (Math.tan(half) * this.camera.aspect));
    this.camera.position.set(0, 1.08, d);
    this.camera.lookAt(0, 1.06, 0);
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000);
    this.last = now;
    // Glide towards the shape asked for
    if (!sameBody(this.current.body, this.target.body) || !sameFit(this.current.fit, this.target.fit)) {
      const k = 1 - Math.exp(-dt * 7);
      const mix = <T extends Record<string, number>>(a: T, b: T) => Object.fromEntries(Object.keys(b).map((key) => [key, lerp(a[key], b[key], k)])) as T;
      const fit = this.target.fit ? mix(this.current.fit ?? this.ownFit(this.current.body), this.target.fit) : this.current.fit ? mix(this.current.fit, this.ownFit(this.target.body)) : null;
      const body = mix(this.current.body, this.target.body);
      const settled = sameBody(body, this.target.body) && (!this.target.fit || sameFit(fit, this.target.fit)) && (this.target.fit || !fit || sameFit(fit, this.ownFit(this.target.body)));
      this.current = { sex: this.target.sex, body: settled ? this.target.body : body, fit: settled ? this.target.fit : fit };
      this.build();
    }
    if (!this.dragging && this.spin && now - this.idleAt > 2500) {
      this.angle += this.spin * dt;
      this.dirty = true;
    }
    if (!this.dirty) return;
    this.turn.rotation.y = this.angle;
    this.renderer.render(this.scene, this.camera);
    this.dirty = false;
  };

  /** The clothes cut to the body itself, with ordinary ease. */
  private ownFit(body: FigureBody) {
    return { chest: body.chest + EASE, waist: body.waist + EASE, hip: body.hip + EASE, lengthAdj: 0 };
  }

  private clear(group: THREE.Group) {
    for (const child of [...group.children]) {
      group.remove(child);
      child.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    }
  }

  private build() {
    const { sex, body } = this.current;
    const f = frame(sex, body);
    this.clear(this.bodyGroup);
    this.clear(this.clothGroup);
    const add = (group: THREE.Group, geo: THREE.BufferGeometry, mat: THREE.Material, at?: (m: THREE.Mesh) => void) => {
      const m = new THREE.Mesh(geo, mat);
      at?.(m);
      group.add(m);
      return m;
    };

    // ── The mannequin
    const B = this.bodyGroup;
    add(B, loft(torsoRings(f), { capBottom: true }), this.skin);
    add(B, loft([{ y: f.y.neck - 0.01, ...ellipse(f.neckCm, 0.92) }, { y: f.y.chin, ...ellipse(f.neckCm * 0.92, 0.92) }]), this.skin);
    const head = add(B, new THREE.SphereGeometry(1, 40, 28), this.skin);
    head.scale.set(0.047 * f.H, 0.064 * f.H, 0.058 * f.H);
    head.position.set(0, 0.928 * f.H, 0.006);
    for (const side of [-1, 1]) {
      add(B, loft(legRings(f), { capBottom: true }), this.skin, (m) => (m.position.x = side * f.legX));
      const foot = add(B, new THREE.SphereGeometry(1, 24, 16), this.skin);
      foot.scale.set(0.028 * f.H, 0.024 * f.H, 0.07 * f.H);
      foot.position.set(side * f.legX * 1.05, 0.024 * f.H, 0.03 * f.H);
      const arm = add(B, loft(armRings(f), { capBottom: true }), this.skin, (m) => {
        m.position.set(side * f.armX, f.y.shoulder - 0.012 * f.H, -0.005);
        m.rotation.z = side * 0.17;
      });
      const hand = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), this.skin);
      hand.scale.set(0.022 * f.H, 0.05 * f.H, 0.012 * f.H);
      hand.position.y = -0.4 * f.H;
      arm.add(hand);
    }

    if (this.bare) return;

    // ── The piece
    const fit = this.current.fit ?? this.ownFit(body);
    // The cloth's girth: the size's own, its difference from the body drawn larger to be seen, never inside her
    const wear = (k: "chest" | "waist" | "hip") => Math.max(body[k] + ROOM, body[k] + EASE + (fit[k] - body[k] - EASE) * GAIN);
    const cf = frame(sex, { heightCm: body.heightCm, chest: wear("chest"), waist: wear("waist"), hip: wear("hip") });
    const ease = (fit.chest - body.chest) / 2; // for sleeves
    const len = fit.lengthAdj / 100;
    const C = this.clothGroup;
    const top = (hemY: number, flare: number, mat = this.upper) => {
      // Cloth falls straight past the crotch (no narrowing there), and leaves the neck open
      const rings = torsoRings(cf, 0, Math.max(cf.y.crotch, hemY), cf.y.neck).map((r) =>
        r.y === cf.y.neck ? { ...r, ...ellipse(f.neckCm + 3, 0.9) } : r.y === cf.y.crotch ? { ...r, ...ellipse(cf.hip, cf.depth.hip) } : r,
      );
      if (hemY < cf.y.crotch) {
        const hipR = ellipse(cf.hip, cf.depth.hip);
        const steps = 4;
        const below: Ring[] = [];
        for (let i = steps; i >= 1; i--) {
          const t = i / steps;
          const yy = lerp(cf.y.crotch, hemY, t);
          below.push({ y: yy, a: hipR.a * (1 + flare * t), b: hipR.b * (1 + flare * t * 1.2) });
        }
        rings.unshift(...below);
      }
      add(C, loft(rings), mat);
    };
    const skirt = (fromY: number, hemY: number, flare: number, pleats: number) => {
      const waistR = ellipse(cf.waist, cf.depth.waist);
      const hipR = ellipse(cf.hip + 2, cf.depth.hip);
      const rings: Ring[] = [];
      const n = 7;
      for (let i = n; i >= 0; i--) {
        const t = i / n; // 0 at the waist, 1 at the hem
        const yy = lerp(fromY, hemY, t);
        const overHip = Math.min(1, t / Math.max(0.01, (fromY - cf.y.hip) / (fromY - hemY)));
        const base = { a: lerp(waistR.a, hipR.a, overHip), b: lerp(waistR.b, hipR.b, overHip) };
        const grow = 1 + flare * Math.max(0, t - 0.15) ** 1.4;
        rings.push({ y: yy, a: base.a * grow, b: base.b * grow * 1.08, wave: pleats * t * t });
      }
      add(C, loft(rings, { waves: 16 }), this.lower);
      // Zari: a band of gold woven along the hem
      if (this.garment.zari) {
        const hem = rings[0];
        const band = (dy: number) => ({ ...hem, y: hem.y + dy, a: hem.a * 1.006, b: hem.b * 1.006 });
        add(C, loft([band(-0.002), band(0.045)], { sub: 1, waves: 16 }), this.gold);
      }
    };
    const sleeves = (kind: GarmentSpec["sleeves"]) => {
      if (kind === "none") return;
      const length = { long: 1, elbow: 0.55, short: 0.26 }[kind];
      for (const side of [-1, 1])
        add(C, loft(armRings(f, Math.max(2.5, ease * 0.9 + 2), length)), this.upper, (m) => {
          m.position.set(side * f.armX, f.y.shoulder - 0.012 * f.H, -0.005);
          m.rotation.z = side * 0.17;
        });
    };
    const trousers = (wide: number) => {
      // The seat sits a little inside whatever top is worn over it, so the two never show through each other
      add(C, loft(torsoRings(cf, -2.5, cf.y.crotch, cf.y.waist)), this.lower);
      for (const side of [-1, 1]) add(C, loft(legRings(f, 2.5 + Math.max(0, (fit.hip - body.hip - EASE) * GAIN * 0.5), wide)), this.lower, (m) => (m.position.x = side * f.legX));
    };
    const floor = 0.012 * f.H;

    switch (this.garment.kind) {
      case "saree": {
        top(cf.y.under, 0);
        sleeves("short");
        skirt(cf.y.waist, floor, 0.55, 0.035);
        this.addPallu(cf);
        break;
      }
      case "lehenga":
        top(cf.y.under, 0);
        sleeves(this.garment.sleeves);
        skirt(cf.y.waist, floor, 1.25, 0.05);
        break;
      case "gown":
        top(cf.y.waist, 0);
        sleeves(this.garment.sleeves);
        skirt(cf.y.waist, floor - len, 0.95, 0.04);
        break;
      case "dress":
        top(cf.y.waist, 0);
        sleeves(this.garment.sleeves);
        skirt(cf.y.waist, 0.3 * f.H - len, 0.45, 0.02);
        break;
      case "kurta":
        trousers(0);
        top(0.3 * f.H - len, 0.32);
        sleeves(this.garment.sleeves);
        break;
      case "jacket":
        top(0.44 * f.H - len, 0.06);
        sleeves("long");
        break;
      case "trousers":
        trousers(0.6);
        break;
      case "set":
        trousers(0.4);
        top(0.48 * f.H - len, 0.1);
        sleeves(this.garment.sleeves);
        break;
      case "blouse":
        top(cf.y.under - 0.01 * f.H, 0);
        sleeves(this.garment.sleeves);
        break;
      default:
        top(0.455 * f.H - len, 0.08);
        sleeves(this.garment.sleeves);
    }
    this.dirty = true;
  }

  /** The saree's pallu: from the right hip, across the front to the left shoulder, and down her back. */
  private addPallu(f: Frame) {
    const ring = (yy: number) => {
      const rings = torsoRings(f, 3);
      const i = rings.findIndex((r) => r.y >= yy);
      const hi = rings[Math.max(0, i)] ?? rings[rings.length - 1];
      const lo = rings[Math.max(0, i - 1)] ?? hi;
      const t = hi.y === lo.y ? 0 : (yy - lo.y) / (hi.y - lo.y);
      return { a: lerp(lo.a, hi.a, t), b: lerp(lo.b, hi.b, t), z: lerp(lo.z ?? 0, hi.z ?? 0, t) };
    };
    const on = (yy: number, th: number, lift = 0.012) => {
      const r = ring(yy);
      const p = new THREE.Vector3(Math.cos(th) * (r.a + lift), yy, Math.sin(th) * (r.b + lift) + r.z);
      return { p, out: new THREE.Vector3(Math.cos(th), 0, Math.sin(th)).normalize() };
    };
    const pts: THREE.Vector3[] = [];
    const outs: THREE.Vector3[] = [];
    const widths: number[] = [];
    const n = 22;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      let yy: number;
      let th: number;
      let width: number;
      if (t < 0.55) {
        // Across the front, rising from the right hip to the left shoulder
        const u = t / 0.55;
        yy = lerp(f.y.hip + 0.02 * f.H, f.y.shoulder - 0.005 * f.H, u);
        th = lerp(Math.PI / 2 - 0.85, Math.PI / 2 + 1.25, u);
        width = lerp(0.11, 0.16, u) * f.H * 0.6;
      } else if (t < 0.68) {
        // Over the shoulder
        const u = (t - 0.55) / 0.13;
        yy = f.y.shoulder + 0.006 * f.H * Math.sin(u * Math.PI);
        th = lerp(Math.PI / 2 + 1.25, Math.PI + 0.9, u);
        width = 0.16 * f.H * 0.6;
      } else {
        // Falling down the back
        const u = (t - 0.68) / 0.32;
        yy = lerp(f.y.shoulder - 0.01 * f.H, 0.36 * f.H, u);
        th = Math.PI + 0.9 + u * 0.25;
        width = lerp(0.16, 0.26, u) * f.H * 0.6;
      }
      const { p, out } = on(Math.min(yy, f.y.shoulder), th, t > 0.55 && t < 0.68 ? 0.02 : 0.014 + t * 0.01);
      if (t > 0.68) p.z -= (t - 0.68) * 0.05; // it hangs a little off her back
      pts.push(p);
      outs.push(out);
      widths.push(width);
    }
    this.clothGroup.add(new THREE.Mesh(strip(pts, outs, widths), this.upper));
    // Zari along both edges of the pallu
    if (this.garment.zari) {
      const edge = (k: number) => new THREE.Mesh(strip(pts, outs, widths.map((w) => w), k, k + 0.07, 0.002), this.gold);
      this.clothGroup.add(edge(-0.5), edge(0.43));
    }
  }
}
