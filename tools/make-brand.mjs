// Static brand files + the kolam library.   node tools/make-brand.mjs
import fs from "node:fs";
import { wordmarkSVG } from "../landing/js/wordmark.js";
import { generate, createGrid, countLoops } from "../landing/js/kolam-engine.js";

// ---- Wordmarks --------------------------------------------------------------
fs.writeFileSync("landing/assets/wordmark.svg", wordmarkSVG({ color: "#1f1814" }));
fs.writeFileSync("landing/assets/wordmark-stacked.svg", wordmarkSVG({ layout: "stack", color: "#1f1814" }));
fs.writeFileSync("landing/assets/wordmark-light.svg", wordmarkSVG({ color: "#f4ede1" }));

// ---- Library: unique single-line kolams across sizes and symmetries ----------
// Stored as gap bits (hex) so the page can draw them without re-generating.
// Two kolams that are rotations or reflections of each other count once, and
// each is labelled with the symmetry it actually has (not the lock that made it).
const ORDER = ["c4", "d2", "c2", "none"];
const geom = new Map();
function geometry(n) {
  if (geom.has(n)) return geom.get(n);
  const grid = createGrid(n);
  const W = 2 * n;
  const ops = {
    r90: (x, y) => [W - y, x], r180: (x, y) => [W - x, W - y], r270: (x, y) => [y, W - x],
    mx: (x, y) => [W - x, y], my: (x, y) => [x, W - y], tr: (x, y) => [y, x], at: (x, y) => [W - y, W - x],
  };
  const perm = {};
  for (const [name, op] of Object.entries(ops)) perm[name] = grid.internal.map((e) => grid.keyIndex.get(op(e.x, e.y).join(",")));
  const g = { grid, perm };
  geom.set(n, g);
  return g;
}
const apply = (state, p) => { const out = new Uint8Array(state.length); p.forEach((j, i) => (out[j] = state[i])); return out; };
const same = (a, b) => a.every((v, i) => v === b[i]);
function canonical(n, state) {
  const { perm } = geometry(n);
  let best = [...state].join("");
  for (const p of Object.values(perm)) { const s = [...apply(state, p)].join(""); if (s < best) best = s; }
  return best;
}
function actualSymmetry(n, state) {
  const { perm } = geometry(n);
  if (same(apply(state, perm.r90), state)) return "c4";
  if (same(apply(state, perm.mx), state) && same(apply(state, perm.my), state)) return "d2";
  if (same(apply(state, perm.r180), state)) return "c2";
  return "none";
}

const seen = new Set();
const lib = [];
function add(n, state, seed, d) {
  const key = `${n}:${canonical(n, state)}`;
  if (seen.has(key)) return false;
  seen.add(key);
  lib.push({ n, sym: actualSymmetry(n, state), seed, d, m: state.reduce((a, b) => a + b, 0), g: BigInt("0b1" + state.join("")).toString(16) });
  return true;
}

// 3x3: every single-line kolam there is (12 gaps, 4096 possibilities).
{
  const { grid } = geometry(3);
  for (let mask = 0; mask < 1 << grid.internal.length; mask++) {
    const s = Uint8Array.from(grid.internal, (_, i) => (mask >> i) & 1);
    if (countLoops(grid, s) === 1) add(3, s, 0, 0);
  }
}
// Bigger grids: sample with each symmetry lock until each kind has PER.
const PER = 10;
for (const n of [4, 5, 6, 7, 8, 9]) {
  for (const sym of n % 2 ? ["c4", "d2", "c2", "none"] : ["none"]) {
    let got = 0;
    for (let seed = 1; seed < 900 && got < PER; seed++) {
      const density = 0.2 + ((seed * 37) % 55) / 100; // sparse sikku to dense curls
      const k = generate({ w: n, seed, symmetry: sym, density });
      if (k.count !== 1 || actualSymmetry(n, k.state) !== sym) continue;
      if (add(n, k.state, seed, +density.toFixed(2))) got++;
    }
  }
}
lib.sort((a, b) => a.n - b.n || ORDER.indexOf(a.sym) - ORDER.indexOf(b.sym));
lib.forEach((k, i) => (k.id = i + 1));
fs.mkdirSync("landing/data", { recursive: true });
fs.writeFileSync("landing/data/library.json", JSON.stringify(lib));
const by = {};
for (const k of lib) by[`${k.n}×${k.n} ${k.sym}`] = (by[`${k.n}×${k.n} ${k.sym}`] || 0) + 1;
console.log(by);
console.log("library:", lib.length, "kolams,", fs.statSync("landing/data/library.json").size, "bytes");
