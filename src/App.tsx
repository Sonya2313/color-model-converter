import { useMemo, useState } from 'react';
import { RasterEngine as R, Step } from './RasterEngine';
import { VirtualGrid } from './VirtualGrid';
import { GridPainter } from './GridPainter';
import { BenchResult, runBenchmark } from './Benchmark';
import { Chart } from './Chart';

type Algo = 'step' | 'dda' | 'bres' | 'wu' | 'circle' | 'castle';

export default function App() {
  const [algo, setAlgo] = useState<Algo>('bres');
  const [v, setV] = useState({ x0: -10, y0: -4, x1: 12, y1: 9 });
  const [scale, setScale] = useState(20);
  const [version, setVersion] = useState(0);
  const [info, setInfo] = useState<{ ms: number; trace: Step[] }>({
    ms: 0,
    trace: [],
  });
  const [bench, setBench] = useState<BenchResult | null>(null);
  const grid = useMemo(() => new VirtualGrid(25), []);

  const set = (k: keyof typeof v, val: string) =>
    setV({ ...v, [k]: Math.trunc(Number(val)) || 0 });

  const draw = () => {
    const { x0, y0, x1, y1 } = v;
    const trace: Step[] = [];
    const run = (t: VirtualGrid, tr?: Step[]) => {
      if (algo === 'step') R.stepLine(t, x0, y0, x1, y1);
      if (algo === 'dda') R.ddaLine(t, x0, y0, x1, y1);
      if (algo === 'bres') R.bresenhamLine(t, x0, y0, x1, y1, tr);
      if (algo === 'wu') R.wuLine(t, x0, y0, x1, y1);
      if (algo === 'circle') R.bresenhamCircle(t, x0, y0, Math.abs(x1));
      if (algo === 'castle')
        R.castlePiteway(t, x0, y0, Math.abs(x1), Math.abs(y1));
    };
    grid.clear();
    run(grid, trace);
    const tmp = new VirtualGrid(25);
    const N = 20000,
      s = performance.now();
    for (let i = 0; i < N; i++) run(tmp);
    setInfo({ ms: (performance.now() - s) / N, trace });
    setVersion((t) => t + 1);
  };

  const lbl =
    algo === 'circle'
      ? ['Центр x', 'Центр y', 'Радиус', '—']
      : algo === 'castle'
        ? ['Центр x', 'Центр y', 'a', 'b']
        : ['x0', 'y0', 'x1', 'y1'];

  return (
    <div style={{ padding: 12, fontFamily: 'sans-serif' }}>
      <h2>Лабораторная работа 4. Базовые растровые алгоритмы</h2>
      <div
        style={{
          display: 'flex',
          gap: 8,
          flexWrap: 'wrap',
          alignItems: 'center',
        }}
      >
        <select value={algo} onChange={(e) => setAlgo(e.target.value as Algo)}>
          <option value="step">Пошаговый</option>
          <option value="dda">ЦДА</option>
          <option value="bres">Брезенхем (линия)</option>
          <option value="wu">Ву (сглаживание)</option>
          <option value="circle">Брезенхем (окружность)</option>
          <option value="castle">Кастл-Питвей (эллипс)</option>
        </select>
        {(['x0', 'y0', 'x1', 'y1'] as const).map((k, i) => (
          <label key={k}>
            {lbl[i]}{' '}
            <input
              type="number"
              style={{ width: 55 }}
              value={v[k]}
              onChange={(e) => set(k, e.target.value)}
            />
          </label>
        ))}
        <label>
          Масштаб{' '}
          <input
            type="range"
            min={6}
            max={40}
            value={scale}
            onChange={(e) => setScale(+e.target.value)}
          />{' '}
          {scale}px
        </label>
        <button onClick={draw}>Построить</button>
      </div>
      <p>
        Время одного построения: {info.ms.toFixed(5)} мс (среднее по 20000
        запусков).
      </p>
      <p style={{ maxWidth: 700 }}>
        Привязка к сетке: целочисленная координата (x, y) — центр квадратной
        ячейки растра. Ячейка занимает [x−0.5; x+0.5] × [y−0.5; y+0.5]. Красные
        линии — оси X и Y, начало координат (0, 0) — в центре.
      </p>
      <div
        style={{
          display: 'flex',
          gap: 16,
          alignItems: 'flex-start',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ overflow: 'auto', maxWidth: '100%' }}>
          <GridPainter grid={grid} scale={scale} version={version} />
        </div>
        {info.trace.length > 0 && (
          <table
            border={1}
            cellPadding={3}
            style={{ borderCollapse: 'collapse', fontSize: 12 }}
          >
            <thead>
              <tr>
                <th>i</th>
                <th>x</th>
                <th>y</th>
                <th>ошибка</th>
              </tr>
            </thead>
            <tbody>
              {info.trace.map((s) => (
                <tr key={s.i}>
                  <td>{s.i}</td>
                  <td>{s.x}</td>
                  <td>{s.y}</td>
                  <td>{s.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <h3>Бенчмарк (100 000 отрезков, 50 000 окружностей)</h3>
      <button onClick={() => setBench(runBenchmark())}>
        Запустить бенчмарк
      </button>
      {bench && (
        <>
          <table
            border={1}
            cellPadding={4}
            style={{ borderCollapse: 'collapse', margin: '8px 0' }}
          >
            <thead>
              <tr>
                <th>Алгоритм</th>
                <th>Суммарное время, мс</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(bench.total).map(([k, t]) => (
                <tr key={k}>
                  <td>{k}</td>
                  <td>{t.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <Chart
              title="Время от количества отрезков"
              xLabel="кол-во отрезков"
              series={Object.fromEntries(
                Object.entries(bench.byCount).filter(
                  ([k]) => !k.includes('окруж'),
                ),
              )}
            />
            <Chart
              title="Время от длины (10 000 отрезков)"
              xLabel="длина, px"
              series={bench.byLength}
            />
            <Chart
              title="Окружности: время от количества"
              xLabel="кол-во окружностей"
              series={{
                'Брезенхем (окружность)':
                  bench.byCount['Брезенхем (окружность)'],
              }}
            />
          </div>
        </>
      )}
    </div>
  );
}
