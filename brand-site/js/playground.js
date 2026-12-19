// The playground: Paint, for kolam. An open floor in the visitor's theme. Put the pulli down, then
// make the line with the tools, the way you want:
//   Pen      draw round the dots; the line snaps into a clean kolam line wherever your hand goes.
//   Loops    press a dot and pull: the loop stretches to the next dot and wraps it. Tap: one loop.
//   Fill     tap a closed space to fill it with colour powder.
//   Rub out  drag over the line, a loop or a colour to take it away.
// Help is off until switched on: mistakes in red, the right path, spacing and symmetry guides.
//
// Units: neighbouring dots are 2 apart and the middle of the floor is (0, 0), so a dot on the grid
// sits at (2u, 2v). The engine's grid (createGrid with cells) is built from the dots as they are.
// Each gap between two dots either crosses (0) or keeps the two loops apart (1): sikku, always.
import { createGrid, emptyState, trace, computeOrbits, pathD } from "./kolam-engine.js";
import { FLOUR, HI, LOOPS, THEME, MEDIUM, MEDIA, setMedium, mountWordmark } from "./theme.js";
import { powderFilter } from "./powder.js";
import { kolamFromHash } from "./lib-data.js";
import { LESSONS, learned, markLearned } from "./lessons.js";

mountWordmark();
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const NS = "http://www.w3.org/2000/svg";
const svgEl = (tag, attrs = {}, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
};
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const RED = THEME.no || "#ff8a78";
const snapPt = (p) => ({ x: 2 * Math.round(p.x / 2), y: 2 * Math.round(p.y / 2) });
const pkey = (p) => p.x + "," + p.y;
const STROKE = 0.2;
const REACH = 0.95; // how far either side of the pen the snapped line shows

// ---- The floor ------------------------------------------------------------------------
const board = $("#board");
const defs = svgEl("defs", {}, board);
{
  // The podi chosen in Themes, made the same way as in the Studio (kolam-render.js).
  const box = { x: "-10%", y: "-10%", width: "120%", height: "120%" };
  const f = svgEl("filter", { id: "grain", ...box }, defs);
  svgEl("feTurbulence", { type: "fractalNoise", baseFrequency: "2.4", numOctaves: "2", seed: "7", result: "n" }, f);
  svgEl("feDisplacementMap", { in: "SourceGraphic", in2: "n", scale: "0.14", xChannelSelector: "R", yChannelSelector: "G" }, f);
  const fine = svgEl("filter", { id: "fine", ...box }, defs);
  svgEl("feTurbulence", { type: "fractalNoise", baseFrequency: "0.75", numOctaves: "2", seed: "7", result: "n" }, fine);
  svgEl("feDisplacementMap", { in: "SourceGraphic", in2: "n", scale: "0.16", xChannelSelector: "R", yChannelSelector: "G", result: "d" }, fine);
  svgEl("feGaussianBlur", { in: "d", stdDeviation: "0.03" }, fine);
  [["core", 4.2, -1.55, 0.06], ["mid", 6, -3.1, 0.12], ["far", 8, -5.4, 0.22]].forEach(([k, a, b, disp], i) => {
    const sc = svgEl("filter", { id: "scatter" + k, x: "-20%", y: "-20%", width: "140%", height: "140%" }, defs);
    svgEl("feTurbulence", { type: "fractalNoise", baseFrequency: "26", numOctaves: "1", seed: String(18 + i), result: "n" }, sc);
    svgEl("feColorMatrix", { in: "n", values: `0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${a} 0 0 0 ${b}`, result: "g" }, sc);
    svgEl("feDisplacementMap", { in: "SourceGraphic", in2: "n", scale: String(disp), xChannelSelector: "R", yChannelSelector: "G", result: "d" }, sc);
    svgEl("feComposite", { in: "d", in2: "g", operator: "in" }, sc);
  });
  const wet = svgEl("filter", { id: "wet", ...box }, defs);
  svgEl("feTurbulence", { type: "fractalNoise", baseFrequency: "0.9", numOctaves: "1", seed: "10", result: "n" }, wet);
  svgEl("feDisplacementMap", { in: "SourceGraphic", in2: "n", scale: "0.1", xChannelSelector: "R", yChannelSelector: "G" }, wet);
  const chalk = svgEl("filter", { id: "chalk", ...box }, defs);
  svgEl("feTurbulence", { type: "fractalNoise", baseFrequency: "5", numOctaves: "2", seed: "14", result: "n" }, chalk);
  svgEl("feColorMatrix", { in: "n", values: "0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  4.5 0 0 0 -1.7", result: "a" }, chalk);
  svgEl("feDisplacementMap", { in: "SourceGraphic", in2: "n", scale: "0.08", xChannelSelector: "R", yChannelSelector: "G", result: "d" }, chalk);
  svgEl("feComposite", { in: "d", in2: "a", operator: "in" }, chalk);
  powderFilter(svgEl, defs, "powder");
  // Colour podi: rangoli colours running along the line.
  const rainbow = svgEl("linearGradient", { id: "colour", gradientUnits: "userSpaceOnUse", x1: -12, y1: 12, x2: 12, y2: -12 }, defs);
  [["0", "#e8336f"], [".3", "#f2a516"], [".55", "#2fa35c"], [".8", "#2f6fd6"], ["1", "#9b3fd0"]].forEach(([offset, c]) => svgEl("stop", { offset, "stop-color": c }, rainbow));
}
// Where the line has been drawn: the clean kolam shows only inside this.
const seen = svgEl("mask", { id: "seen", maskUnits: "userSpaceOnUse", x: -500, y: -500, width: 1000, height: 1000 }, defs);
const L = {};
for (const k of ["places", "fill", "guide", "ghost", "path", "kolam", "ties", "ink", "live", "marks", "dots", "aim"]) L[k] = svgEl("g", { class: k }, board);
L.kolam.setAttribute("mask", "url(#seen)");
// The places a pulli can go: a faint mark at every point of the grid, one step apart.
{
  const pat = svgEl("pattern", { id: "places", patternUnits: "userSpaceOnUse", x: -1, y: -1, width: 2, height: 2 }, defs);
  svgEl("circle", { cx: 1, cy: 1, r: 0.07, fill: FLOUR, opacity: 0.32 }, pat);
}
// Where a pulli will land: shown under the finger (or the mouse) before it is put down.
const aim = svgEl("circle", { r: 0.26, fill: "none", stroke: FLOUR, "stroke-width": 0.06, opacity: 0, "pointer-events": "none" }, L.aim);
const aimAt = (p) => {
  if (!p || S.tool !== "pulli" || !onFloor(p)) return aim.setAttribute("opacity", 0);
  const q = S.snap ? snapPt(p) : p, taken = dotNear(q, S.snap ? 0.7 : 0.5);
  aim.setAttribute("cx", q.x); aim.setAttribute("cy", q.y);
  // Over a pulli already there: a tap takes it away, so the ring goes red-ochre and wider.
  aim.setAttribute("stroke", taken ? HI : FLOUR);
  aim.setAttribute("r", taken ? 0.42 : 0.26);
  aim.setAttribute("opacity", taken ? 0.8 : 0.55);
};
let U = { x: 4, y: 4 }; // how many steps from the middle fit each way
let span = 0; // a kolam opened from the library may need more room than the usual floor
function layout() {
  const r = board.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const step = clamp(Math.min(r.width, r.height) / Math.max(9, span + 3), 18, 60), k = step / 2, w = r.width / k, h = r.height / k;
  board.setAttribute("viewBox", `${-w / 2} ${-h / 2} ${w} ${h}`);
  U = { x: Math.floor((w / 2 - 1) / 2), y: Math.floor((h / 2 - 1) / 2) };
}
new ResizeObserver(layout).observe(board);
layout();
const onFloor = (p) => Math.abs(p.x) <= 2 * U.x + 1 && Math.abs(p.y) <= 2 * U.y + 1;
const toBoard = (e) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(board.getScreenCTM().inverse()); return { x: p.x, y: p.y }; };

// ---- Colours for the fill -----------------------------------------------------------------
// Rangoli powders, the way they sit in bowls at the market; and any the visitor adds.
const POWDERS = [
  ["#c8102e", "Kumkum red"], ["#e0457b", "Rose"], ["#f28c28", "Marigold"], ["#f6c026", "Turmeric"],
  ["#8cc63f", "Parrot green"], ["#2f8f46", "Leaf"], ["#0f8b8d", "Peacock"], ["#2c3e9e", "Indigo"],
  ["#7b3fa0", "Violet"], ["#f7f1e6", "Rice white"], ["#7a4a2a", "Earth"], ["#1f1a17", "Charcoal"],
];

// ---- State --------------------------------------------------------------------------
const SAVE = "openkolam-playground";
const saved = (() => { try { return JSON.parse(localStorage.getItem(SAVE)) || {}; } catch { return {}; } })();
const S = {
  tool: "pulli", dots: [],
  ink: [],            // pen strokes, in floor units
  whole: new Set(),   // dots given their whole loop with the Loops tool
  flips: new Map(),   // gaps set by hand with the Loops tool: "x,y" of the gap -> 0 cross, 1 apart
  fills: [],          // colour powder: { x, y, c } a point inside a space and its colour
  grid: null, off: { x: 0, y: 0 }, key: "", sym: null, undo: [],
  snap: saved.snap ?? true, mirror: saved.mirror || "none", mirrorTies: !!saved.mirrorTies,
  help: { mistakes: false, path: false, spacing: false, symmetry: false, colours: false, join: false, ...(saved.help || {}) },
  hand: true, // the pen keeps the line as the hand drew it; Neaten makes it the neat one
  line: /^#[0-9a-f]{6}$/i.test(saved.line) ? saved.line : null, // the line's own colour; null: the podi's
  colour: saved.colour || POWDERS[2][0], mine: Array.isArray(saved.mine) ? saved.mine.filter((c) => /^#[0-9a-f]{6}$/i.test(c)).slice(0, 12) : [],
};
const keep = () => { try { localStorage.setItem(SAVE, JSON.stringify({ snap: S.snap, mirror: S.mirror, mirrorTies: S.mirrorTies, help: S.help, colour: S.colour, line: S.line, hand: S.hand, mine: S.mine })); } catch {} };
const snapshot = () => ({ dots: S.dots.map((d) => ({ x: d.x, y: d.y })), ink: S.ink.map((s) => s.map((p) => ({ ...p }))), whole: [...S.whole], flips: [...S.flips], fills: S.fills.map((f) => ({ ...f })) });
const remember = () => { S.undo.push(snapshot()); if (S.undo.length > 100) S.undo.shift(); };
const restore = (u) => { S.dots = u.dots; S.ink = u.ink; S.whole = new Set(u.whole); S.flips = new Map(u.flips); S.fills = u.fills; ensureGrid(); };

// ---- The grid under the dots ------------------------------------------------------------
const keyOf = () => S.dots.map((d) => pkey(snapPt(d))).sort().join(";");
function ensureGrid() {
  const key = keyOf();
  if (key === S.key && (S.grid || !S.dots.length)) return;
  S.key = key;
  if (!S.dots.length) { S.grid = null; S.sym = null; return; }
  const cells = [...new Set(key.split(";"))].map((k) => k.split(",").map((v) => +v / 2));
  const u0 = Math.min(...cells.map((c) => c[0])), v0 = Math.min(...cells.map((c) => c[1]));
  const w = Math.max(...cells.map((c) => c[0])) - u0 + 1, h = Math.max(...cells.map((c) => c[1])) - v0 + 1;
  S.grid = createGrid(w, h, { shape: "custom", cells: cells.map(([u, v]) => [u - u0, v - v0]) });
  S.off = { x: 2 * u0 - 1, y: 2 * v0 - 1 };
  S.sym = null;
  for (const k of ["d2", "c4", "c2"]) { const o = computeOrbits(S.grid, k); if (o.symmetry !== "none") { S.sym = o; break; } }
}
const gapPos = (e) => ({ x: e.x + S.off.x, y: e.y + S.off.y });
const gapEnds = (e) => {
  const { x, y } = gapPos(e);
  return e.dir === "v" ? [{ x: x - 1, y }, { x: x + 1, y }] : [{ x, y: y - 1 }, { x, y: y + 1 }];
};
function gapBetween(a, b) {
  if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) !== 2) return null;
  const i = S.grid.keyIndex.get((a.x + b.x) / 2 - S.off.x + "," + ((a.y + b.y) / 2 - S.off.y));
  return i == null ? null : S.grid.internal.find((e) => e.index === i) || null;
}
/** Does the pen pass between these two dots? Only if it goes over from one dot's side to the
 *  other's, through the middle of the gap. A curl round one dot comes close to its neighbour (in a
 *  clean kolam it touches the middle of the gap) and turns back on its own side: that is no crossing. */
function inkCrosses(e) {
  const [a, b] = gapEnds(e), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, ux = (b.x - a.x) / 2, uy = (b.y - a.y) / 2;
  const f = (p) => (p.x - m.x) * ux + (p.y - m.y) * uy; // -1 at the first dot, +1 at the second
  for (const s of S.ink) {
    let side = 0, near = false;
    for (let i = 0; i < s.length; i++) {
      const p = s[i];
      if (dist(p, m) > 1.5) { side = 0; near = false; continue; }
      if (i) {
        const q = s[i - 1], fp = f(p), fq = f(q);
        if (fq !== fp && fp * fq <= 0) { const t = fq / (fq - fp); if (dist({ x: q.x + (p.x - q.x) * t, y: q.y + (p.y - q.y) * t }, m) < 0.75) near = true; }
      }
      const v = f(p), sd = v > 0.3 ? 1 : v < -0.3 ? -1 : 0;
      if (sd) { if (side && sd !== side && near) return true; side = sd; near = false; }
    }
  }
  return false;
}
/** The line as it stands: crossings where the pen passed between two dots, or where they were
 *  set by hand; everywhere else each dot keeps its own loop. */
function stateNow() {
  const st = emptyState(S.grid).fill(1);
  for (const e of S.grid.internal) {
    const k = pkey(gapPos(e));
    st[e.index] = S.flips.has(k) ? S.flips.get(k) : inkCrosses(e) ? 0 : 1;
  }
  return st;
}
const count = (st) => trace(S.grid, st, { points: false }).count;
/** Has the line been taken round this dot (by the pen, or as a whole loop)? */
const covered = (d) => S.whole.has(pkey(d)) || S.ink.some((s) => s.some((p) => dist(p, d) < 1.35));
/** The nearest one-line kolam: from this line, change one gap at a time while it joins lines. */
function oneLine(st) {
  const s = st.slice();
  let n = count(s);
  while (n > 1) {
    let best = null;
    for (const e of S.grid.internal) {
      s[e.index] ^= 1;
      const m = count(s);
      s[e.index] ^= 1;
      if (m < n && (!best || m < best.m)) { best = { i: e.index, m }; if (m === n - 1) break; }
    }
    if (!best) break;
    s[best.i] ^= 1; n = best.m;
  }
  return { state: s, count: n };
}
/** A gap that joins two lines, if there is one. */
function joinGap(st) {
  const n = count(st);
  for (const e of S.grid.internal) { st[e.index] ^= 1; const m = count(st); st[e.index] ^= 1; if (m < n) return e; }
  return null;
}
const loopsOf = (st) => trace(S.grid, st).loops.map((l) => pathD(l.points, "arc"));
/** Make a state the drawing: every dot whole, the crossings set by hand, the pen strokes cleared. */
function adopt(st) {
  S.ink = [];
  S.whole = new Set(S.dots.map((d) => pkey(snapPt(d))));
  S.flips = new Map(S.grid.internal.map((e) => [pkey(gapPos(e)), st[e.index]]));
}

// ---- Drawing --------------------------------------------------------------------------
const ring = (p, color = HI, r = 0.45, cls = "") => svgEl("circle", { cx: p.x, cy: p.y, r, fill: "none", stroke: color, "stroke-width": 0.08, class: cls }, L.marks);
const dOf = (pts) => "M" + pts.map((p) => p.x.toFixed(2) + " " + p.y.toFixed(2)).join("L");
/** A hand stroke as a smooth path: each point a control, the line through the midpoints. */
const soften = (pts, k = 2) => pts.map((p, i) => {
  if (i === 0 || i === pts.length - 1) return p;
  let x = 0, y = 0, n = 0;
  for (let j = Math.max(0, i - k); j <= Math.min(pts.length - 1, i + k); j++) { x += pts[j].x; y += pts[j].y; n++; }
  return { x: x / n, y: y / n };
});
const smooth = (raw) => {
  const pts = raw.length > 4 ? soften(raw) : raw;
  if (pts.length < 3) return dOf(pts.length === 1 ? [pts[0], { x: pts[0].x + 0.01, y: pts[0].y }] : pts);
  let d = `M${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 1; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; d += `Q${a.x.toFixed(2)} ${a.y.toFixed(2)} ${((a.x + b.x) / 2).toFixed(2)} ${((a.y + b.y) / 2).toFixed(2)}`; }
  const z = pts.at(-1);
  return d + `L${z.x.toFixed(2)} ${z.y.toFixed(2)}`;
};
const line = (pts, attrs, g) => svgEl("path", { d: dOf(pts), fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round", ...attrs }, g);
// One line in the podi chosen here (or in Themes): grain and sparkle for arisi podi, loose grains either
// side for fine podi, a soft halo for podi, a red-ochre edge for semman, and so on.
let medium = MEDIUM, MED = "";
const useMedium = (m) => { medium = m; MED = { rangoli: "arisi" }[m.id] || m.id; };
useMedium(MEDIUM);
const MEDS = { colour: ["grain", 1.1], arisi: ["grain", 1], podi: ["fine", 0.85], fine: [null, 1], maavu: ["wet", 1.35], chalk: ["chalk", 1.05], marker: [null, 0.82], semman: ["grain", 1] };
const podi = (d, g, colour = FLOUR, extra = {}) => {
  const [filter, k] = MEDS[MED] || MEDS.arisi, sw = STROKE * k;
  if (MED === "colour" && colour === FLOUR) colour = "url(#colour)";
  const gg = svgEl("g", { class: "podi", ...(filter ? { filter: `url(#${filter})` } : {}), ...extra }, g);
  const p = (w, a = {}) => svgEl("path", { d, fill: "none", stroke: colour, "stroke-width": w, "stroke-linecap": "round", "stroke-linejoin": "round", ...a }, gg);
  if (MED === "semman") p(sw * 2.3, { stroke: THEME.light ? "#b5432a" : "#e8703f" });
  if (MED === "fine") for (const [n, w] of [["far", 3.6], ["mid", 2], ["core", 1.05]]) p(sw * w, { filter: `url(#scatter${n})` });
  if (MED === "podi") p(sw * 2.6, { "stroke-opacity": 0.16 });
  if (MED !== "fine") p(sw);
  if (MED === "maavu") p(sw * 0.28, { stroke: "#ffffff", "stroke-opacity": 0.28, transform: `translate(${-sw * 0.12} ${-sw * 0.12})` });
  if ((MED === "arisi" || MED === "semman") && !THEME.light) p(sw * 0.45, { stroke: "#ffffff", "stroke-opacity": 0.5, "stroke-dasharray": "0.015 0.13" });
  return gg;
};
const kolam = (st, g, attrs = {}, colours = false) => {
  const gg = svgEl("g", { transform: `translate(${S.off.x} ${S.off.y})` }, g), ds = loopsOf(st);
  ds.forEach((d, i) => {
    // Guides (the dashed right path) stay plain; the kolam itself is drawn in podi.
    if (attrs.stroke) svgEl("path", { d, fill: "none", "stroke-width": STROKE, "stroke-linecap": "round", "stroke-linejoin": "round", ...attrs }, gg);
    else podi(d, gg, colours && ds.length > 1 ? LOOPS[i % LOOPS.length] : S.line || FLOUR, attrs);
  });
  return gg;
};
/** What shows of the clean line: a band either side of every pen stroke, and every whole loop. */
function drawSeen() {
  seen.replaceChildren();
  if (!S.hand) for (const s of S.ink) {
    if (s.length > 1) svgEl("path", { d: dOf(s), fill: "none", stroke: "#fff", "stroke-width": 2 * REACH, "stroke-linecap": "round", "stroke-linejoin": "round" }, seen);
    else svgEl("circle", { cx: s[0].x, cy: s[0].y, r: REACH, fill: "#fff" }, seen);
  }
  for (const k of S.whole) { const [x, y] = k.split(",").map(Number); svgEl("circle", { cx: x, cy: y, r: 1.3, fill: "#fff" }, seen); }
}
const status = (t) => ($("#status").textContent = t);
const say = (t = "", kind = "") => { const el = $("#say"); el.innerHTML = t; el.className = kind; };

function symmetries() {
  const d = S.dots;
  if (d.length < 2) return { list: [] };
  const xs = d.map((p) => p.x), ys = d.map((p) => p.y), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const has = (f) => d.every((p) => d.some((q) => dist(q, f(p)) < 0.35));
  const list = [];
  if (has((p) => ({ x: 2 * cx - p.x, y: p.y }))) list.push("left to right");
  if (has((p) => ({ x: p.x, y: 2 * cy - p.y }))) list.push("top to bottom");
  if (has((p) => ({ x: cx - (p.y - cy), y: cy + (p.x - cx) }))) list.push("a quarter turn");
  return { list, cx, cy };
}

// ---- Colour powder: the fill -----------------------------------------------------------------
// The spaces are found on a small picture of the line as drawn: a fill spreads until it meets the
// line, and a space the line does not close is open (it reaches the edge of the picture).
const PX = 18; // picture pixels per floor unit
let fillCache = { key: "", img: null };
function linePicture(st) {
  const xs = S.dots.map((d) => d.x), ys = S.dots.map((d) => d.y);
  const x0 = Math.min(...xs) - 2.5, y0 = Math.min(...ys) - 2.5, W = Math.ceil((Math.max(...xs) + 2.5 - x0) * PX), H = Math.ceil((Math.max(...ys) + 2.5 - y0) * PX);
  const cv = new OffscreenCanvas(W, H), c = cv.getContext("2d");
  c.setTransform(PX, 0, 0, PX, -x0 * PX, -y0 * PX);
  c.lineWidth = 0.26; c.lineCap = c.lineJoin = "round"; c.strokeStyle = "#000";
  c.translate(S.off.x, S.off.y);
  for (const d of loopsOf(st)) c.stroke(new Path2D(d));
  // Only what has been drawn: keep the line inside the band of the pen and the whole loops.
  const m = new OffscreenCanvas(W, H), mc = m.getContext("2d");
  mc.setTransform(PX, 0, 0, PX, -x0 * PX, -y0 * PX);
  mc.lineCap = mc.lineJoin = "round"; mc.lineWidth = 2 * REACH; mc.strokeStyle = mc.fillStyle = "#000";
  if (!S.hand) for (const s of S.ink) { if (s.length > 1) mc.stroke(new Path2D(dOf(s))); else { mc.beginPath(); mc.arc(s[0].x, s[0].y, REACH, 0, 7); mc.fill(); } }
  for (const k of S.whole) { const [x, y] = k.split(",").map(Number); mc.beginPath(); mc.arc(x, y, 1.3, 0, 7); mc.fill(); }
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = "destination-in";
  c.drawImage(m, 0, 0);
  // The pen's own line, as drawn: the spaces it closes are the spaces that fill.
  if (S.hand) {
    c.globalCompositeOperation = "source-over";
    c.setTransform(PX, 0, 0, PX, -x0 * PX, -y0 * PX);
    c.lineWidth = 0.26; c.lineCap = c.lineJoin = "round"; c.strokeStyle = "#000";
    for (const s of S.ink) if (s.length > 1) c.stroke(new Path2D(smooth(s)));
    c.setTransform(1, 0, 0, 1, 0, 0);
  }
  return { a: c.getImageData(0, 0, W, H).data, W, H, x0, y0 };
}
/** The space round a point, as pixel indices; null if the line does not close it. */
function spaceAt(pic, p) {
  const { a, W, H, x0, y0 } = pic;
  const sx = Math.floor((p.x - x0) * PX), sy = Math.floor((p.y - y0) * PX);
  if (sx < 1 || sy < 1 || sx >= W - 1 || sy >= H - 1 || a[(sy * W + sx) * 4 + 3] > 100) return null;
  const seenPx = new Uint8Array(W * H), stack = [sy * W + sx], out = [];
  seenPx[sy * W + sx] = 1;
  while (stack.length) {
    const i = stack.pop(), x = i % W, y = (i - x) / W;
    if (x === 0 || y === 0 || x === W - 1 || y === H - 1) return null;
    out.push(i);
    for (const j of [i - 1, i + 1, i - W, i + W]) if (!seenPx[j] && a[j * 4 + 3] <= 100) { seenPx[j] = 1; stack.push(j); }
  }
  return out;
}
function drawFills(st) {
  if (!S.fills.length) return;
  const key = S.key + "|" + st.join("") + "|" + S.ink.length + ":" + S.ink.reduce((n, s) => n + s.length, 0) + "|" + [...S.whole].join(";") + "|" + S.fills.map((f) => f.x + "," + f.y + f.c).join(";");
  if (fillCache.key !== key) {
    const pic = linePicture(st), out = new ImageData(pic.W, pic.H);
    for (const f of S.fills) {
      const px = spaceAt(pic, f);
      if (!px) continue;
      const n = parseInt(f.c.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
      for (const i of px) { out.data[i * 4] = r; out.data[i * 4 + 1] = g; out.data[i * 4 + 2] = b; out.data[i * 4 + 3] = 255; }
    }
    const cv = document.createElement("canvas");
    cv.width = pic.W; cv.height = pic.H;
    cv.getContext("2d").putImageData(out, 0, 0);
    fillCache = { key, img: { href: cv.toDataURL(), x: pic.x0, y: pic.y0, w: pic.W / PX, h: pic.H / PX } };
  }
  const im = fillCache.img;
  svgEl("image", { href: im.href, x: im.x, y: im.y, width: im.w, height: im.h, preserveAspectRatio: "none", filter: "url(#powder)" }, L.fill);
}

// ---- Render -----------------------------------------------------------------------------
let drawing = null; // the pen stroke being drawn
let live = null; // its podi line, drawn as the finger moves
function render() { draw(); if (lesson) lessonCheck(); }
function draw() {
  L.places.replaceChildren();
  if (S.tool !== "pulli") aim.setAttribute("opacity", 0);
  if (S.tool === "pulli" && S.snap) svgEl("rect", { x: -2 * U.x - 1, y: -2 * U.y - 1, width: 4 * U.x + 2, height: 4 * U.y + 2, fill: "url(#places)" }, L.places);
  for (const k of ["fill", "guide", "path", "kolam", "ties", "ink", "marks"]) L[k].replaceChildren();
  if (S.dots.length) { const xs = S.dots.map((d) => d.x), ys = S.dots.map((d) => d.y), r = $("#colour"); r.setAttribute("x1", Math.min(...xs) - 1); r.setAttribute("y1", Math.max(...ys) + 1); r.setAttribute("x2", Math.max(...xs) + 1); r.setAttribute("y2", Math.min(...ys) - 1); }
  drawDots();
  board.setAttribute("class", S.tool);
  // The bowls colour the spaces with Fill, and the line itself with Pen and Loops.
  $("#col-pick").hidden = S.tool !== "fill";
  const n = S.dots.length;
  const sym = symmetries();
  // Guides, in any tool.
  if (S.help.spacing) for (const d of S.dots) {
    const p = snapPt(d);
    if (dist(d, p) > 0.15) { ring(p, HI, 0.32); line([d, p], { stroke: HI, "stroke-width": 0.05, opacity: 0.7 }, L.marks); }
  }
  if (S.help.symmetry && n > 1) {
    const a = { stroke: FLOUR, "stroke-width": 0.05, "stroke-dasharray": "0.3 0.3", opacity: 0.4 };
    line([{ x: sym.cx, y: -2 * U.y - 1 }, { x: sym.cx, y: 2 * U.y + 1 }], a, L.guide);
    line([{ x: -2 * U.x - 1, y: sym.cy }, { x: 2 * U.x + 1, y: sym.cy }], a, L.guide);
    for (const d of S.dots) for (const t of [{ x: 2 * sym.cx - d.x, y: d.y }, { x: d.x, y: 2 * sym.cy - d.y }]) if (!S.dots.some((q) => dist(q, t) < 0.35)) ring(t, HI, 0.3);
  }
  $("#complete").hidden = true;
  if (!n) { status("Tap the floor to put the pulli down."); say(""); seen.replaceChildren(); return keepLink(); }
  const symWords = S.help.symmetry ? (sym.list.length ? `the same ${sym.list.join(", ")}` : "not symmetric yet") : "";
  const grid = S.dots.every((d) => dist(d, snapPt(d)) < 0.01);
  if (!grid) {
    // Dots placed freely: the line waits until they are on the grid (any line tool puts them there).
    status([plural(n, "pulli", "pulli"), symWords].filter(Boolean).join(", "));
    return keepLink();
  }
  ensureGrid();
  const st = stateNow();
  drawSeen();
  drawFills(st);
  kolam(st, L.kolam, S.tool === "pulli" ? { opacity: 0.5 } : {}, S.help.colours);
  if (S.hand) for (const s of S.ink) if (s !== drawing) podi(smooth(s), L.ink, S.line || FLOUR);
  if (S.tool === "loops") for (const e of S.grid.internal) {
    // Where two drawn loops sit side by side without crossing, a short mark: drag across it to cross.
    const [a, b] = gapEnds(e);
    if (st[e.index] && covered(a) && covered(b)) { const ux = (b.x - a.x) / 2, uy = (b.y - a.y) / 2; svgEl("line", { x1: a.x + ux * 0.62, y1: a.y + uy * 0.62, x2: b.x - ux * 0.62, y2: b.y - uy * 0.62, stroke: HI, "stroke-width": 0.09, "stroke-linecap": "round", opacity: 0.7 }, L.ties); }
  }
  const t = trace(S.grid, st, { points: false });
  const left = S.dots.filter((d) => !covered(d));
  const through = new Set();
  let wander = false;
  if (S.help.mistakes) {
    for (const s of S.ink) {
      let run = [];
      const flush = () => { if (run.length > 1) line(run, { stroke: RED, "stroke-width": STROKE * 1.3 }, L.marks); run = []; };
      for (const p of s) {
        const near = S.dots.reduce((b, d) => (dist(d, p) < dist(b, p) ? d : b));
        const r = dist(near, p);
        if (r < 0.32) through.add(near);
        if (r > 2.6) wander = true;
        if (r < 0.32 || r > 2.6) run.push(p); else flush();
      }
      flush();
    }
    for (const d of through) ring(d, RED, 0.42);
    if (S.ink.length || S.whole.size) for (const d of left) ring(d, RED, 0.5);
  }
  let fix = null;
  if (S.help.path && t.count > 1) { fix = oneLine(st); kolam(fix.state, L.path, { stroke: HI, "stroke-width": STROKE * 0.8, "stroke-dasharray": "0.35 0.25", opacity: 0.85 }); }
  if (S.help.join && t.count > 1 && !left.length) { const e = joinGap(st); if (e) { const [a, b] = gapEnds(e); ring({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, HI, 0.55, "pulse"); } }
  const started = S.ink.length || S.whole.size;
  $("#complete").hidden = !started || !left.length || S.tool === "pulli";
  $("#neaten").hidden = !S.ink.length || S.tool === "pulli";
  status([plural(n, "pulli", "pulli"), symWords, !started ? "" : left.length ? `${plural(left.length, "dot")} still to go round` : t.count === 1 ? "one line" : plural(t.count, "line"), S.fills.length ? plural(S.fills.length, "colour fill") : ""].filter(Boolean).join(", "));
  if (S.tool === "pulli") return say(started ? "" : "Tap to add or take away a dot. Then Pen to draw round them, or Loops to build the line."), keepLink();
  if (S.tool === "fill") return say(started ? "Tap a closed space to fill it. The same space again changes its colour." : "Draw the line first, then fill the spaces it closes."), keepLink();
  if (S.tool === "erase") return say("Drag over the line, a loop or a colour to rub it out."), keepLink();
  if (!started) say(S.tool === "pen" ? "Draw round the dots: your line stays as you draw it. Never through a dot; pass between two dots to cross there. Neaten makes it exact." : "Press a dot and pull: the loop stretches over the next dots and wraps them. Tap a dot for a loop of its own.");
  else if (S.help.mistakes && (through.size || wander || left.length)) say([through.size && "Red: the line went through a dot; go round it.", left.length && `${plural(left.length, "dot")} not gone round yet, ringed in red.`, wander && "Red: the line wandered off, away from the dots."].filter(Boolean).join(" "), "warn");
  else if (!left.length && t.count === 1) say("One line round every dot: a kolam. Fill it with colour, or share it.", "good");
  else if (fix && fix.count === 1) say(`The dashed line is the nearest way to make it one line. <button id="use-fix">Use it</button>`);
  else if (S.help.join && t.count > 1 && !left.length) say("Cross between the two dots in the pulsing ring to join two lines.");
  else say("");
  $("#use-fix")?.addEventListener("click", () => { remember(); adopt(fix.state); render(); });
  keepLink();
}
let queued = 0;
const soon = () => { if (!queued) queued = requestAnimationFrame(() => { queued = 0; render(); }); };
function drawDots() {
  L.dots.replaceChildren();
  for (const d of S.dots) {
    // Pressed from the fingertips: each a touch different in size.
    const r = 0.2 * (0.9 + 0.2 * (((Math.sin(d.x * 12.9898 + d.y * 78.233) * 43758.5453) % 1 + 1) % 1));
    const c = svgEl("circle", { cx: d.x, cy: d.y, r, fill: FLOUR, filter: "url(#grain)" }, L.dots);
    if (d.born && !d.from && !reduced) c.animate([{ r: r * 1.8, opacity: 0.4 }, { r, opacity: 1 }], { duration: 240, easing: "cubic-bezier(.3,.7,.4,1)" });
    d.born = false;
    if (d.from && !reduced) {
      c.style.transform = `translate(${d.from.x - d.x}px, ${d.from.y - d.y}px)`;
      requestAnimationFrame(() => requestAnimationFrame(() => { c.style.transition = "transform .38s cubic-bezier(.3,.7,.4,1)"; c.style.transform = "none"; }));
    }
    d.from = null;
  }
}

// ---- Tools ----------------------------------------------------------------------------
function setTool(name) {
  if (name === S.tool) return;
  if (name !== "pulli" && !S.dots.length) { say("Put some pulli down first.", "warn"); return; }
  // The line needs the dots on the grid: any that are off it slide on.
  if (name !== "pulli" && S.dots.some((d) => dist(d, snapPt(d)) > 0.01)) {
    const seenDots = new Map();
    for (const d of S.dots) { const p = snapPt(d), k = pkey(p); if (!seenDots.has(k)) seenDots.set(k, { ...p, from: { x: d.x, y: d.y } }); }
    S.dots = [...seenDots.values()];
    say("The dots slid onto the grid, so the line has the same room round each.");
  }
  ensureGrid();
  S.tool = name;
  for (const b of $$("[data-tool]")) b.setAttribute("aria-pressed", b.dataset.tool === name);
  render();
}
for (const b of $$("[data-tool]")) b.addEventListener("click", () => setTool(b.dataset.tool));

const mirrorsOf = (p) => S.mirror === "lr" ? [{ x: -p.x, y: p.y }] : S.mirror === "four" ? [{ x: -p.x, y: p.y }, { x: p.x, y: -p.y }, { x: -p.x, y: -p.y }] : [];
const dotNear = (p, r = 0.7) => S.dots.find((d) => dist(d, p) < r);
/** Cross, or keep apart, at one gap (and, with "Mirror my loops", at its mirror images). */
function setGap(e, v) {
  const idx = S.mirrorTies && S.sym ? S.sym.orbits[S.sym.orbitOf[e.index]] : [e.index];
  for (const i of idx) {
    const g = S.grid.internal.find((x) => x.index === i);
    S.flips.set(pkey(gapPos(g)), v);
    for (const d of gapEnds(g)) S.whole.add(pkey(d));
  }
}
const tools = {
  pulli: (() => {
    // Press: a ring shows exactly where the pulli will go; move to change it; let go: it is
    // there. Keep pressing and sweep: a row, a step apart. Press a pulli and drag: it moves.
    // Tap a pulli: it goes.
    let held = null, moved = false, start = null, cur = null, sweeping = false, last = null;
    const put = (p) => {
      const q = S.snap ? snapPt(p) : p;
      let added = false;
      for (const r of [q, ...mirrorsOf(q)]) if (onFloor(r) && !S.dots.some((d) => dist(d, r) < (S.snap ? 0.01 : 1.2))) { S.dots.push({ x: r.x, y: r.y, born: true }); added = true; }
      if (added) last = q;
      return added;
    };
    return {
      down(p) {
        if (!onFloor(p)) return;
        remember();
        held = dotNear(p, S.snap ? 0.7 : 0.5); moved = false; sweeping = false; start = cur = p; last = null;
        aimAt(p);
      },
      move(p) {
        if (!start) return;
        cur = p;
        if (held) {
          if (!moved && dist(p, start) < 0.3) return;
          moved = true;
          held.x = p.x; held.y = p.y;
          aimAt(null);
          drawDots();
          return;
        }
        if (!sweeping && dist(p, start) >= 1.4) { sweeping = true; put(start); }
        if (sweeping) {
          aimAt(null);
          if (onFloor(p) && (!last || dist(p, last) >= 1.7) && put(p)) render();
        } else aimAt(p);
      },
      up() {
        if (!start) return;
        if (held) {
          if (!moved) {
            const gone = [held, ...mirrorsOf(held).map((q) => dotNear(q, 0.4)).filter(Boolean)];
            S.dots = S.dots.filter((d) => !gone.includes(d));
          } else {
            const q = S.snap ? snapPt(held) : { x: held.x, y: held.y };
            // Dropped on another pulli or off the floor: it goes back.
            if (!onFloor(q) || S.dots.some((d) => d !== held && dist(d, q) < (S.snap ? 0.01 : 1.2))) { restore(S.undo.pop()); render(); held = start = null; aimAt(null); return; }
            held.x = q.x; held.y = q.y;
          }
          render();
        } else if (!sweeping) {
          if (put(cur)) render(); else S.undo.pop();
        } else render();
        held = start = last = null;
        aimAt(cur);
      },
    };
  })(),
  pen: {
    // Your own line, in the podi, follows the finger; nothing else is redrawn while you draw.
    down(p) { remember(); drawing = [p]; S.ink.push(drawing); live = podi(smooth(drawing), L.live, S.line || FLOUR); },
    move(p) {
      if (!drawing || dist(p, drawing.at(-1)) < 0.04) return;
      drawing.push(p);
      const d = smooth(drawing);
      for (const el of live.children) el.setAttribute("d", d);
    },
    up() {
      drawing = null;
      render();
      // Then it settles: the hand line fades as the neat one shows under it.
      const g = live; live = null;
      if (!g) return;
      if (S.hand || reduced) return g.remove();
      g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: "ease-out", fill: "forwards" });
      setTimeout(() => g.remove(), 440);
      for (const el of L.kolam.children) el.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 420, easing: "ease-out" });
    },
  },
  loops: (() => {
    // Stretch a loop: press on a pulli and pull. The loop goes with the finger like a rubber
    // band, and when it reaches the next pulli it wraps it too, crossing between the two:
    // one line round both. Keep pulling to take in more. A tap on a pulli gives it its own
    // loop (tap again to take it away); a tap between two pulli crosses or uncrosses there.
    let from = null, moved = false, band = null, start = null;
    const R = 0.78;
    /** A loop round the dot, drawn out to the finger: round at the back, coming to a soft tip. */
    const bandPath = (c, p) => {
      const vx = p.x - c.x, vy = p.y - c.y, len = Math.hypot(vx, vy);
      if (len < R * 1.05) return `M${c.x + R} ${c.y}A${R} ${R} 0 1 0 ${c.x - R} ${c.y}A${R} ${R} 0 1 0 ${c.x + R} ${c.y}`;
      const ux = vx / len, uy = vy / len, nx = -uy, ny = ux;
      const A = { x: c.x + nx * R, y: c.y + ny * R }, B = { x: c.x - nx * R, y: c.y - ny * R };
      // The sides thin as the band stretches, the way a pulled loop narrows.
      const w = R * Math.max(0.25, Math.min(0.75, 1.4 / len));
      const T1 = { x: p.x + nx * w * 0.6, y: p.y + ny * w * 0.6 }, T2 = { x: p.x - nx * w * 0.6, y: p.y - ny * w * 0.6 };
      const tip = { x: p.x + ux * w, y: p.y + uy * w };
      const f2 = (q) => q.x.toFixed(2) + " " + q.y.toFixed(2);
      return `M${f2(A)}A${R} ${R} 0 1 1 ${f2(B)}C${f2({ x: B.x + ux * len * 0.5, y: B.y + uy * len * 0.5 })} ${f2({ x: T2.x - ux * len * 0.2, y: T2.y - uy * len * 0.2 })} ${f2(T2)}Q${f2(tip)} ${f2(T1)}C${f2({ x: T1.x - ux * len * 0.2, y: T1.y - uy * len * 0.2 })} ${f2({ x: A.x + ux * len * 0.5, y: A.y + uy * len * 0.5 })} ${f2(A)}`;
    };
    const drawBand = (p) => {
      const d = bandPath(from, p);
      if (!band) { band = podi(d, L.live, S.line || FLOUR, { opacity: 0.75 }); return; }
      for (const el of band.children) el.setAttribute("d", d);
    };
    const letGo = () => {
      const g = band; band = null;
      if (!g) return;
      if (reduced) return g.remove();
      g.animate([{ opacity: 0.75 }, { opacity: 0 }], { duration: 180, fill: "forwards" });
      setTimeout(() => g.remove(), 200);
    };
    return {
      down(p) {
        from = dotNear(p, 0.75) || null;
        moved = false; start = p;
        if (from) { remember(); return; }
        let best = null, bd = 0.7;
        for (const e of S.grid.internal) { const d = dist(gapPos(e), p); if (d < bd) { bd = d; best = e; } }
        if (best) { remember(); setGap(best, stateNow()[best.index] ^ 1); render(); }
      },
      move(p) {
        if (!from) return;
        if (!moved && dist(p, start) < 0.3) return;
        if (!moved) {
          moved = true;
          // The loop you pull from is there first.
          if (!covered(from)) { S.whole.add(pkey(from)); render(); }
        }
        const to = dotNear(p, 0.62);
        if (to && to !== from) {
          const e = gapBetween(from, to);
          if (e) {
            // It reaches the next pulli: wrap it, crossing between the two.
            if (stateNow()[e.index] !== 0 || !covered(to)) { setGap(e, 0); render(); }
            from = to;
            const g = band; band = null;
            if (g) { g.remove(); }
            if (!reduced) for (const el of L.kolam.children) el.animate([{ opacity: 0.55 }, { opacity: 1 }], { duration: 260, easing: "ease-out" });
          }
        }
        drawBand(p);
      },
      up() {
        if (from && !moved) {
          // A tap on a pulli: its own loop, or (tapped again) the loop taken away.
          const k = pkey(from);
          if (S.whole.has(k)) S.whole.delete(k); else S.whole.add(k);
          render();
        }
        letGo();
        from = start = null;
      },
    };
  })(),
  fill: {
    down(p) {
      if (!S.ink.length && !S.whole.size) return say("Draw the line first, then fill the spaces it closes.", "warn");
      const st = stateNow(), pic = linePicture(st), px = spaceAt(pic, p);
      if (!px) return say("That space is open: close the line round it first.", "warn");
      // The same space filled again takes the new colour; the rub-out colour empties it.
      const inSpace = new Set(px);
      const at = (f) => inSpace.has(Math.floor((f.y - pic.y0) * PX) * pic.W + Math.floor((f.x - pic.x0) * PX));
      remember();
      S.fills = S.fills.filter((f) => !at(f));
      if (S.colour !== "none") S.fills.push({ x: +p.x.toFixed(2), y: +p.y.toFixed(2), c: S.colour });
      render();
    },
  },
  erase: (() => {
    let on = false;
    const rub = (p) => {
      const r = 0.6;
      let changed = false;
      // Pen strokes are cut where rubbed; whole loops, crossings and colours under it go.
      const out = [];
      for (const s of S.ink) {
        let run = [];
        for (const q of s) { if (dist(q, p) < r) { changed = true; if (run.length) out.push(run); run = []; } else run.push(q); }
        if (run.length) out.push(run);
      }
      S.ink = out;
      for (const k of [...S.whole]) { const [x, y] = k.split(",").map(Number); if (dist({ x, y }, p) < 1) { S.whole.delete(k); changed = true; } }
      for (const k of [...S.flips.keys()]) { const [x, y] = k.split(",").map(Number); if (dist({ x, y }, p) < 0.8) { S.flips.delete(k); changed = true; } }
      const before = S.fills.length;
      S.fills = S.fills.filter((f) => dist(f, p) >= 0.9);
      if (S.fills.length !== before) changed = true;
      if (changed) soon();
    };
    return {
      down(p) { remember(); on = true; rub(p); },
      move(p) { if (on) rub(p); },
      up() { on = false; },
    };
  })(),
};
let pointer = null;
board.addEventListener("pointerdown", (e) => { closeMenus(); pointer = e.pointerId; try { board.setPointerCapture(e.pointerId); } catch {} tools[S.tool].down?.(toBoard(e)); });
board.addEventListener("pointermove", (e) => { if (pointer === e.pointerId) { const all = S.tool === "pen" && e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const c of all.length ? all : [e]) tools[S.tool].move?.(toBoard(c)); } else if (pointer == null && e.pointerType === "mouse") aimAt(toBoard(e)); });
board.addEventListener("pointerleave", () => { if (pointer == null) aimAt(null); });
const lift = (e) => { if (pointer !== e.pointerId) return; pointer = null; tools[S.tool].up?.(); };
board.addEventListener("pointerup", lift);
board.addEventListener("pointercancel", lift);

// ---- The colour row (Fill) ---------------------------------------------------------------
// The powder colour for Fill: a menu in the toolbar, named colours with a small swatch each.
function drawColours() {
  const menu = $("#col-menu");
  menu.replaceChildren();
  const name = (c) => c === "none" ? "No colour" : (POWDERS.find(([p]) => p === c) || [c, "Your colour"])[1];
  $("#col-btn").innerHTML = `<span class="sw" style="--c:${S.colour === "none" ? "transparent" : S.colour}"></span>${name(S.colour)}`;
  const choose = (c) => { S.colour = c; keep(); drawColours(); closeMenus(); };
  const item = (c, label, title = "") => {
    const b = document.createElement("button");
    b.setAttribute("role", "menuitemradio");
    b.setAttribute("aria-checked", String(S.colour === c));
    b.innerHTML = `<span class="sw" style="--c:${c === "none" ? "transparent" : c}"></span>${label}`;
    if (title) b.title = title;
    b.addEventListener("click", () => choose(c));
    menu.append(b);
    return b;
  };
  const head = (t) => { const h = document.createElement("span"); h.className = "h"; h.textContent = t; menu.append(h); };
  head("Powder");
  for (const [c, n] of POWDERS) item(c, n);
  if (S.mine.length) {
    head("Yours");
    S.mine.forEach((c, i) => {
      const b = item(c, c.toUpperCase(), "Right-click to take it out");
      b.addEventListener("contextmenu", (e) => { e.preventDefault(); S.mine.splice(i, 1); if (S.colour === c) S.colour = POWDERS[2][0]; keep(); drawColours(); });
    });
  }
  // Your own: any colour, kept on this device.
  const add = document.createElement("label");
  add.className = "addc";
  add.innerHTML = `Add a colour<input type="color" value="${S.colour === "none" ? "#e0457b" : S.colour}" aria-label="Add a colour">`;
  add.querySelector("input").addEventListener("change", (e) => { const c = e.target.value; if (!S.mine.includes(c) && !POWDERS.some(([p]) => p === c)) S.mine.push(c); S.mine = S.mine.slice(-12); choose(c); });
  menu.append(add);
  item("none", "No colour", "Empties a space");
}
drawColours();

// Drawn in: every podi, chosen here and kept for the whole site.
for (const m of MEDIA) {
  const b = document.createElement("button");
  b.dataset.med = m.id;
  b.setAttribute("role", "menuitemradio");
  b.textContent = m.name;
  b.title = m.note;
  b.addEventListener("click", () => {
    useMedium(m); setMedium(m);
    S.line = null; keep();
    syncMenus(); drawColours(); render();
    say(m.id === "rangoli" ? "Rangoli: fill the spaces with colour, the line stays white over it." : m.note + ".");
  });
  $("#media").append(b);
}
syncMenus();

$("#neaten").addEventListener("click", () => {
  // The line drawn so far becomes the neat one it stands for: the same crossings, true arcs.
  remember();
  const st = stateNow(), drawn = S.dots.filter((d) => covered(d));
  for (const d of drawn) S.whole.add(pkey(snapPt(d)));
  for (const e of S.grid.internal) { const [a, b] = gapEnds(e); if (covered(a) && covered(b)) S.flips.set(pkey(gapPos(e)), st[e.index]); }
  const was = L.ink.cloneNode(true);
  S.ink = [];
  render();
  if (!reduced) {
    L.live.append(...was.childNodes);
    for (const el of L.live.children) el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, easing: "ease-out", fill: "forwards" });
    for (const el of L.kolam.children) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, easing: "ease-out" });
    setTimeout(() => L.live.replaceChildren(), 520);
  }
});
$("#complete").addEventListener("click", () => {
  // Go round every dot not yet drawn round: each gets its whole loop.
  remember();
  for (const d of S.dots) if (!covered(d)) S.whole.add(pkey(d));
  render();
});
$("#undo").addEventListener("click", () => {
  const u = S.undo.pop();
  if (!u) return say("Nothing to undo.");
  restore(u);
  render();
});
$("#clear").addEventListener("click", () => {
  if (!S.dots.length) return;
  remember(); S.dots = []; S.ink = []; S.whole.clear(); S.flips.clear(); S.fills = []; ensureGrid();
  S.tool = "pen"; setTool("pulli");
  say("Cleared. Undo brings it back.");
});
$("#replay").addEventListener("click", () => {
  if (!S.grid || (!S.ink.length && !S.whole.size)) return say("Make the line first.");
  const st = stateNow();
  L.kolam.replaceChildren();
  // Each loop is a few layers of podi along one path: they are drawn on together.
  const g = kolam(st, L.kolam), loops = [...g.querySelectorAll(".podi")].map((q) => { const ps = [...q.querySelectorAll("path")].filter((p) => !p.getAttribute("stroke-dasharray")), n = ps[0].getTotalLength(); for (const p of q.querySelectorAll("path[stroke-dasharray]")) p.style.opacity = 0; return { ps, n, q }; });
  const total = loops.reduce((a, l) => a + l.n, 0), dur = reduced ? 1 : Math.min(9000, 1200 + total * 60);
  for (const l of loops) for (const p of l.ps) { p.style.strokeDasharray = `${l.n} ${l.n}`; p.style.strokeDashoffset = l.n; }
  let t0 = null;
  const step = (t) => {
    t0 ??= t;
    let left = ((t - t0) / dur) * total;
    for (const l of loops) { for (const p of l.ps) p.style.strokeDashoffset = l.n - clamp(left, 0, l.n); left -= l.n; }
    if (t - t0 < dur) requestAnimationFrame(step);
    else render();
  };
  requestAnimationFrame(step);
});
$("#share").addEventListener("click", async () => {
  const url = location.href.split("#")[0] + "#" + link();
  try { await navigator.clipboard.writeText(url); say("Link copied: it opens these pulli, the line and its colours."); } catch { say(url); }
});

// ---- Menus ----------------------------------------------------------------------------
const menus = [["#col-btn", "#col-menu"], ["#med-btn", "#med-menu"], ["#start-btn", "#start-menu"], ["#more-btn", "#more-menu"]];
$("#more-menu").addEventListener("click", (e) => { if (e.target.closest("[data-close]")) closeMenus(); });
function closeMenus(except) { for (const [b, m] of menus) if (m !== except) { $(m).hidden = true; $(b).setAttribute("aria-expanded", "false"); } }
for (const [b, m] of menus) $(b).addEventListener("click", (e) => { e.stopPropagation(); document.documentElement.style.setProperty("--above", innerHeight - $(".tools").getBoundingClientRect().top + 8 + "px"); const open = $(m).hidden; closeMenus(m); $(m).hidden = !open; $(b).setAttribute("aria-expanded", String(open)); });
document.addEventListener("click", (e) => { if (!e.target.closest(".pick")) closeMenus(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenus(); });
function syncMenus() {
  for (const b of $$("[data-med]")) b.setAttribute("aria-checked", b.dataset.med === medium.id);
  $("#med-btn").textContent = medium.name;
  $('[data-opt="snap"]').setAttribute("aria-checked", S.snap);
  $('[data-opt="mirrorTies"]').setAttribute("aria-checked", S.mirrorTies);
  for (const b of $$("[data-mirror]")) b.setAttribute("aria-checked", b.dataset.mirror === S.mirror);
  for (const b of $$("[data-help]")) b.setAttribute("aria-checked", !!S.help[b.dataset.help]);
  const on = Object.values(S.help).filter(Boolean).length;
  $("#more-btn").title = on ? `More: ${on} help on` : "More";
}
for (const b of $$("[data-opt]")) b.addEventListener("click", () => { S[b.dataset.opt] = !S[b.dataset.opt]; keep(); syncMenus(); render(); });
for (const b of $$("[data-mirror]")) b.addEventListener("click", () => { S.mirror = b.dataset.mirror; keep(); syncMenus(); });
for (const b of $$("[data-help]")) b.addEventListener("click", () => { S.help[b.dataset.help] = !S.help[b.dataset.help]; keep(); syncMenus(); render(); });

const PRESETS = ["3 × 3", "5 × 5", "7 × 7", "1-3-5-3-1", "1-3-5-7-5-3-1", "3-5-7-7-7-5-3", "1-3-5-7-9-7-5-3-1", "5-3-1-3-5"];
$("#presets").innerHTML = PRESETS.map((v) => `<button data-v="${v}">${v}</button>`).join("");
const startFrom = (v) => {
  const r = parseSpec(v);
  if (typeof r === "string") return say(r, "warn");
  remember(); S.dots = r; S.ink = []; S.whole.clear(); S.flips.clear(); S.fills = []; ensureGrid(); closeMenus();
  if (S.tool !== "pulli") { S.tool = "pen"; setTool("pulli"); } else render();
  say("Set out. Tap to add or take away a dot, then Pen or Loops to make the line.");
};
for (const b of $$("#presets button")) b.addEventListener("click", () => startFrom(b.dataset.v));
$("#spec-go").addEventListener("click", () => startFrom($("#spec").value));
$("#spec").addEventListener("keydown", (e) => { if (e.key === "Enter") startFrom(e.target.value); });

/** "5 × 5", "7", or rows "1-3-5-3-1": the dots, in the middle of the floor. */
function parseSpec(v) {
  const s = v.trim().replace(/\s*[x×*]\s*/i, "x").replace(/[·,\s]+/g, "-");
  let rows;
  const m = /^(\d+)(?:x(\d+))?$/.exec(s);
  if (m) rows = Array(+(m[2] || m[1])).fill(+m[1]);
  else if (/^\d+(-\d+)+$/.test(s)) {
    rows = s.split("-").map(Number);
    if (rows.some((r) => r % 2 !== rows[0] % 2)) return "Each row centres under the next only if all are odd or all even: 1-3-5 works, 1-2-3 needs staggered dots (in the Studio).";
  } else return "Write a size like 5 × 5, or rows like 1-3-5-3-1.";
  const w = Math.max(...rows), h = rows.length;
  if (rows.some((r) => r < 1) || (w - 1) / 2 > U.x + 0.5 || (h - 1) / 2 > U.y + 0.5) return `That is bigger than this floor: up to ${2 * U.x + 1} across and ${2 * U.y + 1} down here.`;
  const u0 = -Math.floor((w - 1) / 2), v0 = -Math.floor((h - 1) / 2), out = [];
  rows.forEach((r, j) => { for (let k = 0; k < r; k++) out.push({ x: 2 * (u0 + (w - r) / 2 + k), y: 2 * (v0 + j) }); });
  return out;
}

// ---- The link -------------------------------------------------------------------------
// d=u.v,u.v,…~line;f=x_y_rrggbb,…: the pulli in steps from the middle, the line as gap bits
// (for the dots drawn round so far), and the colour fills.
function link() {
  if (!S.dots.length) return "";
  const dots = S.dots.map((d) => { const p = snapPt(d); return p.x / 2 + "." + p.y / 2; }).join(",");
  if (!S.grid || (!S.ink.length && !S.whole.size)) return "d=" + dots;
  let b = 1n;
  for (const v of stateNow()) b = (b << 1n) | BigInt(v);
  const fills = S.fills.map((f) => `${f.x}_${f.y}_${f.c.slice(1)}`).join(",");
  return "d=" + dots + "~" + b.toString(16) + (fills ? ";f=" + fills : "") + (S.line ? ";l=" + S.line.slice(1) : "") + ";m=" + medium.id;
}
function keepLink() { if (lesson) return history.replaceState(null, "", "#learn-" + lesson.n); const h = link(); history.replaceState(null, "", h ? "#" + h : location.pathname + location.search); }
function fromLink() {
  const m = /^#d=([-\d.,]+)(?:~([0-9a-f]+))?(?:;f=([-\d._,0-9a-f]+))?(?:;l=([0-9a-f]{6}))?(?:;m=([a-z]+))?$/i.exec(location.hash);
  if (!m) return;
  S.dots = m[1].split(",").map((s) => { const [u, v] = s.split(".").map(Number); return { x: 2 * u, y: 2 * v }; }).filter((d) => Number.isFinite(d.x) && Number.isFinite(d.y));
  if (!S.dots.length) return;
  ensureGrid();
  if (m[2]) {
    const bits = BigInt("0x" + m[2]).toString(2).slice(1);
    if (bits.length === S.grid.internal.length) { adopt(Uint8Array.from(bits, Number)); S.tool = "pen"; }
  }
  // A shared link shows the line as it was made, without changing your own podi.
  if (m[4]) S.line = "#" + m[4].toLowerCase();
  const med = MEDIA.find((x) => x.id === m[5]);
  if (med) useMedium(med);
  if (m[3]) S.fills = m[3].split(",").map((s) => { const [x, y, c] = s.split("_"); return { x: +x, y: +y, c: "#" + c }; }).filter((f) => Number.isFinite(f.x) && /^#[0-9a-f]{6}$/i.test(f.c));
}

/** A kolam from the library or the Studio (#k-12, #s-…): its dots and its line, to colour or change. */
async function fromKolam() {
  if (!/^#(k-\d+|s-)/.test(location.hash)) return false;
  const k = await kolamFromHash(location.hash);
  if (k.radial) { say("That kolam is drawn round a centre, not on a grid of dots: the playground cannot open it yet.", "warn"); return true; }
  const g = createGrid(k.w, k.h, { shape: k.shape });
  if (!g.dots.every(([x, y]) => x % 2 === 1 && y % 2 === 1)) { say("That kolam's dots are staggered: the playground cannot open it yet.", "warn"); return true; }
  const st = Uint8Array.from(BigInt("0x" + k.hex).toString(2).slice(1), Number);
  const cu = Math.round((k.w - 1) / 2), cv = Math.round((k.h - 1) / 2);
  const at = (x, y) => ({ x: x - 1 - 2 * cu, y: y - 1 - 2 * cv });
  S.dots = g.dots.map(([x, y]) => at(x, y));
  span = Math.max(k.w, k.h);
  layout();
  ensureGrid();
  // The same line on the playground's own grid of these dots, gap by gap.
  const was = new Map(g.internal.map((e) => { return [pkey(at(e.x, e.y)), st[e.index]]; }));
  const mine = emptyState(S.grid).fill(1);
  for (const e of S.grid.internal) mine[e.index] = was.get(pkey(gapPos(e))) ?? 1;
  adopt(mine);
  S.tool = "fill";
  for (const b of $$("[data-tool]")) b.setAttribute("aria-pressed", b.dataset.tool === S.tool);
  render();
  requestAnimationFrame(() => requestAnimationFrame(() => say(`${k.title}, ready to fill with colour. Or change its line with Pen and Loops.`)));
  return true;
}


// ---- Lessons ------------------------------------------------------------------------------
// Learning happens here, on the same floor with the same tools: a short guide over the floor,
// a step at a time. Lesson 0 is the pulli (spacing, rows, symmetry); lessons 1 to 12 are kolams
// from one dot to nine by nine: put the pulli in the rings, then draw the line round them.
const guide = $("#guide");
let lesson = null; // { n, name, id, steps, at, target, done }
const shapeKey = (dots) => {
  const ps = dots.map(snapPt), x0 = Math.min(...ps.map((p) => p.x)), y0 = Math.min(...ps.map((p) => p.y));
  return [...new Set(ps.map((p) => pkey({ x: p.x - x0, y: p.y - y0 })))].sort().join(";");
};
/** A kolam from the library as it sits in the middle of this floor: its dots, its gaps, its line. */
function placeKolam(k) {
  const g = createGrid(k.w, k.h, { shape: k.shape });
  if (!g.dots.every(([x, y]) => x % 2 === 1 && y % 2 === 1)) return null;
  const st = Uint8Array.from(BigInt("0x" + k.hex).toString(2).slice(1), Number);
  const cu = Math.round((k.w - 1) / 2), cv = Math.round((k.h - 1) / 2);
  const at = (x, y) => ({ x: x - 1 - 2 * cu, y: y - 1 - 2 * cv });
  return {
    dots: g.dots.map(([x, y]) => at(x, y)),
    gaps: new Map(g.internal.map((e) => [pkey(at(e.x, e.y)), st[e.index]])),
    state: st, loops: trace(g, st).loops.map((l) => pathD(l.points, "arc")), shift: at(0, 0), span: Math.max(k.w, k.h),
  };
}
const fresh = () => { S.dots = []; S.ink = []; S.whole.clear(); S.flips.clear(); S.fills = []; S.undo = []; ensureGrid(); };
const PULLI_STEPS = [
  {
    say: "Put five pulli in a row, each the same step from the next. Judge the spacing by eye: nothing snaps yet.",
    setup() { fresh(); S.snap = false; S.mirror = "none"; },
    check() {
      const d = S.dots;
      if (d.length < 5) return { hint: d.length ? `${d.length} of 5.` : "" };
      if (d.length > 5) return { hint: "Five is enough: tap a dot to take it away." };
      // Along the line they make: how far each is off it, and how even the steps are.
      const cx = d.reduce((a, p) => a + p.x, 0) / 5, cy = d.reduce((a, p) => a + p.y, 0) / 5;
      let sxx = 0, sxy = 0, syy = 0;
      for (const p of d) { sxx += (p.x - cx) ** 2; sxy += (p.x - cx) * (p.y - cy); syy += (p.y - cy) ** 2; }
      const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), ux = Math.cos(th), uy = Math.sin(th);
      const along = d.map((p) => (p.x - cx) * ux + (p.y - cy) * uy).sort((a, b) => a - b);
      const off = Math.max(...d.map((p) => Math.abs(-(p.x - cx) * uy + (p.y - cy) * ux)));
      const steps = along.slice(1).map((v, i) => v - along[i]), mean = steps.reduce((a, b) => a + b, 0) / 4;
      if (off > 0.35 * mean) return { hint: "Nearly: they wander off the line. Tap a dot to take it away and put it again." };
      const ratio = Math.max(...steps) / Math.min(...steps);
      if (ratio > 1.3) return { hint: `The steps are uneven: the widest is ${ratio.toFixed(1)} times the narrowest. Move one by taking it away and putting it again.` };
      return { ok: true, said: "Even and straight: that is the spacing every kolam needs." };
    },
  },
  {
    say: "Now a square of nine: three rows of three. From here on the dots snap to the grid.",
    setup() { fresh(); S.snap = true; },
    check() { return shapeKey(S.dots) === shapeKey(parseSpec("3 × 3")) ? { ok: true, said: "A square of nine." } : { hint: S.dots.length ? `${S.dots.length} of 9.` : "" }; },
  },
  {
    say: "The diamond: rows of 1, 3, 5, 3 and 1, each row centred under the one above.",
    setup() { fresh(); },
    check() { return shapeKey(S.dots) === shapeKey(parseSpec("1-3-5-3-1")) ? { ok: true, said: "The diamond, the most loved layout." } : { hint: S.dots.length ? `${S.dots.length} of 13.` : "" }; },
  },
  {
    say: "Symmetry: Mirror four ways is on. Put down a quarter and the rest appear. Make any shape of twelve or more.",
    setup() { fresh(); S.mirror = "four"; },
    check() { const s = symmetries(); return S.dots.length >= 12 && s.list.includes("left to right") && s.list.includes("top to bottom") ? { ok: true, said: "The same every way: a kolam drawn on these will be too." } : { hint: S.dots.length ? `${S.dots.length} pulli.` : "" }; },
  },
];
function kolamSteps(t) {
  return [
    {
      say: `Put the ${plural(t.dots.length, "pulli", "pulli")} in the rings.`,
      ghost: "dots",
      setup() { fresh(); S.snap = true; S.mirror = "none"; },
      check() {
        const want = new Set(t.dots.map(pkey)), have = S.dots.map((d) => pkey(snapPt(d)));
        const extra = have.filter((k) => !want.has(k)).length, got = have.filter((k) => want.has(k)).length;
        if (got === want.size && !extra) return { ok: true, said: "All in place." };
        return { hint: extra ? `${plural(extra, "dot")} outside the rings: tap to take ${extra === 1 ? "it" : "them"} away.` : `${got} of ${want.size}.` };
      },
    },
    {
      say: "Now draw the line round them with the Pen. The faint line shows the way. Never through a dot.",
      ghost: "line", tool: "pen",
      setup() {},
      check() {
        if (!S.grid || S.dots.some((d) => !covered(d))) return { hint: "" };
        const st = stateNow();
        const wrong = S.grid.internal.filter((e) => t.gaps.get(pkey(gapPos(e))) !== st[e.index]).length;
        if (!wrong) return { ok: true, said: "That is the kolam." };
        return { hint: count(st) === 1 ? "One line: a kolam, but not this one. Follow the faint line where it crosses." : `${plural(wrong, "crossing")} not like the faint line yet. Rub out and draw that part again.` };
      },
    },
  ];
}
async function startLesson(n) {
  n = clamp(n, 0, LESSONS.length);
  const steps = n === 0 ? PULLI_STEPS : null;
  let target = null;
  if (n > 0) {
    const l = LESSONS[n - 1];
    target = placeKolam(await kolamFromHash("#k-" + l.id));
    if (!target) return;
    span = target.span; layout();
  } else { span = 0; layout(); }
  lesson = { n, name: n ? LESSONS[n - 1].name : "Placing the pulli", id: n ? LESSONS[n - 1].id : "pulli", steps: steps || kolamSteps(target), at: 0, target, done: false };
  S.help = { ...S.help, mistakes: true };
  syncMenus();
  enterStep();
}
function enterStep() {
  const step = lesson.steps[lesson.at];
  step.setup();
  S.tool = "";
  setTool(step.tool || "pulli");
  showGuide();
}
function lessonCheck() {
  if (!lesson) return;
  drawGhost();
  if (lesson.done) return;
  const step = lesson.steps[lesson.at], r = step.check();
  if (r.ok) {
    if (lesson.at + 1 < lesson.steps.length) {
      lesson.at++;
      guideNote(r.said);
      setTimeout(() => { if (lesson) enterStep(); }, 900);
    } else {
      lesson.done = true;
      markLearned(lesson.id);
      showGuide(r.said);
    }
  } else guideNote(r.hint || "");
}
function drawGhost() {
  L.ghost.replaceChildren();
  const step = lesson.steps[lesson.at], t = lesson.target;
  if (!t || lesson.done) return;
  if (step.ghost === "dots" || step.ghost === "line") for (const d of t.dots) svgEl("circle", { cx: d.x, cy: d.y, r: 0.42, fill: "none", stroke: FLOUR, "stroke-width": 0.05, opacity: step.ghost === "dots" ? 0.6 : 0.18 }, L.ghost);
  if (step.ghost === "line") {
    const g = svgEl("g", { transform: `translate(${t.shift.x} ${t.shift.y})` }, L.ghost);
    for (const d of t.loops) svgEl("path", { d, fill: "none", stroke: FLOUR, "stroke-width": STROKE * 0.7, "stroke-dasharray": "0.25 0.22", "stroke-linecap": "round", opacity: 0.32, class: "way" }, g);
  }
}
const guideNote = (t) => { const el = $("#g-note"); if (el) el.textContent = t; };
function showGuide(said = "") {
  guide.hidden = false;
  document.body.classList.add("learning");
  const total = LESSONS.length + 1, l = lesson, step = l.steps[l.at];
  const next = l.n < LESSONS.length ? (l.n === 0 ? LESSONS[0] : LESSONS[l.n]) : null;
  guide.innerHTML = `<p class="g-kicker">Lesson ${l.n} of ${total - 1}</p><h1>${l.name}</h1>`
    + (l.done
      ? `<p class="g-say good">${said} Done.</p><p class="g-act">${next ? `<button data-go="${l.n + 1}">Next: ${next.name.toLowerCase()}</button>` : ""}${l.n ? `<button data-act="fill">Fill it with colour</button>` : ""}<button data-act="free">Carry on freely</button></p>`
      : `<p class="g-step">Step ${l.at + 1} of ${l.steps.length}</p><p class="g-say">${step.say}</p><p class="g-note" id="g-note" aria-live="polite"></p><p class="g-act">${step.ghost === "line" ? `<button data-act="show">Show me</button>` : ""}<button data-act="skip">Skip this step</button></p>`)
    + `<details class="g-all"><summary>All lessons</summary><ol start="0">${[{ name: "Placing the pulli", id: "pulli" }, ...LESSONS].map((x, i) => `<li><button data-go="${i}"${i === l.n ? ' aria-current="true"' : ""}>${x.name}</button>${learned().has(x.id) ? " <span>done</span>" : ""}</li>`).join("")}</ol></details>`
    + `<p class="g-out"><button data-act="leave">Leave the lessons</button></p>`;
}
guide.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.go) return startLesson(+b.dataset.go);
  const a = b.dataset.act;
  // Skipping the pulli of a kolam puts them down, so the line can be drawn round them.
  if (a === "skip" && lesson.steps[lesson.at].ghost === "dots") { S.dots = lesson.target.dots.map((d) => ({ ...d })); ensureGrid(); }
  if (a === "skip") { if (lesson.at + 1 < lesson.steps.length) { lesson.at++; enterStep(); } else { lesson.done = true; showGuide("Skipped."); render(); } }
  if (a === "show") showMe();
  if (a === "fill") { setTool("fill"); }
  if (a === "free" || a === "leave") leaveLessons();
});
function showMe() {
  // The line drawn on by itself over the faint one, once.
  const t = lesson.target, g = svgEl("g", { transform: `translate(${t.shift.x} ${t.shift.y})` }, L.ghost);
  for (const d of t.loops) {
    const p = svgEl("path", { d, fill: "none", stroke: HI, "stroke-width": STROKE * 0.9, "stroke-linecap": "round" }, g), n = p.getTotalLength();
    p.style.strokeDasharray = `${n} ${n}`; p.style.strokeDashoffset = n;
    p.animate([{ strokeDashoffset: n }, { strokeDashoffset: 0 }], { duration: reduced ? 1 : Math.min(6000, 600 + n * 90), fill: "forwards" }).finished.then(() => setTimeout(() => g.remove(), 1200));
  }
}
function leaveLessons() {
  lesson = null;
  guide.hidden = true;
  document.body.classList.remove("learning");
  L.ghost.replaceChildren();
  span = 0; layout();
  render();
}
function fromLessonLink() {
  const m = /^#learn(?:-(\d+))?$/.exec(location.hash);
  if (!m) return false;
  const done = learned();
  const n = m[1] != null ? +m[1] : !done.has("pulli") ? 0 : (LESSONS.findIndex((l) => !done.has(l.id)) + 1 || LESSONS.length);
  startLesson(n);
  return true;
}

if (!fromLessonLink()) { fromLink(); fromKolam(); }
// The Learn link, followed from this page itself.
addEventListener("hashchange", () => { if (/^#learn/.test(location.hash)) { for (const m of document.querySelectorAll(".menu")) m.hidden = true; fromLessonLink(); } });
syncMenus();
for (const b of $$("[data-tool]")) b.setAttribute("aria-pressed", b.dataset.tool === S.tool);
requestAnimationFrame(render);
