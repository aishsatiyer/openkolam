// Hridaya kamalam: a kolam on dots laid along arms round a centre, not on a square grid.
// n arms, m dots on each. The line steps from arm to arm, always to the next arm, and from
// level a to level a + n (mod m, level 0 read as m): for m = 5, n = 8 the levels run 5 3 1 4 2.
// With gcd(m, n) = 1 one line visits every dot once and closes. With d = gcd(m, n) > 1 there are
// d lines, and they share the dots between them exactly when gcd(m/d, n) = 1.
// The construction is the one in Chakraborty and Manna, "Extending Hridaya Kolam to Even-Ordered
// Dot Patterns" (arXiv 2507.02874) and "… to Multiple Loops" (arXiv 2510.18907), after Siromoney.
// Pure JS, no DOM.

export const gcd = (a, b) => (b ? gcd(b, a % b) : a);

/** Can (m, n) be drawn, and in how many lines? 0 = not a full kolam (some dots left out). */
export function hridayaLines(m, n) {
  const d = gcd(m, n);
  if (m < 2 || n < 3) return 0;
  if (d > 1 && (n % m === 0 || gcd(m / d, n) !== 1)) return 0;
  return d;
}

// Dots are 2 apart, as on the square grid, so the line and dot sizes match the rest of the site.
const STEP = 2;

/** The loops as lists of [arm, level], in drawing order, each closed (the first not repeated). */
export function hridayaWalk(m, n) {
  const loops = [];
  for (let r = 0; r < gcd(m, n); r++) {
    const seen = new Set(), pts = [];
    for (let k = 0; ; k++) {
      const arm = k % n, lv = (k * n + r) % m || m, key = arm + "," + lv;
      if (seen.has(key)) break;
      seen.add(key);
      pts.push([arm, lv]);
    }
    loops.push(pts);
  }
  return loops;
}

// A smooth closed curve through the points: Catmull-Rom, as cubic Béziers.
function closedCurve(P) {
  const n = P.length, at = (i) => P[(i + n) % n];
  let d = `M${P[0][0].toFixed(3)} ${P[0][1].toFixed(3)}`;
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(3)} ${c1[1].toFixed(3)} ${c2[0].toFixed(3)} ${c2[1].toFixed(3)} ${p2[0].toFixed(3)} ${p2[1].toFixed(3)}`;
  }
  return d + "Z";
}

// The papers join the dots themselves; a kolam's line goes round each dot instead. At every dot
// the line passes on the outside of its bend, through three points on a small circle round the dot,
// so the dot sits inside the curl, as on the square grid. RING is that circle's radius.
const RING = 0.8;
function wrap(P) {
  const n = P.length, out = [];
  for (let i = 0; i < n; i++) {
    const [a, b, c] = [P[(i - 1 + n) % n], P[i], P[(i + 1) % n]];
    const u1 = norm([b[0] - a[0], b[1] - a[1]]), u2 = norm([c[0] - b[0], c[1] - b[1]]);
    // Away from the turn: the incoming direction minus the outgoing one. A straight pass has none,
    // so it keeps to the left of its way.
    let o = [u1[0] - u2[0], u1[1] - u2[1]];
    o = Math.hypot(...o) < 0.2 ? [-u1[1], u1[0]] : norm(o);
    for (const t of [-0.9, 0, 0.9]) {
      const q = [o[0] * Math.cos(t) - o[1] * Math.sin(t), o[0] * Math.sin(t) + o[1] * Math.cos(t)];
      out.push([b[0] + RING * q[0], b[1] + RING * q[1]]);
    }
    // On to the next dot in an arc bulging away from the centre, the traditional stroke.
    const mid = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2], away = norm([mid[0] - centre[0], mid[1] - centre[1]]);
    const len = Math.hypot(c[0] - b[0], c[1] - b[1]) * bulge;
    out.push([mid[0] + away[0] * len, mid[1] + away[1] * len]);
  }
  return out;
}
// Outward is the usual stroke; "-in" kolams bulge towards the centre, the other traditional one.
const BULGE = 0.16;
let bulge = BULGE;
let centre = [0, 0];
const norm = ([x, y]) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };

/**
 * A model the renderer can draw like any other: a grid with dots and a size, and its loops already
 * traced (each with its SVG path), so nothing here needs the square grid's gaps.
 */
export function hridayaModel(m, n, { inward = false } = {}) {
  bulge = inward ? -BULGE * 1.4 : BULGE;
  const R = STEP * (m + 1.5), W = 2 * R, H = 2 * R;
  // Arm 0 points straight up, so an 8-armed one stands on a point like a lotus.
  const xy = (arm, lv) => { const a = (2 * Math.PI * arm) / n - Math.PI / 2; const r = STEP * (lv + 0.5); return [R + r * Math.cos(a), R + r * Math.sin(a)]; };
  const walk = hridayaWalk(m, n);
  centre = [R, R];
  const dots = [];
  for (let arm = 0; arm < n; arm++) for (let lv = 1; lv <= m; lv++) dots.push(xy(arm, lv));
  const loops = walk.map((w) => { const points = wrap(w.map(([a, l]) => xy(a, l))); return { points, d: closedCurve(points), segments: w.length }; });
  const grid = { w: 0, h: 0, W, H, shape: `hridaya-${m}-${n}${inward ? "-in" : ""}`, dots, internal: [], edges: [], free: true, tilt: false, radial: true, m, n };
  return { grid, state: new Uint8Array(0), loops, count: loops.length, symmetry: "none", orbits: [], orbitOf: [] };
}

export const isRadial = (shape) => /^hridaya-\d+-\d+(-in)?$/.test(shape || "");
export const radialOf = (shape) => { const [, m, n, inw] = /^hridaya-(\d+)-(\d+)(-in)?$/.exec(shape); return { m: +m, n: +n, inward: !!inw }; };
