import { wordmarkSVG } from "./wordmark.js";
import { createGrid, emptyState, trace, pathD } from "./kolam-engine.js";
import { RANGOLI_SETS } from "./powder.js";

// ---- Floors ----------------------------------------------------------------------
// bg: the floor. ink: the flour line and text. accent: selected controls and petals.
// deep: the darker panel behind figures. hi: the gold used to point things out.
const DARK_LOOPS = ["#e9ab3a", "#9fd3b4", "#f0a092", "#c9b3f0", "#9cc8f0", "#e8d07a", "#f5a3c8", "#b8e07a", "#ffcf9e", "#a0e0e0", "#d9a0d9"];
const LIGHT_LOOPS = ["#b07a12", "#2f6b4f", "#a8452f", "#6b3f8a", "#2c5b8a", "#8a6a12", "#9a3a6a", "#4f7a1f", "#b0601a", "#1f7a7a", "#7a2f7a"];
export const THEMES = [
  { id: "oxide", name: "Red oxide", note: "The polished red cement floor of an old Tamil house.", bg: "#8a3220", ink: "#f6efe4", accent: "#3b1e15", deep: "#2f170f", hi: "#f2c46b", ok: "#c6e7ba", no: "#ffc2b5", light: false },
  { id: "kaavi", name: "Kaavi", note: "The red-earth colour painted round a kolam on festival days.", bg: "#a4502c", ink: "#fbf4e8", accent: "#5c2614", deep: "#3a170b", hi: "#f6d27a", ok: "#d2f0c4", no: "#ffd0c4", light: false },
  { id: "mud", name: "Mud wash", note: "Earth washed with cow-dung water at dawn: the oldest ground for a kolam.", bg: "#4d4429", ink: "#f3ead6", accent: "#2b2516", deep: "#221d10", hi: "#e8c46a", ok: "#cfe8b8", no: "#f6b8a8", light: false },
  { id: "granite", name: "Granite", note: "A dark stone threshold, flour bright against it.", bg: "#22201f", ink: "#f4efe6", accent: "#3d3835", deep: "#121110", hi: "#e9b949", ok: "#bfe3b0", no: "#f4ae9e", light: false },
  { id: "manjal", name: "Manjal", note: "Turmeric yellow, for a doorstep dressed for a festival.", bg: "#dfa52e", ink: "#3b1e15", accent: "#c4881a", deep: "#ecbd57", hi: "#8a3220", ok: "#24572c", no: "#8a2418", light: true },
  { id: "paper", name: "Rice paper", note: "Reversed: red oxide lines on a pale ground, ready to print.", bg: "#f4ecdf", ink: "#7e2d1c", accent: "#e3d3bb", deep: "#ebdfcb", hi: "#94580a", ok: "#2f6b34", no: "#9a2a18", light: true },
  ...[
    { id: "kumkumam", name: "Kumkumam", note: "Vermilion, the red dot on a forehead and on a threshold.", bg: "#a8231b", ink: "#fff6ea", accent: "#6a120c", deep: "#470b07", hi: "#ffd46b" },
    { id: "silk", name: "Kanjivaram", note: "Temple-silk maroon with a zari gold line.", bg: "#5a0f22", ink: "#f0cf86", accent: "#3a0814", deep: "#2b0610", hi: "#ff9db3" },
    { id: "brass", name: "Kuthuvilakku", note: "Lamp brass glowing in a dark prayer room.", bg: "#1f160c", ink: "#e2b352", accent: "#3a2a15", deep: "#110b05", hi: "#fff0c4" },
    { id: "peacock", name: "Mayil", note: "Peacock teal, from the neck of the bird the kolam often draws.", bg: "#0d4a50", ink: "#f3efe2", accent: "#07333a", deep: "#05262a", hi: "#f2c14e" },
    { id: "margazhi", name: "Margazhi", note: "The indigo before sunrise in the month of kolams.", bg: "#1d2647", ink: "#f4efe6", accent: "#2f3a66", deep: "#111733", hi: "#f6b87a" },
    { id: "vazhai", name: "Vazhai ilai", note: "Banana-leaf green, the plate of every feast.", bg: "#2b5829", ink: "#f5f1e3", accent: "#1a3c19", deep: "#112a10", hi: "#f2d06b" },
    { id: "chalk", name: "Blackboard", note: "Chalk on slate, for the classroom.", bg: "#26392f", ink: "#eef0e6", accent: "#3b5247", deep: "#16251e", hi: "#f4d35e" },
    { id: "monsoon", name: "Monsoon", note: "Rain-grey sky over a wet street.", bg: "#3b4a55", ink: "#f2f2ee", accent: "#25303a", deep: "#1b242b", hi: "#f0c060" },
    { id: "sandal", name: "Chandanam", note: "Sandalwood paste, pale and warm.", bg: "#e9d4ae", ink: "#4a2814", accent: "#d6b987", deep: "#dfc69a", hi: "#9c3610", light: true },
    { id: "malli", name: "Malli", note: "Jasmine white with a leaf-green line.", bg: "#fbfaf3", ink: "#2c5628", accent: "#e3ead4", deep: "#eef1e3", hi: "#a8650c", light: true },
  ].map((t) => ({ light: false, ok: t.light ? "#2f6b34" : "#c6e7ba", no: t.light ? "#9a2a18" : "#ffc2b5", ...t })),
];

// ---- Background designs ----------------------------------------------------------
const svgURL = (svg) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
// A small kolam, faint, repeated across the floor in a half-drop.
function kolamTile(ink, n, hex) {
  const g = createGrid(n, n);
  const st = emptyState(g);
  Uint8Array.from(BigInt("0x" + hex).toString(2).slice(1), (c) => +c).forEach((v, i) => (st[i] = v));
  const d = trace(g, st, { points: true }).loops.map((l) => pathD(l.points, "arc")).join(" ");
  const dots = g.dots.map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".18"/>`).join("");
  const s = 62 / (2 * n * Math.SQRT2), top = (75 - 62) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="150" height="150" viewBox="0 0 150 150"><g fill="none" stroke="${ink}" stroke-opacity=".08" stroke-width="${0.22 * (7.4 / s)}" stroke-linecap="round">` +
    [[0, 0], [75, 75]].map(([x, y]) => `<g transform="translate(${x + 37.5} ${y + top}) rotate(45) scale(${s})"><path d="${d}"/><g fill="${ink}" fill-opacity=".1" stroke="none">${dots}</g></g>`).join("") + `</g></svg>`;
}
const tile = (w, h, body) => svgURL(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`);
const grain = (t) => svgURL(`<svg xmlns="http://www.w3.org/2000/svg" width="220" height="220"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 ${t.light ? 0 : 1}  0 0 0 0 ${t.light ? 0 : 1}  0 0 0 0 ${t.light ? 0 : 1}  0 0 0 ${t.light ? 0.22 : 0.16} 0"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>`);
const leafColour = (t) => (t.light ? "#5d6b2f" : "#b5c48a");

const ZARI = "#e7c46a";
const zari = (t) => (t.light ? "#a8740f" : ZARI);
// Dark floors take light threads; light floors take the ink.
const thread = (t) => (t.light ? t.ink : "#ffffff");

// ---- Edges: one drawing the size of the window, redrawn when it changes ------------
// Each strip is cut into a whole number of units, stretched a little to fit, so a
// border always ends on a complete motif; corner pieces turn the line round.
const f2 = (n) => +n.toFixed(2);
function strip(L, unitW, unit) {
  if (L <= 0) return "";
  const n = Math.max(1, Math.round(L / unitW)), s = L / n, body = unit(s);
  let out = "";
  for (let i = 0; i < n; i++) out += `<g transform="translate(${f2(i * s)} 0)">${body}</g>`;
  return out;
}
// Units are drawn along the top, the page's inside towards +y; the other sides are turns of it.
function ring(VW, VH, d, unitW, unit, corner) {
  const sides = [
    [`translate(${d} 0)`, VW - 2 * d],
    [`translate(${VW} ${d}) rotate(90)`, VH - 2 * d],
    [`translate(${VW - d} ${VH}) rotate(180)`, VW - 2 * d],
    [`translate(0 ${VH - d}) rotate(270)`, VH - 2 * d],
  ].map(([tr, L]) => `<g transform="${tr}">${strip(L, unitW, unit)}</g>`);
  const corners = ["", `translate(${VW} 0) rotate(90)`, `translate(${VW} ${VH}) rotate(180)`, `translate(0 ${VH}) rotate(270)`]
    .map((tr) => `<g transform="${tr}">${corner}</g>`);
  return sides.join("") + corners.join("");
}
const along = (VW, VH, side, unitW, unit) =>
  `<g transform="${side === "top" ? "" : `translate(${VW} ${VH}) rotate(180)`}">${strip(VW, unitW, unit)}</g>`;

// Kolam frame: a sikku chain of two strands round a row of dots, a teardrop loop dropping
// inward from every crossing; at each corner both strands sweep round a corner dot.
function kolamChain(t) {
  const o = t.light ? 0.55 : 0.5;
  const stroke = `fill="none" stroke="${t.ink}" stroke-opacity="${o}" stroke-width="1.7" stroke-linecap="round"`;
  const dot = (x, y) => `<circle cx="${f2(x)}" cy="${y}" r="2"/>`;
  const unit = (w) => {
    const f = w / 56, c = 28 * f;
    return `<g ${stroke}><path d="M0 12C${f2(7 * f)} 2 ${f2(21 * f)} 2 ${f2(c)} 12S${f2(49 * f)} 22 ${f2(w)} 12M0 12C${f2(7 * f)} 22 ${f2(21 * f)} 22 ${f2(c)} 12S${f2(49 * f)} 2 ${f2(w)} 12"/>` +
      `<path d="M${f2(c)} 12C${f2(c - 4)} 19 ${f2(c - 8)} 25 ${f2(c - 7)} 31A7.6 7.6 0 1 0 ${f2(c + 7)} 31C${f2(c + 8)} 25 ${f2(c + 4)} 19 ${f2(c)} 12"/></g>` +
      `<g fill="${t.ink}" fill-opacity="${o + 0.1}">${dot(14 * f, 12)}${dot(42 * f, 12)}${dot(c, 35)}</g>`;
  };
  const corner = `<g ${stroke}><path d="M48 12C41 2 14 0 7 7C0 14 2 41 12 48M48 12C41 22 26 18 22 22C18 26 22 41 12 48"/></g>` +
    `<circle cx="15" cy="15" r="2" fill="${t.ink}" fill-opacity="${o + 0.1}"/>`;
  return { unit, corner };
}
// Kasavu: Kerala's gold band and a fine line inside it, mitred at the corners.
function kasavu(t) {
  const c = zari(t), a = t.light ? 0.55 : 0.5, b = t.light ? 0.45 : 0.4;
  return {
    unit: (w) => `<rect y="8" width="${f2(w)}" height="7" fill="${c}" fill-opacity="${a}"/><rect y="19" width="${f2(w)}" height="1.4" fill="${c}" fill-opacity="${b}"/>`,
    corner: `<path d="M8 8H28V15H15V28H8Z" fill="${c}" fill-opacity="${a}"/><path d="M19 19H28V20.4H20.4V28H19Z" fill="${c}" fill-opacity="${b}"/>`,
  };
}
// Temple border: the rettai pettu teeth of a Kanchipuram border, towers pointing inward.
function temple(t) {
  const c = zari(t), o = t.light ? 0.5 : 0.45, cut = t.light ? t.bg : "#000";
  return {
    unit: (w) => { const m = w / 2;
      return `<rect width="${f2(w)}" height="5" fill="${c}" fill-opacity="${o}"/><path d="M${f2(m - 10)} 5L${f2(m)} 21L${f2(m + 10)} 5Z" fill="${c}" fill-opacity="${o * 0.75}"/>` +
        `<path d="M${f2(m - 5)} 5L${f2(m)} 13L${f2(m + 5)} 5" fill="none" stroke="${cut}" stroke-opacity=".25"/><circle cx="${f2(m)}" cy="25" r="1.4" fill="${c}" fill-opacity="${o}"/>`; },
    corner: `<path d="M0 0H30V5H5V30H0Z" fill="${c}" fill-opacity="${o}"/><path d="M15 7L23 15L15 23L7 15Z" fill="${c}" fill-opacity="${o * 0.75}"/>`,
  };
}
// Mavilai thoranam: mango leaves on a cord over the doorway, a marigold between each pair.
function thoranam(t) {
  const green = t.light ? "#4f7a2a" : "#9cbf62", rib = t.light ? "#2f4d18" : "#d8ebb4";
  const leaf = (x, r) => `<g transform="rotate(${r} ${f2(x)} 9)"><path d="M${f2(x)} 9c-8 15 -7 33 0 49c7 -16 8 -34 0 -49Z" fill="${green}" fill-opacity=".72"/><path d="M${f2(x)} 12v42" stroke="${rib}" stroke-opacity=".45"/></g>`;
  return (w) => `<path d="M0 8Q${f2(w / 2)} 14 ${f2(w)} 8" fill="none" stroke="${t.light ? "#7a5a2a" : "#e0c99a"}" stroke-opacity=".6" stroke-width="1.6"/>` +
    leaf(w / 4, 4) + leaf(w * 3 / 4, -4) +
    `<circle cx="${f2(w / 2)}" cy="15" r="6" fill="#f0a020" fill-opacity=".85"/><circle cx="${f2(w / 2)}" cy="15" r="3" fill="#e2621b" fill-opacity=".8"/>`;
}
// Kasuti border: a cross-stitch hem of diamond medallions and flowering spikes, two threads.
function kasutiHem(t) {
  const P = 3.5, dark = [], light = [];
  const px = (set, c, r) => set.push(`M${c * P} ${r * P}h${P}v${P}h${-P}z`);
  for (let c = 0; c < 32; c++) { px(dark, c, 0); if (c % 2 === 0) px(light, c, 1); px(dark, c, 2); }
  for (let dc = -6; dc <= 6; dc++) for (let dr = -6; dr <= 6; dr++) {
    const m = Math.abs(dc) + Math.abs(dr);
    if (m === 0 || m === 2 || m === 6) px(dark, 8 + dc, 10 + dr);
    else if (m === 4) px(light, 8 + dc, 10 + dr);
  }
  for (let r = 3; r <= 19; r++) px(dark, 24, r);
  for (const tip of [9, 14]) for (let k = 1; k <= 3; k++) { px(light, 24 - k, tip - k); px(light, 24 + k, tip - k); }
  for (const [c, r] of [[23, 20], [24, 20], [25, 20], [22, 21], [26, 21], [22, 22], [26, 22], [24, 22]]) px(dark, c, r);
  for (const [c, r] of [[16, 6], [16, 14], [20, 4], [28, 4]]) px(light, c, r);
  const body = `<path d="${dark.join("")}" fill="${t.ink}" fill-opacity="${t.light ? 0.55 : 0.42}"/><path d="${light.join("")}" fill="${zari(t)}" fill-opacity="${t.light ? 0.5 : 0.45}"/>`;
  return (w) => `<g transform="scale(${f2(w / 112)} 1)">${body}</g>`;
}
// Pattu border: the checked silk band at the foot of a sari, a zari line, and a row of temple arches.
function pattu(t) {
  const c = zari(t), o = t.light ? 0.6 : 0.38;
  let cells = "", flowers = "";
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
    cells += `<rect x="${i * 16}" y="${j * 16}" width="16" height="16" fill="${(i + j) % 2 ? "#24305e" : "#5a2a6e"}"/>`;
    if ((i + 2 * j) % 4 === 1) flowers += `<path d="M${i * 16 + 8} ${j * 16 + 4}l2 4l-2 4l-2 -4zM${i * 16 + 4} ${j * 16 + 8}l4 -2l4 2l-4 2z"/>`;
  }
  const body = `<g fill-opacity="${o}">${cells}</g><path d="M0 16.5H64M0 32.5H64M16.5 0V48M32.5 0V48M48.5 0V48" stroke="${c}" stroke-opacity=".3" stroke-width=".8"/>` +
    `<g fill="${c}" fill-opacity=".7">${flowers}</g><rect y="50" width="64" height="3" fill="${c}" fill-opacity=".55"/>` +
    `<path d="M2 55A6 6 0 0 0 14 55L8 66ZM18 55A6 6 0 0 0 30 55L24 66ZM34 55A6 6 0 0 0 46 55L40 66ZM50 55A6 6 0 0 0 62 55L56 66Z" fill="${c}" fill-opacity=".42"/>` +
    `<rect y="70" width="64" height="1" fill="${c}" fill-opacity=".4"/>`;
  return (w) => `<g transform="scale(${f2(w / 64)} 1)">${body}</g>`;
}
// Rekku border: the woven gopuram border of a Kanchipuram sari. Stepped zari spires with
// pointed crowns rise from the zari band, a small pillayar mookku triangle between each pair.
function rekku(t) {
  const c = zari(t), o = t.light ? 0.5 : 0.46;
  const steps = [[24, 5], [19, 5], [14, 5], [9, 5], [5, 4]];
  let d = "M0 0H34V6H0ZM0 8.5H34V9.5H0Z", y = 9.5;
  for (const [w, h] of steps) { d += `M${f2(12 - w / 2)} ${f2(y)}H${f2(12 + w / 2)}V${f2(y + h)}H${f2(12 - w / 2)}Z`; y += h; }
  d += `M9.5 ${f2(y)}L12 ${f2(y + 6)}L14.5 ${f2(y)}Z`;
  d += "M26 9.5L29 21L32 9.5Z";
  const body = `<path d="${d}" fill="${c}" fill-opacity="${o}"/><path d="M3 15.5H21M5.5 20.5H18.5M8 25.5H16" stroke="${t.light ? t.bg : "#000"}" stroke-opacity=".22" stroke-width=".8"/>`;
  return (w) => `<g transform="scale(${f2(w / 34)} 1)">${body}</g>`;
}
// Gopuram butta: small woven gopurams scattered far apart, as in a zari butta.
const gopuramButta = (t) => {
  const g = (x, y) => {
    let d = `M${x - 8} ${y}h16v-5h-16z`, yy = y - 5;
    for (const [w, h] of [[13, 4], [10, 4], [7, 4], [4, 3]]) { d += `M${f2(x - w / 2)} ${yy}h${w}v${-h}h${-w}z`; yy -= h; }
    return d + `M${x - 1.5} ${yy}l1.5 -4l1.5 4z`;
  };
  return tile(150, 150, `<path d="${g(37, 50)}${g(112, 125)}" fill="${zari(t)}" fill-opacity="${t.light ? 0.34 : 0.28}"/>`);
};

// ---- Batch three: powder pulli, kodu, zari line, pillars, skyline, door, tile border ----
// Pulli in rice powder: each dot a pinch of flour, a soft halo with a few grains at its edge.
const powderPulli = (t) => {
  const c = t.light ? t.ink : "#fbf6ec", pinch = (x, y, k) =>
    `<circle cx="${x}" cy="${y}" r="3.6" fill="${c}" fill-opacity=".07"/><circle cx="${x}" cy="${y}" r="2" fill="${c}" fill-opacity="${t.light ? 0.3 : 0.32}"/>` +
    [[2.6, -1.4], [-2.2, 2], [0.6, 3]].map(([dx, dy], i) => `<circle cx="${f2(x + dx * k)}" cy="${f2(y + dy * (2 - k))}" r=".6" fill="${c}" fill-opacity=".22"/>`).join("");
  return tile(64, 64, pinch(16, 16, 1) + pinch(48, 16, 0.6) + pinch(16, 48, 1.3) + pinch(48, 48, 0.9));
};
// Kodu: Chettinad cotton stripes, a broad band between fine coloured threads.
const kodu = (t) => {
  const band = t.light ? t.ink : "#ffffff", line = t.light ? "#9a4a1a" : t.hi;
  return tile(64, 8, `<rect x="6" width="18" height="8" fill="${band}" fill-opacity="${t.light ? 0.045 : 0.04}"/>` +
    `<path d="M3.5 0V8M26.5 0V8" stroke="${line}" stroke-opacity="${t.light ? 0.22 : 0.2}"/><path d="M44.5 0V8" stroke="${band}" stroke-opacity=".08" stroke-width=".8"/>`);
};
// Zari line: a Mysore silk border, nothing but a gold line and a hairline inside it.
function zariLine(t) {
  const c = zari(t);
  return { unit: (w) => `<rect y="12" width="${f2(w)}" height="1.6" fill="${c}" fill-opacity=".55"/><rect y="17" width="${f2(w)}" height=".6" fill="${c}" fill-opacity=".4"/>`,
    corner: `<path d="M12 12H22V13.6H13.6V22H12Z" fill="${c}" fill-opacity=".55"/><path d="M17 17H22V17.6H17.6V22H17Z" fill="${c}" fill-opacity=".4"/>` };
}
// Chettinad doorway: a carved teak frame, beaded inside, a lotus block at each corner.
function chettiDoor(t) {
  const wood = t.light ? "#5a3216" : "#1e0e06", wo = t.light ? 0.4 : 0.5, c = zari(t);
  const lotus = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-opacity=".55"/>` +
    [0, 45, 90, 135].map((a) => `<ellipse cx="${x}" cy="${y}" rx="${r * 0.28}" ry="${r * 0.8}" transform="rotate(${a} ${x} ${y})" fill="${c}" fill-opacity=".35"/>`).join("");
  return {
    unit: (w) => { let beads = ""; const n = Math.max(1, Math.round(w / 8)); for (let i = 0; i < n; i++) beads += `<circle cx="${f2((i + 0.5) * (w / n))}" cy="20" r="1.5"/>`;
      return `<rect width="${f2(w)}" height="15" fill="${wood}" fill-opacity="${wo}"/><path d="M0 4.5H${f2(w)}M0 11H${f2(w)}" stroke="${c}" stroke-opacity=".3" stroke-width=".7"/>` +
        `<g fill="${c}" fill-opacity=".45">${beads}</g><rect y="24" width="${f2(w)}" height=".8" fill="${c}" fill-opacity=".35"/>`; },
    corner: `<rect width="26" height="26" fill="${wood}" fill-opacity="${wo + 0.1}"/>${lotus(13, 13, 8)}<path d="M26 24.4V26H24.4V26M24 24H26" stroke="${c}" stroke-opacity=".35" stroke-width=".8"/>`,
  };
}
// Athangudi border: the scalloped border strip laid round a Chettinad tile floor.
function athangudiBorder(t) {
  const ochre = "#d9a23a", red = t.light ? "#9a3a1c" : "#1a0b06", line = t.light ? t.ink : "#000";
  return {
    unit: (w) => { const k = w / 32;
      return `<rect width="${f2(w)}" height="24" fill="${ochre}" fill-opacity="${t.light ? 0.16 : 0.13}"/>` +
        `<path d="M0 24A${f2(8 * k)} 9 0 0 1 ${f2(16 * k)} 24A${f2(8 * k)} 9 0 0 1 ${f2(32 * k)} 24ZM${f2(8 * k)} 0A${f2(8 * k)} 9 0 0 0 ${f2(24 * k)} 0Z" fill="${red}" fill-opacity="${t.light ? 0.22 : 0.28}"/>` +
        `<path d="M0 .5H${f2(w)}M0 23.5H${f2(w)}" stroke="${line}" stroke-opacity="${t.light ? 0.2 : 0.3}"/>`; },
    corner: `<rect width="24" height="24" fill="${ochre}" fill-opacity="${t.light ? 0.2 : 0.16}"/><path d="M12 3L15 12L12 21L9 12ZM3 12L12 9L21 12L12 15Z" fill="${red}" fill-opacity="${t.light ? 0.26 : 0.32}"/><path d="M.5 .5H23.5V23.5H.5Z" fill="none" stroke="${line}" stroke-opacity="${t.light ? 0.2 : 0.3}"/>`,
  };
}

// ---- Batch four: weaves and walls ---------------------------------------------------
// Kaavi and sunnambu: the red-ochre and lime stripes painted on temple compound walls.
const kaavi = (t) => tile(64, 8,
  `<rect width="32" height="8" fill="${t.light ? "#b5432a" : "#c4472d"}" fill-opacity="${t.light ? 0.09 : 0.16}"/>` +
  `<rect x="32" width="32" height="8" fill="#fbf6ec" fill-opacity="${t.light ? 0.18 : 0.06}"/>`);
// Venkatagiri: fine cotton with tiny zari butis, a dot and a pair of grains, far apart.
const venkatagiri = (t) => {
  const b = (x, y) => `<circle cx="${x}" cy="${y}" r="1.3"/><circle cx="${x - 3}" cy="${y + 2.5}" r=".6"/><circle cx="${x + 3}" cy="${y + 2.5}" r=".6"/>`;
  return tile(60, 60, `<g fill="${zari(t)}" fill-opacity="${t.light ? 0.4 : 0.34}">${b(15, 15)}${b(45, 45)}</g>`);
};
// Chinnalampattu: Madurai cotton checks, broad coloured bands crossed by bold contrast threads.
const chinnalampattu = (t) => weave(96, t.light ? "#1d3f7a" : "#0d1f3d", t.light ? 0.06 : 0.09,
  [["#f2b01e", t.light ? 0.26 : 0.2, 2.4, 1.2], [t.light ? t.ink : "#ffffff", 0.1, 0.8, 6]]);
// Wooden jaali: a teak window grille, diagonal bars with a ring where they cross.
const jaali = (t) => {
  const c = t.light ? "#5a3216" : "#000", o = t.light ? 0.08 : 0.14;
  return tile(44, 44, `<g fill="none" stroke="${c}" stroke-opacity="${o}"><path d="M0 0L44 44M44 0L0 44" stroke-width="3.2"/>` +
    `<circle cx="22" cy="22" r="6" stroke-width="2.6"/></g>` +
    `<g fill="none" stroke="${c}" stroke-opacity="${o}" stroke-width="2.6"><circle cx="0" cy="0" r="6"/><circle cx="44" cy="0" r="6"/><circle cx="0" cy="44" r="6"/><circle cx="44" cy="44" r="6"/></g>` +
    `<path d="M0 0L44 44M44 0L0 44" stroke="${t.light ? t.hi : t.ink}" stroke-opacity=".05" stroke-width=".8" transform="translate(.8 -.8)"/>`);
};

// Ilkal topi teni: the pallu's red band, white stepped teeth interlocking with the red.
function topiTeni(t) {
  const red = "#b3261e", white = t.light ? "#ffffff" : "#f6efe4", ro = t.light ? 0.55 : 0.5;
  const tooth = (x) => `M${x} 26H${x + 16}V22H${x + 13}V18H${x + 10}V14H${x + 6}V18H${x + 3}V22H${x}Z`;
  const body = `<rect width="32" height="26" fill="${red}" fill-opacity="${ro}"/>` +
    `<path d="${tooth(0)}${tooth(16)}" fill="${white}" fill-opacity="${t.light ? 0.95 : 0.4}"/>` +
    `<path d="M0 5H32M0 9H32" stroke="${white}" stroke-opacity="${t.light ? 0.9 : 0.35}" stroke-width="1.4"/>` +
    `<rect y="30" width="32" height="2" fill="${red}" fill-opacity="${ro}"/>`;
  return (w) => `<g transform="scale(${f2(w / 32)} 1)">${body}</g>`;
}
// Gadwal kuttu: a silk border interlocked onto the cotton body; the join shows as a row of teeth.
function gadwal(t) {
  const silk = t.light ? "#7a1f3d" : "#123d2c", c = zari(t);
  const body = `<rect width="24" height="34" fill="${silk}" fill-opacity="${t.light ? 0.55 : 0.6}"/>` +
    `<rect y="6" width="24" height="3" fill="${c}" fill-opacity=".5"/><rect y="12" width="24" height="1" fill="${c}" fill-opacity=".4"/>` +
    `<path d="M0 34L3 38L6 34L9 38L12 34L15 38L18 34L21 38L24 34Z" fill="${silk}" fill-opacity="${t.light ? 0.55 : 0.6}"/>`;
  return (w) => `<g transform="scale(${f2(w / 24)} 1)">${body}</g>`;
}
// Kuthampully: Kerala's gold band with a single coloured stripe beside it.
function kuthampully(t) {
  const c = zari(t), red = t.light ? "#a3261c" : "#e0614a";
  return {
    unit: (w) => `<rect y="8" width="${f2(w)}" height="6" fill="${c}" fill-opacity=".5"/><rect y="16" width="${f2(w)}" height="2.6" fill="${red}" fill-opacity="${t.light ? 0.55 : 0.5}"/><rect y="21" width="${f2(w)}" height=".8" fill="${c}" fill-opacity=".4"/>`,
    corner: `<path d="M8 8H28V14H14V28H8Z" fill="${c}" fill-opacity=".5"/><path d="M16 16H28V18.6H18.6V28H16Z" fill="${red}" fill-opacity="${t.light ? 0.55 : 0.5}"/><path d="M21 21H28V21.8H21.8V28H21Z" fill="${c}" fill-opacity=".4"/>`,
  };
}
// Stucco cornice: the moulded top of a Chettinad facade, fillets, dentils, beads and hanging lotus petals.
function cornice(t) {
  const lime = t.light ? t.ink : "#fbf6ec", o = t.light ? 0.16 : 0.13;
  const body = `<rect width="40" height="7" fill="${lime}" fill-opacity="${o * 1.2}"/><rect y="9" width="40" height="2" fill="${lime}" fill-opacity="${o}"/>` +
    `<path d="M2 13h6v6h-6zM12 13h6v6h-6zM22 13h6v6h-6zM32 13h6v6h-6z" fill="${lime}" fill-opacity="${o}"/>` +
    `<rect y="21" width="40" height="1.4" fill="${lime}" fill-opacity="${o}"/>` +
    `<g fill="${lime}" fill-opacity="${o}"><circle cx="5" cy="25.5" r="1.6"/><circle cx="15" cy="25.5" r="1.6"/><circle cx="25" cy="25.5" r="1.6"/><circle cx="35" cy="25.5" r="1.6"/></g>` +
    `<path d="M10 28c-4 4 -4 9 0 12c4 -3 4 -8 0 -12zM30 28c-4 4 -4 9 0 12c4 -3 4 -8 0 -12z" fill="${lime}" fill-opacity="${o * 0.9}"/>` +
    `<path d="M0 28.5H40" stroke="${lime}" stroke-opacity="${o}"/>`;
  return (w) => `<g transform="scale(${f2(w / 40)} 1)">${body}</g>`;
}

const NO_EDGE = { id: "none", name: "None", note: "Just the floor, edge to edge", pad: [0, 0, 0], draw: null };
export const EDGES = [
  NO_EDGE,
  { id: "frame", name: "Kolam frame", note: "A sikku chain round the edges", pad: [44, 44, 44], draw: (t, W, H) => { const k = kolamChain(t); return ring(W, H, 48, 56, k.unit, k.corner); } },
  { id: "kasavu", name: "Kasavu", note: "Kerala's gold border", pad: [28, 28, 28], draw: (t, W, H) => { const k = kasavu(t); return ring(W, H, 28, 40, k.unit, k.corner); } },
  { id: "temple", name: "Temple border", note: "Kanchipuram tower teeth", pad: [30, 30, 30], draw: (t, W, H) => { const k = temple(t); return ring(W, H, 30, 24, k.unit, k.corner); } },
  { id: "zari", name: "Zari line", note: "A Mysore silk border, one thin gold line", pad: [22, 22, 22], draw: (t, W, H) => { const k = zariLine(t); return ring(W, H, 22, 40, k.unit, k.corner); } },
  { id: "door", name: "Chettinad door", note: "A carved teak frame with lotus corners", pad: [32, 32, 32], draw: (t, W, H) => { const k = chettiDoor(t); return ring(W, H, 26, 40, k.unit, k.corner); } },
  { id: "tileborder", name: "Athangudi border", note: "The scalloped strip round a tiled floor", pad: [30, 30, 30], draw: (t, W, H) => { const k = athangudiBorder(t); return ring(W, H, 24, 32, k.unit, k.corner); } },
  { id: "kuthampully", name: "Kuthampully", note: "Kerala gold with one coloured stripe", pad: [28, 28, 28], draw: (t, W, H) => { const k = kuthampully(t); return ring(W, H, 28, 40, k.unit, k.corner); } },
  { id: "cornice", name: "Stucco cornice", note: "The moulded top of a Chettinad facade", pad: [44, 0, 0], draw: (t, W, H) => along(W, H, "top", 40, cornice(t)) },
  { id: "thoranam", name: "Mavilai thoranam", note: "Mango leaves over the door", pad: [56, 0, 0], draw: (t, W, H) => along(W, H, "top", 72, thoranam(t)) },
  { id: "rekku", name: "Rekku border", note: "Woven gopuram spires at the foot", pad: [0, 0, 44], draw: (t, W, H) => along(W, H, "bottom", 34, rekku(t)) },
  { id: "topiteni", name: "Ilkal topi teni", note: "Red pallu band with white stepped teeth", pad: [0, 0, 38], draw: (t, W, H) => along(W, H, "bottom", 32, topiTeni(t)) },
  { id: "gadwal", name: "Gadwal kuttu", note: "A silk border interlocked at the foot", pad: [0, 0, 42], draw: (t, W, H) => along(W, H, "bottom", 24, gadwal(t)) },
  { id: "kasutihem", name: "Kasuti hem", note: "Cross-stitch border at the foot", pad: [0, 0, 84], draw: (t, W, H) => along(W, H, "bottom", 112, kasutiHem(t)) },
  { id: "pattu", name: "Pattu border", note: "Silk checks and temple arches at the foot", pad: [0, 0, 76], draw: (t, W, H) => along(W, H, "bottom", 64, pattu(t)) },
];
/** The edge as one CSS background layer for a box w × h; k scales the drawing (½ for previews). */
function edgeLayer(t, edge, { w, h, k = 1, fixed = false }) {
  if (!edge.draw || !w || !h) return "";
  const VW = f2(w / k), VH = f2(h / k);
  return `${svgURL(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${VW} ${VH}">${edge.draw(t, VW, VH)}</svg>`)} 0 0 / 100% 100% no-repeat${fixed ? " fixed" : ""}`;
}

// ---- Backgrounds: repeat over the whole floor ------------------------------------
function sprig(x, y, t) {
  const fan = [-64, -32, 0, 32, 64].map((a) => `<ellipse cx="0" cy="-9" rx="3.2" ry="7" transform="rotate(${a} 0 -2)"/>`).join("");
  return `<g transform="translate(${x} ${y})">` +
    `<path d="M0 0V16" stroke="${leafColour(t)}" stroke-opacity=".7" stroke-width="1.3" fill="none"/>` +
    `<g fill="${leafColour(t)}" fill-opacity=".55"><ellipse cx="-5" cy="10" rx="2.4" ry="5.5" transform="rotate(-50 -5 10)"/><ellipse cx="5" cy="10" rx="2.4" ry="5.5" transform="rotate(50 5 10)"/></g>` +
    `<g fill="${t.hi}" fill-opacity=".55">${fan}</g><circle cx="0" cy="-3" r="3" fill="${t.ink}" fill-opacity=".45"/></g>`;
}
// Woven checks: a warp band and a weft band of one colour, deeper where they cross, with edge threads.
function weave(size, band, a, threads) {
  const h = size / 2;
  return tile(size, size,
    `<rect width="${h}" height="${size}" fill="${band}" fill-opacity="${a}"/><rect width="${size}" height="${h}" fill="${band}" fill-opacity="${a}"/>` +
    threads.map(([c, o, w, off]) => `<path d="M0 ${off}H${size}M0 ${h + off}H${size}M${off} 0V${size}M${h + off} 0V${size}" stroke="${c}" stroke-opacity="${o}" stroke-width="${w}"/>`).join(""));
}
// Sungudi: Madurai tie-dye, small rings with the cloth's colour showing at the centre, in a half-drop.
const sungudi = (t) => {
  const ring = (x, y) => `<circle cx="${x}" cy="${y}" r="2.8" fill="none" stroke="${thread(t)}" stroke-opacity="${t.light ? 0.16 : 0.14}" stroke-width="1.5"/><circle cx="${x}" cy="${y}" r=".8" fill="${thread(t)}" fill-opacity=".3"/>`;
  return tile(30, 30, ring(7.5, 7.5) + ring(22.5, 22.5));
};
// Athangudi: Chettinad's handmade floor tile, quarter circles from each corner meeting in a four-petal star.
const athangudi = (t) => {
  const ochre = "#d9a23a", s = 96, r = 48;
  const corner = (x, y, a) => `<path d="M${x} ${y}L${x + r * Math.cos(a)} ${y + r * Math.sin(a)}A${r} ${r} 0 0 ${1} ${x + r * Math.cos(a + Math.PI / 2)} ${y + r * Math.sin(a + Math.PI / 2)}Z" fill="${ochre}" fill-opacity="${t.light ? 0.08 : 0.06}"/>`;
  return tile(s, s,
    corner(0, 0, 0) + corner(s, 0, Math.PI / 2) + corner(s, s, Math.PI) + corner(0, s, -Math.PI / 2) +
    `<path d="M48 30L66 48L48 66L30 48Z" fill="${t.ink}" fill-opacity=".05"/><circle cx="48" cy="48" r="3.5" fill="${zari(t)}" fill-opacity=".28"/>` +
    `<path d="M0 .75H96M.75 0V96" stroke="${t.light ? t.ink : "#000"}" stroke-opacity="${t.light ? 0.08 : 0.13}" stroke-width="1.2"/>`);
};
// Toda: the Nilgiri embroidery, red and black bands of stitched diamonds on white.
const toda = (t) => {
  const red = t.light ? "#b3261e" : "#ef6a55", dark = t.light ? "#1a1a1a" : "#ffffff", o = t.light ? 0.2 : 0.18;
  const d = (x) => `<path d="M${x} 22L${x + 5} 27L${x} 32L${x - 5} 27Z" fill="${dark}" fill-opacity="${o}"/>`;
  return tile(40, 96,
    `<path d="M0 18H40M0 36H40" stroke="${red}" stroke-opacity="${o + 0.1}" stroke-width="1.6"/>` + d(10) + d(30) +
    `<path d="M0 27L5 23L10 27L15 31L20 27L25 23L30 27L35 31L40 27" fill="none" stroke="${red}" stroke-opacity="${o}" stroke-width="1"/>`);
};
// Narayanpet: small checks with a row of temple triangles every fourth row.
const narayanpet = (t) => tile(96, 96,
  `<path d="${[0, 1, 2, 3].map((i) => `M0 ${i * 24 + 0.5}H96M${i * 24 + 0.5} 0V96`).join("")}" stroke="${t.ink}" stroke-opacity=".055" stroke-width="1"/>` +
  `<path d="${Array.from({ length: 8 }, (_, i) => `M${i * 12} 5L${i * 12 + 6} 0L${i * 12 + 12} 5Z`).join("")}" transform="translate(0 1)" fill="${zari(t)}" fill-opacity="${t.light ? 0.24 : 0.2}"/>`);
// Pochampally ikat: diamonds whose edges bleed along the warp, the way tie-dyed threads do.
const ikat = (t) => svgURL(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><filter id="b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.4 .4"/></filter><g filter="url(#b)"><path d="M32 6L56 32L32 58L8 32Z" fill="${t.ink}" fill-opacity="${t.light ? 0.065 : 0.08}"/><path d="M32 20L44 32L32 44L20 32Z" fill="${t.hi}" fill-opacity="${t.light ? 0.13 : 0.17}"/><path d="M0 0L6 6L0 12ZM64 0L58 6L64 12ZM0 64L6 58L0 52ZM64 64L58 58L64 52Z" fill="${t.ink}" fill-opacity=".07"/></g></svg>`);

// Tie-dye dots: each dot a tiny square of undyed cloth, gathered into one path.
const dots = (pts, r) => pts.map(([x, y]) => `M${f2(x - r)} ${f2(y - r)}h${2 * r}v${2 * r}h${-2 * r}z`).join("");
const dotLine = (x1, y1, x2, y2, sp) => {
  const n = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / sp));
  return Array.from({ length: n }, (_, i) => [x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n]);
};
const dotRing = (cx, cy, r, n) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos((2 * Math.PI * i) / n), cy + r * Math.sin((2 * Math.PI * i) / n)]);
const dotDiamond = (cx, cy, r, sp) => [[0, -r, r, 0], [r, 0, 0, r], [0, r, -r, 0], [-r, 0, 0, -r]].flatMap(([a, b, c, d]) => dotLine(cx + a, cy + b, cx + c, cy + d, sp));
// An eight-petal flower in dots.
const dotFlower = (cx, cy, s = 1) => {
  const pts = [];
  for (let p = 0; p < 8; p++) {
    const a = (p * Math.PI) / 4, ca = Math.cos(a), sa = Math.sin(a);
    for (let i = 0; i < 14; i++) {
      const u = (2 * Math.PI * i) / 14, ex = 5.5 * s * Math.cos(u), ey = 17 * s + 12 * s * Math.sin(u);
      pts.push([cx + ex * ca - ey * sa, cy + ex * sa + ey * ca]);
    }
    pts.push([cx - 36 * s * sa, cy + 36 * s * ca]);
  }
  return [...pts, ...dotRing(cx, cy, 4 * s, 8)];
};
// A mango (maanga) in dots: a teardrop whose tip leans over.
const dotMango = (cx, cy, s = 1) => {
  const shape = (k, n) => Array.from({ length: n }, (_, i) => {
    const q = (2 * Math.PI * i) / n, y = -20 * Math.cos(q) * k;
    return [cx + 13 * k * Math.sin(q) * Math.sin(q / 2) + 10 * k * Math.max(0, -y / (20 * k)) ** 2, cy + y];
  });
  return [...shape(s, 30), ...shape(s * 0.5, 15), [cx + 1, cy + 6 * s]];
};

// Kasuti butta: four stitched squares in a diamond, far apart in a half-drop.
const kasutiButta = (t) => {
  const m = (x, y) => [[0, -6.5], [6.5, 0], [0, 6.5], [-6.5, 0]].map(([dx, dy]) => `M${x + dx} ${y + dy - 4.4}l4.4 4.4l-4.4 4.4l-4.4 -4.4z`).join("");
  return tile(128, 128, `<path d="${m(32, 32)}${m(96, 96)}" fill="${t.light ? t.ink : t.hi}" fill-opacity="${t.light ? 0.3 : 0.3}"/>`);
};
// Kalyanam kattam: the many-coloured wedding checks, a small gold motif in a few squares.
const kalyanam = (t) => {
  const C = ["#d6247a", "#e8681c", "#7a1f3d", "#1f5a3a", "#8a8a2a", "#f0a020"], s = 34, o = t.light ? 0.16 : 0.15;
  let cells = "";
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) cells += `<rect x="${i * s}" y="${j * s}" width="${s}" height="${s}" fill="${C[(i + 4 * j + (j >> 1)) % 6]}"/>`;
  const rosette = (x, y) => `<circle cx="${x}" cy="${y}" r="6" fill="none" stroke-width="1.2"/><circle cx="${x}" cy="${y}" r="2"/>`;
  const flower = (x, y) => `<path d="M${x} ${y - 7}l2.5 7l-2.5 7l-2.5 -7zM${x - 7} ${y}l7 -2.5l7 2.5l-7 2.5z"/>`;
  return tile(204, 204, `<g fill-opacity="${o}">${cells}</g><g fill="${zari(t)}" stroke="${zari(t)}" fill-opacity=".5" stroke-opacity=".5">` +
    rosette(51, 17) + flower(153, 85) + rosette(119, 153) + flower(17, 187) + `</g>`);
};
// Sungudi kattam: tinted squares, each with a flower or a diamond picked out in tie-dye dots.
const sungudiKattam = (t) => {
  const tint = ["#e3b51f", "#e07020", "#d6248f", "#0f5c4a"], o = t.light ? 0.08 : 0.07, S = 88;
  let cells = "", pts = [];
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    const x = i * S, y = j * S, cx = x + S / 2, cy = y + S / 2;
    cells += `<rect x="${x}" y="${y}" width="${S}" height="${S}" fill="${tint[i + 2 * j]}"/>`;
    pts.push(...dotLine(x, y, x + S, y, 5.5), ...dotLine(x, y, x, y + S, 5.5));
    if ((i + j) % 2 === 0) pts.push(...dotFlower(cx, cy, 0.95));
    else {
      pts.push(...dotDiamond(cx, cy, 32, 5), ...dotDiamond(cx, cy, 10, 5), [cx, cy]);
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pts.push([cx + 33 * a, cy + 33 * b], [cx + 28 * a, cy + 35 * b], [cx + 35 * a, cy + 28 * b]);
    }
  }
  return tile(176, 176, `<g fill-opacity="${o}">${cells}</g><path d="${dots(pts, 1.1)}" fill="${thread(t)}" fill-opacity="${t.light ? 0.19 : 0.17}"/>`);
};
// Sungudi jaal: a doubled dotted trellis, a mango in each diamond and a rosette where they meet.
const sungudiJaal = (t) => {
  const pts = [];
  for (const off of [-3, 3]) {
    const q = off * Math.SQRT2;
    pts.push(...dotLine(0, 60 + q, 60 + q, 0, 4.5), ...dotLine(60 - q, 0, 120, 60 - q, 4.5), ...dotLine(120, 60 + q, 60 + q, 120, 4.5), ...dotLine(60 - q, 120, 0, 60 - q, 4.5));
  }
  pts.push(...dotMango(58, 62, 0.95));
  for (const [x, y] of [[0, 0], [120, 0], [0, 120], [120, 120]]) pts.push(...dotRing(x, y, 7, 10), ...dotRing(x, y, 15, 18), [x, y]);
  return tile(120, 120, `<path d="${dots(pts, 1)}" fill="${thread(t)}" fill-opacity="${t.light ? 0.18 : 0.16}"/>`);
};

// ---- Surface textures -----------------------------------------------------------------
// A small seeded random, so every texture is drawn the same way on every visit.
const seeded = (n) => () => ((n = (n + 0x6d2b79f5) | 0), (((n ^ (n >>> 15)) * (1 | n)) >>> 0) / 4294967296);
// Draw a mark at (x, y) and again wherever it crosses the tile's edge, so tiles join without seams.
const wrap = (S, x, y, draw) => [-S, 0, S].flatMap((dx) => [-S, 0, S].map((dy) => draw(x + dx, y + dy))).join("");
const light = (t) => (t.light ? "#5a3216" : "#fbf2e0");

// Chaanam: the cow-dung wash a kolam is drawn on, swept on by hand in overlapping arcs.
const chaanam = (t) => {
  const S = 260, r = seeded(11);
  let arcs = "";
  for (let i = 0; i < 40; i++) {
    const cx = r() * S, cy = r() * S, R = 50 + r() * 70, a0 = r() * 6.28, span = 0.45 + r() * 0.55, w = 14 + r() * 16;
    const c = r() < 0.5 ? (t.light ? "#3d2a12" : "#000") : light(t), o = f2(t.light ? 0.03 + r() * 0.03 : 0.04 + r() * 0.04);
    arcs += wrap(S, cx, cy, (x, y) => {
      const p = (a) => `${f2(x + R * Math.cos(a))} ${f2(y + R * Math.sin(a))}`;
      return `<path d="M${p(a0)}A${f2(R)} ${f2(R)} 0 0 1 ${p(a0 + span)}" stroke="${c}" stroke-opacity="${o}" stroke-width="${f2(w)}"/>`;
    });
  }
  return svgURL(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><filter id="b"><feGaussianBlur stdDeviation="4"/></filter><g fill="none" stroke-linecap="round" filter="url(#b)">${arcs}</g></svg>`);
};
// Egg plaster: polished lime, a faint fine mottle and long shallow trowel strokes, under a soft sheen.
const eggPlaster = (t) => {
  const S = 320, r = seeded(5);
  let strokes = "";
  for (let i = 0; i < 9; i++) {
    const x = r() * S, y = r() * S, L = 90 + r() * 120, bow = 8 + r() * 14;
    strokes += wrap(S, x, y, (a, b) => `<path d="M${f2(a)} ${f2(b)}q${f2(L / 2)} ${f2(-bow)} ${f2(L)} 0" stroke-width="${f2(10 + r() * 10)}"/>`);
  }
  const ink = t.light ? "0 0 0 0 .3  0 0 0 0 .2  0 0 0 0 .1" : "0 0 0 0 1  0 0 0 0 .97  0 0 0 0 .92";
  const tex = svgURL(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><filter id="m"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="3" seed="3" stitchTiles="stitch"/><feColorMatrix values="${ink}  .22 0 0 0 -.07"/></filter><filter id="b"><feGaussianBlur stdDeviation="3"/></filter>` +
    `<rect width="100%" height="100%" filter="url(#m)"/><g fill="none" stroke="${t.light ? "#fff" : "#fbf2e0"}" stroke-opacity="${t.light ? 0.16 : 0.035}" stroke-linecap="round" filter="url(#b)">${strokes}</g></svg>`);
  const hi = t.light ? "rgba(255,255,255,.4)" : "rgba(255,248,235,.07)", lo = t.light ? "rgba(90,50,20,.05)" : "rgba(0,0,0,.1)";
  return `${tex}, radial-gradient(ellipse 70% 55% at 28% 18%, ${hi}, transparent 70%) fixed, linear-gradient(170deg, transparent 40%, ${lo}) fixed`;
};
// Stucco relief: sand-floated lime that catches the light from the upper left, raised, not printed.
const stucco = (t) => {
  const k = t.light ? 0.26 : 0.3;
  return svgURL(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><filter id="s" x="0" y="0" width="100%" height="100%">` +
    `<feTurbulence type="fractalNoise" baseFrequency=".22" numOctaves="2" seed="9" stitchTiles="stitch" result="n"/>` +
    `<feDiffuseLighting in="n" surfaceScale="1.3" lighting-color="#fff" result="l"><feDistantLight azimuth="225" elevation="52"/></feDiffuseLighting>` +
    `<feColorMatrix in="l" result="hi" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  ${k} 0 0 0 ${f2(-0.8 * k)}"/>` +
    `<feColorMatrix in="l" result="lo" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${-k} 0 0 0 ${f2(0.8 * k)}"/>` +
    `<feMerge><feMergeNode in="lo"/><feMergeNode in="hi"/></feMerge></filter><rect width="100%" height="100%" filter="url(#s)"/></svg>`);
};
// Korai paai: the Pattamadai grass mat, fine reeds across, cotton warp down, a coloured band now and then.
const korai = (t) => {
  const c = light(t);
  let reeds = "";
  for (let y = 1.5; y < 96; y += 3) reeds += `M0 ${y}H80`;
  return tile(80, 96, `<path d="${reeds}" stroke="${c}" stroke-opacity="${t.light ? 0.032 : 0.03}" stroke-width="1.4"/>` +
    `<path d="M0 .5V96M40.5 0V96" stroke="${t.light ? "#000" : "#000"}" stroke-opacity="${t.light ? 0.05 : 0.1}"/>` +
    `<rect y="39" width="80" height="9" fill="#b3261e" fill-opacity="${t.light ? 0.1 : 0.14}"/><rect y="87" width="80" height="3" fill="#2e7d32" fill-opacity="${t.light ? 0.1 : 0.16}"/>`);
};
// Olai: a palm-leaf manuscript, long fibres running across, the string hole's faint rings.
const olai = (t) => {
  const S = 300, H = 120, r = seeded(21), c = light(t);
  let f = "";
  for (let i = 0; i < 60; i++) {
    const x = r() * S, y = r() * H, L = 30 + r() * 140, o = f2(0.02 + r() * 0.04);
    f += [-S, 0, S].map((dx) => `<path d="M${f2(x + dx)} ${f2(y)}h${f2(L)}" stroke-opacity="${o}"/>`).join("");
  }
  return tile(S, H, `<g stroke="${c}" stroke-width=".9">${f}</g><path d="M0 40.5H300M0 80.5H300" stroke="${c}" stroke-opacity=".035"/>`);
};
// Granite: temple-floor stone, salt-and-pepper flecks.
const granite = (t) => {
  const S = 160, r = seeded(44);
  let d = "", w = "";
  for (let i = 0; i < 260; i++) {
    const x = f2(r() * S), y = f2(r() * S), s = f2(0.4 + r() * 1.1);
    if (r() < 0.55) d += `M${x} ${y}h${s}v${s}h${-s}z`; else w += `M${x} ${y}h${s}v${s}h${-s}z`;
  }
  return tile(S, S, `<path d="${d}" fill="#000" fill-opacity="${t.light ? 0.13 : 0.26}"/><path d="${w}" fill="${t.light ? "#fff" : "#fbf2e0"}" fill-opacity="${t.light ? 0.3 : 0.16}"/>`);
};
// Khadi: handspun cotton, an even crosshatch with thick slubs where the spinning wavered.
const khadi = (t) => {
  const S = 120, r = seeded(55), c = light(t);
  let g = "", s = "";
  for (let i = 1; i < S; i += 2) g += `M0 ${i}H${S}M${i} 0V${S}`;
  for (let i = 0; i < 26; i++) {
    const x = f2(r() * S), y = Math.floor(r() * 60) * 2 + 1, L = f2(6 + r() * 18), v = r() < 0.5;
    s += wrap(S, x, y, (a, b) => (v ? `M${b} ${f2(a)}v${L}` : `M${f2(a)} ${b}h${L}`));
  }
  return tile(S, S, `<path d="${g}" stroke="${c}" stroke-opacity="${t.light ? 0.035 : 0.025}" stroke-width=".7"/><path d="${s}" stroke="${c}" stroke-opacity="${t.light ? 0.09 : 0.07}" stroke-width="1.5" stroke-linecap="round"/>`);
};

// ---- Walls of India --------------------------------------------------------------------
const noiseTile = (S, body) => svgURL(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}">${body}</svg>`);
// Araish: Rajasthan's marble-dust lime, burnished glass-smooth, with the faintest veins.
const araish = (t) => noiseTile(360,
  `<filter id="v"><feTurbulence type="turbulence" baseFrequency=".006 .018" numOctaves="3" seed="12" stitchTiles="stitch"/><feColorMatrix values="${t.light ? "0 0 0 0 .35  0 0 0 0 .3  0 0 0 0 .25" : "0 0 0 0 1  0 0 0 0 .97  0 0 0 0 .92"}  -1.8 0 0 0 ${t.light ? 0.26 : 0.2}"/></filter><rect width="100%" height="100%" filter="url(#v)"/>`);
// Thappi: lime tapped flat as it dries, leaving soft shallow dents.
const thappi = (t) => {
  const S = 240, r = seeded(61);
  let d = "";
  for (let i = 0; i < 70; i++) {
    const x = r() * S, y = r() * S, R = f2(5 + r() * 7);
    d += wrap(S, x, y, (a, b) => `<circle cx="${f2(a)}" cy="${f2(b)}" r="${R}" fill="url(#g)"/>`);
  }
  const hi = t.light ? "#fff" : "#fbf2e0";
  return noiseTile(S, `<radialGradient id="g" cx=".62" cy=".64" r=".6"><stop offset="0" stop-color="${hi}" stop-opacity="${t.light ? 0.28 : 0.06}"/><stop offset=".55" stop-color="#000" stop-opacity="${t.light ? 0.03 : 0.07}"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>${d}`);
};
// Lippan: Kutch mud relief, raised lines in diamonds with small round mirrors set in.
const lippan = (t) => {
  const hi = light(t), o = t.light ? 0.1 : 0.09;
  const rel = (d) => `<path d="${d}" fill="none" stroke="#000" stroke-opacity="${t.light ? 0.06 : 0.16}" stroke-width="2.2" transform="translate(.9 .9)"/><path d="${d}" fill="none" stroke="${hi}" stroke-opacity="${o}" stroke-width="2"/>`;
  return tile(72, 72, rel("M36 4L68 36L36 68L4 36Z") + rel("M36 18L54 36L36 54L18 36Z") +
    `<g fill="${t.light ? "#fff" : "#ffffff"}" fill-opacity="${t.light ? 0.4 : 0.24}" stroke="${hi}" stroke-opacity="${o}" stroke-width="1.4"><circle cx="36" cy="36" r="3.4"/><circle cx="0" cy="0" r="2.6"/><circle cx="72" cy="0" r="2.6"/><circle cx="0" cy="72" r="2.6"/><circle cx="72" cy="72" r="2.6"/></g>`);
};
// Ekra: Assam's reed-and-bamboo wall, the reeds showing through a thin plaster, tied in bands.
const ekra = (t) => {
  const r = seeded(91), c = light(t);
  let reeds = "";
  for (let x = 2; x < 96; x += 4 + Math.floor(r() * 2)) reeds += `M${x} 0V120`;
  return tile(96, 120, `<path d="${reeds}" stroke="${c}" stroke-opacity="${t.light ? 0.04 : 0.035}" stroke-width="2.2"/><path d="${reeds}" stroke="#000" stroke-opacity="${t.light ? 0.025 : 0.05}" stroke-width=".6" transform="translate(1.4 0)"/>` +
    `<rect y="56" width="96" height="6" fill="${t.light ? "#8a5a2a" : "#000"}" fill-opacity="${t.light ? 0.08 : 0.14}"/>`);
};
// Terracotta: thin Bengal temple bricks laid in courses with fine lime joints.
const terracotta = (t) => {
  const joint = t.light ? "#fff" : "#fbf2e0", br = "#b4532a";
  let b = "";
  for (let row = 0; row < 6; row++) for (let i = -1; i < 4; i++) {
    const x = i * 30 + (row % 2) * 15, y = row * 10, tone = ((i * 7 + row * 3) % 5) / 5;
    b += `<rect x="${x + 0.6}" y="${y + 0.6}" width="28.8" height="8.8" fill="${br}" fill-opacity="${f2((t.light ? 0.07 : 0.1) + tone * 0.06)}"/>`;
  }
  return tile(90, 60, `<rect width="90" height="60" fill="${joint}" fill-opacity="${t.light ? 0.15 : 0.08}"/>${b}`);
};
// Jaisalmer: golden sandstone, laid down in fine wavering beds.
const jaisalmer = (t) => noiseTile(300,
  `<filter id="s"><feTurbulence type="fractalNoise" baseFrequency=".002 .06" numOctaves="3" seed="15" stitchTiles="stitch"/><feColorMatrix values="${t.light ? "0 0 0 0 .55  0 0 0 0 .38  0 0 0 0 .12" : "0 0 0 0 1  0 0 0 0 .85  0 0 0 0 .55"}  .7 0 0 0 -.25"/></filter><rect width="100%" height="100%" filter="url(#s)" opacity="${t.light ? 0.5 : 0.4}"/>`);
// Kota stone: big flags of blue-grey limestone, faintly clouded, with thin joints.
const kota = (t) => noiseTile(320,
  `<filter id="k"><feTurbulence type="fractalNoise" baseFrequency=".012" numOctaves="3" seed="27" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .55  0 0 0 0 .68  0 0 0 0 .7  .5 0 0 0 -.17"/></filter><rect width="100%" height="100%" filter="url(#k)" opacity="${t.light ? 0.6 : 0.5}"/>` +
  `<path d="M0 .5H320M0 160.5H320M.5 0V160M160.5 160V320" stroke="#000" stroke-opacity="${t.light ? 0.08 : 0.2}" stroke-width="1.2"/>`);

export const PATTERNS = [
  { id: "plain", name: "Plain", note: "The floor colour, nothing on it", make: () => "none" },
  { id: "grain", name: "Lime wash", note: "Whitewashed lime, softly uneven", make: (t) => grain(t) },
  { id: "powder", name: "Powder pulli", note: "The dot grid in rice flour, before the line", make: powderPulli },
  { id: "chaanam", name: "Chaanam", note: "The swept cow-dung wash a kolam is drawn on", make: chaanam },
  { id: "plaster", name: "Egg plaster", note: "Polished Chettinad lime, trowel strokes and sheen", make: eggPlaster },
  { id: "stucco", name: "Stucco relief", note: "Sand-floated lime, lit from the side", make: stucco },
  { id: "granite", name: "Granite speckle", note: "Temple-floor salt and pepper", make: granite },
  { id: "araish", name: "Araish", note: "Rajasthan's burnished marble-dust lime", make: araish },
  { id: "thappi", name: "Thappi", note: "Lime tapped flat as it dries", make: thappi },
  { id: "lippan", name: "Lippan", note: "Kutch mud relief with little mirrors", make: lippan },
  { id: "ekra", name: "Ekra", note: "Assam reed wall under thin plaster", make: ekra },
  { id: "terracotta", name: "Terracotta", note: "Thin Bengal temple bricks", make: terracotta },
  { id: "jaisalmer", name: "Jaisalmer stone", note: "Golden sandstone in fine beds", make: jaisalmer },
  { id: "kota", name: "Kota stone", note: "Blue-grey limestone flags", make: kota },
  { id: "korai", name: "Korai paai", note: "Pattamadai grass mat", make: korai },
  { id: "olai", name: "Olai", note: "Palm-leaf manuscript fibres", make: olai },
  { id: "khadi", name: "Khadi", note: "Handspun cotton with slubs", make: khadi },
  { id: "kaavi", name: "Kaavi wall", note: "Red-ochre and lime temple-wall stripes", make: kaavi },
  { id: "pulli", name: "Pulli", note: "A quiet grid of dots, ready for a line", make: (t) => svgURL(`<svg xmlns="http://www.w3.org/2000/svg" width="34" height="34"><circle cx="17" cy="17" r="1.6" fill="${t.ink}" fill-opacity=".16"/></svg>`) },
  { id: "lattice", name: "Lattice", note: "Fine diagonal lines, like a ruled floor", make: (t) => svgURL(`<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"><path d="M0 0L48 48M48 0L0 48" stroke="${t.ink}" stroke-opacity=".07" stroke-width="1"/><circle cx="24" cy="0" r="1.5" fill="${t.ink}" fill-opacity=".12"/><circle cx="0" cy="24" r="1.5" fill="${t.ink}" fill-opacity=".12"/><circle cx="48" cy="24" r="1.5" fill="${t.ink}" fill-opacity=".12"/><circle cx="24" cy="48" r="1.5" fill="${t.ink}" fill-opacity=".12"/></svg>`) },
  { id: "kolam", name: "Kolam", note: "Small kolams scattered across the floor", make: (t) => svgURL(kolamTile(t.ink, 3, "184c")) },
  { id: "kodu", name: "Kodu", note: "Chettinad cotton stripes", make: kodu },
  { id: "venkatagiri", name: "Venkatagiri", note: "Tiny zari butis on fine cotton", make: venkatagiri },
  { id: "chinnalampattu", name: "Chinnalampattu", note: "Madurai cotton checks", make: chinnalampattu },
  { id: "palum", name: "Paalum pazhamum", note: "Red and yellow checks, green and zari threads", make: (t) => weave(104, "#f2b01e", t.light ? 0.12 : 0.085, [["#2e7d32", t.light ? 0.3 : 0.34, 1.2, 0.6], [ZARI, 0.26, 0.7, 3]]) },
  { id: "koorai", name: "Koorainadu", note: "Red and white checks", make: (t) => weave(72, t.light ? "#b3261e" : "#ffffff", t.light ? 0.07 : 0.05, [[t.light ? "#b3261e" : "#ffffff", 0.14, 0.9, 0.5]]) },
  { id: "kandangi", name: "Kandangi", note: "Chettinad black checks, mustard lines", make: (t) => weave(112, "#160d06", t.light ? 0.07 : 0.11, [["#d9a21b", t.light ? 0.32 : 0.26, 2.2, 1.1]]) },
  { id: "kalyanam", name: "Kalyanam kattam", note: "Wedding checks with gold motifs", make: kalyanam },
  { id: "narayanpet", name: "Narayanpet", note: "Small checks with temple rows", make: narayanpet },
  { id: "mayilkann", name: "Mayilkann", note: "Peacock-eye diamond mesh, softly blurred", make: (t) => tile(30, 30, `<filter id="s" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="1"/></filter><g filter="url(#s)"><path d="M15 3L27 15L15 27L3 15Z" fill="none" stroke="${zari(t)}" stroke-opacity="${t.light ? 0.17 : 0.13}" stroke-width="1.1"/><circle cx="15" cy="15" r="1.6" fill="${t.ink}" fill-opacity=".1"/></g>`) },
  { id: "ikat", name: "Pochampally ikat", note: "Diamonds with bleeding edges", make: ikat },
  { id: "sungudi", name: "Sungudi", note: "Madurai tie-dye rings", make: sungudi },
  { id: "sungudikattam", name: "Sungudi kattam", note: "Tie-dye flowers and diamonds in squares", make: sungudiKattam },
  { id: "sungudijaal", name: "Sungudi jaal", note: "Tie-dye trellis with mangoes", make: sungudiJaal },
  { id: "athangudi", name: "Athangudi", note: "Chettinad floor tiles", make: athangudi },
  { id: "toda", name: "Toda", note: "Nilgiri red and black stitching", make: toda },
  { id: "kasuti", name: "Kasuti butta", note: "Cross-stitch diamonds, far apart", make: kasutiButta },
  { id: "gopurambutta", name: "Gopuram butta", note: "Small woven gopurams, far apart", make: gopuramButta },
  { id: "jaali", name: "Jaali", note: "A carved wooden window grille", make: jaali },
  { id: "butta", name: "Butta", note: "Small flower sprigs, far apart", make: (t) => tile(200, 200, `<g opacity="${t.light ? 0.34 : 0.45}">` + sprig(50, 56, t) + sprig(150, 156, t) + `</g>`) },
];

// ---- How much kolam the visitor has drawn ----------------------------------------
// Asked once, in the studio. It only changes where things start, never what is there.
const LEVEL_KEY = "openkolam-level";
export const LEVELS = [["new", "Never"], ["some", "A few"], ["many", "Many"]];
export function getLevel() { try { return localStorage.getItem(LEVEL_KEY); } catch { return null; } }
export function setLevel(l) { try { localStorage.setItem(LEVEL_KEY, l); } catch {} }

// ---- The saved choice ------------------------------------------------------------
// The studio sends a first visit to the library; any page seen marks the visit.
try { localStorage.setItem("openkolam-seen", "1"); } catch {}
const KEY = "openkolam-theme";
function saved() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}
const pick = saved();
if (pick.pattern === "frame") { pick.edge = "frame"; pick.pattern = "grain"; } // the frame used to be a background
export const THEME = THEMES.find((t) => t.id === pick.theme) || THEMES[0];
export const PATTERN = PATTERNS.find((p) => p.id === pick.pattern) || PATTERNS[0];
export const EDGE = EDGES.find((e) => e.id === pick.edge) || EDGES[0];

// What the kolam itself is drawn in.
export const MEDIA = [
  { id: "arisi", name: "Arisi podi", note: "Coarse rice flour, grainy and bright" },
  { id: "podi", name: "Podi", note: "Everyday kolam powder: soft edges, a little wavering" },
  { id: "fine", name: "Fine podi", note: "Very fine powder: it scatters, loose grains either side of the line" },
  { id: "maavu", name: "Maavu", note: "Wet rice batter, thick and smooth" },
  { id: "semman", name: "Semman", note: "White edged in red ochre" },
  { id: "colour", name: "Colour podi", note: "Rangoli colours along the line" },
  { id: "chalk", name: "Chalk", note: "Dry chalk, broken and dusty" },
  { id: "rangoli", name: "Rangoli", note: "Colour powder fills the spaces, a white line over it" },
  { id: "marker", name: "Marker", note: "Clean, even, modern" },
];
export let MEDIUM = MEDIA.find((m) => m.id === pick.medium) || MEDIA[0];

// Rangoli colours: a different set for each kolam (mix), one of the sets, or the visitor's own.
const HEX = /^#[0-9a-f]{6}$/i;
export const MINE_MAX = 9;
export let MINE = Array.isArray(pick.mine) && pick.mine.filter((c) => HEX.test(c)).length >= 2 ? pick.mine.filter((c) => HEX.test(c)).slice(0, MINE_MAX) : ["#1c2f80", "#d6336c", "#f59f00", "#2b9a66"];
export const PALETTES = [{ id: "mix", name: "Each kolam its own", note: "A different set of colours for every kolam" }, ...RANGOLI_SETS, { id: "mine", name: "Your own", note: "The colours you choose below" }];
export let PALETTE = PALETTES.some((p) => p.id === pick.palette) ? pick.palette : "mix";
/** The colours rangoli is filled with, middle outward; null for a different set per kolam. */
export const paletteColours = (id = PALETTE) => (id === "mine" ? MINE.slice() : RANGOLI_SETS.find((p) => p.id === id)?.colours || null);
/** Choose the rangoli colours (and, for "mine", what they are), and remember them. */
export function setPalette(id, mine) { PALETTE = id; if (mine) MINE = mine.filter((c) => HEX.test(c)).slice(0, MINE_MAX); remember(); }

/** CSS background layers for a floor: the edge over the repeating background. box is a preview's size; leave it out for the page. */
export function layers(theme, pattern, edge, box) {
  const e = box ? edgeLayer(theme, edge, { ...box, k: 0.5 }) : edgeLayer(theme, edge, { w: innerWidth, h: innerHeight, fixed: true });
  return [e, pattern.make(theme)].filter((l) => l && l !== "none").join(", ") || "none";
}

// ---- Textures drawn once ------------------------------------------------------------
// Noise textures (lime wash, chaanam, granite…) are SVG filters the browser works out afresh on
// every page it opens. After the first time, a picture of the tile is kept and used instead.
const RASTER_KEY = "openkolam-raster";
const DPR = typeof devicePixelRatio === "number" ? Math.min(2, Math.ceil(devicePixelRatio)) : 1;
const SVG_URL = /url\("data:image\/svg\+xml,([^"]+)"\)/g;
const noisy = (enc) => /fe(Turbulence|GaussianBlur|DisplacementMap)/.test(enc);
const keyOf = (enc) => { let h = 0; for (let i = 0; i < enc.length; i++) h = (Math.imul(31, h) + enc.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + "." + enc.length + "@" + DPR; };
function rasters() { try { return JSON.parse(localStorage.getItem(RASTER_KEY)) || {}; } catch { return {}; } }
/** The CSS with every noise tile that has a saved picture swapped for it. */
function rastered(css) {
  const saved = rasters();
  return css.replace(SVG_URL, (m, enc) => {
    const pic = noisy(enc) && saved[keyOf(enc)];
    return !pic ? m : DPR > 1 ? `image-set(url("${pic}") ${DPR}x)` : `url("${pic}")`;
  });
}
/** Draw this page's noise tiles to pictures, keep them (only the current floor's), and use them. */
async function rasterize(css) {
  const want = [...css.matchAll(SVG_URL)].map((m) => m[1]).filter(noisy);
  if (!want.length) return;
  const old = rasters(), next = {};
  for (const enc of want) {
    const k = keyOf(enc);
    if (old[k]) { next[k] = old[k]; continue; }
    try {
      const img = new Image();
      img.src = "data:image/svg+xml," + enc;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = img.naturalWidth * DPR;
      c.height = img.naturalHeight * DPR;
      if (!c.width || c.width * c.height > 1200 * 1200) continue;
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      let pic = c.toDataURL("image/webp", 0.86);
      if (!pic.startsWith("data:image/webp")) pic = c.toDataURL("image/png");
      next[k] = pic;
    } catch {}
  }
  try { localStorage.setItem(RASTER_KEY, JSON.stringify(next)); } catch { try { localStorage.removeItem(RASTER_KEY); } catch {} return; }
  if (css === shownCSS) document.documentElement.style.setProperty("--pattern", rastered(css));
}
let shownCSS = "";

/** Put a floor, a background and an edge on the page (and remember them when save is set). */
let shown = [THEME, PATTERN, EDGE];
function remember(theme = shown[0], pattern = shown[1], edge = shown[2]) {
  try { localStorage.setItem(KEY, JSON.stringify({ theme: theme.id, pattern: pattern.id, edge: edge.id, medium: MEDIUM.id, palette: PALETTE, mine: MINE })); } catch {}
}
/** Choose the medium kolams are drawn in, and remember it. */
export function setMedium(m) { MEDIUM = m; remember(); }
export function applyTheme(theme = THEME, pattern = PATTERN, edge = EDGE, { save = false } = {}) {
  shown = [theme, pattern, edge];
  const r = document.documentElement.style;
  r.setProperty("--oxide", theme.bg);
  r.setProperty("--flour", theme.ink);
  r.setProperty("--brown", theme.accent);
  r.setProperty("--deep", theme.deep);
  r.setProperty("--hi", theme.hi);
  r.setProperty("--ok", theme.ok);
  r.setProperty("--no", theme.no);
  shownCSS = layers(theme, pattern, edge);
  const fast = rastered(shownCSS);
  r.setProperty("--pattern", fast);
  // Draw the pictures once the page is up, when nothing else is waiting.
  if (fast.includes("feTurbulence") || fast.includes("feGaussianBlur") || fast.includes("feDisplacementMap")) {
    const css = shownCSS;
    (window.requestIdleCallback || ((f) => setTimeout(f, 1500)))(() => rasterize(css), { timeout: 4000 });
  }
  r.setProperty("--frame", edge.pad.map((p) => p + "px").join(" "));
  r.setProperty("--frame-top", edge.pad[0] + "px");
  r.setProperty("--frame-side", edge.pad[1] + "px");
  r.setProperty("--frame-bottom", edge.pad[2] + "px");
  r.colorScheme = theme.light ? "light" : "dark";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme.bg);
  if (save) remember(theme, pattern, edge);
}
applyTheme();
let redraw;
addEventListener("resize", () => { if (!shown[2].draw) return; clearTimeout(redraw); redraw = setTimeout(() => applyTheme(...shown), 120); });

// Kept for older imports: the colours of the chosen floor.
export const FLOUR = THEME.ink, BROWN = THEME.accent, OXIDE = THEME.bg, HI = THEME.hi;
export const LOOPS = [THEME.ink, ...(THEME.light ? LIGHT_LOOPS : DARK_LOOPS)];

// On a phone the kolam is small, so a line in proportion to the dots looks heavy: draw it thinner.
export const SMALL = typeof matchMedia === "function" ? matchMedia("(max-width: 600px)") : { matches: false, addEventListener() {} };
export const thin = () => (SMALL.matches ? 0.62 : 1);

/** Kolam drawing options for the chosen floor. */
export const kolamFor = (t) => ({
  line: t.ink,
  dot: t.ink,
  gap: t.ink,
  tip: t.light ? t.bg : "#ffffff",
  ornament: true,
  ornFill: t.light ? t.hi : t.accent,
  loopColors: [t.ink, ...(t.light ? LIGHT_LOOPS : DARK_LOOPS)],
  wobble: 0.1,
  sparkle: !t.light,
  medium: MEDIUM.id,
  semman: t.light ? "#b5432a" : "#e8703f",
  palette: paletteColours(),
});
export const KOLAM = kolamFor(THEME);

// ---- Header ----------------------------------------------------------------------
export function mountWordmark() {
  // Pillayar suzhi: the small உ written at the top of a page before anything else.
  if (!document.querySelector(".suzhi")) {
    const s = document.createElement("div");
    s.className = "suzhi";
    s.lang = "ta";
    s.title = "Pillayar suzhi";
    s.setAttribute("aria-hidden", "true");
    // Written in fine podi, like the name under it: a solid core with loose grains at its edges.
    const L = [["far", 2.6, 8, -5.6, 1.6], ["mid", 1.3, 6, -2.6, 0.9], ["core", 0, 3, -0.35, 0.3]];
    const defs = L.map(([n, , k, b, disp], i) => `<filter id="suzhi${n}" x="-30%" y="-30%" width="160%" height="160%"><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="1" seed="${17 + i}" result="n"/><feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${k} 0 0 0 ${b}" result="g"/><feDisplacementMap in="SourceGraphic" in2="n" scale="${disp}" xChannelSelector="R" yChannelSelector="G" result="d"/><feComposite in="d" in2="g" operator="in"/></filter>`).join("");
    const glyph = L.map(([n, sw]) => `<text x="22" y="31" text-anchor="middle" filter="url(#suzhi${n})" stroke="currentColor" stroke-width="${sw}" stroke-linejoin="round">உ</text>`).join("");
    s.innerHTML = `<svg viewBox="0 0 44 40" width="44" height="40" fill="currentColor" font-family="'Hind Madurai',sans-serif" font-size="32" font-weight="500"><defs>${defs}</defs>${glyph}</svg>`;
    // Inside the header, so page layouts that count the body's children are untouched.
    (document.querySelector("header") || document.body).prepend(s);
  }
  const el = document.querySelector("[data-wordmark]");
  el.innerHTML = wordmarkSVG({ layout: "line", stroke: 1.7, podi: true });
  // The drawing leaves room round the letters for the podi grain; pull the logo left by
  // that much so the first stroke lines up with the page edge, like the Menu button on the right.
  const svg = el.querySelector("svg.wm");
  if (svg) try {
    const vb = svg.viewBox.baseVal, sw = 0.85;
    const left = Math.min(...[...svg.querySelectorAll("path,circle")].map((e) => e.getBBox().x).filter(Number.isFinite));
    if (vb.width && Number.isFinite(left)) svg.style.marginLeft = `calc(var(--wm) * ${(-(left - sw - vb.x) / vb.width).toFixed(4)})`;
  } catch {}
  el.classList.add("pre", "draw");
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove("pre")));
  wireNav(el);
}

/** Point the Learn and Maths links in the header at one kolam ("#k-12" or "#s-…"). */
export function setKolamLinks(hash) {
  for (const a of document.querySelectorAll("[data-nav=learn]")) a.href = "learn.html" + hash;
  for (const a of document.querySelectorAll("[data-nav=maths]")) a.href = "maths.html" + hash;
  for (const a of document.querySelectorAll("[data-nav=use]")) a.href = "use.html" + hash;
  for (const a of document.querySelectorAll("[data-nav=play]")) a.href = "playground.html" + hash;
}

// ---- The floor switch, next to Menu ---------------------------------------------------
const swatch = (t, size = 22) => `<svg viewBox="0 0 22 22" width="${size}" height="${size}" aria-hidden="true"><clipPath id="sw-${t.id}-${size}"><circle cx="11" cy="11" r="10"/></clipPath><g clip-path="url(#sw-${t.id}-${size})"><rect width="22" height="22" fill="${t.bg}"/><path d="M22 0V22H0Z" fill="${t.ink}"/></g><circle cx="11" cy="11" r="10" fill="none" stroke="currentColor" stroke-opacity=".55" stroke-width="1"/></svg>`;
// A few of each, to try on the spot; everything else is on the Themes page.
const QUICK = {
  texture: ["plain", "grain", "chaanam", "plaster", "granite", "terracotta", "kota"],
  fabric: ["khadi", "korai", "chinnalampattu", "kandangi", "ikat", "sungudi"],
};
function floorPicker() {
  const wrap = document.createElement("span");
  wrap.className = "floorpick";
  const name = () => shown[0].name;
  wrap.innerHTML = `<button class="floorbtn" aria-haspopup="true" aria-expanded="false"></button><div class="floormenu" role="dialog" aria-label="The floor" hidden></div>`;
  const btn = wrap.querySelector(".floorbtn"), menu = wrap.querySelector(".floormenu");
  const label = () => { btn.innerHTML = swatch(shown[0]); btn.setAttribute("aria-label", `Floor: ${name()}. Change it`); btn.title = `Floor: ${name()}`; };
  label();
  // The floor and the podi are drawn into every kolam: when either changes, the page is drawn
  // again as the menu closes. Backgrounds and edges change at once.
  let redraw = false;
  const set = (t = shown[0], p = shown[1], e = shown[2]) => { if (t !== shown[0]) redraw = true; applyTheme(t, p, e, { save: true }); label(); fill(); };
  const pick = (title, items, html) => `<p>${title}</p><div class="row">${items.map(html).join("")}</div>`;
  function fill() {
    const [t, p, e] = shown, box = { w: 44, h: 30 };
    const pats = (ids) => ids.map((id) => PATTERNS.find((x) => x.id === id)).filter(Boolean);
    menu.innerHTML = `<button class="surprise" data-act="surprise">Surprise me</button>`
      + pick("Floor", THEMES, (x) => `<button class="dot" data-floor="${x.id}" aria-pressed="${x === t}" title="${x.name}" aria-label="${x.name}">${swatch(x, 22)}</button>`)
      + pick("Texture", pats(QUICK.texture), (x) => `<button class="tile" data-pat="${x.id}" aria-pressed="${x === p}" title="${x.name}" aria-label="${x.name}"></button>`)
      + pick("Fabric", pats(QUICK.fabric), (x) => `<button class="tile" data-pat="${x.id}" aria-pressed="${x === p}" title="${x.name}" aria-label="${x.name}"></button>`)
      + pick("Edge", EDGES.slice(0, 7), (x) => `<button class="tile" data-edge="${x.id}" aria-pressed="${x === e}" title="${x.name}" aria-label="${x.name}"></button>`)
      + pick("Drawn in", MEDIA, (x) => `<button class="word" data-med="${x.id}" aria-pressed="${x === MEDIUM}">${x.name}</button>`)
      + `<a href="themes.html">All options in Themes</a>`;
    // The pictures go in through the style object: their CSS holds quotes an attribute cannot.
    for (const el of menu.querySelectorAll("[data-pat]")) el.style.background = `${layers(t, PATTERNS.find((x) => x.id === el.dataset.pat), EDGES[0], box)}, ${t.bg}`;
    for (const el of menu.querySelectorAll("[data-edge]")) el.style.background = `${layers(t, p, EDGES.find((x) => x.id === el.dataset.edge), box)}, ${t.bg}`;
  }
  const shut = () => {
    if (menu.hidden) return;
    menu.hidden = true; btn.setAttribute("aria-expanded", "false");
    if (redraw) location.reload();
  };
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (!menu.hidden) return shut();
    fill(); menu.hidden = false; btn.setAttribute("aria-expanded", "true");
    document.querySelector("header")?.classList.remove("menu-open");
  });
  document.addEventListener("click", (e) => { if (!e.target.closest(".floorpick")) shut(); });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !menu.hidden) { shut(); btn.focus(); } });
  menu.addEventListener("click", (e) => {
    // The menu is drawn again after each choice; keep the click from closing it.
    if (!e.target.closest("a")) e.stopPropagation();
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (d.floor) set(THEMES.find((x) => x.id === d.floor));
    else if (d.pat) set(undefined, PATTERNS.find((x) => x.id === d.pat));
    else if (d.edge) set(undefined, undefined, EDGES.find((x) => x.id === d.edge));
    else if (d.med) { setMedium(MEDIA.find((x) => x.id === d.med)); redraw = true; fill(); }
    else if (d.act === "surprise") {
      // A different floor and background; an edge about half the time.
      const any = (list, not) => { let x; do x = list[Math.floor(Math.random() * list.length)]; while (list.length > 1 && x === not); return x; };
      set(any(THEMES, shown[0]), any(PATTERNS, shown[1]), Math.random() < 0.5 ? EDGES[0] : any(EDGES.slice(1)));
    }
    menu.querySelector(`[data-${Object.keys(d)[0]}="${Object.values(d)[0]}"]`)?.focus();
  });
  return wrap;
}

// ---- The header: pinned at the top, the links behind a Menu button -----------------
function wireNav(brand) {
  const head = document.querySelector("header"), css = document.documentElement.style;
  const nav = head.querySelector("nav");
  if (nav) {
    const mb = document.createElement("button");
    mb.className = "menubtn";
    mb.setAttribute("aria-expanded", "false");
    mb.setAttribute("aria-haspopup", "true");
    nav.id ||= "site-menu";
    mb.setAttribute("aria-controls", nav.id);
    mb.innerHTML = `Menu<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    // Beside Menu: the floor, as a circle half floor and half flour. It opens a quick choice of floors.
    const side = document.createElement("span");
    side.className = "headside";
    nav.before(side);
    side.append(floorPicker(), mb);
    const shut = () => { head.classList.remove("menu-open"); mb.setAttribute("aria-expanded", "false"); };
    mb.addEventListener("click", () => mb.setAttribute("aria-expanded", String(head.classList.toggle("menu-open"))));
    document.addEventListener("click", (e) => { if (!e.target.closest(".menubtn") && !e.target.closest("header nav")) shut(); });
    addEventListener("keydown", (e) => { if (e.key === "Escape" && head.classList.contains("menu-open")) { shut(); mb.focus(); } });
    nav.addEventListener("click", (e) => { if (e.target.closest("a")) shut(); });
  }

  // The header sticks with only the wordmark showing (the suzhi above it scrolls away).
  // --stick tells sticky parts of a page how much room the header takes.
  let top = 0;
  const update = () => {
    head.classList.toggle("solid", scrollY > top + 2);
    css.setProperty("--stick", head.offsetHeight - top + "px");
  };
  const measure = () => {
    top = Math.max(0, brand.offsetTop - 6);
    css.setProperty("--head-top", -top + "px");
    update();
  };
  addEventListener("scroll", update, { passive: true });
  // A reload can land part way down the page once the browser restores the scroll.
  addEventListener("load", () => { update(); setTimeout(update, 100); setTimeout(update, 400); });
  new ResizeObserver(measure).observe(head);
  measure();
}

// Offline and installable: sw.js saves the site on the first visit (see sw.js).
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  addEventListener("load", () => navigator.serviceWorker.register(new URL("../sw.js", import.meta.url)).catch(() => {}));
}
