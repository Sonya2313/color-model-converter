import { RasterEngine as R } from "./RasterEngine";
import { VirtualGrid } from "./VirtualGrid";

export type Point = { n: number; ms: number };
export type BenchResult = {
  byCount: Record<string, Point[]>;
  byLength: Record<string, Point[]>;
  total: Record<string, number>;
};

type LineFn = (t: VirtualGrid, a: number, b: number, c: number, d: number) => void;
const LINES: Record<string, LineFn> = {
  "Пошаговый": R.stepLine,
  "ЦДА": R.ddaLine,
  "Брезенхем": (t, a, b, c, d) => R.bresenhamLine(t, a, b, c, d),
  "Ву": R.wuLine,
};
const H = 500;
const rnd = (n: number) => Math.floor(Math.random() * (2 * n + 1)) - n;

export function runBenchmark(): BenchResult {
  const g = new VirtualGrid(H);
  const res: BenchResult = { byCount: {}, byLength: {}, total: {} };
  const mk = (count: number) => Array.from({ length: count }, () => [rnd(H), rnd(H), rnd(H), rnd(H)]);
  const fan = (count: number, len: number) =>
    Array.from({ length: count }, () => {
      const a = Math.random() * 2 * Math.PI;
      return [0, 0, Math.round(len * Math.cos(a)), Math.round(len * Math.sin(a))];
    });
  const time = (f: () => void) => {
    g.clear();
    const s = performance.now();
    f();
    return performance.now() - s;
  };

  for (const [name, fn] of Object.entries(LINES)) {
    res.byCount[name] = [];
    res.byLength[name] = [];
    for (let n = 10000; n <= 100000; n += 10000) {
      const s = mk(n);
      res.byCount[name].push({ n, ms: time(() => s.forEach(l => fn(g, l[0], l[1], l[2], l[3]))) });
    }
    for (let len = 50; len <= 500; len += 50) {
      const s = fan(10000, len);
      res.byLength[name].push({ n: len, ms: time(() => s.forEach(l => fn(g, l[0], l[1], l[2], l[3]))) });
    }
    res.total[name] = res.byCount[name][9].ms;
  }

  const name = "Брезенхем (окружность)";
  res.byCount[name] = [];
  for (let n = 5000; n <= 50000; n += 5000) {
    const c = Array.from({ length: n }, () => [rnd(200), rnd(200), 1 + Math.floor(Math.random() * 250)]);
    res.byCount[name].push({ n, ms: time(() => c.forEach(v => R.bresenhamCircle(g, v[0], v[1], v[2]))) });
  }
  res.total[name] = res.byCount[name][9].ms;
  return res;
}
