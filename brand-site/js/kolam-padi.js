/**
 * Padi kolam. "Padi" is a step. Not a sikku kolam: no line weaves round dots. A padi kolam is
 * drawn in bands, several straight lines side by side (three to seven here), round a square or a
 * centre, in successive borders. Kaavi, a red-earth paste, fills the spaces between. It is
 * drawn on Fridays for Lakshmi, often round a lotus.
 *
 * The parts, as they are drawn on the floor:
 *   the square   four bands that cross at the corners into a small lattice, or one band that
 *                goes round in steps (the padi itself);
 *   petals       concentric arcs bulging out of the square, on the sides, the corners or both;
 *   loops        a band leaving the square, turning a half circle and coming back;
 *   the centre   a dot, a lattice of crossing lines, a star of two squares, or an eight-petal lotus;
 *   the tips     curls with a dot beyond, or lotus buds;
 *   kaavi        red earth inside the petals, the centre and the buds.
 *
 * Shape names: padi-BASE-L-P-O-C.
 *   BASE  side (four petals), corner (petals at the corners), star (eight petals), diamond (a
 *         square and a diamond of bands), chain (looped bands), steps (a band in steps, petals
 *         on its sides), tiers (steps inside steps, a petal on each side).
 *   L     lines in a band, 3 to 7.
 *   P     petal size, 1 to 3.
 *   O     the tips: 0 plain, 1 curls, 2 lotus buds.
 *   C     the centre: 0 a dot, 1 a lattice, 2 a star of two squares, 3 a lotus.
 */

const G = 0.5; // between the lines of a band
const CELL = 2; // two dots apart in a sikku grid: drawing time is counted in these

export const PADI = {
  side: { name: "Four petals" },
  corner: { name: "Corner petals" },
  star: { name: "Eight petals" },
  diamond: { name: "Square and diamond" },
  chain: { name: "Looped bands" },
  steps: { name: "Steps" },
  tiers: { name: "Steps in steps" },
};
const CENTRES = ["", "lattice", "star", "lotus"];

export const isPadi = (shape) => /^padi-(side|corner|star|diamond|chain|steps|tiers)-[3-7]-[1-3]-[0-2]-[0-3]$/.test(shape || "");
export const padiOf = (shape) => {
  const [, base, L, p, orn, c] = /^padi-([a-z]+)-(\d)-(\d)-(\d)-(\d)$/.exec(shape);
  return { base, L: +L, p: +p, orn: +orn, centre: +c, motif: base, lines: +L };
};
/** A few words for a card: the centre, when it has one worth naming. */
export const padiCentre = (shape) => CENTRES[padiOf(shape).centre];

const H = Math.PI / 2;
const SIDES = [-H, 0, H, Math.PI], CORNERS = [-H / 2, H / 2, (3 * H) / 2, -(3 * H) / 2];

/** A square with each corner cut in k steps of size st: the padi. Clockwise on screen. */
function stepped(a, k, st) {
  const q = [[a - k * st, -a]];
  for (let j = 1; j <= k; j++) q.push([a - (k - j + 1) * st, -a + j * st], [a - (k - j) * st, -a + j * st]);
  const out = [];
  for (let r = 0; r < 4; r++) for (const [x, y] of q) {
    let u = x, v = y;
    for (let i = 0; i < r; i++) [u, v] = [-v, u];
    out.push([u, v]);
  }
  return out.filter((p, i, A) => { const n = A[(i + 1) % A.length]; return Math.hypot(p[0] - n[0], p[1] - n[1]) > 1e-9; });
}
/** Move a polygon of right angles out by d (in by -d): each corner along both its edges' normals. */
function offset(P, d) {
  const n = P.length, nrm = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return [dy / l, -dx / l]; };
  return P.map((p, i) => {
    const a = nrm(P[(i - 1 + n) % n], p), b = nrm(p, P[(i + 1) % n]);
    return [p[0] + d * (a[0] + b[0]), p[1] + d * (a[1] + b[1])];
  });
}

export function padiModel(shape) {
  const { base, L, p, orn, centre } = padiOf(shape);
  const hw = ((L - 1) * G) / 2; // half a band's width
  const offs = Array.from({ length: L }, (_, i) => (i - (L - 1) / 2) * G);
  const R0 = 0.6 + 0.5 * p, Rout = R0 + (L - 1) * G; // a petal's inner and outer arc
  const paths = [], dots = [], kaavi = [];
  const P = (x, y) => [x, y];
  const line = (a, b) => paths.push({ pts: [a, b], closed: false });
  const ring = (pts) => paths.push({ pts, closed: true });
  const arcPts = (cx, cy, r, a0, a1) => {
    const n = Math.max(6, Math.ceil(Math.abs(a1 - a0) / (Math.PI / 30)));
    return Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return P(cx + r * Math.cos(a), cy + r * Math.sin(a)); });
  };
  const apexes = [];
  const stepBase = base === "steps" || base === "tiers";
  const st = 2 * hw + G * 1.6, k = 2; // a step must be wider than the band, or its inner lines fold

  // The centre needs room: a lotus or a star more than a lattice, a lattice more than a dot.
  const room = [0.4, 1.4, 1.9, 2.3][centre] + (centre ? hw * 0.3 : 0);
  let s = Rout + hw + G * 1.5 + room; // the square, centre to the middle of a band
  if (stepBase) s = Math.max(s, k * st + Rout + hw + G); // a petal fits on the straight middle of a side
  let inner; // half the clear space inside the square, for the centre

  if (stepBase) {
    const sq = stepped(s, k, st);
    for (const o of offs) ring(offset(sq, o));
    inner = s - hw - G * 1.2;
    if (base === "tiers") {
      // A second band in steps inside the first, and the centre inside that.
      const s2 = s - 2 * hw - G * 2.2 - st * 0.5, st2 = Math.max(2 * hw + G * 1.2, st * 0.6);
      if (s2 - 2 * st2 > hw + 0.8) {
        const sq2 = stepped(s2, 1, st2);
        for (const o of offs) ring(offset(sq2, o));
        inner = s2 - st2 - hw - G * 1.2;
      }
    } else inner = s - k * st - hw - G * 0.6;
  } else {
    // Four bands, crossing at the corners. Under corner petals they stop short.
    const e = base === "corner" || base === "star" ? hw + G * 0.6 : hw + G * 2;
    for (const o of offs) {
      line(P(-s - e, -s + o), P(s + e, -s + o));
      line(P(-s - e, s + o), P(s + e, s + o));
      line(P(-s + o, -s - e), P(-s + o, s + e));
      line(P(s + o, -s - e), P(s + o, s + e));
    }
    inner = s - hw - G * 1.2;
  }

  // A petal: L concentric half circles on a centre, bulging along angle phi, kaavi inside.
  const petal = (cx, cy, phi, r0) => {
    for (let i = 0; i < L; i++) paths.push({ pts: arcPts(cx, cy, r0 + i * G, phi - H, phi + H), closed: false });
    if (r0 > G * 1.2) kaavi.push(arcPts(cx, cy, r0 - G * 0.6, phi - H, phi + H));
    apexes.push([cx + Math.cos(phi) * (r0 + (L - 1) * G), cy + Math.sin(phi) * (r0 + (L - 1) * G), phi]);
  };
  // A loop: each line leaves the band straight, turns a half circle and comes back.
  const loop = (cx, cy, phi, r0, h) => {
    const ux = Math.cos(phi), uy = Math.sin(phi), tx = -uy, ty = ux, ox = cx + ux * h, oy = cy + uy * h;
    for (let i = 0; i < L; i++) {
      const r = r0 + i * G;
      paths.push({ pts: [P(cx + tx * r, cy + ty * r), ...arcPts(ox, oy, r, phi + H, phi - H), P(cx - tx * r, cy - ty * r)], closed: false });
    }
    const r = r0 - G * 0.6;
    if (r > 0.3) kaavi.push([P(cx + tx * r, cy + ty * r), ...arcPts(ox, oy, r, phi + H, phi - H), P(cx - tx * r, cy - ty * r)]);
    apexes.push([ox + ux * (r0 + (L - 1) * G), oy + uy * (r0 + (L - 1) * G), phi]);
  };
  const edge = s + hw; // the outside of the square's bands

  if (base === "side" || base === "star" || stepBase) for (const phi of SIDES) petal(Math.cos(phi) * edge, Math.sin(phi) * edge, phi, R0);
  if (base === "corner" || base === "star") {
    const r0 = (base === "star" ? 0.6 + 0.5 * Math.max(1, p - 1) : R0) + hw * Math.SQRT2;
    // Rooted in the lattice where two bands cross, so the petal grows out of the corner.
    for (const phi of CORNERS) petal(Math.sign(Math.cos(phi)) * s, Math.sign(Math.sin(phi)) * s, phi, r0);
  }
  if (base === "chain") for (const phi of SIDES) loop(Math.cos(phi) * edge, Math.sin(phi) * edge, phi, R0, s * 0.55);
  if (base === "diamond") {
    // A diamond of bands round the square, its points on the axes, a petal on each point.
    const D = edge * 1.55;
    for (const o of offs) { const d = D + o * Math.SQRT2; ring([P(0, -d), P(d, 0), P(0, d), P(-d, 0)]); }
    const tip = D + hw * Math.SQRT2;
    for (const phi of SIDES) petal(Math.cos(phi) * tip, Math.sin(phi) * tip, phi, Math.max(0.6, R0 - 0.5));
  }
  if (base === "steps") for (const phi of CORNERS) {
    // A dot in each stepped corner, where the band turns away.
    const c = edge - (k * st) / 2 + G;
    dots.push(P(Math.sign(Math.cos(phi)) * c, Math.sign(Math.sin(phi)) * c));
  }

  // The tips. Curls: a small spiral beyond each tip, a dot beyond it. Buds: a closed lotus bud.
  for (const [x, y, phi] of apexes) {
    const ux = Math.cos(phi), uy = Math.sin(phi), tx = -uy, ty = ux;
    if (orn === 1) {
      const c = [x + ux * 0.95, y + uy * 0.95], pts = [];
      for (let i = 0; i <= 48; i++) {
        const t = (i / 48) * 3 * Math.PI, r = 0.85 * (1 - t / (3.6 * Math.PI)), a = phi + Math.PI + t;
        pts.push(P(c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)));
      }
      paths.push({ pts, closed: false });
      dots.push(P(x + ux * 2.4, y + uy * 2.4));
    } else if (orn === 2) {
      // A bud: two curves from a base to a point, and a smaller one inside, kaavi between.
      const bud = (len, wid, at) => {
        const pts = [];
        for (let i = 0; i <= 20; i++) { const t = i / 20, w = wid * Math.sin(Math.PI * Math.pow(t, 0.8)) * (1 - 0.25 * t); pts.push(P(x + ux * (at + len * t) + tx * w, y + uy * (at + len * t) + ty * w)); }
        for (let i = 19; i > 0; i--) { const t = i / 20, w = wid * Math.sin(Math.PI * Math.pow(t, 0.8)) * (1 - 0.25 * t); pts.push(P(x + ux * (at + len * t) - tx * w, y + uy * (at + len * t) - ty * w)); }
        return pts;
      };
      const outer = bud(2.2, 0.75, 0.35);
      ring(outer);
      ring(bud(1.3, 0.38, 0.75));
      kaavi.push(outer);
    }
  }

  // The centre.
  const rc = inner;
  if (centre === 0) dots.push(P(0, 0));
  else if (centre === 1) {
    const a = rc - G * 0.3, n = L >= 5 ? 5 : 3;
    for (let j = 0; j < n; j++) { const v = -a + (2 * a * (j + 0.5)) / n; line(P(-a, v), P(a, v)); line(P(v, -a), P(v, a)); }
  } else if (centre === 2) {
    // Two squares, one turned: an eight-point star, its points touching the clear space.
    const r = rc * 0.98, q = r / Math.SQRT2;
    const sqA = [P(-q, -q), P(q, -q), P(q, q), P(-q, q)], sqB = [P(0, -r), P(r, 0), P(0, r), P(-r, 0)];
    ring(sqA); ring(sqB);
    kaavi.push(sqA, sqB);
    ring(arcPts(0, 0, r * 0.28, 0, 2 * Math.PI).slice(0, -1));
  } else {
    // A lotus: eight pointed petals round a small ring.
    const r1 = rc * 0.22, r2 = rc * 0.98;
    ring(arcPts(0, 0, r1, 0, 2 * Math.PI).slice(0, -1));
    for (let j = 0; j < 8; j++) {
      const phi = (j * Math.PI) / 4 - H, ux = Math.cos(phi), uy = Math.sin(phi), tx = -uy, ty = ux, pts = [];
      const len = j % 2 ? (r2 - r1) * 0.72 : r2 - r1, wid = len * 0.3;
      for (let i = 0; i <= 16; i++) { const t = i / 16, w = wid * Math.sin(Math.PI * t) * (1 - 0.3 * t); pts.push(P(ux * (r1 + len * t) + tx * w, uy * (r1 + len * t) + ty * w)); }
      for (let i = 15; i > 0; i--) { const t = i / 16, w = wid * Math.sin(Math.PI * t) * (1 - 0.3 * t); pts.push(P(ux * (r1 + len * t) - tx * w, uy * (r1 + len * t) - ty * w)); }
      ring(pts);
      kaavi.push(pts);
    }
  }
  // Dots between the petals.
  if (!stepBase) {
    const between = base === "corner" || base === "diamond" ? SIDES : base === "star" ? [] : CORNERS;
    const far = base === "diamond" ? edge * 1.55 * 0.62 + 2 : (edge + G * 2.4) * (base === "side" || base === "chain" ? Math.SQRT2 : 1);
    for (const phi of between) dots.push(P(Math.cos(phi) * far, Math.sin(phi) * far));
  }

  // Centre it in a square box with a margin.
  let m = 0;
  for (const { pts } of paths) for (const [x, y] of pts) m = Math.max(m, Math.abs(x), Math.abs(y));
  for (const [x, y] of dots) m = Math.max(m, Math.abs(x), Math.abs(y));
  const M = m + 1.5, W = 2 * M, at = (q) => q.map(([x, y]) => [M + x, M + y]);
  const loops = paths.map(({ pts, closed }) => {
    const points = at(pts);
    return { points, closed, d: "M" + points.map((q) => q.map((v) => +v.toFixed(3)).join(",")).join("L") + (closed ? "Z" : ""), segments: points.length };
  });
  const grid = {
    w: 0, h: 0, W, H: W, shape, dots: at(dots), internal: [], edges: [], free: true, tilt: false, radial: true, padi: true,
    kaavi: kaavi.map((q) => "M" + at(q).map((v) => v.map((n) => +n.toFixed(3)).join(",")).join("L") + "Z"),
  };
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
