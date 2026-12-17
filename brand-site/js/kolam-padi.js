/**
 * Padi kolam: "padi" is a step. Not a sikku kolam: no line weaves round dots. A padi kolam is
 * drawn in bands, several lines side by side (three to seven here). Four bands make a square and
 * cross at its corners, so the corners become a small lattice. From the square the bands open
 * into petals, concentric arcs bulging out from each side (or each corner, or both), or loop out
 * and back as a U. Small curls and dots finish the edge; some have a lattice in the middle.
 *
 * Shape names: padi-BASE-L-P-O.
 *   BASE  side (four petals), corner (petals at the corners), star (eight petals),
 *         diamond (a square and a diamond of bands, petals on the diamond), chain (bands looped
 *         out and back).
 *   L     lines in a band, 3 to 7.
 *   P     petal size, 1 to 3.
 *   O     ornament: 0 none, 1 curls at the petal tips, 2 a lattice in the middle, 3 both.
 */

const G = 0.5; // between the lines of a band
const CELL = 2; // two dots apart in a sikku grid: drawing time is counted in these

export const PADI = {
  side: { name: "Four petals" },
  corner: { name: "Corner petals" },
  star: { name: "Eight petals" },
  diamond: { name: "Square and diamond" },
  chain: { name: "Looped bands" },
};

export const isPadi = (shape) => /^padi-(side|corner|star|diamond|chain)-[3-7]-[1-3]-[0-3]$/.test(shape || "");
export const padiOf = (shape) => {
  const [, base, L, p, orn] = /^padi-([a-z]+)-(\d)-(\d)-(\d)$/.exec(shape);
  return { base, L: +L, p: +p, orn: +orn, motif: base, lines: +L };
};

export function padiModel(shape) {
  const { base, L, p, orn } = padiOf(shape);
  const hw = ((L - 1) * G) / 2; // half a band's width
  const offs = Array.from({ length: L }, (_, i) => (i - (L - 1) / 2) * G);
  const R0 = 0.6 + 0.5 * p, Rout = R0 + (L - 1) * G; // a petal's inner and outer arc
  const s = Rout + hw + G * 1.5 + (orn & 2 ? 1.2 : 0); // the square, centre to the middle of a band
  const paths = [], dots = [];
  const P = (x, y) => [x, y];
  const line = (a, b) => paths.push({ pts: [a, b], closed: false });
  const arcPts = (cx, cy, r, a0, a1) => {
    const n = Math.max(6, Math.ceil(Math.abs(a1 - a0) / (Math.PI / 30)));
    return Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return P(cx + r * Math.cos(a), cy + r * Math.sin(a)); });
  };
  const H = Math.PI / 2;
  // Outward directions of the four sides and the four corners.
  const SIDES = [-H, 0, H, Math.PI], CORNERS = [-H / 2, H / 2, (3 * H) / 2, -(3 * H) / 2];
  const apexes = [];

  // The square: four bands, crossing at the corners. Where petals sit on the corners the bands
  // stop short under them; elsewhere they run on past, as drawn on the floor.
  const e = base === "corner" || base === "star" ? hw + G * 0.6 : hw + G * 2;
  for (const o of offs) {
    line(P(-s - e, -s + o), P(s + e, -s + o));
    line(P(-s - e, s + o), P(s + e, s + o));
    line(P(-s + o, -s - e), P(-s + o, s + e));
    line(P(s + o, -s - e), P(s + o, s + e));
  }

  // A petal: L concentric half circles on a centre, bulging along angle phi.
  const petal = (cx, cy, phi, r0) => {
    for (let i = 0; i < L; i++) paths.push({ pts: arcPts(cx, cy, r0 + i * G, phi - H, phi + H), closed: false });
    apexes.push([cx + Math.cos(phi) * (r0 + (L - 1) * G), cy + Math.sin(phi) * (r0 + (L - 1) * G), phi]);
  };
  // A loop: each line leaves the band straight, turns a half circle and comes back.
  const loop = (cx, cy, phi, r0, h) => {
    const ux = Math.cos(phi), uy = Math.sin(phi), tx = -uy, ty = ux;
    for (let i = 0; i < L; i++) {
      const r = r0 + i * G, ox = cx + ux * h, oy = cy + uy * h;
      paths.push({ pts: [P(cx + tx * r, cy + ty * r), ...arcPts(ox, oy, r, phi + H, phi - H), P(cx - tx * r, cy - ty * r)], closed: false });
    }
    apexes.push([cx + ux * (h + r0 + (L - 1) * G), cy + uy * (h + r0 + (L - 1) * G), phi]);
  };
  const edge = s + hw; // the outside of the square's bands

  if (base === "side" || base === "star") for (const phi of SIDES) petal(Math.cos(phi) * edge, Math.sin(phi) * edge, phi, R0);
  if (base === "corner" || base === "star") {
    const r0 = base === "star" ? 0.6 + 0.5 * Math.max(1, p - 1) : R0;
    // Rooted in the lattice where two bands cross, so the petal grows out of the corner.
    for (const phi of CORNERS) petal(Math.sign(Math.cos(phi)) * s, Math.sign(Math.sin(phi)) * s, phi, r0 + hw * Math.SQRT2);
  }
  if (base === "chain") for (const phi of SIDES) loop(Math.cos(phi) * edge, Math.sin(phi) * edge, phi, R0, s * 0.55);
  if (base === "diamond") {
    // A diamond of bands round the square, its points on the axes, a petal on each point.
    const D = edge * 1.55;
    for (const o of offs) {
      const d = D + o * Math.SQRT2;
      paths.push({ pts: [P(0, -d), P(d, 0), P(0, d), P(-d, 0)], closed: true });
    }
    const tip = D + hw * Math.SQRT2;
    for (const phi of SIDES) petal(Math.cos(phi) * tip, Math.sin(phi) * tip, phi, Math.max(0.6, R0 - 0.5));
  }

  // Ornaments. Curls: a small spiral beyond each petal's tip, and a dot beyond it.
  if (orn & 1) for (const [x, y, phi] of apexes) {
    const c = [x + Math.cos(phi) * 0.95, y + Math.sin(phi) * 0.95], pts = [];
    for (let i = 0; i <= 48; i++) {
      const t = (i / 48) * 3 * Math.PI, r = 0.85 * (1 - t / (3.6 * Math.PI)), a = phi + Math.PI + t;
      pts.push(P(c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)));
    }
    paths.push({ pts, closed: false });
    dots.push(P(x + Math.cos(phi) * 2.4, y + Math.sin(phi) * 2.4));
  }
  // A lattice in the middle: lines each way, crossing.
  if (orn & 2) {
    const a = s - hw - G * 1.2, k = L >= 5 ? 5 : 3;
    for (let j = 0; j < k; j++) {
      const v = -a + ((2 * a) * (j + 0.5)) / k;
      line(P(-a, v), P(a, v));
      line(P(v, -a), P(v, a));
    }
  } else dots.push(P(0, 0));
  // Dots between the petals, on the diagonals or the axes.
  const between = base === "corner" || base === "star" || base === "diamond" ? (base === "star" ? [] : SIDES) : CORNERS;
  const far = base === "diamond" ? edge * 1.55 * 0.62 + 2 : edge + G * 2.4;
  for (const phi of between) dots.push(P(Math.cos(phi) * far * (base === "side" || base === "chain" ? Math.SQRT2 : 1), Math.sin(phi) * far * (base === "side" || base === "chain" ? Math.SQRT2 : 1)));

  // Centre it in a square box with a margin.
  let m = 0;
  for (const { pts } of paths) for (const [x, y] of pts) m = Math.max(m, Math.abs(x), Math.abs(y));
  for (const [x, y] of dots) m = Math.max(m, Math.abs(x), Math.abs(y));
  const M = m + 1.5, W = 2 * M;
  const loops = paths.map(({ pts, closed }) => {
    const points = pts.map(([x, y]) => [M + x, M + y]);
    return { points, closed, d: "M" + points.map((q) => q.map((v) => +v.toFixed(3)).join(",")).join("L") + (closed ? "Z" : ""), segments: points.length };
  });
  const grid = { w: 0, h: 0, W, H: W, shape, dots: dots.map(([x, y]) => [M + x, M + y]), internal: [], edges: [], free: true, tilt: false, radial: true, padi: true };
  return { grid, state: new Uint8Array(0), loops, count: loops.length, symmetry: "none", orbits: [], orbitOf: [] };
}

/** Total length of the lines, in cells: drawing time follows it. */
export function padiLength(model) {
  let s = 0;
  for (const l of model.loops) {
    const Q = l.points, n = l.closed ? Q.length : Q.length - 1;
    for (let i = 0; i < n; i++) { const a = Q[i], b = Q[(i + 1) % Q.length]; s += Math.hypot(b[0] - a[0], b[1] - a[1]); }
  }
  return s / CELL;
}
