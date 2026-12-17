// Adds the padi kolams to the library: each design once, in two or three parallel lines.
// A design already in the library is left alone, so this can run again safely.
//   node tools/add-padi-kolams.mjs
import fs from "node:fs";
import { padiModel, padiLength } from "../brand-site/js/kolam-padi.js";

const file = new URL("../brand-site/data/library.json", import.meta.url);
const lib = JSON.parse(fs.readFileSync(file, "utf8"));
const have = new Set(lib.map((k) => k.shape));
let id = Math.max(...lib.map((k) => k.id)) + 1;

// [motif, size from the centre in cells, second size, lines]
const plan = [
  ["diamond", 2, 0, 2], ["diamond", 3, 0, 3], ["diamond", 4, 0, 2], ["diamond", 5, 0, 3],
  ["cross", 2, 0, 2], ["cross", 3, 1, 3], ["cross", 4, 1, 2], ["cross", 5, 2, 3],
  ["notched", 3, 1, 2], ["notched", 4, 1, 3], ["notched", 4, 2, 2], ["notched", 5, 2, 3],
  ["star", 3, 1, 2], ["star", 4, 2, 3], ["star", 5, 3, 2], ["star", 6, 3, 3],
  ["ring", 4, 2, 2], ["ring", 5, 2, 3], ["ring", 6, 3, 2],
  ["frame", 3, 1, 3], ["frame", 4, 2, 2],
  ["steps", 4, 1, 3], ["steps", 5, 1, 2], ["steps", 6, 2, 3], ["steps", 5, 0, 2],
  ["gate", 4, 1, 2], ["gate", 5, 2, 3], ["gate", 6, 2, 2],
  ["framed", 5, 0, 2], ["framed", 6, 0, 3], ["framed", 7, 0, 2],
  ["framedcross", 5, 1, 2], ["framedcross", 6, 1, 3], ["framedcross", 7, 2, 2],
];

const added = [];
for (const [motif, n, a, lines] of plan) {
  const shape = `padi-${motif}-${n}-${a}-${lines}`;
  if (have.has(shape)) continue;
  const m = padiModel(shape); // throws if the design's cells meet only at a corner
  const across = 2 * n + 1;
  // Straight lines are easy to draw but there are many of them: level by size, time by length.
  const lv = n <= 2 ? 1 : n <= 3 ? 2 : n <= 4 ? 3 : n <= 5 ? 4 : 5;
  const t = Math.round(padiLength(m) * 0.8);
  const k = { n: across, w: across, h: across, shape, sym: "c4", g: "1", id: id++, set: "padi", lv, t, loops: m.count };
  lib.push(k);
  added.push(k);
}
fs.writeFileSync(file, JSON.stringify(lib));
console.log(`${added.length} padi kolams added (${added.length ? added[0].id + "–" + added.at(-1).id : "none"}). Levels: ${[1, 2, 3, 4, 5].map((l) => l + ":" + added.filter((k) => k.lv === l).length).join(" ")}.`);
