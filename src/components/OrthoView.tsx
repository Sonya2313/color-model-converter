import { useEffect, useRef } from "react";
import type { Edge, Vec3 } from "../types";

interface Props {
  title: string;
  width: number;
  height: number;
  world: Vec3[];
  edges: Edge[];
  h: 0 | 1 | 2;
  v: 0 | 1 | 2;
  hName: string;
  vName: string;
}

function niceStep(raw: number): number {
  const e = Math.pow(10, Math.floor(Math.log10(raw)));
  const f = raw / e;
  const nf = f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10;
  return nf * e;
}

const label = (v: number): string => String(Number(v.toFixed(2)));

// Ортографическая проекция: берутся две координаты, третья отбрасывается.
// Вид автоматически центрируется и масштабируется под размер окна.
export default function OrthoView({ title, width, height, world, edges, h, v, hName, vName }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);

    let minA = Infinity;
    let maxA = -Infinity;
    let minB = Infinity;
    let maxB = -Infinity;
    for (const p of world) {
      minA = Math.min(minA, p[h]);
      maxA = Math.max(maxA, p[h]);
      minB = Math.min(minB, p[v]);
      maxB = Math.max(maxB, p[v]);
    }
    const cx = (minA + maxA) / 2;
    const cy = (minB + maxB) / 2;
    const extent = Math.max(maxA - minA, maxB - minB, 1e-6);
    const scale = (0.78 * Math.min(width, height)) / extent;

    const sx = (a: number): number => width / 2 + (a - cx) * scale;
    const sy = (b: number): number => height / 2 - (b - cy) * scale;

    const aMin = cx - width / 2 / scale;
    const aMax = cx + width / 2 / scale;
    const bMin = cy - height / 2 / scale;
    const bMax = cy + height / 2 / scale;
    const step = niceStep(50 / scale);

    // сетка и подписи масштаба
    ctx.font = "10px sans-serif";
    ctx.lineWidth = 1;
    for (let a = Math.ceil(aMin / step) * step; a <= aMax; a += step) {
      ctx.strokeStyle = "#e3e3e3";
      ctx.beginPath();
      ctx.moveTo(sx(a), 0);
      ctx.lineTo(sx(a), height);
      ctx.stroke();
      ctx.fillStyle = "#777";
      ctx.fillText(label(a), sx(a) + 2, height - 3);
    }
    for (let b = Math.ceil(bMin / step) * step; b <= bMax; b += step) {
      ctx.strokeStyle = "#e3e3e3";
      ctx.beginPath();
      ctx.moveTo(0, sy(b));
      ctx.lineTo(width, sy(b));
      ctx.stroke();
      ctx.fillStyle = "#777";
      ctx.fillText(label(b), 3, sy(b) - 2);
    }

    // координатные оси через начало координат
    ctx.strokeStyle = "#222";
    ctx.lineWidth = 1.5;
    ctx.font = "13px sans-serif";
    if (bMin <= 0 && bMax >= 0) {
      ctx.beginPath();
      ctx.moveTo(0, sy(0));
      ctx.lineTo(width, sy(0));
      ctx.stroke();
      ctx.fillStyle = "#c00";
      ctx.fillText(hName, width - 14, sy(0) - 5);
    } else {
      ctx.fillStyle = "#c00";
      ctx.fillText(hName + " →", width - 30, 14);
    }
    if (aMin <= 0 && aMax >= 0) {
      ctx.beginPath();
      ctx.moveTo(sx(0), 0);
      ctx.lineTo(sx(0), height);
      ctx.stroke();
      ctx.fillStyle = "#c00";
      ctx.fillText(vName, sx(0) + 6, 14);
    } else {
      ctx.fillStyle = "#c00";
      ctx.fillText(vName + " ↑", 6, 28);
    }

    // каркас детали
    ctx.strokeStyle = "#1565c0";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const [i, j] of edges) {
      ctx.moveTo(sx(world[i][h]), sy(world[i][v]));
      ctx.lineTo(sx(world[j][h]), sy(world[j][v]));
    }
    ctx.stroke();

    ctx.fillStyle = "#555";
    ctx.font = "11px sans-serif";
    ctx.fillText("шаг сетки: " + label(step), width - 90, 26);
  }, [width, height, world, edges, h, v, hName, vName]);

  return (
    <div className="plot">
      <h3>{title}</h3>
      <canvas ref={ref} width={width} height={height} />
    </div>
  );
}
