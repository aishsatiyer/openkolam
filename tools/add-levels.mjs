// Stores each library kolam's difficulty level (lv, 1 to 5) in data/library.json.
// Run from brand-site after adding kolams:  node ../tools/add-levels.mjs
import fs from "fs";
import { createGrid } from "../brand-site/js/kolam-engine.js";
import { difficulty } from "../brand-site/js/difficulty.js";
const lib = JSON.parse(fs.readFileSync("data/library.json", "utf8"));
for (const k of lib) {
  const g = createGrid(k.w ?? k.n, k.h ?? k.n, { shape: k.shape });
  k.lv = difficulty(g, Uint8Array.from(BigInt("0x" + k.g).toString(2).slice(1), (c) => +c), k.sym);
}
fs.writeFileSync("data/library.json", JSON.stringify(lib));
console.log("levels:", [1, 2, 3, 4, 5].map((l) => `${l}: ${lib.filter((k) => k.lv === l).length}`).join(", "));
