/**
 * Padi kolam: "padi" is a step. Not a sikku kolam: no line weaves round dots. A padi kolam is
 * straight lines drawn two or three side by side, round a shape built in steps: a stepped
 * diamond, a cross, a square with its corners stepped in.
 *
 * Here a design is a set of square cells (a predicate on whole x, y round a centre). Its
 * outline is traced edge by edge, so every corner is a right angle, and each line of the
 * kolam is that outline moved out or in by the same distance. Lines nest; none cross.
 *
 * Shape names: padi-MOTIF-N-A-L, N the size in cells from the centre, A a second size the
 * motif uses (arm width, notch), L the number of parallel lines (2 or 3).
 */

const CELL = 2; // one cell is as wide as two dots apart in a sikku grid
const GAP = 0.5; // between parallel lines

const ax = Math.abs;
export const PADI = {
  diamond: { name: "Stepped diamond", cells: (n) => (x, y) => ax(x) + ax(y) <= n },
  cross: { name: "Cross", cells: (n, a) => (x, y) => Math.max(ax(x), ax(y)) <= n && (ax(x) <= a || ax(y) <= a) },
  notched: { name: "Stepped square", cells: (n, a) => (x, y) => Math.max(ax(x), ax(y)) <= n && !(ax(x) > n - a && ax(y) > n - a) },
  star: { name: "Eight-point star", cells: (n, a) => (x, y) => Math.max(ax(x), ax(y)) <= a || ax(x) + ax(y) <= n },
  ring: { name: "Diamond ring", cells: (n, a) => (x, y) => ax(x) + ax(y) <= n && ax(x) + ax(y) > n - a },
  frame: { name: "Square frame", cells: (n, a) => (x, y) => Math.max(ax(x), ax(y)) <= n && Math.max(ax(x), ax(y)) > n - a },
  steps: { name: "Stepped cross", cells: (n, a) => (x, y) => ax(x) + ax(y) <= n && Math.min(ax(x), ax(y)) <= a },
  framed: { name: "Framed diamond", cells: (n) => (x, y) => Math.max(ax(x), ax(y)) === n || ax(x) + ax(y) <= n - 3 },
  framedcross: { name: "Framed cross", cells: (n, a) => (x, y) => Math.max(ax(x), ax(y)) === n || (Math.max(ax(x), ax(y)) <= n - 3 && (ax(x) <= a || ax(y) <= a)) },
  gate: { name: "Gateway", cells: (n, a) => (x, y) => (Math.max(ax(x), ax(y)) <= n && Math.max(ax(x), ax(y)) > n - 1) || ax(x) + ax(y) <= a },
};

export const isPadi = (shape) => /^padi-[a-z]+-\d+-\d+-[23]$/.test(shape || "");
export const padiOf = (shape) => { const [, motif, n, a, l] = /^padi-([a-z]+)-(\d+)-(\d+)-([23])$/.exec(shape); return { motif, n: +n, a: +a, lines: +l }; };

/** The outlines of a set of cells, each a closed list of corners with the cells on its left.
 *  Throws if two cells meet only at a corner: the outline would cross itself there. */
export function outlines(inside, R) {
  const next = new Map(), key = (x, y) => x + "," + y;
  const add = (x1, y1, x2, y2) => {
    const k = key(x1, y1);
    if (next.has(k)) throw new Error("cells meet at a corner only, at " + k);
    next.set(k, [x2, y2]);
  };
  // Corners on a doubled grid, so they are whole numbers: cell (x, y) runs from 2x-1 to 2x+1.
  for (let x = -R; x <= R; x++) for (let y = -R; y <= R; y++) {
    if (!inside(x, y)) continue;
    const l = 2 * x - 1, r = 2 * x + 1, b = 2 * y - 1, t = 2 * y + 1;
    if (!inside(x, y - 1)) add(l, b, r, b);
    if (!inside(x + 1, y)) add(r, b, r, t);
    if (!inside(x, y + 1)) add(r, t, l, t);
    if (!inside(x - 1, y)) add(l, t, l, b);
  }
  const loops = [];
  while (next.size) {
    const [k0] = next.keys();
    const pts = [];
    let k = k0;
    do {
      const [x, y] = k.split(",").map(Number);
      pts.push([x, y]);
      const to = next.get(k);
      next.delete(k);
      k = key(to[0], to[1]);
    } while (k !== k0);
    // Keep only the corners: drop points where the line runs straight on.
    const n = pts.length;
    loops.push(pts.filter((p, i) => { const a = pts[(i + n - 1) % n], c = pts[(i + 1) % n]; return (p[0] - a[0]) * (c[1] - p[1]) - (p[1] - a[1]) * (c[0] - p[0]) !== 0; }));
  }
  return loops;
}

/** One outline moved outward by d (inward when d is negative). Every corner is square, so each
 *  corner moves by d along both of its edges' outward normals. */
function offset(P, d) {
  const n = P.length, unit = (a, b) => { const dx = Math.sign(b[0] - a[0]), dy = Math.sign(b[1] - a[1]); return [dx, dy]; };
  return P.map((p, i) => {
    const [ax1, ay1] = unit(P[(i + n - 1) % n], p), [ax2, ay2] = unit(p, P[(i + 1) % n]);
    // Cells on the left, so outward is to the right: (dy, -dx).
    return [p[0] + d * (ay1 + ay2), p[1] + d * (-ax1 - ax2)];
  });
}

export function padiModel(shape) {
  const { motif, n, a, lines } = padiOf(shape);
  const inside = PADI[motif].cells(n, a), R = n + 1;
  const base = outlines(inside, R);
  // Lines centred on the cell outline: 2 lines at -¼ and +¼ of a gap pair, 3 at -1, 0, +1 gaps.
  const offs = Array.from({ length: lines }, (_, i) => (i - (lines - 1) / 2) * GAP);
  const half = CELL / 2, M = R * CELL + 1.5; // doubled corners are in half cells; M centres it
  const at = ([x, y]) => [M + x * half, M - y * half];
  const loops = [];
  for (const P of base) for (const d of offs) {
    const points = offset(P.map(([x, y]) => [x * half, y * half]), d).map(([x, y]) => [M + x, M - y]);
    loops.push({ points, d: "M" + points.map((p) => p.map((v) => +v.toFixed(3)).join(",")).join("L") + "Z", segments: points.length });
  }
  // Guide dots, one a cell, kept hidden: decoration still finds the kolam's extent from them.
  const dots = [];
  for (let x = -R; x <= R; x++) for (let y = -R; y <= R; y++) if (inside(x, y)) dots.push(at([2 * x, 2 * y]));
  const W = 2 * M, H = 2 * M;
  const grid = { w: 0, h: 0, W, H, shape, dots, internal: [], edges: [], free: true, tilt: false, radial: true, padi: true, hideDots: true };
  return { grid, state: new Uint8Array(0), loops, count: loops.length, symmetry: "none", orbits: [], orbitOf: [] };
}

/** Total length of the lines, in cells: drawing time follows it. */
export function padiLength(model) {
  let s = 0;
  for (const l of model.loops) { const P = l.points; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += Math.hypot(b[0] - a[0], b[1] - a[1]); } }
  return s / CELL;
}
