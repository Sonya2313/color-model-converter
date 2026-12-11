import type { Mat4, Vec3, Vec4 } from "./types";

// ---------- векторы ----------
export function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function length(a: Vec3): number {
  return Math.hypot(a[0], a[1], a[2]);
}

export function normalize(a: Vec3): Vec3 {
  const l = length(a);
  if (l < 1e-12) return [0, 0, 0];
  return [a[0] / l, a[1] / l, a[2] / l];
}

// ---------- матрицы 4x4 (вектор-столбец, p' = M * p) ----------
export function identity(): Mat4 {
  return [
    [1, 0, 0, 0],
    [0, 1, 0, 0],
    [0, 0, 1, 0],
    [0, 0, 0, 1],
  ];
}

export function multiply(a: Mat4, b: Mat4): Mat4 {
  const r: Mat4 = [];
  for (let i = 0; i < 4; i++) {
    r.push([0, 0, 0, 0]);
    for (let j = 0; j < 4; j++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[i][k] * b[k][j];
      r[i][j] = s;
    }
  }
  return r;
}

export function mulVec4(m: Mat4, v: Vec4): Vec4 {
  const out: Vec4 = [0, 0, 0, 0];
  for (let i = 0; i < 4; i++) {
    out[i] = m[i][0] * v[0] + m[i][1] * v[1] + m[i][2] * v[2] + m[i][3] * v[3];
  }
  return out;
}

export function translation(tx: number, ty: number, tz: number): Mat4 {
  return [
    [1, 0, 0, tx],
    [0, 1, 0, ty],
    [0, 0, 1, tz],
    [0, 0, 0, 1],
  ];
}

// Отрицательные коэффициенты дают зеркальное отражение
export function scaling(sx: number, sy: number, sz: number): Mat4 {
  return [
    [sx, 0, 0, 0],
    [0, sy, 0, 0],
    [0, 0, sz, 0],
    [0, 0, 0, 1],
  ];
}

const rad = (deg: number): number => (deg * Math.PI) / 180;

export function rotationX(deg: number): Mat4 {
  const c = Math.cos(rad(deg));
  const s = Math.sin(rad(deg));
  return [
    [1, 0, 0, 0],
    [0, c, -s, 0],
    [0, s, c, 0],
    [0, 0, 0, 1],
  ];
}

export function rotationY(deg: number): Mat4 {
  const c = Math.cos(rad(deg));
  const s = Math.sin(rad(deg));
  return [
    [c, 0, s, 0],
    [0, 1, 0, 0],
    [-s, 0, c, 0],
    [0, 0, 0, 1],
  ];
}

export function rotationZ(deg: number): Mat4 {
  const c = Math.cos(rad(deg));
  const s = Math.sin(rad(deg));
  return [
    [c, -s, 0, 0],
    [s, c, 0, 0],
    [0, 0, 1, 0],
    [0, 0, 0, 1],
  ];
}

// Поворот вокруг оси P1P2 (формула Родрига):
// u = (P2 - P1) / |P2 - P1|,  M = T(P1) * R(u, theta) * T(-P1)
export function rotationAboutAxis(p1: Vec3, p2: Vec3, deg: number): Mat4 {
  const d = sub(p2, p1);
  if (length(d) < 1e-9) {
    throw new Error("Точки P1 и P2 совпадают: ось не определена");
  }
  const u = normalize(d);
  const x = u[0];
  const y = u[1];
  const z = u[2];
  const c = Math.cos(rad(deg));
  const s = Math.sin(rad(deg));
  const t = 1 - c;
  const r: Mat4 = [
    [t * x * x + c, t * x * y - s * z, t * x * z + s * y, 0],
    [t * x * y + s * z, t * y * y + c, t * y * z - s * x, 0],
    [t * x * z - s * y, t * y * z + s * x, t * z * z + c, 0],
    [0, 0, 0, 1],
  ];
  const back = translation(p1[0], p1[1], p1[2]);
  const to = translation(-p1[0], -p1[1], -p1[2]);
  return multiply(back, multiply(r, to));
}

// Определитель верхнего левого блока 3x3: отрицательный — было зеркальное отражение
export function det3(m: Mat4): number {
  return (
    m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
    m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
    m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0])
  );
}

// ---------- камера ----------
// Матрица вида LookAt: ортонормированный базис (Right, Up, Forward)
export function lookAt(eye: Vec3, target: Vec3, up: Vec3): Mat4 {
  const f = normalize(sub(target, eye));
  const r = normalize(cross(f, up));
  const u = cross(r, f);
  return [
    [r[0], r[1], r[2], -dot(r, eye)],
    [u[0], u[1], u[2], -dot(u, eye)],
    [-f[0], -f[1], -f[2], dot(f, eye)],
    [0, 0, 0, 1],
  ];
}

// Перспективная проекция: FOV по вертикали (градусы), Aspect, плоскости Near и Far
export function perspective(fovDeg: number, aspect: number, near: number, far: number): Mat4 {
  const f = 1 / Math.tan(rad(fovDeg) / 2);
  return [
    [f / aspect, 0, 0, 0],
    [0, f, 0, 0],
    [0, 0, (far + near) / (near - far), (2 * far * near) / (near - far)],
    [0, 0, -1, 0],
  ];
}
