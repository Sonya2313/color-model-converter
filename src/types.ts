export type Vec2 = [number, number];
export type Vec3 = [number, number, number];
export type Vec4 = [number, number, number, number];
export type Mat4 = number[][];
export type Edge = [number, number];
export type Tri = [number, number, number];

export type ShapeKind = "box" | "prism" | "star";

// Параметры детали: базовая фигура + конусность, закрутка и сквозное отверстие
export interface ShapeParams {
  shape: ShapeKind;
  w: number;
  depth: number;
  n: number;
  radius: number;
  rOut: number;
  rIn: number;
  height: number;
  taper: number;
  twistDeg: number;
  hole: boolean;
  m: number;
  rHole: number;
  dx: number;
  dy: number;
}

export interface Preset {
  name: string;
  params: ShapeParams;
}

export interface Mesh {
  params: ShapeParams;
  hasHole: boolean;
  vertices: Vec4[];
  triangles: Tri[];
  edges: Edge[];
}

export interface Camera {
  yaw: number;
  pitch: number;
  dist: number;
  fov: number;
}

export interface RenderOpts {
  useZ: boolean;
  cull: boolean;
  mirrored: boolean;
  base: Vec3;
}
