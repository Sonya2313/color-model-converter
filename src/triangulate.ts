import type { Tri, Vec2 } from "./types";

function cross2(o: Vec2, a: Vec2, b: Vec2): number {
  return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
}

function sameXY(a: Vec2, b: Vec2): boolean {
  return Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9;
}

function pointInPolygon(p: Vec2, poly: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a[1] > p[1] !== b[1] > p[1]) {
      const x = ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0];
      if (p[0] < x) inside = !inside;
    }
  }
  return inside;
}

function segmentsCross(a: Vec2, b: Vec2, c: Vec2, d: Vec2): boolean {
  const d1 = cross2(a, b, c);
  const d2 = cross2(a, b, d);
  const d3 = cross2(c, d, a);
  const d4 = cross2(c, d, b);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

function inTriangle(p: Vec2, a: Vec2, b: Vec2, c: Vec2): boolean {
  const eps = 1e-9;
  return cross2(a, b, p) >= -eps && cross2(b, c, p) >= -eps && cross2(c, a, p) >= -eps;
}

// Метод отрезания ушей (Ear Clipping) для кольца индексов ring (обход против часовой)
function earClip(pts: Vec2[], ring: number[]): Tri[] {
  const tris: Tri[] = [];
  let guard = 0;
  while (ring.length > 3 && guard < 10000) {
    guard++;
    const len = ring.length;
    let earAt = -1;
    for (let i = 0; i < len && earAt < 0; i++) {
      const ia = ring[(i + len - 1) % len];
      const ib = ring[i];
      const ic = ring[(i + 1) % len];
      const a = pts[ia];
      const b = pts[ib];
      const c = pts[ic];
      if (cross2(a, b, c) <= 1e-9) continue;
      let empty = true;
      for (let k = 0; k < len && empty; k++) {
        const ik = ring[k];
        if (ik === ia || ik === ib || ik === ic) continue;
        const p = pts[ik];
        if (sameXY(p, a) || sameXY(p, b) || sameXY(p, c)) continue;
        if (inTriangle(p, a, b, c)) empty = false;
      }
      if (empty) earAt = i;
    }
    if (earAt < 0) {
      let best = 0;
      let bestV = -Infinity;
      for (let i = 0; i < len; i++) {
        const v = cross2(pts[ring[(i + len - 1) % len]], pts[ring[i]], pts[ring[(i + 1) % len]]);
        if (v > bestV) {
          bestV = v;
          best = i;
        }
      }
      earAt = best;
    }
    const len2 = ring.length;
    const ia = ring[(earAt + len2 - 1) % len2];
    const ib = ring[earAt];
    const ic = ring[(earAt + 1) % len2];
    if (Math.abs(cross2(pts[ia], pts[ib], pts[ic])) > 1e-9) tris.push([ia, ib, ic]);
    ring.splice(earAt, 1);
  }
  if (ring.length === 3 && Math.abs(cross2(pts[ring[0]], pts[ring[1]], pts[ring[2]])) > 1e-9) {
    tris.push([ring[0], ring[1], ring[2]]);
  }
  return tris;
}

// Триангуляция многоугольника без отверстий. Индексы: 0..n-1
export function triangulatePolygon(outer: Vec2[]): Tri[] {
  const ring: number[] = [];
  for (let i = 0; i < outer.length; i++) ring.push(i);
  return earClip(outer, ring);
}

// Триангуляция многоугольника с одним отверстием: внешний контур и отверстие против часовой.
// Индексы: сначала внешний контур (0..n-1), затем отверстие (n..n+m-1).
// Отверстие соединяется с внешним контуром «мостом», затем Ear Clipping.
export function triangulateWithHole(outer: Vec2[], hole: Vec2[]): Tri[] {
  const n = outer.length;
  const m = hole.length;
  const pts: Vec2[] = outer.concat(hole);

  let hi = 0;
  for (let i = 1; i < m; i++) {
    if (hole[i][0] > hole[hi][0]) hi = i;
  }
  const hp = hole[hi];

  const order: number[] = [];
  for (let i = 0; i < n; i++) order.push(i);
  order.sort((p, q) => Math.hypot(outer[p][0] - hp[0], outer[p][1] - hp[1]) - Math.hypot(outer[q][0] - hp[0], outer[q][1] - hp[1]));

  let bridge = -1;
  for (const j of order) {
    const op = outer[j];
    const mid: Vec2 = [(op[0] + hp[0]) / 2, (op[1] + hp[1]) / 2];
    if (!pointInPolygon(mid, outer) || pointInPolygon(mid, hole)) continue;
    let ok = true;
    for (let i = 0; i < n && ok; i++) {
      if (segmentsCross(hp, op, outer[i], outer[(i + 1) % n])) ok = false;
    }
    for (let i = 0; i < m && ok; i++) {
      if (segmentsCross(hp, op, hole[i], hole[(i + 1) % m])) ok = false;
    }
    if (ok) {
      bridge = j;
      break;
    }
  }
  if (bridge < 0) throw new Error("Не удалось построить мост к отверстию");

  const ring: number[] = [];
  for (let i = 0; i <= bridge; i++) ring.push(i);
  for (let k = 0; k < m; k++) ring.push(n + ((hi - k + m) % m));
  ring.push(n + hi);
  ring.push(bridge);
  for (let i = bridge + 1; i < n; i++) ring.push(i);

  return earClip(pts, ring);
}
