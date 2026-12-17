// Adds sikku kolams on dots cut to an outline: circles, hexagons, crosses and rings (see
// shapeLayout in kolam-engine.js), and six-pointed stars on staggered dots (star-S, see rowLayout). Each outline gets one kolam for every symmetry it allows,
// with as few loops as that symmetry can manage: one line on solid outlines. On a ring the line
// cannot go round the hole and back as one line while it keeps a symmetry, so symmetric rings
// are two loops, and an island in the hole is always a loop of its own.
// Outlines already in the library keep their kolams and numbers; only new ones are added.
// Run from brand-site:  node ../tools/add-shape-kolams.mjs
import fs from "fs";
import { createGrid, generate, countLoops } from "../brand-site/js/kolam-engine.js";
import { measure } from "../brand-site/js/difficulty.js";

export const SHAPES = [
  "circle-7", "circle-9", "circle-11", "circle-13",
  "hex-3", "hex-4", "hex-5",
  "cross-3-9", "cross-3-11", "cross-5-11", "cross-5-13",
  "star-2", "star-3", "star-4",
  "ring-square-9-3", "ring-square-11-5", "ring-square-13-7-3",
  "ring-diamond-11-5", "ring-diamond-13-7-3", "ring-diamond-15-9-3",
  "ring-circle-11-5", "ring-circle-13-7-3",
];
const isShape = (k) => /^(circle|hex|cross|star|ring)-/.test(k.shape || "");

const all = JSON.parse(fs.readFileSync("data/library.json", "utf8"));
const have = new Set(all.filter(isShape).map((k) => k.shape));
let id = Math.max(...all.map((k) => k.id));
const added = [];
for (const shape of SHAPES) {
  if (have.has(shape)) continue;
  const g = createGrid(0, 0, { shape });
  const seen = new Set();
  for (const want of ["c4", "d2", "c2", "none"]) {
    let best = null;
    for (let seed = 1; seed <= 30; seed++) {
      const r = generate({ grid: g, symmetry: want, seed, attempts: 30 });
      if (seen.has(r.symmetry)) break; // the outline does not allow this symmetry: it fell back to one already made
      const count = countLoops(g, r.state);
      if (!best || count < best.count) best = { count, sym: r.symmetry, state: r.state };
      if (count === 1) break;
    }
    if (!best || seen.has(best.sym)) continue;
    seen.add(best.sym);
    const k = { n: g.w, w: g.w, h: g.h, shape, sym: best.sym, g: BigInt("0b1" + Array.from(best.state).join("")).toString(16), id: ++id };
    if (best.count > 1) k.loops = best.count;
    const m = measure(g, best.state);
    k.lv = m.lv; k.t = m.sec;
    added.push(k);
  }
}
fs.writeFileSync("data/library.json", JSON.stringify([...all, ...added]));
const by = (f) => Object.entries(added.reduce((m, k) => ((m[f(k)] = (m[f(k)] || 0) + 1), m), {})).map((e) => e.join(": ")).join(", ");
console.log(added.length, "added.", "outline", by((k) => k.shape.split("-")[0]), "| sym", by((k) => k.sym), "| loops", by((k) => k.loops || 1), "| level", by((k) => k.lv));
