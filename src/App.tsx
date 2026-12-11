import { useMemo, useState } from "react";
import MatrixTable from "./components/MatrixTable";
import NumField from "./components/NumField";
import OrthoView from "./components/OrthoView";
import Viewport3D, { type DrawMode } from "./components/Viewport3D";
import {
  det3,
  identity,
  mulVec4,
  multiply,
  rotationAboutAxis,
  rotationX,
  rotationY,
  rotationZ,
  scaling,
  translation,
} from "./math3d";
import { PRESETS } from "./presets";
import { buildSolid, DEFAULT_PARAMS, sanitize } from "./solid";
import { computeStats } from "./stats";
import type { Camera, Mat4, ShapeKind, ShapeParams, Vec3 } from "./types";

const DEFAULT_CAMERA: Camera = { yaw: 25, pitch: 20, dist: 500, fov: 50 };

const SHAPE_NAMES: Record<ShapeKind, string> = {
  box: "Параллелепипед",
  prism: "Призма / цилиндр / конус",
  star: "Зубчатая (звезда)",
};

export default function App() {
  const [params, setParams] = useState<ShapeParams>(DEFAULT_PARAMS);
  const mesh = useMemo(() => buildSolid(params), [params]);
  const upd = (patch: Partial<ShapeParams>): void => setParams((prev) => sanitize({ ...prev, ...patch }));

  const [total, setTotal] = useState<Mat4>(identity());
  const [lastName, setLastName] = useState("—");
  const [error, setError] = useState("");

  const [camera, setCamera] = useState<Camera>(DEFAULT_CAMERA);
  const [mode, setMode] = useState<DrawMode>("solid");
  const [useZ, setUseZ] = useState(true);
  const [cull, setCull] = useState(true);
  const [light, setLight] = useState<Vec3>([300, 300, 600]);

  const [t, setT] = useState<Vec3>([40, 0, 0]);
  const [s, setS] = useState<Vec3>([1, 1, 1]);
  const [angle, setAngle] = useState(30);
  const [p1, setP1] = useState<Vec3>([120, -80, 0]);
  const [p2, setP2] = useState<Vec3>([120, 80, 40]);
  const [axisAngle, setAxisAngle] = useState(45);

  const world = useMemo<Vec3[]>(
    () =>
      mesh.vertices.map((v): Vec3 => {
        const r = mulVec4(total, v);
        return [r[0], r[1], r[2]];
      }),
    [mesh, total]
  );
  const stats = useMemo(() => computeStats(world, mesh.triangles), [world, mesh]);
  const mirrored = det3(total) < 0;

  const V = mesh.vertices.length;
  const E = mesh.edges.length;
  const F = mesh.triangles.length;
  const euler = V - E + F;
  const expected = mesh.hasHole ? 0 : 2;
  const prm = mesh.params;

  const apply = (name: string, m: Mat4): void => {
    setError("");
    setLastName(name);
    setTotal((prev) => multiply(m, prev));
  };

  const setAt = (arr: Vec3, i: number, v: number): Vec3 => {
    const c: Vec3 = [arr[0], arr[1], arr[2]];
    c[i] = v;
    return c;
  };

  const onAxisRotate = (): void => {
    try {
      apply("Вращение вокруг оси P1P2", rotationAboutAxis(p1, p2, axisAngle));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <div className="layout">
      <aside className="panel">
        <h2>Деталь</h2>
        <div className="presets">
          {PRESETS.map((pr) => (
            <button key={pr.name} onClick={() => setParams(sanitize(pr.params))}>
              {pr.name}
            </button>
          ))}
        </div>

        <fieldset>
          <legend>Базовая фигура</legend>
          <select value={prm.shape} onChange={(e) => upd({ shape: e.target.value as ShapeKind })}>
            {(Object.keys(SHAPE_NAMES) as ShapeKind[]).map((k) => (
              <option key={k} value={k}>
                {SHAPE_NAMES[k]}
              </option>
            ))}
          </select>
          {prm.shape === "box" && (
            <>
              <NumField label="Ширина" value={prm.w} onChange={(v) => upd({ w: v })} />
              <NumField label="Глубина" value={prm.depth} onChange={(v) => upd({ depth: v })} />
            </>
          )}
          {prm.shape === "prism" && (
            <>
              <NumField label="Сторон N" value={prm.n} onChange={(v) => upd({ n: v })} />
              <NumField label="Радиус R" value={prm.radius} onChange={(v) => upd({ radius: v })} />
              <div className="hint">N = 32 и больше — гладкий цилиндр или конус</div>
            </>
          )}
          {prm.shape === "star" && (
            <>
              <NumField label="Зубьев N" value={prm.n} onChange={(v) => upd({ n: v })} />
              <NumField label="Rout" value={prm.rOut} onChange={(v) => upd({ rOut: v })} />
              <NumField label="Rin" value={prm.rIn} onChange={(v) => upd({ rIn: v })} />
            </>
          )}
          <NumField label="Высота H" value={prm.height} onChange={(v) => upd({ height: v })} />
        </fieldset>

        <fieldset>
          <legend>Форма детали</legend>
          <NumField label="Конусность k" value={prm.taper} step={0.05} onChange={(v) => upd({ taper: v })} />
          <div className="hint">k = 1 — прямая фигура, 0 — конус или пирамида, k &lt; 1 — сужение вверх</div>
          <NumField label="Закрутка, °" value={prm.twistDeg} step={5} onChange={(v) => upd({ twistDeg: v })} />
        </fieldset>

        <fieldset>
          <legend>Сквозное отверстие</legend>
          <label className="check">
            <input type="checkbox" checked={prm.hole} onChange={(e) => upd({ hole: e.target.checked })} /> Включить
          </label>
          {prm.hole && (
            <>
              <NumField label="Углов M" value={prm.m} onChange={(v) => upd({ m: v })} />
              <NumField label="Радиус r" value={prm.rHole} onChange={(v) => upd({ rHole: v })} />
              <NumField label="Сдвиг Δx" value={prm.dx} onChange={(v) => upd({ dx: v })} />
              <NumField label="Сдвиг Δy" value={prm.dy} onChange={(v) => upd({ dy: v })} />
              <div className="hint">Значения автоматически ограничиваются, чтобы отверстие не выходило за контур</div>
            </>
          )}
        </fieldset>

        <h2>Преобразования</h2>
        <fieldset>
          <legend>Перенос</legend>
          <NumField label="Δx" value={t[0]} onChange={(v) => setT(setAt(t, 0, v))} />
          <NumField label="Δy" value={t[1]} onChange={(v) => setT(setAt(t, 1, v))} />
          <NumField label="Δz" value={t[2]} onChange={(v) => setT(setAt(t, 2, v))} />
          <button onClick={() => apply("Перенос", translation(t[0], t[1], t[2]))}>Применить</button>
        </fieldset>

        <fieldset>
          <legend>Масштабирование</legend>
          <NumField label="Sx" value={s[0]} step={0.1} onChange={(v) => setS(setAt(s, 0, v))} />
          <NumField label="Sy" value={s[1]} step={0.1} onChange={(v) => setS(setAt(s, 1, v))} />
          <NumField label="Sz" value={s[2]} step={0.1} onChange={(v) => setS(setAt(s, 2, v))} />
          <div className="hint">Отрицательные значения — зеркальное отражение</div>
          <button onClick={() => apply("Масштабирование", scaling(s[0], s[1], s[2]))}>Применить</button>
        </fieldset>

        <fieldset>
          <legend>Поворот вокруг Ox, Oy, Oz</legend>
          <NumField label="Угол, °" value={angle} step={5} onChange={setAngle} />
          <div className="row">
            <button onClick={() => apply("Поворот вокруг Ox", rotationX(angle))}>Ox</button>
            <button onClick={() => apply("Поворот вокруг Oy", rotationY(angle))}>Oy</button>
            <button onClick={() => apply("Поворот вокруг Oz", rotationZ(angle))}>Oz</button>
          </div>
        </fieldset>

        <fieldset>
          <legend>Вращение вокруг оси P1P2</legend>
          <div className="hint">Точка P1</div>
          <NumField label="x1" value={p1[0]} onChange={(v) => setP1(setAt(p1, 0, v))} />
          <NumField label="y1" value={p1[1]} onChange={(v) => setP1(setAt(p1, 1, v))} />
          <NumField label="z1" value={p1[2]} onChange={(v) => setP1(setAt(p1, 2, v))} />
          <div className="hint">Точка P2</div>
          <NumField label="x2" value={p2[0]} onChange={(v) => setP2(setAt(p2, 0, v))} />
          <NumField label="y2" value={p2[1]} onChange={(v) => setP2(setAt(p2, 1, v))} />
          <NumField label="z2" value={p2[2]} onChange={(v) => setP2(setAt(p2, 2, v))} />
          <NumField label="Угол, °" value={axisAngle} step={5} onChange={setAxisAngle} />
          <button onClick={onAxisRotate}>Применить</button>
        </fieldset>

        <button
          className="wide"
          onClick={() => {
            setTotal(identity());
            setLastName("—");
            setError("");
          }}
        >
          Сброс преобразований
        </button>
        {error && <div className="error">{error}</div>}

        <h2>Камера и свет</h2>
        <fieldset>
          <legend>Камера</legend>
          <NumField label="FOV, °" value={camera.fov} step={5} onChange={(v) => setCamera({ ...camera, fov: Math.max(15, Math.min(120, v)) })} />
          <button onClick={() => setCamera(DEFAULT_CAMERA)}>Сбросить камеру</button>
        </fieldset>
        <fieldset>
          <legend>Источник света</legend>
          <NumField label="Lx" value={light[0]} step={50} onChange={(v) => setLight(setAt(light, 0, v))} />
          <NumField label="Ly" value={light[1]} step={50} onChange={(v) => setLight(setAt(light, 1, v))} />
          <NumField label="Lz" value={light[2]} step={50} onChange={(v) => setLight(setAt(light, 2, v))} />
        </fieldset>
        <fieldset>
          <legend>Отображение</legend>
          <label className="check">
            <input type="radio" checked={mode === "solid"} onChange={() => setMode("solid")} /> Тело
          </label>
          <label className="check">
            <input type="radio" checked={mode === "wire"} onChange={() => setMode("wire")} /> Каркас
          </label>
          <label className="check">
            <input type="radio" checked={mode === "both"} onChange={() => setMode("both")} /> Тело + рёбра
          </label>
          <label className="check">
            <input type="checkbox" checked={useZ} onChange={(e) => setUseZ(e.target.checked)} /> Z-буфер
          </label>
          <label className="check">
            <input type="checkbox" checked={cull} onChange={(e) => setCull(e.target.checked)} /> Отсечение нелицевых граней
          </label>
        </fieldset>
      </aside>

      <main className="content">
        <h1>Лабораторная работа 6: конструктор детали</h1>

        <div className="views">
          <Viewport3D
            width={640}
            height={440}
            world={world}
            triangles={mesh.triangles}
            edges={mesh.edges}
            camera={camera}
            target={stats.centroid}
            light={light}
            mode={mode}
            useZ={useZ}
            cull={cull}
            mirrored={mirrored}
            axis={[p1, p2]}
            onCamera={setCamera}
          />
          <div className="ortho-col">
            <OrthoView title="Спереди (Oxy)" width={300} height={210} world={world} edges={mesh.edges} h={0} v={1} hName="X" vName="Y" />
            <OrthoView title="Сверху (Oxz)" width={300} height={210} world={world} edges={mesh.edges} h={0} v={2} hName="X" vName="Z" />
            <OrthoView title="Сбоку (Oyz)" width={300} height={210} world={world} edges={mesh.edges} h={1} v={2} hName="Y" vName="Z" />
          </div>
        </div>

        <div className="info">
          <section>
            <h2>Сетка и проверка Эйлера–Пуанкаре</h2>
            <table className="kv">
              <tbody>
                <tr><td>Фигура</td><td>{SHAPE_NAMES[prm.shape]}{prm.hole ? " + отверстие" : ""}</td></tr>
                <tr><td>Вершин V</td><td>{V}</td></tr>
                <tr><td>Рёбер E</td><td>{E}</td></tr>
                <tr><td>Граней (треугольников) F</td><td>{F}</td></tr>
                <tr>
                  <td>V − E + F</td>
                  <td className={euler === expected ? "ok" : "bad"}>
                    {euler} {euler === expected ? "✓" : "✗"} (g = {mesh.hasHole ? 1 : 0}, ожидается {expected})
                  </td>
                </tr>
                <tr><td>Центр масс</td><td>({stats.centroid.map((c) => c.toFixed(2)).join("; ")})</td></tr>
                <tr><td>Площадь поверхности</td><td>{stats.area.toFixed(2)}</td></tr>
                <tr><td>Зеркальное отражение</td><td>{mirrored ? "да (det < 0)" : "нет"}</td></tr>
              </tbody>
            </table>
          </section>

          <section>
            <h2>Матрица модели (реальное время)</h2>
            <MatrixTable title={"Результирующая матрица 4×4. Последняя операция: " + lastName} matrix={total} />
          </section>
        </div>
      </main>
    </div>
  );
}
