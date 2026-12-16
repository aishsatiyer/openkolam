// Adds more first kolams to the library:
//   - on 1 to 4 dots, every kolam up to symmetry, also those drawn as two or more loops
//     (the way most people's first kolams are: rings round the dots, joined bit by bit);
//   - on 5 dots in a row and on 4 × 2, every one-line kolam up to symmetry.
// Kolams already in the library are skipped. The first kolams are kept together at the front,
// smallest first and one-line before loops. Run from brand-site:  node ../tools/add-small-kolams.mjs
// then node ../tools/add-levels.mjs
import fs from "fs";
import { createGrid, countLoops } from "../brand-site/js/kolam-engine.js";
const lib = JSON.parse(fs.readFileSync("data/library.json", "utf8"));
let id = Math.max(...lib.map((k) => k.id));
const bits = (k) => BigInt("0x" + k.g).toString(2).slice(1);
const added = [];
for (const [w, h, anyLoops] of [[1, 1, 1], [2, 1, 1], [3, 1, 1], [2, 2, 1], [4, 1, 1], [5, 1, 0], [4, 2, 0]]) {
  const g = createGrid(w, h), E = g.internal.length, W = g.W, H = g.H;
  const idx = (f) => g.internal.map((e) => g.keyIndex.get(f(e.x, e.y).join(",")));
  const ops = { mx: idx((x, y) => [W - x, y]), my: idx((x, y) => [x, H - y]), r2: idx((x, y) => [W - x, H - y]) };
  if (w === h) { ops.r90 = idx((x, y) => [W - y, x]); ops.tr = idx((x, y) => [y, x]); ops.at = idx((x, y) => [W - y, W - x]); ops.r270 = idx((x, y) => [y, W - x]); }
  const apply = (s, p) => { const t = new Array(E); p.forEach((j, i) => { t[j] = s[i]; }); return t; };
  const same = (a, b) => a.every((v, i) => v === b[i]);
  const canonOf = (s) => [s, ...Object.values(ops).map((p) => apply(s, p))].map((t) => t.join("")).sort()[0];
  const seen = new Set(lib.filter((k) => !k.shape && (k.w ?? k.n) === w && (k.h ?? k.n) === h).map((k) => canonOf([...bits(k)].map(Number))));
  for (let m = 0; m < 2 ** E; m++) {
    const s = Array.from({ length: E }, (_, i) => (m >> i) & 1);
    const loops = countLoops(g, Uint8Array.from(s));
    if (!anyLoops && loops !== 1) continue;
    const canon = canonOf(s);
    if (seen.has(canon)) continue;
    seen.add(canon);
    const inv = (k) => ops[k] && same(apply(s, ops[k]), s);
    const sym = inv("r90") ? "c4" : ["mx", "my", "tr", "at"].some(inv) ? "d2" : inv("r2") ? "c2" : "none";
    const k = { n: Math.max(w, h), w, h, sym, g: BigInt("0b1" + s.join("")).toString(16), id: ++id, easy: 1 };
    if (loops > 1) k.loops = loops;
    added.push(k);
  }
}
const easy = [...lib.filter((k) => k.easy), ...added].sort((a, b) => a.w * a.h - b.w * b.h || (a.loops ?? 1) - (b.loops ?? 1) || a.id - b.id);
fs.writeFileSync("data/library.json", JSON.stringify([...easy, ...lib.filter((k) => !k.easy)]));
console.log(added.length, "added:", added.map((k) => `${k.w}x${k.h}${k.loops ? "·" + k.loops + " loops" : ""}`).join(", "));
