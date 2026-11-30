import { useEffect, useRef } from "react";
import { VirtualGrid } from "./VirtualGrid";

export function GridPainter({ grid, scale, version }: { grid: VirtualGrid; scale: number; version: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, ctx = c.getContext("2d")!;
    const h = grid.half, n = grid.size, m = 30;
    c.width = n * scale + 2 * m;
    c.height = n * scale + 2 * m;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    const px = (x: number) => m + (x + h) * scale + scale / 2;
    const py = (y: number) => m + (h - y) * scale + scale / 2;

    for (let y = -h; y <= h; y++)
      for (let x = -h; x <= h; x++) {
        const v = grid.get(x, y);
        if (v > 0) {
          ctx.fillStyle = `rgba(0,0,0,${v})`;
          ctx.fillRect(px(x) - scale / 2, py(y) - scale / 2, scale, scale);
        }
      }

    const left = m, top = m, right = m + n * scale, bottom = m + n * scale;
    ctx.strokeStyle = "#ccc";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      ctx.moveTo(left + i * scale, top); ctx.lineTo(left + i * scale, bottom);
      ctx.moveTo(left, top + i * scale); ctx.lineTo(right, top + i * scale);
    }
    ctx.stroke();

    ctx.strokeStyle = "#d00";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px(0), top); ctx.lineTo(px(0), bottom);
    ctx.moveTo(left, py(0)); ctx.lineTo(right, py(0));
    ctx.stroke();

    ctx.fillStyle = "#000";
    ctx.font = "11px sans-serif";
    ctx.textAlign = "center";
    const step = Math.max(1, Math.ceil(24 / scale));
    for (let i = -h; i <= h; i += step) {
      ctx.fillText(String(i), px(i), bottom + 14);
      ctx.fillText(String(i), left - 14, py(i) + 4);
    }
    ctx.fillText("X", right - 6, py(0) - 8);
    ctx.fillText("Y", px(0) + 12, top - 8);
  }, [grid, scale, version]);
  return <canvas ref={ref} />;
}
