"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { pauseSmoothScroll, resumeSmoothScroll } from "@/components/motion/SmoothScroll";
import { CHAPTERS, frameSrc, interpolate, ringPaths, ringPoint, type DropKey, type FramesManifest, type Keyframes, type RingKey, type TapeId } from "@/lib/fitting-room";

type Handle = "centre" | "rx" | "ry" | "tilt" | "top" | "bottom";
const DEFAULT_RING: Omit<RingKey, "frame"> = { cx: 0.5, cy: 0.35, rx: 0.15, ry: 0.015, tilt: 0 };
const DEFAULT_DROP: Omit<DropKey, "frame"> = { x: 0.5, top: 0.24, bottom: 0.97 };

/**
 * Dev only (/bespoke?calibrate=1): fit each tape to her, frame by frame. Step through the frames,
 * pick a tape, drag its handles (centre, width, height, tilt; for Length its top and foot). A change
 * on a frame without a keyframe makes one there from what was in between. Save writes
 * data/custom-fit-keyframes.json (through /api/custom-fit/keyframes), and the page picks it up.
 *
 * Keys: ← → a frame (Shift: ten), [ ] the keyframe before / after, 1–5 a tape, Delete removes the
 * keyframe on this frame, Ctrl+S saves, Esc closes.
 */
export function Calibrate({ manifest, initial, onClose }: { manifest: FramesManifest; initial: Keyframes; onClose: () => void }) {
  const [keys, setKeys] = useState<Keyframes>(() => structuredClone(initial));
  const [frame, setFrame] = useState(0);
  const [tape, setTape] = useState<TapeId>("bust");
  const [status, setStatus] = useState("");
  const [dirty, setDirty] = useState(false);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<Handle | null>(null);
  const last = manifest.count - 1;
  const W = 1000 * manifest.aspect;
  const H = 1000;

  const isDrop = tape === "length";
  const listOf = (k: Keyframes, id: TapeId): (RingKey | DropKey)[] => (id === "length" ? k.drops.length : k.rings[id]);
  const list = listOf(keys, tape);
  const cur = interpolate(list, frame) ?? ({ frame, ...(isDrop ? DEFAULT_DROP : DEFAULT_RING) } as RingKey | DropKey);
  const onKey = list.some((k) => k.frame === frame);

  const edit = (patch: Partial<RingKey> | Partial<DropKey>) => {
    setKeys((prev) => {
      const next = structuredClone(prev);
      const arr = listOf(next, tape);
      let k = arr.find((x) => x.frame === frame);
      if (!k) {
        k = { ...(interpolate(arr, frame) ?? (isDrop ? DEFAULT_DROP : DEFAULT_RING)), frame } as RingKey | DropKey;
        arr.push(k);
        arr.sort((a, b) => a.frame - b.frame);
      }
      Object.assign(k, patch);
      return next;
    });
    setDirty(true);
  };
  const remove = () => {
    setKeys((prev) => {
      const next = structuredClone(prev);
      const arr = listOf(next, tape);
      const i = arr.findIndex((x) => x.frame === frame);
      if (i >= 0) arr.splice(i, 1);
      return next;
    });
    setDirty(true);
  };

  const save = async () => {
    setStatus("Saving…");
    try {
      const res = await fetch("/api/custom-fit/keyframes", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...keys, frames: manifest.count }) });
      if (!res.ok) throw new Error(await res.text());
      setDirty(false);
      setStatus(`Saved ${new Date().toLocaleTimeString()}: data/custom-fit-keyframes.json`);
    } catch (e) {
      setStatus(`Not saved: ${(e as Error).message}`);
    }
  };

  const close = () => {
    if (dirty && !window.confirm("Close without saving?")) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("calibrate");
    window.history.replaceState(null, "", url);
    onClose();
  };

  // Hold the page still while calibrating.
  useEffect(() => {
    pauseSmoothScroll();
    const html = document.documentElement;
    const was = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      resumeSmoothScroll();
      html.style.overflow = was;
    };
  }, []);

  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  const onKeyDown = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement).closest("input")) return;
    const step = e.shiftKey ? 10 : 1;
    const frames = list.map((k) => k.frame).sort((a, b) => a - b);
    if (e.key === "ArrowRight") setFrame((f) => Math.min(last, f + step));
    else if (e.key === "ArrowLeft") setFrame((f) => Math.max(0, f - step));
    else if (e.key === "]") setFrame((f) => frames.find((x) => x > f) ?? f);
    else if (e.key === "[") setFrame((f) => [...frames].reverse().find((x) => x < f) ?? f);
    else if (/^[1-5]$/.test(e.key)) setTape(CHAPTERS[Number(e.key) - 1].id);
    else if (e.key === "Delete" || e.key === "Backspace") remove();
    else if (e.key === "s" && (e.ctrlKey || e.metaKey)) save();
    else if (e.key === "Escape") close();
    else return;
    e.preventDefault();
  };
  useEffect(() => {
    keyRef.current = onKeyDown;
  });
  useEffect(() => {
    const h = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  // ── Dragging the handles ──
  const toSvg = (e: ReactPointerEvent) => {
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse());
    return { x: pt.x, y: pt.y };
  };
  const onMove = (e: ReactPointerEvent) => {
    const h = drag.current;
    if (!h) return;
    const { x, y } = toSvg(e);
    if (isDrop) {
      if (h === "top") edit({ top: y / H, x: x / W });
      if (h === "bottom") edit({ bottom: y / H, x: x / W });
      return;
    }
    const r = cur as RingKey;
    const cx = r.cx * W;
    const cy = r.cy * H;
    const t = (r.tilt * Math.PI) / 180;
    const dx = x - cx;
    const dy = y - cy;
    if (h === "centre") edit({ cx: x / W, cy: y / H });
    if (h === "rx") edit({ rx: Math.abs(dx * Math.cos(t) + dy * Math.sin(t)) / W });
    if (h === "ry") edit({ ry: Math.max(0.001, Math.abs(-dx * Math.sin(t) + dy * Math.cos(t)) / H) });
    if (h === "tilt") edit({ tilt: Math.round(((Math.atan2(dy, dx) * 180) / Math.PI) * 10) / 10 });
  };
  const grab = (h: Handle) => (e: ReactPointerEvent) => {
    e.stopPropagation();
    drag.current = h;
    svg.current!.setPointerCapture(e.pointerId);
  };
  const handle = (h: Handle, x: number, y: number, label: string) => (
    <g key={h} transform={`translate(${x} ${y})`} onPointerDown={grab(h)} className="cursor-grab">
      <circle r={14} fill="transparent" />
      <circle r={6} fill={h === "centre" ? "#fff" : "var(--house-gold-light)"} stroke="#000" strokeWidth={1.5} />
      <text x={10} y={h === "ry" ? 22 : -10} fontSize={14} fill="#000" stroke="#fff" strokeWidth={3} paintOrder="stroke">
        {label}
      </text>
    </g>
  );

  const drawTape = (id: TapeId, selected: boolean) => {
    const k = interpolate(listOf(keys, id), frame);
    if (!k) return null;
    const style = { opacity: selected ? 1 : 0.35 };
    if (id === "length") {
      const d = k as DropKey;
      return <path key={id} d={`M ${d.x * W} ${d.top * H} L ${d.x * W} ${d.bottom * H}`} stroke="var(--house-gold)" strokeWidth={selected ? 3 : 2} style={style} />;
    }
    const p = ringPaths(k as RingKey, W, H);
    return (
      <g key={id} style={style}>
        <path d={p.far} fill="none" stroke="var(--house-gold)" strokeWidth={2} strokeDasharray="6 6" />
        <path d={p.near} fill="none" stroke="var(--house-gold)" strokeWidth={selected ? 3.5 : 2.5} />
      </g>
    );
  };

  const handles = () => {
    if (isDrop) {
      const d = cur as DropKey;
      return [handle("top", d.x * W, d.top * H, "top"), handle("bottom", d.x * W, d.bottom * H, "foot")];
    }
    const r = cur as RingKey;
    const t = (r.tilt * Math.PI) / 180;
    const a = ringPoint(r, 0, W, H);
    const b = ringPoint(r, Math.PI / 2, W, H);
    const far = r.rx * W + 60;
    return [
      handle("centre", r.cx * W, r.cy * H, "centre"),
      handle("rx", a.x, a.y, "width"),
      handle("ry", b.x, b.y, "height"),
      handle("tilt", r.cx * W + far * Math.cos(t), r.cy * H + far * Math.sin(t), "tilt"),
    ];
  };

  const fields: [string, number, number][] = isDrop
    ? [["x", (cur as DropKey).x, 0.001], ["top", (cur as DropKey).top, 0.001], ["bottom", (cur as DropKey).bottom, 0.001]]
    : [["cx", (cur as RingKey).cx, 0.001], ["cy", (cur as RingKey).cy, 0.001], ["rx", (cur as RingKey).rx, 0.001], ["ry", (cur as RingKey).ry, 0.0005], ["tilt", (cur as RingKey).tilt, 0.5]];

  return (
    <div data-lenis-prevent role="dialog" aria-label="Calibrate the tapes" className="fixed inset-0 z-[200] flex bg-[#e9e2d6] font-sans text-[13px] text-black">
      <div className="relative flex min-w-0 flex-1 items-center justify-center p-4">
        <div className="relative h-[calc(100svh-2rem)] max-w-full" style={{ aspectRatio: manifest.aspect }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a raw frame, as it is */}
          <img src={frameSrc(manifest.desktop, frame, manifest.version)} alt="" className="absolute inset-0 h-full w-full select-none object-contain" draggable={false} />
          <svg
            ref={svg}
            viewBox={`0 0 ${W} ${H}`}
            className="absolute inset-0 h-full w-full touch-none overflow-visible"
            onPointerMove={onMove}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
          >
            {CHAPTERS.map((c) => drawTape(c.id, c.id === tape))}
            {handles()}
          </svg>
        </div>
        {manifest.placeholder && <p className="absolute left-4 top-4 bg-white/80 px-2 py-1">Stand-in frames: calibrate again once turn.mp4 is extracted.</p>}
      </div>

      <aside className="flex w-[22rem] shrink-0 flex-col gap-5 overflow-y-auto border-l border-black/15 bg-white/70 p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold">Tape calibration</h2>
          <button type="button" onClick={close} className="rounded border border-black/30 px-2 py-1">
            Close
          </button>
        </div>

        <div>
          <p className="mb-1 font-semibold">
            Frame {frame} / {last} {onKey && <span className="text-[#9a7432]">◆ keyframe</span>}
          </p>
          <input type="range" min={0} max={last} value={frame} onChange={(e) => setFrame(Number(e.target.value))} className="w-full" />
          {/* This tape's keyframes along the sequence */}
          <div className="relative mt-1 h-4 rounded bg-black/10">
            {list.map((k) => (
              <button
                key={k.frame}
                type="button"
                title={`Frame ${k.frame}`}
                onClick={() => setFrame(k.frame)}
                className={`absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rotate-45 ${k.frame === frame ? "bg-black" : "bg-[#b28353]"}`}
                style={{ left: `${(k.frame / last) * 100}%` }}
              />
            ))}
          </div>
          <div className="mt-2 flex gap-1">
            {[-10, -1, 1, 10].map((d) => (
              <button key={d} type="button" onClick={() => setFrame((f) => Math.min(last, Math.max(0, f + d)))} className="flex-1 rounded border border-black/30 py-1">
                {d > 0 ? `+${d}` : d}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-1 font-semibold">Tape</p>
          <div className="grid grid-cols-5 gap-1">
            {CHAPTERS.map((c, i) => (
              <button key={c.id} type="button" onClick={() => setTape(c.id)} className={`rounded border py-1 ${tape === c.id ? "border-black bg-black text-white" : "border-black/30"}`}>
                {i + 1} {c.name}
              </button>
            ))}
          </div>
          <p className="mt-1 text-black/60">
            Its chapter rests on frame {Math.round(CHAPTERS.find((c) => c.id === tape)!.turn[0] * last)}.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {fields.map(([name, value, step]) => (
            <label key={name} className="flex flex-col gap-0.5">
              <span className="text-black/60">{name}</span>
              <input
                type="number"
                step={step}
                value={Number(value.toFixed(4))}
                onChange={(e) => Number.isFinite(e.target.valueAsNumber) && edit({ [name]: e.target.valueAsNumber })}
                className="rounded border border-black/30 bg-white px-2 py-1 tabular-nums"
              />
            </label>
          ))}
        </div>

        <div className="flex gap-2">
          <button type="button" onClick={() => edit({})} disabled={onKey} className="flex-1 rounded border border-black/30 py-1.5 disabled:opacity-40">
            Add keyframe here
          </button>
          <button type="button" onClick={remove} disabled={!onKey} className="flex-1 rounded border border-black/30 py-1.5 disabled:opacity-40">
            Delete keyframe
          </button>
        </div>

        <button type="button" onClick={save} className="rounded bg-black py-2 font-semibold text-white">
          Save {dirty && "•"}
        </button>
        {status && <p className="text-black/70">{status}</p>}

        <div className="mt-auto space-y-1 text-black/60">
          <p>Drag the handles on her. Changing a frame with no keyframe adds one there.</p>
          <p>← → frame (Shift ×10) · [ ] keyframes · 1–5 tape · Delete · Ctrl+S save · Esc close</p>
          <p>x and rx are shares of the frame&apos;s width; y, ry, top and bottom of its height.</p>
        </div>
      </aside>
    </div>
  );
}
