// Stores each library kolam's level (lv, 1 to 5) and drawing time in seconds (t) in data/library.json.
// Run from brand-site after adding kolams:  node ../tools/add-levels.mjs
import fs from "fs";
import { createGrid } from "../brand-site/js/kolam-engine.js";
import { measure } from "../brand-site/js/difficulty.js";
const lib = JSON.parse(fs.readFileSync("data/library.json", "utf8"));
for (const k of lib) {
  const g = createGrid(k.w ?? k.n, k.h ?? k.n, { shape: k.shape });
  const { lv, sec } = measure(g, Uint8Array.from(BigInt("0x" + k.g).toString(2).slice(1), (c) => +c));
  k.lv = lv; k.t = sec;
}
fs.writeFileSync("data/library.json", JSON.stringify(lib));
console.log("levels:", [1, 2, 3, 4, 5].map((l) => `${l}: ${lib.filter((k) => k.lv === l).length}`).join(", "));
const sec = lib.map((k) => k.t);
console.log("time: under a minute", sec.filter((s) => s < 60).length, "| 1 to 3 min", sec.filter((s) => s >= 60 && s < 180).length, "| longer", sec.filter((s) => s >= 180).length);
