// Adds the first kolams (every one-line kolam on 1 to 6 dots, up to symmetry) to the library.
// Run once from brand-site:  node ../tools/add-first-kolams.mjs   (it prepends to data/library.json)
import fs from "fs";
import { createGrid, countLoops } from "../brand-site/js/kolam-engine.js";
const lib = JSON.parse(fs.readFileSync("data/library.json", "utf8"));
const out = [];
let id = Math.max(...lib.map((k) => k.id));
for (const [w, h] of [[1, 1], [2, 1], [3, 1], [2, 2], [4, 1], [3, 2]]) {
  const g = createGrid(w, h), E = g.internal.length, W = g.W, H = g.H;
  const idx = (f) => g.internal.map((e) => g.keyIndex.get(f(e.x, e.y).join(",")));
  const ops = { mx: idx((x, y) => [W - x, y]), my: idx((x, y) => [x, H - y]), r2: idx((x, y) => [W - x, H - y]) };
  if (w === h) { ops.r90 = idx((x, y) => [W - y, x]); ops.tr = idx((x, y) => [y, x]); ops.at = idx((x, y) => [W - y, W - x]); ops.r270 = idx((x, y) => [y, W - x]); }
  const apply = (s, p) => { const t = new Array(E); p.forEach((j, i) => { t[j] = s[i]; }); return t; };
  const same = (a, b) => a.every((v, i) => v === b[i]);
  const seen = new Set();
  for (let m = 0; m < 2 ** E; m++) {
    const s = Array.from({ length: E }, (_, i) => (m >> i) & 1);
    if (countLoops(g, Uint8Array.from(s)) !== 1) continue;
    const key = (t) => t.join("");
    const images = [s, ...Object.values(ops).map((p) => apply(s, p))].map(key);
    const canon = images.sort()[0];
    if (seen.has(canon)) continue;
    seen.add(canon);
    const inv = (k) => ops[k] && same(apply(s, ops[k]), s);
    const sym = inv("r90") ? "c4" : ["mx", "my", "tr", "at"].some(inv) ? "d2" : inv("r2") ? "c2" : "none";
    out.push({ n: Math.max(w, h), w, h, sym, g: BigInt("0b1" + s.join("")).toString(16), id: ++id, easy: 1 });
  }
}
console.log(out.length, "first kolams added");
fs.writeFileSync("data/library.json", JSON.stringify([...out, ...lib]));
