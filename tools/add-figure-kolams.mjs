// Adds figure kolams: dots set out in the outline of a thing (a lamp, a pot, a fish …, see FIGURES
// in kolam-engine.js), the sikku line drawn through them. Each figure gets two mirrored kolams, a
// half-turn one where the outline allows it, a free one, and one drawn from square bands, so the
// same outline shows several ways to fill it. Every one is a single line.
// Figures already in the library keep their kolams and numbers; only new ones are added.
// Run from brand-site:  node ../tools/add-figure-kolams.mjs
import fs from "fs";
import { createGrid, generate, countLoops, FIGURES } from "../brand-site/js/kolam-engine.js";
import { fromMotif } from "../brand-site/js/kolam-motifs.js";
import { measure } from "../brand-site/js/difficulty.js";

const all = JSON.parse(fs.readFileSync("data/library.json", "utf8"));
const have = new Set(all.map((k) => k.shape).filter(Boolean));
let id = Math.max(...all.map((k) => k.id));
const added = [];
const hex = (state) => BigInt("0b1" + Array.from(state).join("")).toString(16);

for (const name of Object.keys(FIGURES)) {
  const shape = "figure-" + name;
  if (have.has(shape)) continue;
  const g = createGrid(0, 0, { shape });
  const made = new Set();
  const keep = (state, sym, p) => {
    const h = hex(state);
    if (made.has(h) || countLoops(g, state) !== 1) return false;
    made.add(h);
    const k = { n: g.w, w: g.w, h: g.h, shape, sym, g: h, id: ++id };
    if (p) k.p = p;
    const m = measure(g, state);
    k.lv = m.lv; k.t = m.sec;
    added.push(k);
    return true;
  };
  const plan = [["d2", 2], ["c2", 1], ["none", 1]];
  for (const [want, n] of plan) {
    let got = 0;
    for (let seed = 1; seed <= 40 && got < n; seed++) {
      const r = generate({ grid: g, symmetry: want, seed, attempts: 30 });
      if (r.symmetry !== want) break; // the outline does not allow it
      if (keep(r.state, r.symmetry)) got++;
    }
  }
  for (let seed = 1; seed <= 20; seed++) {
    const r = fromMotif(g, { motif: "bands-square", k: 2, symmetry: "d2", seed, noise: 0.05 });
    if (r.count === 1 && keep(r.state, r.symmetry, "bands-square")) break;
  }
}
fs.writeFileSync("data/library.json", JSON.stringify([...all, ...added]));
const by = (f) => Object.entries(added.reduce((m, k) => ((m[f(k)] = (m[f(k)] || 0) + 1), m), {})).map((e) => e.join(": ")).join(", ");
console.log(added.length, "added.", "figure", by((k) => k.shape.slice(7)), "| sym", by((k) => k.sym), "| level", by((k) => k.lv));
