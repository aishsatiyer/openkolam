// Quick sanity checks for the landing-page engine: node tools/check-engine.mjs
import {
  createGrid, emptyState, countLoops, generate, gcd, computeOrbits,
} from "../landing/js/kolam-engine.js";

let fail = 0;
const ok = (cond, msg) => { if (!cond) { fail++; console.log("FAIL", msg); } };

// 1. Plain grid (all gaps cross) has gcd(w, h) loops.
for (let w = 1; w <= 9; w++) for (let h = 1; h <= 9; h++) {
  const g = createGrid(w, h);
  const n = countLoops(g, emptyState(g));
  ok(n === gcd(w, h), `plain ${w}x${h}: ${n} loops, expected ${gcd(w, h)}`);
}

// 2. All mirrors: every dot gets its own little loop.
for (let n = 1; n <= 6; n++) {
  const g = createGrid(n);
  ok(countLoops(g, emptyState(g).fill(1)) === n * n, `all-mirror ${n}x${n}`);
}

// 3. Generator reaches one line, and the state respects the symmetry.
const tally = {};
for (const sym of ["none", "c2", "d2", "c4", "d4"]) for (let n = 3; n <= 9; n++) {
  let single = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const k = generate({ w: n, seed, symmetry: sym });
    if (k.count === 1) single++;
    for (const o of k.orbits) ok(o.every((i) => k.state[i] === k.state[o[0]]), `${sym} asym`);
    const again = generate({ w: n, seed, symmetry: sym });
    ok(again.state.join() === k.state.join(), `seed not reproducible ${sym} ${n}`);
  }
  tally[`${sym} ${n}x${n}`] = `${single}/20`;
}
console.table(tally);
console.log(fail ? `${fail} failures` : "all checks passed");
process.exit(fail ? 1 : 0);
