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
