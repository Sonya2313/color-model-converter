import { DEFAULT_PARAMS } from "./solid";
import type { Preset } from "./types";

// Готовые заготовки: простые фигуры, из которых можно сделать деталь
export const PRESETS: Preset[] = [
  { name: "Параллелепипед", params: { ...DEFAULT_PARAMS } },
  { name: "Цилиндр", params: { ...DEFAULT_PARAMS, shape: "prism", n: 32, radius: 50, taper: 1 } },
  { name: "Конус", params: { ...DEFAULT_PARAMS, shape: "prism", n: 32, radius: 55, taper: 0 } },
  { name: "Пирамида", params: { ...DEFAULT_PARAMS, shape: "prism", n: 4, radius: 60, taper: 0 } },
  {
    name: "Втулка с отверстием",
    params: { ...DEFAULT_PARAMS, shape: "prism", n: 24, radius: 55, hole: true, m: 6, rHole: 20, dx: 8, dy: -5, height: 80 },
  },
  {
    name: "Зубчатый фланец",
    params: {
      ...DEFAULT_PARAMS,
      shape: "star",
      n: 7,
      rOut: 90,
      rIn: 60,
      height: 70,
      taper: 0.85,
      twistDeg: 35,
      hole: true,
      m: 5,
      rHole: 20,
      dx: 6,
      dy: 4,
    },
  },
];
