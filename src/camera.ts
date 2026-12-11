import type { Camera, Vec3 } from "./types";

// Орбитальная камера: положение Eye на сфере вокруг точки наблюдения Target
export function eyePosition(cam: Camera, target: Vec3): Vec3 {
  const y = (cam.yaw * Math.PI) / 180;
  const p = (cam.pitch * Math.PI) / 180;
  return [
    target[0] + cam.dist * Math.cos(p) * Math.sin(y),
    target[1] + cam.dist * Math.sin(p),
    target[2] + cam.dist * Math.cos(p) * Math.cos(y),
  ];
}
