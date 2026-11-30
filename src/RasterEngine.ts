export interface IRasterTarget {
  setPixel(x: number, y: number, intensity: number): void;
}

export type Step = { i: number; x: number; y: number; note: string };

export class RasterEngine {
  static stepLine(t: IRasterTarget, x0: number, y0: number, x1: number, y1: number) {
    const dx = x1 - x0, dy = y1 - y0;
    if (dx === 0 && dy === 0) return t.setPixel(x0, y0, 1);
    if (Math.abs(dx) >= Math.abs(dy)) {
      const k = dy / dx, b = y0 - k * x0, s = Math.sign(dx);
      for (let x = x0; x !== x1 + s; x += s) t.setPixel(x, Math.round(k * x + b), 1);
    } else {
      const k = dx / dy, b = x0 - k * y0, s = Math.sign(dy);
      for (let y = y0; y !== y1 + s; y += s) t.setPixel(Math.round(k * y + b), y, 1);
    }
  }

  static ddaLine(t: IRasterTarget, x0: number, y0: number, x1: number, y1: number) {
    const dx = x1 - x0, dy = y1 - y0;
    const n = Math.max(Math.abs(dx), Math.abs(dy));
    if (n === 0) return t.setPixel(x0, y0, 1);
    const sx = dx / n, sy = dy / n;
    let x = x0, y = y0;
    for (let i = 0; i <= n; i++) {
      t.setPixel(Math.round(x), Math.round(y), 1);
      x += sx; y += sy;
    }
  }

  static bresenhamLine(t: IRasterTarget, x0: number, y0: number, x1: number, y1: number, trace?: Step[]) {
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx - dy, x = x0, y = y0, i = 0;
    for (;;) {
      t.setPixel(x, y, 1);
      if (trace) trace.push({ i: i++, x, y, note: `err=${err}` });
      if (x === x1 && y === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x += sx; }
      if (e2 < dx) { err += dx; y += sy; }
    }
  }

  static wuLine(t: IRasterTarget, x0: number, y0: number, x1: number, y1: number) {
    const steep = Math.abs(y1 - y0) > Math.abs(x1 - x0);
    if (steep) { [x0, y0] = [y0, x0]; [x1, y1] = [y1, x1]; }
    if (x0 > x1) { [x0, x1] = [x1, x0]; [y0, y1] = [y1, y0]; }
    const put = (a: number, b: number, v: number) => (steep ? t.setPixel(b, a, v) : t.setPixel(a, b, v));
    const dx = x1 - x0, g = dx === 0 ? 1 : (y1 - y0) / dx;
    let y = y0;
    for (let x = x0; x <= x1; x++) {
      const fl = Math.floor(y), f = y - fl;
      put(x, fl, 1 - f);
      if (f > 0) put(x, fl + 1, f);
      y += g;
    }
  }

  static bresenhamCircle(t: IRasterTarget, cx: number, cy: number, r: number) {
    let x = 0, y = r, d = 3 - 2 * r;
    const plot = (x: number, y: number) => {
      t.setPixel(cx + x, cy + y, 1); t.setPixel(cx - x, cy + y, 1);
      t.setPixel(cx + x, cy - y, 1); t.setPixel(cx - x, cy - y, 1);
      t.setPixel(cx + y, cy + x, 1); t.setPixel(cx - y, cy + x, 1);
      t.setPixel(cx + y, cy - x, 1); t.setPixel(cx - y, cy - x, 1);
    };
    while (y >= x) {
      plot(x, y);
      if (d < 0) d += 4 * x + 6;
      else { d += 4 * (x - y) + 10; y--; }
      x++;
    }
  }

  static castlePiteway(t: IRasterTarget, cx: number, cy: number, a: number, b: number) {
    const a2 = a * a, b2 = b * b;
    const plot = (x: number, y: number) => {
      t.setPixel(cx + x, cy + y, 1); t.setPixel(cx - x, cy + y, 1);
      t.setPixel(cx + x, cy - y, 1); t.setPixel(cx - x, cy - y, 1);
    };
    let x = 0, y = b;
    let d = 4 * b2 - 4 * a2 * b + a2;
    while (2 * b2 * x < 2 * a2 * y) {
      plot(x, y);
      if (d < 0) d += 4 * b2 * (2 * x + 3);
      else { d += 4 * b2 * (2 * x + 3) - 8 * a2 * (y - 1); y--; }
      x++;
    }
    d = b2 * (2 * x + 1) * (2 * x + 1) + 4 * a2 * (y - 1) * (y - 1) - 4 * a2 * b2;
    while (y >= 0) {
      plot(x, y);
      if (d > 0) d += 4 * a2 * (-2 * y + 3);
      else { d += 8 * b2 * (x + 1) + 4 * a2 * (-2 * y + 3); x++; }
      y--;
    }
  }
}
