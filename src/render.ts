import type { Mat4, RenderOpts, Tri, Vec3, Vec4 } from "./types";
import { cross, dot, mulVec4, normalize, sub } from "./math3d";

export const NEAR = 5;
export const FAR = 3000;

// Перевод точки из мировых координат в экран: P*V*M*v, деление на w, NDC -> пиксели
export function projectToScreen(vp: Mat4, p: Vec3, w: number, h: number): Vec3 | null {
  const v: Vec4 = mulVec4(vp, [p[0], p[1], p[2], 1]);
  if (v[3] <= NEAR * 0.5) return null;
  const nx = v[0] / v[3];
  const ny = v[1] / v[3];
  const nz = v[2] / v[3];
  return [((nx + 1) / 2) * w, ((1 - ny) / 2) * h, nz];
}

// Растеризация треугольников в буфер RGBA с Z-буфером и плоским освещением по Ламберту.
// world — вершины после модельной матрицы.
export function renderSolid(
  buf: Uint8ClampedArray,
  w: number,
  h: number,
  world: Vec3[],
  tris: Tri[],
  vp: Mat4,
  eye: Vec3,
  light: Vec3,
  opts: RenderOpts
): number {
  for (let i = 0; i < w * h; i++) {
    buf[i * 4] = 245;
    buf[i * 4 + 1] = 246;
    buf[i * 4 + 2] = 250;
    buf[i * 4 + 3] = 255;
  }
  const zbuf = new Float32Array(w * h);
  zbuf.fill(Infinity);

  const scr: (Vec3 | null)[] = world.map((p) => projectToScreen(vp, p, w, h));
  let drawn = 0;

  for (const t of tris) {
    const sa = scr[t[0]];
    const sb = scr[t[1]];
    const sc = scr[t[2]];
    if (!sa || !sb || !sc) continue;

    const pa = world[t[0]];
    const pb = world[t[1]];
    const pc = world[t[2]];
    let nrm: Vec3 = cross(sub(pb, pa), sub(pc, pa));
    // при зеркальном отражении порядок обхода инвертируется — возвращаем нормаль наружу
    if (opts.mirrored) nrm = [-nrm[0], -nrm[1], -nrm[2]];
    nrm = normalize(nrm);

    const g: Vec3 = [(pa[0] + pb[0] + pc[0]) / 3, (pa[1] + pb[1] + pc[1]) / 3, (pa[2] + pb[2] + pc[2]) / 3];
    const toEye = normalize(sub(eye, g));
    const facing = dot(nrm, toEye);
    if (opts.cull && facing <= 0) continue;
    if (facing < 0) nrm = [-nrm[0], -nrm[1], -nrm[2]];

    const toLight = normalize(sub(light, g));
    const lambert = Math.max(0, dot(nrm, toLight));
    const k = 0.18 + 0.82 * lambert;
    const r = Math.round(opts.base[0] * k);
    const gr = Math.round(opts.base[1] * k);
    const b = Math.round(opts.base[2] * k);

    const area = (sb[0] - sa[0]) * (sc[1] - sa[1]) - (sb[1] - sa[1]) * (sc[0] - sa[0]);
    if (Math.abs(area) < 1e-9) continue;

    const minX = Math.max(0, Math.floor(Math.min(sa[0], sb[0], sc[0])));
    const maxX = Math.min(w - 1, Math.ceil(Math.max(sa[0], sb[0], sc[0])));
    const minY = Math.max(0, Math.floor(Math.min(sa[1], sb[1], sc[1])));
    const maxY = Math.min(h - 1, Math.ceil(Math.max(sa[1], sb[1], sc[1])));
    drawn++;

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const px = x + 0.5;
        const py = y + 0.5;
        const w0 = ((sb[0] - px) * (sc[1] - py) - (sb[1] - py) * (sc[0] - px)) / area;
        const w1 = ((sc[0] - px) * (sa[1] - py) - (sc[1] - py) * (sa[0] - px)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const z = w0 * sa[2] + w1 * sb[2] + w2 * sc[2];
        if (z < -1 || z > 1) continue;
        const idx = y * w + x;
        if (opts.useZ) {
          if (z >= zbuf[idx]) continue;
          zbuf[idx] = z;
        }
        buf[idx * 4] = r;
        buf[idx * 4 + 1] = gr;
        buf[idx * 4 + 2] = b;
        buf[idx * 4 + 3] = 255;
      }
    }
  }
  return drawn;
}
