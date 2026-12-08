/** Outlines for the size finder's drawings: a smooth closed curve through points, and halves mirrored. */
export type Pt = [number, number];
const f = (n: number) => n.toFixed(1);

/** A smooth closed outline through the points (Catmull-Rom), the corners listed kept sharp. */
export function smooth(pts: Pt[], sharp: number[] = []): string {
  let d = `M${f(pts[0][0])},${f(pts[0][1])}`;
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const t1 = sharp.includes(i) ? 0 : 1 / 6;
    const t2 = sharp.includes((i + 1) % n) ? 0 : 1 / 6;
    d += ` C${f(p1[0] + (p2[0] - p0[0]) * t1)},${f(p1[1] + (p2[1] - p0[1]) * t1)} ${f(p2[0] - (p3[0] - p1[0]) * t2)},${f(p2[1] - (p3[1] - p1[1]) * t2)} ${f(p2[0])},${f(p2[1])}`;
  }
  return `${d} Z`;
}

/** The right half's points, mirrored about `cx` back up the left. */
export const mirror = (right: Pt[], cx: number): Pt[] => [...right, ...[...right].reverse().map(([x, y]) => [2 * cx - x, y] as Pt)];
