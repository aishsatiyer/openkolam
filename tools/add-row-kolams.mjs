// Adds kolams on dots set out in rows, the way kolam books write them: 2-3-2, 3-3-2, 3-1-2 …
// Both kinds of dots: straight (rows-…, every dot over the one below) and staggered
// (idukku-…, every dot over a gap of the next row). Layouts of 2 to 4 rows, 1 to 5 dots a row,
// 3 to 12 dots in all. A layout and its upside-down copy count once; rectangles and squares are
// left out (the library has them already), and so are layouts where some dot has no neighbour,
// since no single line can go round them. Each layout gets its most symmetric one-line kolam.
// Layouts already in the library keep their kolam and number; only new layouts are added.
// Run from brand-site:  node ../tools/add-row-kolams.mjs
import fs from "fs";
import { createGrid, generate, countLoops } from "../brand-site/js/kolam-engine.js";
import { difficulty } from "../brand-site/js/difficulty.js";

const all = JSON.parse(fs.readFileSync("data/library.json", "utf8"));
const isRow = (k) => /^(rows|idukku)-/.test(k.shape || "");
const lib = all.filter((k) => !isRow(k)), kept = all.filter(isRow), have = new Set(kept.map((k) => k.shape));
let id = Math.max(...all.map((k) => k.id));

const connected = (g) => {
  const at = new Map(g.dots.map((d, i) => [d + "", i])), up = g.dots.map((_, i) => i);
  const find = (i) => (up[i] === i ? i : (up[i] = find(up[i])));
  for (const e of g.internal) {
    const [a, b] = e.dir === "v" ? [[e.x - 1, e.y], [e.x + 1, e.y]] : [[e.x, e.y - 1], [e.x, e.y + 1]];
    up[find(at.get(a + ""))] = find(at.get(b + ""));
  }
  return new Set(g.dots.map((_, i) => find(i))).size === 1;
};

const patterns = [];
const grow = (a) => {
  if (a.length >= 2) patterns.push(a.slice());
  if (a.length === 4) return;
  for (let n = 1; n <= 5; n++) { a.push(n); grow(a); a.pop(); }
};
grow([]);

const added = [];
const ORDER = { c4: 0, d2: 1, c2: 2, none: 3 };
for (const kind of ["rows", "idukku"]) {
  for (const p of patterns) {
    const total = p.reduce((s, n) => s + n, 0), name = p.join("-");
    if (total < 3 || total > 12 || [...p].reverse().join("-") < name) continue;
    const shape = `${kind}-${name}`;
    if (have.has(shape)) continue;
    const g = createGrid(0, 0, { shape });
    if (g.dots.length === g.w * g.h || !connected(g)) continue;
    let best = null;
    for (const sym of ["c4", "d2", "c2", "none"]) {
      for (let seed = 1; seed <= 40 && !(best && best.rank <= ORDER[sym]); seed++) {
        const r = generate({ grid: g, symmetry: sym, seed, attempts: 30 });
        if (r.count !== 1 || countLoops(g, r.state) !== 1) continue;
        const rank = ORDER[r.symmetry];
        if (!best || rank < best.rank) best = { rank, sym: r.symmetry, state: r.state };
        break;
      }
    }
    if (!best) { console.log("no single line on", shape); continue; }
    const k = { n: g.dots.length, w: g.w, h: g.h, shape, sym: best.sym, g: BigInt("0b1" + Array.from(best.state).join("")).toString(16), id: ++id };
    k.lv = difficulty(g, best.state, best.sym);
    added.push(k);
  }
}
const rowsAll = [...kept, ...added].sort((a, b) => (a.shape[0] === b.shape[0] ? 0 : a.shape[0] === "r" ? -1 : 1) || a.n - b.n || a.shape.localeCompare(b.shape));
fs.writeFileSync("data/library.json", JSON.stringify([...lib, ...rowsAll]));
const by = (f) => Object.entries(added.reduce((m, k) => ((m[f(k)] = (m[f(k)] || 0) + 1), m), {})).map((e) => e.join(": ")).join(", ");
console.log(added.length, "added.", "kind", by((k) => k.shape.split("-")[0]), "| sym", by((k) => k.sym), "| level", by((k) => k.lv));
