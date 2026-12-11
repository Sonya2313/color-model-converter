import type { Tri, Vec3 } from "./types";
import { cross, length, sub } from "./math3d";

export interface Stats {
  centroid: Vec3;
  area: number;
}

// Контрольный маркер: центр масс (среднее вершин) и площадь поверхности
export function computeStats(world: Vec3[], tris: Tri[]): Stats {
  const c: Vec3 = [0, 0, 0];
  for (const p of world) {
    c[0] += p[0];
    c[1] += p[1];
    c[2] += p[2];
  }
  const n = Math.max(1, world.length);
  let area = 0;
  for (const t of tris) {
    const a = world[t[0]];
    const b = world[t[1]];
    const d = world[t[2]];
    area += length(cross(sub(b, a), sub(d, a))) / 2;
  }
  return { centroid: [c[0] / n, c[1] / n, c[2] / n], area };
}
