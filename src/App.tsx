import { useEffect, useRef, useState } from 'react';
import {
  EPS,
  Rect,
  Seg,
  Pt,
  Stats,
  newStats,
  normRect,
  outcode,
  cohenSutherland,
  liangBarsky,
  weilerAtherton,
  parseInput,
} from './geometry';
import { Quadtree } from './quadtree';

const W = 960,
  H = 600,
  N = 500_000,
  WORLD = 1000;

const SAMPLE = `# n
8
2 2 8 8
-5 -5 -1 -1
-5 5 15 5
0 0 10 0
10 10 10 10
-2 3 5 12
0 -5 0 15
-5 5 5 -5
# окно: xmin ymin xmax ymax
0 0 10 10
# многоугольники: количество, потом m и вершины
2
8
-2 -5  12 -5  12 12  8 12  8 -2  4 -2  4 12  -2 12
4
2 2  6 2  6 6  2 6`;

type Mode = 'small' | 'big';
type Algo = 'cs' | 'lb';

function genData(): Float64Array {
  const d = new Float64Array(N * 4);
  for (let i = 0; i < N; i++) {
    const x = Math.random() * WORLD,
      y = Math.random() * WORLD;
    const a = Math.random() * Math.PI * 2,
      l = Math.random() * 8;
    d[4 * i] = x;
    d[4 * i + 1] = y;
    d[4 * i + 2] = x + Math.cos(a) * l;
    d[4 * i + 3] = y + Math.sin(a) * l;
  }
  return d;
}
const getSeg = (d: Float64Array, i: number): Seg => ({
  x1: d[4 * i],
  y1: d[4 * i + 1],
  x2: d[4 * i + 2],
  y2: d[4 * i + 3],
});
const WORLD_RECT: Rect = {
  xmin: -20,
  ymin: -20,
  xmax: WORLD + 20,
  ymax: WORLD + 20,
};

function runTests() {
  const win: Rect = { xmin: 0, ymin: 0, xmax: 10, ymax: 10 };
  const T: { name: string; s: Seg; exp: Seg | null }[] = [
    {
      name: 'Внутри',
      s: { x1: 2, y1: 2, x2: 8, y2: 8 },
      exp: { x1: 2, y1: 2, x2: 8, y2: 8 },
    },
    { name: 'Снаружи', s: { x1: 20, y1: 20, x2: 30, y2: 30 }, exp: null },
    {
      name: 'Пересекает',
      s: { x1: -5, y1: 5, x2: 15, y2: 5 },
      exp: { x1: 0, y1: 5, x2: 10, y2: 5 },
    },
    {
      name: 'На границе (низ)',
      s: { x1: 0, y1: 0, x2: 10, y2: 0 },
      exp: { x1: 0, y1: 0, x2: 10, y2: 0 },
    },
    {
      name: 'Вдоль левой границы, длиннее окна',
      s: { x1: 0, y1: -5, x2: 0, y2: 15 },
      exp: { x1: 0, y1: 0, x2: 0, y2: 10 },
    },
    {
      name: 'Точка в вершине (10,10)',
      s: { x1: 10, y1: 10, x2: 10, y2: 10 },
      exp: { x1: 10, y1: 10, x2: 10, y2: 10 },
    },
    {
      name: 'Точка в вершине (0,0)',
      s: { x1: 0, y1: 0, x2: 0, y2: 0 },
      exp: { x1: 0, y1: 0, x2: 0, y2: 0 },
    },
    {
      name: 'Касание угла',
      s: { x1: -5, y1: 5, x2: 5, y2: -5 },
      exp: { x1: 0, y1: 0, x2: 0, y2: 0 },
    },
  ];
  const same = (a: Seg | null, b: Seg | null) =>
    a === null || b === null
      ? a === b
      : ['x1', 'y1', 'x2', 'y2'].every(
          (k) => Math.abs((a as any)[k] - (b as any)[k]) < 1e-6,
        );
  const rows = T.map((t) => {
    const cs = cohenSutherland(t.s, win, newStats());
    const lb = liangBarsky(t.s, win, newStats());
    return { name: t.name, ok: same(cs, t.exp) && same(lb, t.exp) };
  });
  const P: { name: string; poly: Pt[]; cnt: number }[] = [
    {
      name: 'Полигон целиком внутри',
      poly: [
        { x: 2, y: 2 },
        { x: 6, y: 2 },
        { x: 6, y: 6 },
        { x: 2, y: 6 },
      ],
      cnt: 1,
    },
    {
      name: 'Окно внутри полигона',
      poly: [
        { x: -5, y: -5 },
        { x: 20, y: -5 },
        { x: 20, y: 20 },
        { x: -5, y: 20 },
      ],
      cnt: 1,
    },
    {
      name: 'Полигон снаружи',
      poly: [
        { x: 20, y: 20 },
        { x: 30, y: 20 },
        { x: 30, y: 30 },
      ],
      cnt: 0,
    },
    {
      name: 'Ребро через вершину окна (касание)',
      poly: [
        { x: -5, y: -5 },
        { x: 0, y: 0 },
        { x: -5, y: 0 },
      ],
      cnt: 0,
    },
    {
      name: 'Буква U распалась на 2 части',
      poly: [
        { x: -2, y: -5 },
        { x: 12, y: -5 },
        { x: 12, y: 12 },
        { x: 8, y: 12 },
        { x: 8, y: -2 },
        { x: 4, y: -2 },
        { x: 4, y: 12 },
        { x: -2, y: 12 },
      ],
      cnt: 2,
    },
    {
      name: 'Вершины полигона в вершинах окна',
      poly: [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
        { x: 0, y: 10 },
      ],
      cnt: 1,
    },
  ];
  for (const p of P)
    rows.push({
      name: p.name,
      ok: weilerAtherton(p.poly, win).length === p.cnt,
    });
  return rows;
}

export default function App() {
  const cv = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<Mode>('small');
  const [algo, setAlgo] = useState<Algo>('lb');
  const [useTree, setUseTree] = useState(true);
  const [animate, setAnimate] = useState(true);
  const [depth, setDepth] = useState(8);
  const [text, setText] = useState(SAMPLE);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [tests, setTests] = useState<{ name: string; ok: boolean }[]>([]);
  const [bench, setBench] = useState('');

  const ui = useRef({ mode, algo, useTree, animate });
  ui.current = { mode, algo, useTree, animate };

  const scene = useRef(parseInput(SAMPLE));
  const bigWin = useRef<Rect>({ xmin: 400, ymin: 400, xmax: 600, ymax: 550 });
  const smallWin = useRef<Rect>(scene.current.win);
  const view = useRef({ s: 30, ox: 150, oy: 450 });
  const data = useRef<Float64Array | null>(null);
  const tree = useRef<Quadtree | null>(null);
  const fps = useRef({ last: 0, v: 0 });

  const curWin = () => (ui.current.mode === 'small' ? smallWin : bigWin);

  useEffect(() => {
    if (mode === 'big') {
      if (!data.current) data.current = genData();
      const t0 = performance.now();
      tree.current = new Quadtree(data.current, WORLD_RECT, depth);
      setInfo(`Дерево построено за ${(performance.now() - t0).toFixed(0)} мс`);
      view.current = { s: 0.9, ox: 30, oy: 580 };
    } else {
      view.current = { s: 30, ox: 150, oy: 450 };
    }
  }, [mode, depth]);

  function load() {
    try {
      scene.current = parseInput(text);
      smallWin.current = scene.current.win;
      setErr('');
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  useEffect(() => {
    const c = cv.current!;
    const ctx = c.getContext('2d')!;
    const wx = (px: number) => (px - view.current.ox) / view.current.s;
    const wy = (py: number) => (view.current.oy - py) / view.current.s;
    const sx = (x: number) => x * view.current.s + view.current.ox;
    const sy = (y: number) => view.current.oy - y * view.current.s;

    type Drag =
      | { kind: 'corner'; i: number }
      | { kind: 'win'; lx: number; ly: number }
      | { kind: 'pan'; lx: number; ly: number }
      | { kind: 'pt'; set: (x: number, y: number) => void };
    let drag: Drag | null = null;

    const mouse = (e: MouseEvent) => {
      const b = c.getBoundingClientRect();
      return { px: e.clientX - b.left, py: e.clientY - b.top };
    };

    const down = (e: MouseEvent) => {
      const { px, py } = mouse(e);
      const w = normRect(curWin().current);
      const corners = [
        [w.xmin, w.ymin],
        [w.xmax, w.ymin],
        [w.xmax, w.ymax],
        [w.xmin, w.ymax],
      ];
      for (let i = 0; i < 4; i++)
        if (Math.hypot(sx(corners[i][0]) - px, sy(corners[i][1]) - py) < 9) {
          drag = { kind: 'corner', i };
          return;
        }
      if (ui.current.mode === 'small') {
        for (const s of scene.current.segs) {
          if (Math.hypot(sx(s.x1) - px, sy(s.y1) - py) < 9) {
            drag = {
              kind: 'pt',
              set: (x, y) => {
                s.x1 = x;
                s.y1 = y;
              },
            };
            return;
          }
          if (Math.hypot(sx(s.x2) - px, sy(s.y2) - py) < 9) {
            drag = {
              kind: 'pt',
              set: (x, y) => {
                s.x2 = x;
                s.y2 = y;
              },
            };
            return;
          }
        }
        for (const pl of scene.current.polys)
          for (const v of pl)
            if (Math.hypot(sx(v.x) - px, sy(v.y) - py) < 9) {
              drag = {
                kind: 'pt',
                set: (x, y) => {
                  v.x = x;
                  v.y = y;
                },
              };
              return;
            }
      }
      const x = wx(px),
        y = wy(py);
      if (x >= w.xmin && x <= w.xmax && y >= w.ymin && y <= w.ymax)
        drag = { kind: 'win', lx: x, ly: y };
      else drag = { kind: 'pan', lx: px, ly: py };
    };
    const move = (e: MouseEvent) => {
      if (!drag) return;
      const { px, py } = mouse(e);
      const x = wx(px),
        y = wy(py);
      const wr = curWin();
      if (drag.kind === 'corner') {
        const w = normRect(wr.current);
        if (drag.i === 0 || drag.i === 3) w.xmin = x;
        else w.xmax = x;
        if (drag.i === 0 || drag.i === 1) w.ymin = y;
        else w.ymax = y;
        wr.current = w;
      } else if (drag.kind === 'win') {
        const dx = x - drag.lx,
          dy = y - drag.ly;
        const w = wr.current;
        wr.current = {
          xmin: w.xmin + dx,
          xmax: w.xmax + dx,
          ymin: w.ymin + dy,
          ymax: w.ymax + dy,
        };
        drag.lx = x;
        drag.ly = y;
      } else if (drag.kind === 'pan') {
        view.current.ox += px - drag.lx;
        view.current.oy += py - drag.ly;
        drag.lx = px;
        drag.ly = py;
      } else drag.set(x, y);
    };
    const up = () => {
      drag = null;
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const { px, py } = mouse(e);
      const f = e.deltaY < 0 ? 1.15 : 1 / 1.15;
      const v = view.current;
      v.ox = px - (px - v.ox) * f;
      v.oy = py + (v.oy - py) * f;
      v.s *= f;
    };
    c.addEventListener('mousedown', down);
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
    c.addEventListener('wheel', wheel, { passive: false });

    function niceStep(raw: number) {
      const p = Math.pow(10, Math.floor(Math.log10(raw)));
      const m = raw / p;
      return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
    }

    function drawGrid() {
      const step = niceStep(70 / view.current.s);
      ctx.lineWidth = 1;
      ctx.font = '11px sans-serif';
      const x0 = Math.floor(wx(0) / step) * step,
        x1 = wx(W);
      const y0 = Math.floor(wy(H) / step) * step,
        y1 = wy(0);
      ctx.strokeStyle = '#e5e5e5';
      ctx.fillStyle = '#777';
      ctx.beginPath();
      for (let x = x0; x <= x1; x += step) {
        ctx.moveTo(sx(x), 0);
        ctx.lineTo(sx(x), H);
      }
      for (let y = y0; y <= y1; y += step) {
        ctx.moveTo(0, sy(y));
        ctx.lineTo(W, sy(y));
      }
      ctx.stroke();
      const ax = Math.min(Math.max(sy(0), 0), H - 14),
        ay = Math.min(Math.max(sx(0), 0), W - 30);
      for (let x = x0; x <= x1; x += step)
        ctx.fillText(String(+x.toFixed(6)), sx(x) + 2, ax + 12);
      for (let y = y0; y <= y1; y += step)
        ctx.fillText(String(+y.toFixed(6)), ay + 3, sy(y) - 2);
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, sy(0));
      ctx.lineTo(W, sy(0));
      ctx.moveTo(sx(0), 0);
      ctx.lineTo(sx(0), H);
      ctx.stroke();
    }

    const line = (s: Seg) => {
      ctx.moveTo(sx(s.x1), sy(s.y1));
      ctx.lineTo(sx(s.x2), sy(s.y2));
    };
    let raf = 0,
      lastInfo = 0;

    function frame(t: number) {
      raf = requestAnimationFrame(frame);
      fps.current.v =
        0.9 * fps.current.v + 0.1 * (1000 / Math.max(1, t - fps.current.last));
      fps.current.last = t;

      const u = ui.current;
      if (u.mode === 'big' && u.animate && !drag) {
        const a = t / 2500,
          cx = 500 + 300 * Math.cos(a),
          cy = 500 + 300 * Math.sin(a);
        bigWin.current = {
          xmin: cx - 100,
          xmax: cx + 100,
          ymin: cy - 75,
          ymax: cy + 75,
        };
      }
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, W, H);
      drawGrid();
      const win = normRect(curWin().current);
      let text = '';

      if (u.mode === 'small') {
        const sc = scene.current;
        ctx.strokeStyle = '#999';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (const s of sc.segs) line(s);
        for (const pl of sc.polys) {
          pl.forEach((p, i) =>
            i ? ctx.lineTo(sx(p.x), sy(p.y)) : ctx.moveTo(sx(p.x), sy(p.y)),
          );
          ctx.closePath();
        }
        ctx.stroke();
        ctx.setLineDash([]);
        const stCS = newStats(),
          stLB = newStats();
        ctx.strokeStyle = '#16a34a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (const s of sc.segs) {
          const a = cohenSutherland(s, win, stCS);
          const b = liangBarsky(s, win, stLB);
          const res = u.algo === 'cs' ? a : b;
          if (res) line(res);
        }
        ctx.stroke();
        ctx.fillStyle = 'rgba(249,115,22,0.45)';
        ctx.strokeStyle = '#ea580c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        let pieces = 0;
        for (const pl of sc.polys)
          for (const part of weilerAtherton(pl, win)) {
            pieces++;
            part.forEach((p, i) =>
              i ? ctx.lineTo(sx(p.x), sy(p.y)) : ctx.moveTo(sx(p.x), sy(p.y)),
            );
            ctx.closePath();
          }
        ctx.fill('evenodd');
        ctx.stroke();
        text = `Сазерленд-Коэн: ${stCS.mul} умн., ${stCS.div} дел. | Лианг-Барски: ${stLB.mul} умн., ${stLB.div} дел. | кусков многоугольника: ${pieces}`;
      } else if (data.current && tree.current) {
        const d = data.current;
        const st: Stats = newStats();
        let drawn = 0,
          rejected = 0,
          clipped = 0;
        const t0 = performance.now();
        ctx.strokeStyle = '#16a34a';
        ctx.lineWidth = 1;
        ctx.beginPath();
        const handle = (i: number, inside: boolean) => {
          const s = getSeg(d, i);
          if (inside) {
            line(s);
            drawn++;
            return;
          }
          if (outcode(s.x1, s.y1, win) & outcode(s.x2, s.y2, win)) {
            rejected++;
            return;
          }
          clipped++;
          const res =
            u.algo === 'cs'
              ? cohenSutherland(s, win, st)
              : liangBarsky(s, win, st);
          if (res) {
            line(res);
            drawn++;
          }
        };
        if (u.useTree) tree.current.query(win, handle);
        else for (let i = 0; i < N; i++) handle(i, false);
        const ms = performance.now() - t0;
        ctx.stroke();
        text = `${N} отрезков | отсечение: ${ms.toFixed(2)} мс | FPS: ${fps.current.v.toFixed(0)} | нарисовано: ${drawn} | отбраковано маской: ${rejected} | в алгоритм: ${clipped} | ${u.useTree ? 'узлов дерева: ' + tree.current.visited : 'полный перебор'} | ${st.mul} умн., ${st.div} дел.`;
      }

      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 2;
      ctx.strokeRect(
        sx(win.xmin),
        sy(win.ymax),
        (win.xmax - win.xmin) * view.current.s,
        (win.ymax - win.ymin) * view.current.s,
      );
      ctx.fillStyle = '#2563eb';
      for (const [x, y] of [
        [win.xmin, win.ymin],
        [win.xmax, win.ymin],
        [win.xmax, win.ymax],
        [win.xmin, win.ymax],
      ])
        ctx.fillRect(sx(x) - 4, sy(y) - 4, 8, 8);
      if (t - lastInfo > 250) {
        lastInfo = t;
        setInfo(text);
      }
    }
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      c.removeEventListener('mousedown', down);
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', up);
      c.removeEventListener('wheel', wheel);
    };
  }, []);

  function runBench() {
    setBench('Считаю...');
    setTimeout(() => {
      if (!data.current) data.current = genData();
      const full = data.current;
      const lines = [
        'плотность(отрезков) | глубина | построение, мс | запрос, мс',
      ];
      for (const n of [100_000, 500_000]) {
        const sub = full.subarray(0, n * 4);
        for (const dep of [0, 2, 4, 6, 8, 10, 12]) {
          const t0 = performance.now();
          const qt = new Quadtree(sub, WORLD_RECT, dep);
          const build = performance.now() - t0;
          const st = newStats();
          let cnt = 0;
          const t1 = performance.now();
          for (let k = 0; k < 100; k++) {
            const x = Math.random() * 800,
              y = Math.random() * 800;
            const w: Rect = { xmin: x, ymin: y, xmax: x + 200, ymax: y + 150 };
            qt.query(w, (i, inside) => {
              const s = getSeg(sub, i);
              if (inside) {
                cnt++;
                return;
              }
              if (outcode(s.x1, s.y1, w) & outcode(s.x2, s.y2, w)) return;
              if (liangBarsky(s, w, st)) cnt++;
            });
          }
          lines.push(
            `${n} | ${dep} | ${build.toFixed(0)} | ${((performance.now() - t1) / 100).toFixed(3)}`,
          );
        }
      }
      setBench(lines.join('\n'));
    }, 50);
  }

  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12, maxWidth: 1000 }}>
      <h3>Лаба 5: отсечение отрезков и многоугольников</h3>
      <div
        style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 8 }}
      >
        <select value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
          <option value="small">Файл (мало данных)</option>
          <option value="big">500 000 отрезков</option>
        </select>
        <select value={algo} onChange={(e) => setAlgo(e.target.value as Algo)}>
          <option value="lb">Лианг-Барски</option>
          <option value="cs">Сазерленд-Коэн</option>
        </select>
        {mode === 'big' && (
          <>
            <label>
              <input
                type="checkbox"
                checked={useTree}
                onChange={(e) => setUseTree(e.target.checked)}
              />{' '}
              Quadtree
            </label>
            <label>
              <input
                type="checkbox"
                checked={animate}
                onChange={(e) => setAnimate(e.target.checked)}
              />{' '}
              Анимация окна
            </label>
            <label>
              Глубина: {depth}{' '}
              <input
                type="range"
                min={0}
                max={14}
                value={depth}
                onChange={(e) => setDepth(+e.target.value)}
              />
            </label>
            <button onClick={runBench}>Бенчмарк</button>
          </>
        )}
        <button onClick={() => setTests(runTests())}>Тест-кейсы</button>
      </div>
      <canvas
        ref={cv}
        width={W}
        height={H}
        style={{ border: '1px solid #888', cursor: 'crosshair' }}
      />
      <div style={{ fontSize: 13, margin: '6px 0' }}>{info}</div>
      {mode === 'small' && (
        <>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={14}
            style={{ width: '100%', marginTop: 8, fontFamily: 'monospace' }}
          />
          <input
            type="file"
            accept=".txt"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) setText(await f.text());
            }}
          />
          <button onClick={load}>Применить</button>
          <span style={{ color: 'red' }}> {err}</span>
        </>
      )}
      {tests.length > 0 && (
        <table
          border={1}
          cellPadding={4}
          style={{ marginTop: 8, borderCollapse: 'collapse' }}
        >
          <thead>
            <tr>
              <th>Тест-кейс</th>
              <th>Результат</th>
            </tr>
          </thead>
          <tbody>
            {tests.map((t) => (
              <tr key={t.name}>
                <td>{t.name}</td>
                <td>{t.ok ? '✅' : '❌'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {bench && (
        <pre style={{ background: '#f4f4f4', padding: 8 }}>{bench}</pre>
      )}
    </div>
  );
}
