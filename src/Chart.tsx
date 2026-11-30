import { useEffect, useRef } from "react";
import { Point } from "./Benchmark";

const COLORS = ["#d00", "#08c", "#0a0", "#a0a"];

export function Chart({ title, xLabel, series }: { title: string; xLabel: string; series: Record<string, Point[]> }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, ctx = c.getContext("2d")!;
    const W = 460, Hh = 300, m = 50;
    c.width = W;
    c.height = Hh;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, W, Hh);
    const all = Object.values(series).flat();
    if (!all.length) return;
    const maxX = Math.max(...all.map(p => p.n)), maxY = Math.max(...all.map(p => p.ms)) || 1;
    const X = (v: number) => m + (v / maxX) * (W - m - 10);
    const Y = (v: number) => Hh - m - (v / maxY) * (Hh - m - 40);
    ctx.strokeStyle = "#000";
    ctx.beginPath();
    ctx.moveTo(m, 30); ctx.lineTo(m, Hh - m); ctx.lineTo(W - 10, Hh - m);
    ctx.stroke();
    ctx.fillStyle = "#000";
    ctx.font = "11px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(title, W / 2, 12);
    ctx.fillText(xLabel, W / 2, Hh - 8);
    ctx.fillText("мс", 20, Hh / 2);
    for (let i = 0; i <= 5; i++) {
      ctx.fillText(String(Math.round((maxX * i) / 5)), X((maxX * i) / 5), Hh - m + 14);
      ctx.fillText(((maxY * i) / 5).toFixed(0), m - 18, Y((maxY * i) / 5) + 4);
    }
    Object.entries(series).forEach(([name, pts], k) => {
      ctx.strokeStyle = COLORS[k % 4];
      ctx.fillStyle = COLORS[k % 4];
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(X(p.n), Y(p.ms)) : ctx.moveTo(X(p.n), Y(p.ms))));
      ctx.stroke();
      ctx.textAlign = "left";
      ctx.fillText(name, m + 8 + k * 100, 26);
      ctx.textAlign = "center";
    });
  }, [series, title, xLabel]);
  return <canvas ref={ref} />;
}
