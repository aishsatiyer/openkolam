// Builds the OpenKolam logo from the engine: a single-line, four-fold sikku kolam,
// thin bronze line with solid dots on black, rotated into the classic diamond.
//
//   node tools/make-logo.mjs            -> landing/assets/logo.svg (+ options sheet)
import fs from "node:fs";
import { createGrid, computeOrbits, emptyState, trace, pathD, flipOrbit, generate } from "../landing/js/kolam-engine.js";

const BG = "#0b0b0a";
const LINE = "#b9844a";

function svgFor(grid, state, { size = 64, stroke = 0.2, dotR = 0.24, pad = 0.12, bg = true, radius = 14 } = {}) {
  const t = trace(grid, state);
  const d = t.loops.map((l) => pathD(l.points, "arc")).join("");
  const n = grid.w;
  // rotated diamond spans n*sqrt2 cells each way (in doubled units: 2n/sqrt2 * ... )
  const span = (2 * n) * Math.SQRT2;
  const scale = (size * (1 - 2 * pad)) / span;
  const dots = grid.dots.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${dotR}"/>`).join("");
  return {
    loops: t.count,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">
${bg ? `  <rect width="${size}" height="${size}" rx="${radius}" fill="${BG}"/>\n` : ""}  <g transform="translate(${size / 2} ${size / 2}) scale(${+scale.toFixed(4)}) rotate(45) translate(${-n} ${-n})">
    <path d="${d}" fill="none" stroke="${LINE}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/>
    <g fill="${LINE}">${dots}</g>
  </g>
</svg>
`,
  };
}

// All single-line 3x3 four-fold kolams
const g3 = createGrid(3);
const { orbits } = computeOrbits(g3, "c4");
const options = [];
for (let mask = 0; mask < 1 << orbits.length; mask++) {
  const s = emptyState(g3);
  orbits.forEach((o, i) => { if (mask & (1 << i)) flipOrbit(s, o); });
  if (trace(g3, s).count === 1) options.push({ name: `3x3-m${mask}`, grid: g3, state: s });
}
// A few 5x5 ones for a richer mark
for (const seed of [3, 8, 21, 34]) {
  const k = generate({ w: 5, seed, symmetry: "c4", density: 0.5 });
  if (k.count === 1) options.push({ name: `5x5-s${seed}`, grid: k.grid, state: k.state });
}

fs.mkdirSync("landing/assets/logo-options", { recursive: true });
const cells = [];
for (const o of options) {
  const { svg } = svgFor(o.grid, o.state, { stroke: o.grid.w === 3 ? 0.2 : 0.16, dotR: o.grid.w === 3 ? 0.26 : 0.22 });
  fs.writeFileSync(`landing/assets/logo-options/${o.name}.svg`, svg);
  cells.push(`<figure><img src="${o.name}.svg" width="160"><img src="${o.name}.svg" width="32"><figcaption>${o.name}</figcaption></figure>`);
}
fs.writeFileSync(
  "landing/assets/logo-options/index.html",
  `<!doctype html><meta charset="utf-8"><title>logo options</title><style>body{background:#f4f1ea;font:13px system-ui;display:flex;flex-wrap:wrap;gap:24px;padding:24px}figure{margin:0;display:grid;gap:8px;justify-items:center}</style>${cells.join("")}`,
);

const pick = options.find((o) => o.name === (process.argv[2] || "3x3-m1")) || options[0];
// Bronze-on-black version, kept as an alternate
fs.writeFileSync("landing/assets/logo-bronze.svg", svgFor(pick.grid, pick.state, { stroke: 0.2, dotR: 0.26 }).svg);

// Main logo: the original knotted version, cream line and turmeric dots on red oxide
const orig = trace(pick.grid, pick.state).loops[0].points;
fs.writeFileSync("landing/assets/logo.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="15" fill="#8c3322"/>
  <g transform="translate(32 32) scale(5.6) rotate(45) translate(-3 -3)">
    <path d="${pathD(orig, "smooth")}" fill="none" stroke="#f7efe2" stroke-width="0.36" stroke-linecap="round" stroke-linejoin="round"/>
    <g fill="#f2b33d">${pick.grid.dots.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="0.26"/>`).join("")}</g>
  </g>
</svg>
`);
// Large line-only mark (no background) for hero/OG use
fs.writeFileSync("landing/assets/mark.svg", svgFor(pick.grid, pick.state, { size: 512, stroke: 0.09, dotR: 0.2, bg: false, pad: 0.06 }).svg);
console.log("options:", options.map((o) => o.name).join(", "));
console.log("logo:", pick.name);
