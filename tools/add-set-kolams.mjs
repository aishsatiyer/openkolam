// Adds kolams of a kind the library had too few of, each marked with a set the library groups by:
//   lines   two, three or four lines woven through each other: every line crosses another, so the
//           kolam cannot be lifted apart in pieces.
//   border  long narrow strips, one line, as drawn along a doorstep or round a big kolam.
//   classic hridaya kamalam: dots on arms round a centre (js/kolam-radial.js).
// Run from brand-site/: node ../tools/add-set-kolams.mjs
// Only adds; a set already in the library is left as it is. Odd squares with a centre dot
// rarely take four turning lines, so most four-line kolams are on even grids.
import fs from "node:fs";
import { createGrid, computeOrbits, flipOrbit, emptyState, countLoops, trace, mulberry32, generate } from "../brand-site/js/kolam-engine.js";
import { measure } from "../brand-site/js/difficulty.js";
import { hridayaLines } from "../brand-site/js/kolam-radial.js";

const all = JSON.parse(fs.readFileSync("data/library.json", "utf8"));
const haveSet = new Set(all.map((k) => k.set).filter(Boolean));
let id = Math.max(...all.map((k) => k.id));
const added = [];
const hex = (state) => BigInt("0b1" + Array.from(state).join("")).toString(16);
const made = new Set(all.map((k) => k.g + (k.shape || "") + (k.w ?? k.n) + "x" + (k.h ?? k.n)));

function keep(g, state, sym, set, loops) {
  const key = hex(state) + (g.shape || "") + g.w + "x" + g.h;
  if (made.has(key)) return false;
  made.add(key);
  const k = { n: g.w, w: g.w, h: g.h, sym, g: hex(state), id: ++id, set };
  if (g.shape) k.shape = g.shape;
  if (loops > 1) k.loops = loops;
  const m = measure(g, state);
  k.lv = m.lv; k.t = m.sec;
  added.push(k);
  return true;
}

// Every line crosses another line somewhere, and through those crossings all of them hang together.
function woven(g, state) {
  const { loopOf, loops } = trace(g, state, { points: false });
  const n = loops.length, up = Array.from({ length: n }, (_, i) => i);
  const find = (i) => (up[i] === i ? i : (up[i] = find(up[i])));
  for (const e of g.internal) {
    if (state[e.index]) continue;
    const a = loopOf[e.cross[0] >> 1], b = loopOf[e.cross[2] >> 1];
    if (a !== b) up[find(a)] = find(b);
  }
  const smallest = Math.min(...loops.map((l) => l.segments));
  return new Set(up.map(find)).size === 1 && smallest >= g.segCount / (n * 6);
}

// Like generate(), but joins loops only down to `target`, not to one.
function withLines(g, sym, target, seed) {
  const { orbits } = computeOrbits(g, sym), rand = mulberry32(seed);
  for (let a = 0; a < 80; a++) {
    const state = emptyState(g);
    orbits.forEach((o) => { if (rand() < 0.4) flipOrbit(state, o); });
    let count = countLoops(g, state);
    while (count !== target) {
      const better = [];
      for (const o of orbits) {
        flipOrbit(state, o);
        const c = countLoops(g, state);
        flipOrbit(state, o);
        if (Math.abs(c - target) < Math.abs(count - target)) better.push([o, c]);
      }
      if (!better.length) break;
      const [o, c] = better[Math.floor(rand() * better.length)];
      flipOrbit(state, o); count = c;
    }
    if (count === target && woven(g, state)) return state;
  }
  return null;
}

if (!haveSet.has("lines")) {
  const plan = [
    [5, 5, null, "c4", 4], [6, 6, null, "c4", 4], [7, 7, null, "c4", 4], [8, 8, null, "c4", 4], [9, 9, null, "c4", 4],
    [9, 9, "diamond", "c4", 4], [7, 7, "diamond", "c4", 4], [11, 11, "diamond", "c4", 4],
    [5, 5, null, "c2", 2], [6, 6, null, "c2", 2], [7, 7, null, "c2", 2], [8, 8, null, "c2", 2], [9, 9, null, "c2", 2], [9, 9, "diamond", "c2", 2],
    [5, 5, null, "d2", 2], [7, 7, null, "d2", 2], [9, 9, null, "d2", 2], [7, 7, "diamond", "d2", 2],
    [6, 6, null, "d2", 3], [7, 7, null, "d2", 3], [8, 8, null, "d2", 3], [9, 9, null, "d2", 3], [9, 9, "diamond", "d2", 3],
    [0, 0, "circle-9", "c4", 4], [0, 0, "circle-11", "c4", 4], [0, 0, "circle-9", "c2", 2], [0, 0, "hex-4", "c2", 2], [0, 0, "hex-5", "d2", 3],
    [4, 4, null, "c4", 4], [10, 10, null, "c4", 4], [4, 4, null, "c2", 2], [10, 10, null, "c2", 2],
    [6, 6, null, "c4", 2], [8, 8, null, "c4", 2], [6, 6, null, "c2", 4], [8, 8, null, "c2", 4],
    [5, 5, null, "d2", 3], [11, 11, null, "d2", 3], [6, 6, null, "d2", 2], [8, 8, null, "d2", 2], [8, 8, null, "d2", 4],
    [0, 0, "hex-4", "d2", 3], [0, 0, "hex-5", "c2", 2], [0, 0, "circle-10", "c4", 4], [0, 0, "circle-10", "c2", 2],
  ];
  for (const [w, h, shape, sym, lines] of plan) {
    const g = createGrid(w, h, { shape });
    let got = 0;
    for (let seed = 1; seed <= 40 && got < 1; seed++) {
      const s = withLines(g, sym, lines, seed);
      if (s && keep(g, s, sym, "lines", lines)) got++;
    }
  }
}

if (!haveSet.has("border")) {
  const plan = [];
  for (const h of [2, 3]) for (const w of [9, 11, 13, 15, 17, 19, 21, 25]) for (const sym of ["d2", "c2"]) plan.push([w, h, sym]);
  for (const [w, h, sym] of plan) {
    const g = createGrid(w, h);
    for (let seed = 1; seed <= 30; seed++) {
      const r = generate({ grid: g, symmetry: sym, seed, attempts: 40 });
      if (r.count === 1 && r.symmetry === sym && keep(g, r.state, sym, "border", 1)) break;
    }
  }
}

// Hridaya kamalam (js/kolam-radial.js): m dots on each of n arms. Eight arms is the traditional
// lotus; the rest show how the count of arms and dots decides the number of lines, gcd(m, n).
// Level follows the dots on an arm (the levels the line jumps between); time, a second a dot and
// most of a second a step, as for the grid kolams.
if (!haveSet.has("classic")) {
  // At most 5 dots an arm, so the kolam stays open; the inward style only on 2 or 3 dots and 5 arms or more.
  const plan = [[3, 8], [3, 8, 1], [5, 8], [2, 5], [2, 5, 1], [3, 5], [3, 5, 1], [4, 5], [2, 7], [2, 7, 1], [3, 7], [3, 7, 1], [4, 7], [3, 4], [3, 13], [5, 4], [2, 3], [2, 15], [4, 3], [5, 3], [5, 6], [5, 7], [2, 9], [2, 9, 1], [4, 9], [5, 9], [2, 11], [2, 11, 1], [3, 10], [3, 10, 1], [3, 11], [3, 11, 1], [2, 13]];
  for (const [m, n, inward] of plan) {
    const lines = hridayaLines(m, n);
    if (!lines) throw new Error(`hridaya ${m} ${n} leaves dots out`);
    const k = { n: m, w: 2 * m + 3, h: 2 * m + 3, shape: `hridaya-${m}-${n}${inward ? "-in" : ""}`, sym: "c4", g: "1", id: ++id, set: "classic" };
    if (lines > 1) k.loops = lines;
    k.lv = m <= 2 ? 1 : m <= 3 ? 2 : 3;
    k.t = Math.round(1.8 * m * n);
    added.push(k);
  }
}

fs.writeFileSync("data/library.json", JSON.stringify([...all, ...added]));
const by = (f) => Object.entries(added.reduce((m, k) => ((m[f(k)] = (m[f(k)] || 0) + 1), m), {})).map((e) => e.join(": ")).join(", ");
console.log(added.length, "added.", "set", by((k) => k.set), "| lines", by((k) => k.loops || 1), "| level", by((k) => k.lv));
