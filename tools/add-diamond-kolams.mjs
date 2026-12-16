// Adds the diamond kolams (rows 1·3·1, 1·3·5·3·1 and the four-fold 1·3·5·7·5·3·1) to the library.
// Run once from brand-site, after add-first-kolams:  node ../tools/add-diamond-kolams.mjs
import fs from "fs";
import { createGrid, countLoops } from "../brand-site/js/kolam-engine.js";
const lib = JSON.parse(fs.readFileSync("data/library.json", "utf8"));
let id = Math.max(...lib.map((k) => k.id));
const out = [];
for (const r of [1, 2, 3]) {
  const n = 2 * r + 1, g = createGrid(n, n, { shape: "diamond" }), E = g.internal.length, W = g.W;
  const idx = (f) => g.internal.map((e) => g.keyIndex.get(f(e.x, e.y).join(",")));
  const ops = { r90: idx((x, y) => [W - y, x]), r2: idx((x, y) => [W - x, W - y]), r270: idx((x, y) => [y, W - x]), mx: idx((x, y) => [W - x, y]), my: idx((x, y) => [x, W - y]), tr: idx((x, y) => [y, x]), at: idx((x, y) => [W - y, W - x]) };
  const apply = (s, p) => { const t = new Array(E); p.forEach((j, i) => { t[j] = s[i]; }); return t; };
  const inv = (s, k) => apply(s, ops[k]).every((v, i) => v === s[i]);
  const seen = new Set(); const found = [];
  const consider = (s) => {
    if (countLoops(g, Uint8Array.from(s)) !== 1) return;
    const canon = [s, ...Object.values(ops).map((p) => apply(s, p))].map((t) => t.join("")).sort()[0];
    if (seen.has(canon)) return; seen.add(canon);
    const sym = inv(s, "r90") ? "c4" : ["mx", "my", "tr", "at"].some((k) => inv(s, k)) ? "d2" : inv(s, "r2") ? "c2" : "none";
    found.push({ s, sym });
  };
  if (E <= 20) for (let m = 0; m < 2 ** E; m++) consider(Array.from({ length: E }, (_, i) => (m >> i) & 1));
  else {
    // The large diamond: every kolam with four-fold turning symmetry (one choice per orbit of gaps).
    const orbit = new Int32Array(E).fill(-1); const orbits = [];
    for (let i = 0; i < E; i++) if (orbit[i] < 0) { const o = [...new Set([i, ops.r90[i], ops.r2[i], ops.r270[i]])]; o.forEach((j) => (orbit[j] = orbits.length)); orbits.push(o); }
    for (let m = 0; m < 2 ** orbits.length; m++) consider(Array.from({ length: E }, (_, i) => (m >> orbit[i]) & 1));
  }
  // Order: symmetric first, then by number of mirrors (fewer is simpler to draw).
  const rank = { c4: 0, d2: 1, c2: 2, none: 3 };
  found.sort((a, b) => rank[a.sym] - rank[b.sym] || a.s.reduce((x, y) => x + y, 0) - b.s.reduce((x, y) => x + y, 0));
  for (const f of found) out.push({ n, w: n, h: n, shape: "diamond", sym: f.sym, g: BigInt("0b1" + f.s.join("")).toString(16), id: ++id });
  console.log(`r=${r}: ${found.length} kolams`, JSON.stringify(found.reduce((a, f) => (a[f.sym] = (a[f.sym] || 0) + 1, a), {})));
}
fs.writeFileSync("data/library.json", JSON.stringify([...lib, ...out]));
console.log("total", lib.length + out.length);
