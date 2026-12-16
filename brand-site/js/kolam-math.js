// Exact analysis of a kolam on a w × h pulli grid (mirror-curve model).
// Every number here is computed from the state; identities are checked, not assumed.
import { trace, gcd, countLoops, emptyState, computeOrbits, keepsGrid } from "./kolam-engine.js";

// The symmetries of the grid, as maps on doubled coordinates.
export function gridOps(grid) {
  const { W, H } = grid;
  const all = [
    ["e", "identity", (x, y) => [x, y]],
    ["r", "rotate 90°", (x, y) => [W - y, x]],
    ["r²", "rotate 180°", (x, y) => [W - x, H - y]],
    ["r³", "rotate 270°", (x, y) => [y, W - x]],
    ["s_v", "reflect in the vertical axis", (x, y) => [W - x, y]],
    ["s_h", "reflect in the horizontal axis", (x, y) => [x, H - y]],
    ["s_d", "reflect in the main diagonal", (x, y) => [y, x]],
    ["s_a", "reflect in the anti-diagonal", (x, y) => [W - y, W - x]],
  ];
  const ops = grid.w === grid.h ? all : [all[0], all[2], all[4], all[5]];
  return grid.rows ? ops.filter(([, , op]) => keepsGrid(grid, op)) : ops;
}

export function transform(grid, state, op) {
  const out = new Uint8Array(state.length);
  for (const e of grid.internal) {
    const [x, y] = op(e.x, e.y);
    out[grid.keyIndex.get(x + "," + y)] = state[e.index];
  }
  return out;
}

const bits = (s) => Array.from(s).join("");
const hexOf = (b) => BigInt("0b1" + b).toString(16);
function fnv(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).toUpperCase().padStart(8, "0");
}

function groupName(keys, square) {
  const k = keys.join(" ");
  const table = {
    "e r r² r³ s_v s_h s_d s_a": ["D₄", "dihedral of order 8: every turn and every flip"],
    "e r r² r³": ["C₄", "cyclic of order 4: quarter turns only"],
    "e r² s_v s_h": ["D₂", "Klein four-group: both axis mirrors and the half turn"],
    "e r² s_d s_a": ["D₂′", "Klein four-group on the diagonals"],
    "e r²": ["C₂", "cyclic of order 2: the half turn"],
    "e s_v": ["D₁", "one mirror, vertical axis"],
    "e s_h": ["D₁", "one mirror, horizontal axis"],
    "e s_d": ["D₁", "one mirror, main diagonal"],
    "e s_a": ["D₁", "one mirror, anti-diagonal"],
    "e": ["C₁", "trivial: no symmetry beyond the identity"],
  };
  return table[k] || ["?", k];
}

/** Everything about one state. sym = the symmetry it was built under (for the state space). */
export function analyse(grid, state, sym = "none") {
  const { w, h } = grid;
  const E = grid.internal.length;
  const B = grid.edges.filter((e) => !e.internal).length;
  const n = grid.dots.length;
  const m = state.reduce((a, b) => a + b, 0);
  const c = E - m;
  const t = trace(grid, state, { points: true });
  const L = t.count;

  // Walk the curve: at each visited gap the strand either passes straight (a crossing)
  // or turns 90° round a dot (a mirror or the border).
  let S = 0, T = 0, rot = 0, curls = 0;
  const loops = t.loops.map((lp) => {
    const P = lp.points, k = P.length;
    let left = 0, right = 0, run = 0, runC = "", firstRun = -1, loopCurls = 0;
    const turns = [];
    for (let i = 0; i < k; i++) {
      const a = P[i], b = P[(i + 1) % k], q = P[(i + 2) % k];
      const cr = (b[0] - a[0]) * (q[1] - b[1]) - (b[1] - a[1]) * (q[0] - b[0]);
      if (Math.abs(cr) < 1e-9) { S++; turns.push(0); }
      else { T++; turns.push(cr > 0 ? 1 : -1); cr > 0 ? right++ : left++; }
    }
    // Curls: runs of ≥ 3 same-handed turns round one dot (the line wraps ≥ 270° round a pulli).
    const centre = (i) => { const a = P[i], q = P[(i + 2) % k]; return (a[0] + q[0]) / 2 + "," + (a[1] + q[1]) / 2; };
    let start = turns.findIndex((v, i) => v !== 0 && (turns[(i - 1 + k) % k] !== v || centre((i - 1 + k) % k) !== centre(i)));
    if (start < 0) start = 0;
    for (let j = 0; j <= k; j++) {
      const i = (start + j) % k, v = turns[i];
      const same = v !== 0 && run > 0 && runC === centre(i) + v;
      if (same && j < k) { run++; continue; }
      if (run >= 3) loopCurls++;
      run = v !== 0 ? 1 : 0;
      runC = v !== 0 ? centre(i) + v : "";
    }
    curls += loopCurls;
    rot += (right - left) / 4;
    return { segments: k, right, left, rotation: (right - left) / 4, curls: loopCurls };
  });

  // Length in units of the pulli spacing. A straight piece is √2/2, a quarter arc of
  // radius √2/4 round a dot is π√2/8 (doubled coordinates halved).
  const straightLen = Math.SQRT2 / 2, arcLen = (Math.PI * Math.SQRT2) / 8;
  const length = S * straightLen + T * arcLen;

  // Gauss word: label crossings in the order first met; planar curves pass Gauss's parity test.
  let gauss = null;
  if (L === 1) {
    const P = t.loops[0].points, k = P.length, label = new Map(), word = [];
    for (let i = 0; i < k; i++) {
      const a = P[i], b = P[(i + 1) % k], q = P[(i + 2) % k];
      const cr = (b[0] - a[0]) * (q[1] - b[1]) - (b[1] - a[1]) * (q[0] - b[0]);
      if (Math.abs(cr) > 1e-9) continue;
      const key = b[0] + "," + b[1];
      if (!label.has(key)) label.set(key, label.size + 1);
      word.push(label.get(key));
    }
    const pos = new Map();
    word.forEach((v, i) => (pos.get(v) || pos.set(v, []).get(v)).push(i));
    const parityOk = [...pos.values()].every(([p, q]) => (q - p - 1) % 2 === 0);
    gauss = { word, parityOk, labels: label.size };
  }

  // Why it is one line: replay the mirrors from the plain grid, always choosing the
  // flip (of a symmetry orbit) that leaves the fewest loops.
  const { orbits, symmetry } = computeOrbits(grid, sym);
  const want = orbits.filter((o) => state[o[0]]);
  const cur = emptyState(grid);
  const L0 = countLoops(grid, cur);
  const walk = [{ step: 0, loops: L0, size: 0, state: cur.slice() }];
  const left = [...want];
  while (left.length) {
    let best = 0, bestN = Infinity;
    left.forEach((o, i) => {
      for (const g of o) cur[g] ^= 1;
      const n = countLoops(grid, cur);
      for (const g of o) cur[g] ^= 1;
      if (n < bestN) { bestN = n; best = i; }
    });
    const [o] = left.splice(best, 1);
    for (const g of o) cur[g] ^= 1;
    walk.push({ step: walk.length, loops: bestN, size: o.length, state: cur.slice() });
  }

  // Symmetry: the stabiliser of the state inside the grid's symmetry group.
  const ops = gridOps(grid);
  const b0 = bits(state);
  const images = ops.map(([key, name, op]) => ({ key, name, bits: bits(transform(grid, state, op)) }));
  const stab = images.filter((im) => im.bits === b0).map((im) => im.key);
  const [gName, gDesc] = groupName(stab, w === h);
  const variants = new Set(images.map((im) => im.bits)).size;

  // Fingerprint: the least image under the group, so turned or flipped copies agree.
  const canonical = images.map((im) => im.bits).sort()[0];
  const canonHex = hexOf(canonical);
  const code = fnv(`${w}x${h}:${canonHex}`).replace(/(.{4})(.{4})/, "$1-$2");

  // The state as two binary matrices: horizontal gaps H ((h−1) × w), vertical gaps V (h × (w−1)).
  const Hm = [], Vm = [];
  for (let j = 1; j < h; j++) Hm.push(Array.from({ length: w }, (_, i) => state[grid.keyIndex.get(`${2 * i + 1},${2 * j}`)] ?? null));
  for (let j = 0; j < h; j++) Vm.push(Array.from({ length: w - 1 }, (_, i) => state[grid.keyIndex.get(`${2 * i + 2},${2 * j + 1}`)] ?? null));

  return {
    w, h, shape: grid.shape, dots: n, E, B, m, c, L, segs: 4 * n, ports: 8 * n,
    S, T, rot, curls, loops, length, straightLen, arcLen, gauss,
    L0, g: grid.shape ? L0 : gcd(w, h), walk, symmetry, orbitCount: orbits.length,
    ops: images.map((im) => ({ ...im, fixed: im.bits === b0 })), stab, gName, gDesc,
    order: ops.length, variants, canonical, canonHex, code, Hm, Vm, bits: b0,
    checks: {
      edges: E === 2 * w * h - w - h,
      visits: S === 2 * c && T === 2 * m + B,
      total: S + T === 4 * w * h,
      orbitStab: variants * stab.length === ops.length,
    },
  };
}
