import { Rect } from './geometry';

class QNode {
  items: number[] = [];
  kids: QNode[] | null = null;
  constructor(public x0: number, public y0: number, public x1: number, public y1: number) {}
}

export class Quadtree {
  root: QNode;
  visited = 0;
  constructor(private data: Float64Array, bounds: Rect, private maxDepth: number, private cap = 16) {
    this.root = new QNode(bounds.xmin, bounds.ymin, bounds.xmax, bounds.ymax);
    const n = data.length / 4;
    for (let i = 0; i < n; i++) this.insert(i);
  }

  private childIndex(node: QNode, i: number): number {
    const d = this.data;
    const minx = Math.min(d[4 * i], d[4 * i + 2]), maxx = Math.max(d[4 * i], d[4 * i + 2]);
    const miny = Math.min(d[4 * i + 1], d[4 * i + 3]), maxy = Math.max(d[4 * i + 1], d[4 * i + 3]);
    const mx = (node.x0 + node.x1) / 2, my = (node.y0 + node.y1) / 2;
    let ix: number, iy: number;
    if (maxx <= mx) ix = 0; else if (minx >= mx) ix = 1; else return -1;
    if (maxy <= my) iy = 0; else if (miny >= my) iy = 1; else return -1;
    return ix + 2 * iy;
  }

  private insert(i: number) {
    let node = this.root, depth = 0;
    while (node.kids) {
      const c = this.childIndex(node, i);
      if (c < 0) { node.items.push(i); return; }
      node = node.kids[c]; depth++;
    }
    node.items.push(i);
    if (node.items.length > this.cap && depth < this.maxDepth) this.split(node, depth);
  }

  private split(node: QNode, depth: number) {
    const mx = (node.x0 + node.x1) / 2, my = (node.y0 + node.y1) / 2;
    node.kids = [
      new QNode(node.x0, node.y0, mx, my), new QNode(mx, node.y0, node.x1, my),
      new QNode(node.x0, my, mx, node.y1), new QNode(mx, my, node.x1, node.y1),
    ];
    const old = node.items;
    node.items = [];
    for (const i of old) {
      const c = this.childIndex(node, i);
      if (c < 0) node.items.push(i);
      else {
        const kid = node.kids[c];
        kid.items.push(i);
        if (kid.items.length > this.cap && depth + 1 < this.maxDepth) this.split(kid, depth + 1);
      }
    }
  }

  query(r: Rect, cb: (i: number, inside: boolean) => void) {
    this.visited = 0;
    this.walk(this.root, r, false, cb);
  }

  private walk(n: QNode, r: Rect, inside: boolean, cb: (i: number, inside: boolean) => void) {
    this.visited++;
    if (!inside) {
      if (n.x1 < r.xmin || n.x0 > r.xmax || n.y1 < r.ymin || n.y0 > r.ymax) return;
      inside = n.x0 >= r.xmin && n.x1 <= r.xmax && n.y0 >= r.ymin && n.y1 <= r.ymax;
    }
    for (const i of n.items) cb(i, inside);
    if (n.kids) for (const k of n.kids) this.walk(k, r, inside, cb);
  }
}
