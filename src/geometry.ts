export const EPS = 1e-7;
export interface Pt { x: number; y: number }
export interface Seg { x1: number; y1: number; x2: number; y2: number }
export interface Rect { xmin: number; ymin: number; xmax: number; ymax: number }
export interface Stats { mul: number; div: number }
export const newStats = (): Stats => ({ mul: 0, div: 0 });

export function normRect(r: Rect): Rect {
  return {
    xmin: Math.min(r.xmin, r.xmax), xmax: Math.max(r.xmin, r.xmax),
    ymin: Math.min(r.ymin, r.ymax), ymax: Math.max(r.ymin, r.ymax),
  };
}

// Битовая маска: 1 слева, 2 справа, 4 снизу, 8 сверху (с допуском EPS)
export function outcode(x: number, y: number, r: Rect): number {
  let c = 0;
  if (x < r.xmin - EPS) c |= 1;
  else if (x > r.xmax + EPS) c |= 2;
  if (y < r.ymin - EPS) c |= 4;
  else if (y > r.ymax + EPS) c |= 8;
  return c;
}

// ---------- Сазерленд-Коэн (явное уравнение прямой) ----------
export function cohenSutherland(s: Seg, r: Rect, st: Stats): Seg | null {
  let { x1, y1, x2, y2 } = s;
  let c1 = outcode(x1, y1, r), c2 = outcode(x2, y2, r);
  for (let it = 0; it < 8; it++) {
    if ((c1 | c2) === 0) return { x1, y1, x2, y2 };
    if (c1 & c2) return null;
    const out = c1 !== 0 ? c1 : c2;
    const dx = x2 - x1, dy = y2 - y1;
    let x: number, y: number;
    if (out & 3) {
      const X = out & 1 ? r.xmin : r.xmax;
      if (Math.abs(dx) < EPS) return null;
      const k = dy / dx; st.div++;
      y = y1 + k * (X - x1); st.mul++;
      x = X;
    } else {
      const Y = out & 4 ? r.ymin : r.ymax;
      if (Math.abs(dy) < EPS) return null;
      x = x1 + ((Y - y1) * dx) / dy; st.mul++; st.div++;
      y = Y;
    }
    if (out === c1) { x1 = x; y1 = y; c1 = outcode(x1, y1, r); }
    else { x2 = x; y2 = y; c2 = outcode(x2, y2, r); }
  }
  return null;
}

// ---------- Лианг-Барски (параметрический) ----------
export function lbParam(s: Seg, r: Rect, st?: Stats): { t0: number; t1: number } | null {
  const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
  const p = [-dx, dx, -dy, dy];
  const q = [s.x1 - r.xmin, r.xmax - s.x1, s.y1 - r.ymin, r.ymax - s.y1];
  let t0 = 0, t1 = 1;
  for (let i = 0; i < 4; i++) {
    if (Math.abs(p[i]) < EPS) {
      if (q[i] < -EPS) return null;
      continue;
    }
    const t = q[i] / p[i];
    if (st) st.div++;
    if (p[i] < 0) { if (t > t1 + EPS) return null; if (t > t0) t0 = t; }
    else { if (t < t0 - EPS) return null; if (t < t1) t1 = t; }
  }
  if (t0 > t1 + EPS) return null;
  if (t1 < t0) t1 = t0;
  return { t0, t1 };
}

export function liangBarsky(s: Seg, r: Rect, st: Stats): Seg | null {
  const t = lbParam(s, r, st);
  if (!t) return null;
  const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
  st.mul += 4;
  return {
    x1: s.x1 + t.t0 * dx, y1: s.y1 + t.t0 * dy,
    x2: s.x1 + t.t1 * dx, y2: s.y1 + t.t1 * dy,
  };
}

// ---------- Уайлер-Атертон (вогнутый многоугольник против окна) ----------
interface Node { x: number; y: number; type: 'v' | 'c' | 'in' | 'out'; visited: boolean; per: number }

export function signedArea(P: Pt[]): number {
  let a = 0;
  for (let i = 0; i < P.length; i++) {
    const p = P[i], q = P[(i + 1) % P.length];
    a += p.x * q.y - q.x * p.y;
  }
  return a / 2;
}

export function pointInPolygon(p: Pt, P: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const a = P[i], b = P[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x)
      inside = !inside;
  }
  return inside;
}

function perimeter(x: number, y: number, r: Rect): number {
  const w = r.xmax - r.xmin, h = r.ymax - r.ymin;
  const d = [Math.abs(y - r.ymin), Math.abs(x - r.xmax), Math.abs(y - r.ymax), Math.abs(x - r.xmin)];
  const k = d.indexOf(Math.min(...d));
  if (k === 0) return x - r.xmin;
  if (k === 1) return w + (y - r.ymin);
  if (k === 2) return w + h + (r.xmax - x);
  return 2 * w + h + (r.ymax - y);
}

export function weilerAtherton(poly: Pt[], rect: Rect): Pt[][] {
  const r = normRect(rect);
  const delta = EPS * 10;
  let P = poly.map((p) => {
    let { x, y } = p;
    const onY = y >= r.ymin - EPS && y <= r.ymax + EPS;
    const onX = x >= r.xmin - EPS && x <= r.xmax + EPS;
    if (onY && Math.abs(x - r.xmin) <= EPS) x = r.xmin - delta;
    else if (onY && Math.abs(x - r.xmax) <= EPS) x = r.xmax + delta;
    if (onX && Math.abs(y - r.ymin) <= EPS) y = r.ymin - delta;
    else if (onX && Math.abs(y - r.ymax) <= EPS) y = r.ymax + delta;
    return { x, y };
  });
  if (signedArea(P) < 0) P = P.reverse();

  const S: Node[] = [];
  const inter: Node[] = [];
  const n = P.length;
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[(i + 1) % n];
    S.push({ x: a.x, y: a.y, type: 'v', visited: false, per: 0 });
    const prm = lbParam({ x1: a.x, y1: a.y, x2: b.x, y2: b.y }, r);
    if (!prm || prm.t1 - prm.t0 < EPS) continue;
    const dx = b.x - a.x, dy = b.y - a.y;
    if (prm.t0 > EPS) {
      const x = a.x + prm.t0 * dx, y = a.y + prm.t0 * dy;
      const nd: Node = { x, y, type: 'in', visited: false, per: perimeter(x, y, r) };
      S.push(nd); inter.push(nd);
    }
    if (prm.t1 < 1 - EPS) {
      const x = a.x + prm.t1 * dx, y = a.y + prm.t1 * dy;
      const nd: Node = { x, y, type: 'out', visited: false, per: perimeter(x, y, r) };
      S.push(nd); inter.push(nd);
    }
  }

  const rectPoly: Pt[] = [
    { x: r.xmin, y: r.ymin }, { x: r.xmax, y: r.ymin },
    { x: r.xmax, y: r.ymax }, { x: r.xmin, y: r.ymax },
  ];
  if (inter.length === 0) {
    if (P.some((p) => p.x > r.xmin && p.x < r.xmax && p.y > r.ymin && p.y < r.ymax))
      return [poly.slice()];
    const center = { x: (r.xmin + r.xmax) / 2, y: (r.ymin + r.ymax) / 2 };
    return pointInPolygon(center, P) ? [rectPoly] : [];
  }

  const w = r.xmax - r.xmin, h = r.ymax - r.ymin;
  const corners: Node[] = [
    { x: r.xmin, y: r.ymin, type: 'c', visited: false, per: 0 },
    { x: r.xmax, y: r.ymin, type: 'c', visited: false, per: w },
    { x: r.xmax, y: r.ymax, type: 'c', visited: false, per: w + h },
    { x: r.xmin, y: r.ymax, type: 'c', visited: false, per: 2 * w + h },
  ];
  const C = [...corners, ...inter].sort((a, b) => a.per - b.per);

  const result: Pt[][] = [];
  for (const start of S) {
    if (start.type !== 'in' || start.visited) continue;
    const out: Pt[] = [];
    let cur = start;
    let guard = 0;
    while (guard++ < 10000) {
      out.push({ x: cur.x, y: cur.y });
      cur.visited = true;
      let i = S.indexOf(cur);
      let node: Node;
      do {
        i = (i + 1) % S.length;
        node = S[i];
        out.push({ x: node.x, y: node.y });
      } while (node.type !== 'out' && guard++ < 10000);
      node.visited = true;
      let j = C.indexOf(node);
      let nxt: Node;
      do {
        j = (j + 1) % C.length;
        nxt = C[j];
        if (nxt.type === 'in') break;
        out.push({ x: nxt.x, y: nxt.y });
      } while (guard++ < 10000);
      if (nxt === start) break;
      cur = nxt;
    }
    if (out.length >= 3) result.push(out);
  }
  return result;
}

// ---------- Разбор входного файла ----------
export interface Scene { segs: Seg[]; win: Rect; polys: Pt[][] }

export function parseInput(text: string): Scene {
  const tokens = text
    .split('\n').filter((l) => !l.trim().startsWith('#')).join(' ')
    .split(/\s+/).filter(Boolean).map(Number);
  if (tokens.some((t) => Number.isNaN(t))) throw new Error('В файле есть не-числа');
  let k = 0;
  const next = () => {
    if (k >= tokens.length) throw new Error('Файл закончился раньше времени');
    return tokens[k++];
  };
  const n = next();
  const segs: Seg[] = [];
  for (let i = 0; i < n; i++) segs.push({ x1: next(), y1: next(), x2: next(), y2: next() });
  const win = normRect({ xmin: next(), ymin: next(), xmax: next(), ymax: next() });
  const polys: Pt[][] = [];
  if (k < tokens.length) {
    const cnt = next();
    for (let i = 0; i < cnt; i++) {
      const m = next();
      const pl: Pt[] = [];
      for (let j = 0; j < m; j++) pl.push({ x: next(), y: next() });
      polys.push(pl);
    }
  }
  return { segs, win, polys };
}
