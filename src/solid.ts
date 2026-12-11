import type { Edge, Mesh, ShapeParams, Tri, Vec2, Vec4 } from "./types";
import { triangulatePolygon, triangulateWithHole } from "./triangulate";

// Начальная фигура — простой параллелепипед
export const DEFAULT_PARAMS: ShapeParams = {
  shape: "box",
  w: 100,
  depth: 70,
  n: 6,
  radius: 60,
  rOut: 80,
  rIn: 50,
  height: 100,
  taper: 1,
  twistDeg: 0,
  hole: false,
  m: 4,
  rHole: 15,
  dx: 0,
  dy: 0,
};

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

// Контур основания (против часовой стрелки)
export function outerContour(p: ShapeParams): Vec2[] {
  const pts: Vec2[] = [];
  if (p.shape === "box") {
    const x = p.w / 2;
    const y = p.depth / 2;
    pts.push([-x, -y], [x, -y], [x, y], [-x, y]);
  } else if (p.shape === "prism") {
    for (let k = 0; k < p.n; k++) {
      const ang = (2 * Math.PI * k) / p.n;
      pts.push([p.radius * Math.cos(ang), p.radius * Math.sin(ang)]);
    }
  } else {
    // звёздчатый (зубчатый) контур: 2N вершин, радиусы чередуются Rout / Rin
    for (let k = 0; k < 2 * p.n; k++) {
      const ang = (Math.PI * k) / p.n;
      const r = k % 2 === 0 ? p.rOut : p.rIn;
      pts.push([r * Math.cos(ang), r * Math.sin(ang)]);
    }
  }
  return pts;
}

function distToBoundary(outer: Vec2[]): number {
  let best = Infinity;
  for (let i = 0; i < outer.length; i++) {
    const a = outer[i];
    const b = outer[(i + 1) % outer.length];
    const abx = b[0] - a[0];
    const aby = b[1] - a[1];
    const l2 = abx * abx + aby * aby;
    const t = clamp(l2 === 0 ? 0 : (-a[0] * abx - a[1] * aby) / l2, 0, 1);
    best = Math.min(best, Math.hypot(a[0] + t * abx, a[1] + t * aby));
  }
  return best;
}

// Правильный M-угольник радиуса rHole, сдвинутый на (dx, dy)
export function holeContour(p: ShapeParams): Vec2[] {
  const pts: Vec2[] = [];
  for (let k = 0; k < p.m; k++) {
    const ang = (2 * Math.PI * k) / p.m;
    pts.push([p.dx + p.rHole * Math.cos(ang), p.dy + p.rHole * Math.sin(ang)]);
  }
  return pts;
}

// Приведение параметров к допустимым (отверстие не должно выходить за контур)
export function sanitize(p: ShapeParams): ShapeParams {
  const q: ShapeParams = { ...p };
  q.n = Math.round(clamp(q.n, 3, q.shape === "star" ? 16 : 64));
  q.m = Math.round(clamp(q.m, 3, 16));
  q.w = clamp(q.w, 10, 300);
  q.depth = clamp(q.depth, 10, 300);
  q.radius = clamp(q.radius, 10, 150);
  q.rOut = clamp(q.rOut, 20, 150);
  q.rIn = clamp(q.rIn, 0.2 * q.rOut, 0.95 * q.rOut);
  q.height = clamp(q.height, 5, 300);
  q.taper = clamp(q.taper, 0, 3);
  q.twistDeg = clamp(q.twistDeg, -180, 180);
  if (q.hole && q.taper < 0.05) q.taper = 0.05;
  const dMin = distToBoundary(outerContour(q));
  q.rHole = clamp(q.rHole, 2, 0.6 * dMin);
  const maxShift = Math.max(0, 0.85 * dMin - q.rHole);
  const shift = Math.hypot(q.dx, q.dy);
  if (shift > maxShift) {
    const f = maxShift / shift;
    q.dx *= f;
    q.dy *= f;
  }
  return q;
}

// Сборка детали: основание (z = -H/2), верхняя грань (z = +H/2) со сужением и закруткой,
// стенки, торцы, сквозное отверстие. Если конусность 0 и отверстия нет — вершина-остриё.
export function buildSolid(input: ShapeParams): Mesh {
  const p = sanitize(input);
  const outer = outerContour(p);
  const hole: Vec2[] = p.hole ? holeContour(p) : [];
  const no = outer.length;
  const nh = hole.length;
  const zb = -p.height / 2;
  const zt = p.height / 2;
  const apex = p.taper < 1e-6 && !p.hole;

  const base: Vec2[] = outer.concat(hole);
  const vertices: Vec4[] = [];
  for (const q of base) vertices.push([q[0], q[1], zb, 1]);

  const triangles: Tri[] = [];
  const top = no + nh;

  if (apex) {
    vertices.push([0, 0, zt, 1]);
    for (let i = 0; i < no; i++) triangles.push([i, (i + 1) % no, no]);
    for (const t of triangulatePolygon(outer)) triangles.push([t[0], t[2], t[1]]);
  } else {
    const a = (p.twistDeg * Math.PI) / 180;
    const c = Math.cos(a);
    const s = Math.sin(a);
    for (const q of base) {
      const x = q[0] * p.taper;
      const y = q[1] * p.taper;
      vertices.push([x * c - y * s, x * s + y * c, zt, 1]);
    }

    // внешние стенки: нормали наружу, каждый четырёхугольник = 2 треугольника
    for (let i = 0; i < no; i++) {
      const i2 = (i + 1) % no;
      triangles.push([i, i2, top + i2]);
      triangles.push([i, top + i2, top + i]);
    }
    // стенки отверстия: нормали внутрь отверстия (обратный порядок обхода)
    for (let i = 0; i < nh; i++) {
      const i1 = no + i;
      const i2 = no + ((i + 1) % nh);
      triangles.push([i1, top + i2, i2]);
      triangles.push([i1, top + i1, top + i2]);
    }
    // торцы
    const cap = p.hole ? triangulateWithHole(outer, hole) : triangulatePolygon(outer);
    for (const t of cap) {
      triangles.push([t[0], t[2], t[1]]);
      triangles.push([top + t[0], top + t[1], top + t[2]]);
    }
  }

  const seen = new Set<string>();
  const edges: Edge[] = [];
  const addEdge = (u: number, v: number): void => {
    const lo = Math.min(u, v);
    const hi = Math.max(u, v);
    const key = lo + "_" + hi;
    if (!seen.has(key)) {
      seen.add(key);
      edges.push([lo, hi]);
    }
  };
  for (const t of triangles) {
    addEdge(t[0], t[1]);
    addEdge(t[1], t[2]);
    addEdge(t[2], t[0]);
  }

  return { params: p, hasHole: p.hole, vertices, triangles, edges };
}
