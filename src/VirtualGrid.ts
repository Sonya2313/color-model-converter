import { IRasterTarget } from "./RasterEngine";

export class VirtualGrid implements IRasterTarget {
  data: Float32Array;
  constructor(public half: number) {
    this.data = new Float32Array((2 * half + 1) ** 2);
  }
  get size() { return 2 * this.half + 1; }
  clear() { this.data.fill(0); }
  setPixel(x: number, y: number, v: number) {
    const h = this.half;
    if (x < -h || x > h || y < -h || y > h) return;
    const i = (y + h) * this.size + (x + h);
    if (v > this.data[i]) this.data[i] = v;
  }
  get(x: number, y: number) {
    return this.data[(y + this.half) * this.size + (x + this.half)];
  }
}
