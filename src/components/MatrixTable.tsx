import type { Mat4 } from "../types";

interface Props {
  title: string;
  matrix: Mat4;
}

const fmt = (v: number): string => {
  const r = Math.abs(v) < 1e-9 ? 0 : v;
  return r.toFixed(3);
};

export default function MatrixTable({ title, matrix }: Props) {
  return (
    <div className="matrix">
      <div className="matrix-title">{title}</div>
      <table>
        <tbody>
          {matrix.map((row, i) => (
            <tr key={i}>
              {row.map((v, j) => (
                <td key={j}>{fmt(v)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
