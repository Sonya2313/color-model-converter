import { useEffect, useRef, type MouseEvent as ReactMouseEvent } from "react";
import type { Camera, Edge, Tri, Vec3 } from "../types";
import { lookAt, multiply, normalize, perspective, sub } from "../math3d";
import { eyePosition } from "../camera";
import { FAR, NEAR, projectToScreen, renderSolid } from "../render";

export type DrawMode = "solid" | "wire" | "both";

interface Props {
  width: number;
  height: number;
  world: Vec3[];
  triangles: Tri[];
  edges: Edge[];
  camera: Camera;
  target: Vec3;
  light: Vec3;
  mode: DrawMode;
  useZ: boolean;
  cull: boolean;
  mirrored: boolean;
  axis: [Vec3, Vec3];
  onCamera: (f: (c: Camera) => Camera) => void;
}

export default function Viewport3D(props: Props) {
  const { width, height, world, triangles, edges, camera, target, light, mode, useZ, cull, mirrored, axis, onCamera } = props;
  const ref = useRef<HTMLCanvasElement>(null);

  // колесо мыши: приближение (изменение расстояния до детали)
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const handler = (e: WheelEvent) => {
      e.preventDefault();
      onCamera((c) => ({ ...c, dist: Math.max(150, Math.min(1500, c.dist * Math.exp(e.deltaY * 0.001))) }));
    };
    el.addEventListener("wheel", handler, { passive: false });
    return () => el.removeEventListener("wheel", handler);
  }, [onCamera]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const eye = eyePosition(camera, target);
    const view = lookAt(eye, target, [0, 1, 0]);
    const proj = perspective(camera.fov, width / height, NEAR, FAR);
    const vp = multiply(proj, view);

    if (mode === "wire") {
      ctx.fillStyle = "#f5f6fa";
      ctx.fillRect(0, 0, width, height);
    } else {
      const img = ctx.createImageData(width, height);
      renderSolid(img.data, width, height, world, triangles, vp, eye, light, {
        useZ,
        cull,
        mirrored,
        base: [70, 150, 240],
      });
      ctx.putImageData(img, 0, 0);
    }

    const line = (a: Vec3, b: Vec3): void => {
      const sa = projectToScreen(vp, a, width, height);
      const sb = projectToScreen(vp, b, width, height);
      if (!sa || !sb) return;
      ctx.moveTo(sa[0], sa[1]);
      ctx.lineTo(sb[0], sb[1]);
    };

    if (mode !== "solid") {
      ctx.strokeStyle = mode === "both" ? "rgba(0,0,0,0.35)" : "#1565c0";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const [a, b] of edges) line(world[a], world[b]);
      ctx.stroke();
    }

    // координатные оси X, Y, Z
    const axes: [Vec3, string, string][] = [
      [[200, 0, 0], "X", "#d32f2f"],
      [[0, 200, 0], "Y", "#2e7d32"],
      [[0, 0, 200], "Z", "#1565c0"],
    ];
    ctx.font = "13px sans-serif";
    for (const [end, name, color] of axes) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      line([0, 0, 0], end);
      ctx.stroke();
      const s = projectToScreen(vp, end, width, height);
      if (s) {
        ctx.fillStyle = color;
        ctx.fillText(name, s[0] + 4, s[1] - 4);
      }
    }

    // ось вращения P1P2 — пунктирная линия
    const d = normalize(sub(axis[1], axis[0]));
    const ext = 400;
    const a: Vec3 = [axis[0][0] - d[0] * ext, axis[0][1] - d[1] * ext, axis[0][2] - d[2] * ext];
    const b: Vec3 = [axis[1][0] + d[0] * ext, axis[1][1] + d[1] * ext, axis[1][2] + d[2] * ext];
    ctx.strokeStyle = "#e65100";
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    line(a, b);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineWidth = 1;
  }, [width, height, world, triangles, edges, camera, target, light, mode, useZ, cull, mirrored, axis]);

  // вращение камеры вокруг детали при зажатой левой кнопке мыши
  const onMouseMove = (e: ReactMouseEvent<HTMLCanvasElement>) => {
    if (e.buttons !== 1) return;
    onCamera((c) => ({
      ...c,
      yaw: c.yaw - e.movementX * 0.5,
      pitch: Math.max(-89, Math.min(89, c.pitch + e.movementY * 0.5)),
    }));
  };

  return (
    <div className="plot">
      <h3>Главное окно: перспектива (ЛКМ — вращать камеру, колесо — приближение)</h3>
      <canvas ref={ref} width={width} height={height} onMouseMove={onMouseMove} className="main-canvas" />
    </div>
  );
}
