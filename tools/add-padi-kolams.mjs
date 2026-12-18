// The padi kolams in the library: bands of parallel lines in a square, opening into petals or
// loops (see brand-site/js/kolam-padi.js). Their numbers stay: entries already in the padi set
// take the plan's designs in order, and only designs beyond them get new numbers. Running it
// again changes nothing.
//   node tools/add-padi-kolams.mjs
import fs from "node:fs";
import { padiModel, padiLength } from "../brand-site/js/kolam-padi.js";

const file = new URL("../brand-site/data/library.json", import.meta.url);
const lib = JSON.parse(fs.readFileSync(file, "utf8"));

// [style, lines in a band, petal size, tips (1 curls, 2 lotus buds), centre (1 lattice, 2 star, 3 lotus)]
const plan = [
  ["side", 3, 1, 0, 0], ["side", 4, 2, 1, 2], ["side", 5, 3, 0, 3], ["side", 6, 2, 2, 1], ["side", 7, 3, 1, 3], ["side", 5, 1, 2, 2], ["side", 4, 3, 2, 3],
  ["corner", 3, 2, 0, 0], ["corner", 4, 1, 1, 3], ["corner", 5, 2, 2, 1], ["corner", 6, 3, 1, 2], ["corner", 7, 2, 0, 3], ["corner", 5, 3, 2, 3],
  ["star", 3, 1, 0, 0], ["star", 4, 2, 1, 3], ["star", 5, 2, 2, 3], ["star", 6, 1, 1, 1], ["star", 7, 2, 2, 2], ["star", 5, 3, 1, 3], ["star", 4, 1, 2, 2],
  ["diamond", 3, 2, 0, 0], ["diamond", 4, 2, 1, 3], ["diamond", 5, 1, 2, 1], ["diamond", 6, 2, 2, 3], ["diamond", 7, 3, 0, 2], ["diamond", 5, 3, 1, 3],
  ["chain", 3, 1, 0, 0], ["chain", 4, 2, 1, 2], ["chain", 5, 2, 2, 1], ["chain", 6, 3, 0, 3], ["chain", 7, 1, 2, 3], ["chain", 5, 1, 1, 2], ["chain", 4, 3, 2, 1], ["chain", 6, 2, 1, 3],
  ["steps", 3, 1, 0, 0], ["steps", 4, 2, 2, 3], ["steps", 5, 2, 1, 2], ["steps", 6, 2, 0, 1], ["steps", 4, 1, 1, 3], ["steps", 7, 3, 2, 3], ["steps", 5, 3, 2, 2], ["steps", 3, 2, 1, 1],
  ["tiers", 3, 1, 0, 0], ["tiers", 4, 2, 1, 3], ["tiers", 5, 2, 2, 2], ["tiers", 6, 3, 1, 3], ["tiers", 7, 3, 2, 3], ["tiers", 5, 1, 0, 1], ["tiers", 4, 3, 2, 2], ["tiers", 6, 2, 2, 3],
];
const STYLE_LEVEL = { steps: 1, side: 1, corner: 1, chain: 2, star: 2, tiers: 2, diamond: 3 };

const entry = ([style, L, p, orn, c], id) => {
  const shape = `padi-${style}-${L}-${p}-${orn}-${c}`, m = padiModel(shape);
  const across = Math.round(m.grid.W / 2);
  const lv = Math.min(5, STYLE_LEVEL[style] + (L >= 5) + (L >= 7) + (c >= 2 ? 1 : 0));
  return { n: across, w: across, h: across, shape, sym: "c4", g: "1", id, set: "padi", lv, t: Math.round(padiLength(m) * 0.8), loops: m.count };
};

const mine = lib.filter((k) => k.set === "padi").sort((a, b) => a.id - b.id);
let next = Math.max(...lib.map((k) => k.id)) + 1, changed = 0, added = 0;
plan.forEach((d, i) => {
  if (i < mine.length) {
    const k = mine[i], e = entry(d, k.id);
    if (JSON.stringify({ ...k }) !== JSON.stringify({ ...k, ...e })) { Object.assign(k, e); changed++; }
  } else { lib.push(entry(d, next++)); added++; }
});
fs.writeFileSync(file, JSON.stringify(lib));
console.log(`padi kolams: ${changed} redrawn, ${added} added, ${plan.length} in all.`);
