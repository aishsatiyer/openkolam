// Adds kolams drawn from patterns (see kolam-motifs.js): nets, bands, spokes, chains, boxes,
// weaves and petals, on squares, diamonds, circles, hexagons, stars, crosses and rings.
// For every outline, pattern and width it keeps up to two kolams, both still true to the pattern:
//   one line   the pattern joined into a single line (kept if at least 72% of it survives), and
//   loops      the pattern left whole, every band, chain or box its own loop (2 to 12 loops).
// Symmetries are tried in turn so the library gets a mix. Duplicates are skipped.
// Outline-pattern pairs already in the library are left as they are.
// Run from brand-site:  node ../tools/add-pattern-kolams.mjs
import fs from "fs";
import { createGrid } from "../brand-site/js/kolam-engine.js";
import { MOTIFS, fromMotif } from "../brand-site/js/kolam-motifs.js";
import { measure } from "../brand-site/js/difficulty.js";

const OUTLINES = [
  [7], [9], [11], ["diamond", 9], ["diamond", 11], ["diamond", 13],
  ["circle-9"], ["circle-11"], ["circle-13"], ["hex-4"], ["hex-5"], ["cross-5-13"],
  ["ring-circle-13-7-3"], ["ring-diamond-13-7-3"], ["ring-square-11-5"],
];
const SYMS = ["c4", "d2", "c2", "none"];
const all = JSON.parse(fs.readFileSync("data/library.json", "utf8"));
const where = (shape, n) => (shape === "diamond" ? "diamond" + n : shape || n);
const have = new Set(all.filter((k) => k.p).map((k) => `${where(k.shape, k.n)}|${k.p}`));
const seen = new Set(all.map((k) => `${where(k.shape, k.n)}|${k.g}`));
let id = Math.max(...all.map((k) => k.id)), turn = 0;
const added = [], t0 = Date.now();

for (const o of OUTLINES) {
  const [a, b] = o, shape = typeof a === "string" ? a : b ? a : undefined, n = typeof a === "number" ? a : b;
  const grid = createGrid(n || 0, n || 0, { shape });
  const key = where(shape, n);
  for (const motif of Object.keys(MOTIFS)) {
    if (have.has(`${key}|${motif}`)) continue;
    for (const k of motif === "net" || motif === "petals" ? [2] : [1, 2]) {
      let line = null, loops = null;
      for (let s = 0; s < SYMS.length; s++) {
        const sym = SYMS[(s + turn++) % SYMS.length];
        for (let seed = 1; seed <= 8; seed++) {
          const j = fromMotif(grid, { motif, k, symmetry: sym, seed });
          if (j.count === 1 && j.faith >= 0.72 && (!line || j.faith > line.faith)) line = j;
          const w = fromMotif(grid, { motif, k, symmetry: sym, seed, join: false });
          if (w.count >= 2 && w.count <= 12 && w.faith >= 0.88 && (!loops || w.count < loops.count)) loops = w;
          if (line && loops) break;
        }
        if (line && loops) break;
      }
      for (const r of [line, loops]) {
        if (!r) continue;
        const g = BigInt("0b1" + Array.from(r.state).join("")).toString(16);
        if (seen.has(`${key}|${g}`)) continue;
        seen.add(`${key}|${g}`);
        const e = { n: shape && shape !== "diamond" ? grid.w : n, w: grid.w, h: grid.h, sym: r.symmetry, g, id: ++id, p: motif };
        if (shape) e.shape = shape;
        if (r.count > 1) e.loops = r.count;
        const m = measure(grid, r.state);
        e.lv = m.lv; e.t = m.sec;
        added.push(e);
      }
    }
  }
  console.log(key, "done", ((Date.now() - t0) / 1000) | 0, "s,", added.length, "so far");
}
fs.writeFileSync("data/library.json", JSON.stringify([...all, ...added]));
const by = (f) => Object.entries(added.reduce((m, k) => ((m[f(k)] = (m[f(k)] || 0) + 1), m), {})).map((e) => e.join(": ")).join(", ");
console.log(added.length, "added. pattern", by((k) => k.p), "| one line", added.filter((k) => !k.loops).length, "| loops", added.filter((k) => k.loops).length, "| level", by((k) => k.lv));
