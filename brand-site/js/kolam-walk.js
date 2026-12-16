// The line as a walk: what happens at every step, and how to cut it into strokes a hand can follow.
import { trace } from "./kolam-engine.js";

const STRAIGHT = Math.SQRT2;              // one straight step, in doubled coordinates
const QUARTER = (Math.PI * Math.SQRT2) / 4; // one quarter turn round a dot

/**
 * Walk every loop of a kolam.
 * Each loop gets its traced points P, and steps[j] (j = 0..k-1) describing the move from P[j] to P[j+1]:
 *   kind "x" straight through a crossing at `at` (visit 1 or 2, label in order first met),
 *   kind "m" or "b" a quarter turn round `dot`, sent back by a mirror or by the border.
 * `cum[j]` is the arc length (in renderer units) before step j.
 */
export function walk(grid, state) {
  const { loops } = trace(grid, state, { points: true });
  const labels = new Map(), seen = new Map();
  return loops.map((loop) => {
    const P = loop.points, k = P.length;
    const steps = [], cum = [0];
    for (let j = 0; j < k; j++) {
      const a = P[j], b = P[(j + 1) % k], c = P[(j + 2) % k];
      const turn = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
      if (Math.abs(turn) < 1e-9) {
        const key = b[0] + "," + b[1];
        if (!labels.has(key)) labels.set(key, labels.size + 1);
        const visit = (seen.get(key) || 0) + 1;
        seen.set(key, visit);
        steps.push({ kind: "x", at: b, label: labels.get(key), visit });
        cum.push(cum[j] + STRAIGHT);
      } else {
        const dot = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
        steps.push({ kind: grid.keyIndex.has(b[0] + "," + b[1]) ? "m" : "b", at: b, dot, dir: turn > 0 ? "right" : "left" });
        cum.push(cum[j] + QUARTER);
      }
    }
    return { P, k, steps, cum };
  });
}

/** Group a run of steps into moves: straight runs, and wraps round one dot. */
export function moves(steps, from, to) {
  const out = [];
  for (let j = from; j < to; j++) {
    const s = steps[j], last = out.at(-1);
    if (s.kind === "x") {
      if (last && last.kind === "x") { last.n++; if (s.visit === 2) last.over++; }
      else out.push({ kind: "x", n: 1, over: s.visit === 2 ? 1 : 0, from: j });
    } else if (last && last.kind === "t" && last.dot[0] === s.dot[0] && last.dot[1] === s.dot[1]) {
      last.q++;
      if (s.kind === "b") last.border++;
    } else out.push({ kind: "t", q: 1, dot: s.dot, dir: s.dir, border: s.kind === "b" ? 1 : 0, from: j });
  }
  return out;
}

/** Cut a loop of k steps into strokes of roughly `target` steps, each ending just after a turn is complete. */
export function strokes(steps, target) {
  const k = steps.length, cuts = [0];
  let start = 0;
  for (let j = 0; j < k - 1; j++) {
    const s = steps[j], n = steps[j + 1];
    const endsTurn = s.kind !== "x" && !(n.kind !== "x" && n.dot[0] === s.dot[0] && n.dot[1] === s.dot[1]);
    if (endsTurn && j + 1 - start >= target && k - (j + 1) >= target / 2) { cuts.push(j + 1); start = j + 1; }
  }
  cuts.push(k);
  return cuts.slice(0, -1).map((a, i) => [a, cuts[i + 1]]);
}

/**
 * The line in pieces: the hand lifts between strokes, and the strokes go region by region,
 * so a symmetric kolam is drawn a quarter or a half at a time (each the same shape again,
 * turned or mirrored) and any other kolam a band at a time, top to bottom.
 *   loops    from walk()
 *   tilted   true when the board shows the grid turned 45° (for "top to bottom")
 * The symmetry is read off the drawing itself: a quarter turn, else a mirror (on whichever
 * line it lies), else a half turn, else none.
 * Returns { strokes: [{ li, a, b, r }], regions, kind } where steps a..b of loop li are one
 * stroke (b may run past the end of the loop and wrap round), and r is its region.
 */
export function pieces(grid, loops, { tilted = false, target = 8 } = {}) {
  const cx = grid.W / 2, cy = grid.H / 2, K = loops.reduce((s, l) => s + l.k, 0);
  const mid = (l, j) => { const a = l.P[j], b = l.P[(j + 1) % l.k]; return [(a[0] + b[0]) / 2 - cx, (a[1] + b[1]) / 2 - cy]; };
  const angle = (x, y, n) => Math.floor((((Math.atan2(y, x) + Math.PI / n + 1e-3) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) / ((2 * Math.PI) / n));
  const side = (v) => (v < -1e-6 ? 0 : 1);
  // Every step of the line by its midpoint, to test which moves carry the drawing onto itself.
  const key = (x, y) => Math.round(x * 4) + "," + Math.round(y * 4);
  const all = new Set(loops.flatMap((l) => l.steps.map((_, j) => key(...mid(l, j)))));
  const keeps = (f) => loops.every((l) => l.steps.every((_, j) => all.has(key(...f(...mid(l, j))))));
  const MOVES = {
    turn: (x, y) => [-y, x], half: (x, y) => [-x, -y],
    mx: (x, y) => [-x, y], my: (x, y) => [x, -y], md: (x, y) => [y, x], ma: (x, y) => [-y, -x],
  };
  const SPLIT = { mx: (x) => side(x), my: (x, y) => side(y), md: (x, y) => side(x - y), ma: (x, y) => side(x + y) };
  const mirror = ["mx", "my", "md", "ma"].find((m) => keeps(MOVES[m]));
  let kind, regions, regionOf, move;
  if (keeps(MOVES.turn)) { kind = "turn"; regions = 4; regionOf = (x, y) => angle(x, y, 4); move = MOVES.turn; }
  else if (mirror) { kind = "mirror"; regions = 2; regionOf = SPLIT[mirror]; move = MOVES[mirror]; }
  else if (keeps(MOVES.half)) { kind = "half-turn"; regions = 2; regionOf = (x, y) => angle(x, y, 2); move = MOVES.half; }
  else {
    // No symmetry to lean on: bands across the board, as even as the line allows, top first.
    kind = "bands";
    regions = Math.max(2, Math.min(5, Math.round(K / (3 * target))));
    const ys = loops.flatMap((l) => l.steps.map((_, j) => { const [x, y] = mid(l, j); return tilted ? x + y : y; })).sort((a, b) => a - b);
    const cuts = Array.from({ length: regions - 1 }, (_, i) => ys[Math.floor(((i + 1) * ys.length) / regions)]);
    regionOf = (x, y) => { const v = tilted ? x + y : y; return cuts.filter((c) => v >= c - 1e-6).length; };
  }
  const out = [];
  loops.forEach((l, li) => {
    const r = l.steps.map((_, j) => regionOf(...mid(l, j)));
    // Runs of steps in one region, round the loop. Start where the region changes.
    const j0 = r.findIndex((v, j) => v !== r[(j - 1 + l.k) % l.k]);
    if (j0 < 0) { out.push(...cut(l, li, 0, l.k, r[0], target)); return; }
    let runs = [];
    for (let i = 0; i < l.k; i++) {
      const j = (j0 + i) % l.k, last = runs.at(-1);
      if (last && last.r === r[j]) last.n++; else runs.push({ a: j0 + i, n: 1, r: r[j] });
    }
    // A stroke of one or two steps is only the line clipping a corner of a region: give it to its neighbour.
    for (let pass = 0; pass < 4 && runs.length > 1; pass++) {
      runs.forEach((u, i) => {
        if (u.n >= 3) return;
        const p = runs[(i - 1 + runs.length) % runs.length], q = runs[(i + 1) % runs.length];
        u.r = (p.n >= q.n ? p : q).r;
      });
      const merged = [];
      for (const u of runs) { const last = merged.at(-1); if (last && last.r === u.r) last.n += u.n; else merged.push({ ...u }); }
      if (merged.length > 1 && merged[0].r === merged.at(-1).r) { merged.at(-1).n += merged[0].n; merged.shift(); }
      runs = merged;
    }
    for (const u of runs) out.push(...cut(l, li, u.a, u.a + u.n, u.r, target));
  });
  // Region by region. The first region in the order the line meets its strokes; every other
  // region in the same order as the first, so each repeat is drawn the way the first one was.
  out.sort((x, y) => x.r - y.r || x.li - y.li || x.a - y.a);
  if (move) {
    const midOf = (st) => { const l = loops[st.li]; return mid(l, (st.a + ((st.b - st.a) >> 1)) % l.k); };
    const owner = new Map();
    for (const st of out) for (let j = st.a; j < st.b; j++) owner.set(st.li + ":" + key(...mid(loops[st.li], j % loops[st.li].k)), st);
    const at = (x, y) => loops.map((_, li) => owner.get(li + ":" + key(x, y))).find(Boolean);
    const first = out.filter((st) => st.r === 0);
    const rank = new Map(first.map((st, i) => [st, i]));
    for (let r = 1; r < regions; r++) first.forEach((st, i) => {
      // The image of the first region's i-th stroke, under the move applied r times (a mirror once).
      let p = midOf(st);
      for (let t = 0; t < (kind === "turn" ? r : 1); t++) p = move(...p);
      const img = at(...p);
      if (img && img.r === r && !rank.has(img)) rank.set(img, i);
    });
    out.sort((x, y) => x.r - y.r || (rank.get(x) ?? 99) - (rank.get(y) ?? 99) || x.a - y.a);
  }
  return { strokes: out, regions, kind };
}

/** Split steps a..b of a loop (wrapping) into strokes of about `target` steps, each ending after a complete turn. */
function cut(l, li, a, b, r, target) {
  if (b - a <= 2 * target) return [{ li, a, b, r }];
  const sub = Array.from({ length: b - a }, (_, i) => l.steps[(a + i) % l.k]);
  return strokes(sub, target).map(([x, y]) => ({ li, a: a + x, b: a + y, r }));
}
