// The playground: an open floor in the visitor's theme. Put the pulli down, then drag the line round
// them with a finger (or tie dots together, for those who know the trick). Help is off until
// switched on: mistakes in red, the right path, spacing and symmetry guides, a colour per line.
//
// Units: neighbouring dots are 2 apart and the middle of the floor is (0, 0), so a dot on the grid
// sits at (2u, 2v). The engine's grid (see createGrid with cells) is built from the dots as they are.
import { createGrid, emptyState, trace, computeOrbits, flipOrbit, pathD } from "./kolam-engine.js";
import { FLOUR, HI, LOOPS, THEME, MEDIUM, mountWordmark } from "./theme.js";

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
const STROKE = 0.2;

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
  // Colour podi: rangoli colours running along the line, across the floor.
  const rainbow = svgEl("linearGradient", { id: "colour", gradientUnits: "userSpaceOnUse", x1: -12, y1: 12, x2: 12, y2: -12 }, defs);
  [["0", "#e8336f"], [".3", "#f2a516"], [".55", "#2fa35c"], [".8", "#2f6fd6"], ["1", "#9b3fd0"]].forEach(([offset, c]) => svgEl("stop", { offset, "stop-color": c }, rainbow));
}
const L = {};
for (const k of ["fill", "guide", "path", "kolam", "ties", "ink", "marks", "dots"]) L[k] = svgEl("g", { class: k }, board);
let U = { x: 4, y: 4 }; // how many steps from the middle fit each way
function layout() {
  const r = board.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const step = clamp(Math.min(r.width, r.height) / 9, 36, 60), k = step / 2, w = r.width / k, h = r.height / k;
  board.setAttribute("viewBox", `${-w / 2} ${-h / 2} ${w} ${h}`);
  U = { x: Math.floor((w / 2 - 1) / 2), y: Math.floor((h / 2 - 1) / 2) };
}
new ResizeObserver(layout).observe(board);
layout();
const onFloor = (p) => Math.abs(p.x) <= 2 * U.x + 1 && Math.abs(p.y) <= 2 * U.y + 1;
const toBoard = (e) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(board.getScreenCTM().inverse()); return { x: p.x, y: p.y }; };

// ---- State --------------------------------------------------------------------------
const SAVE = "openkolam-playground";
const saved = (() => { try { return JSON.parse(localStorage.getItem(SAVE)) || {}; } catch { return {}; } })();
const S = {
  tool: "pulli", dots: [], ink: [], grid: null, state: null, off: { x: 0, y: 0 }, key: "", sym: null, undo: [],
  snap: saved.snap ?? true, mirror: saved.mirror || "none", mirrorTies: !!saved.mirrorTies,
  help: { mistakes: false, path: false, spacing: false, symmetry: false, colours: false, join: false, ...(saved.help || {}) },
};
const keep = () => { try { localStorage.setItem(SAVE, JSON.stringify({ snap: S.snap, mirror: S.mirror, mirrorTies: S.mirrorTies, help: S.help })); } catch {} };
const remember = () => { S.undo.push({ dots: S.dots.map((d) => ({ x: d.x, y: d.y })), ink: S.ink.map((s) => s.map((p) => ({ ...p }))), state: S.state?.slice(), key: S.key }); if (S.undo.length > 80) S.undo.shift(); };

// ---- The grid under the dots ------------------------------------------------------------
const keyOf = () => S.dots.map((d) => { const p = snapPt(d); return p.x + "," + p.y; }).sort().join(";");
function ensureGrid() {
  const key = keyOf();
  if (key === S.key && (S.grid || !S.dots.length)) return;
  S.key = key;
  if (!S.dots.length) { S.grid = null; S.state = null; S.sym = null; return; }
  const cells = [...new Set(key.split(";"))].map((k) => k.split(",").map((v) => +v / 2));
  const u0 = Math.min(...cells.map((c) => c[0])), v0 = Math.min(...cells.map((c) => c[1]));
  const w = Math.max(...cells.map((c) => c[0])) - u0 + 1, h = Math.max(...cells.map((c) => c[1])) - v0 + 1;
  S.grid = createGrid(w, h, { shape: "custom", cells: cells.map(([u, v]) => [u - u0, v - v0]) });
  S.off = { x: 2 * u0 - 1, y: 2 * v0 - 1 };
  S.state = emptyState(S.grid);
  S.sym = null;
  for (const k of ["d2", "c4", "c2"]) { const o = computeOrbits(S.grid, k); if (o.symmetry !== "none") { S.sym = o; break; } }
}
const gapEnds = (e) => {
  const x = e.x + S.off.x, y = e.y + S.off.y;
  return e.dir === "v" ? [{ x: x - 1, y }, { x: x + 1, y }] : [{ x, y: y - 1 }, { x, y: y + 1 }];
};
function gapBetween(a, b) {
  if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) !== 2) return -1;
  return S.grid.keyIndex.get((a.x + b.x) / 2 - S.off.x + "," + ((a.y + b.y) / 2 - S.off.y)) ?? -1;
}
const count = (st) => trace(S.grid, st, { points: false }).count;
/** The line the ink makes: a gap is crossed if the ink passes between its two dots, else the line turns there. */
function read() {
  const st = emptyState(S.grid);
  const segs = S.ink.flatMap((s) => s.slice(1).map((q, i) => [s[i], q]));
  for (const e of S.grid.internal) {
    // Only the middle of the gap counts: a line curling round one dot passes close to it (about a
    // third of the way to its neighbour) without crossing to the other side.
    const [a, b] = gapEnds(e), ux = (b.x - a.x) * 0.36, uy = (b.y - a.y) * 0.36;
    const A = { x: a.x + ux, y: a.y + uy }, B = { x: b.x - ux, y: b.y - uy };
    st[e.index] = segs.some(([p, q]) => crosses(p, q, A, B)) ? 0 : 1;
  }
  return st;
}
function crosses(p, q, a, b) {
  const o = (u, v, w) => Math.sign((v.x - u.x) * (w.y - u.y) - (v.y - u.y) * (w.x - u.x));
  return o(p, q, a) !== o(p, q, b) && o(a, b, p) !== o(a, b, q);
}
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
/** The clean line as ink, so the visitor can carry on drawing from it. */
function inkOf(st) {
  const g = svgEl("g", { transform: `translate(${S.off.x} ${S.off.y})`, visibility: "hidden" }, board), out = [];
  for (const d of loopsOf(st)) {
    const p = svgEl("path", { d }, g), n = p.getTotalLength(), k = Math.max(8, Math.ceil(n / 0.15)), s = [];
    for (let i = 0; i <= k; i++) { const q = p.getPointAtLength((n * i) / k); s.push({ x: q.x + S.off.x, y: q.y + S.off.y }); }
    out.push(s);
  }
  g.remove();
  return out;
}

// ---- Drawing --------------------------------------------------------------------------
const ring = (p, color = HI, r = 0.45, cls = "") => svgEl("circle", { cx: p.x, cy: p.y, r, fill: "none", stroke: color, "stroke-width": 0.08, class: cls }, L.marks);
const line = (pts, attrs, g) => svgEl("path", { d: "M" + pts.map((p) => p.x.toFixed(2) + " " + p.y.toFixed(2)).join("L"), fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round", ...attrs }, g);
// One line in the podi chosen in Themes: grain and sparkle for arisi podi, loose grains either
// side for fine podi, a soft halo for podi, a red-ochre edge for semman, and so on.
const MED = { rangoli: "arisi" }[MEDIUM.id] || MEDIUM.id;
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
// Rangoli: once the line is a kolam, colour powder fills the spaces, in bands out from the middle,
// as in the Studio: a diamond on every dot and on every square of four dots.
const PALETTES = [
  ["#9e1b32", "#d6336c", "#ef6c1a", "#f59f00", "#ffd43b", "#ef6c1a", "#d6336c"],
  ["#1c2f80", "#2b5fc9", "#1098ad", "#2b9a66", "#82c91e", "#2b9a66", "#1098ad"],
  ["#5f1e6e", "#9c36b5", "#d6336c", "#f783ac", "#ffc9de", "#f783ac", "#d6336c"],
];
function rangoli() {
  if (MEDIUM.id !== "rangoli" || !S.dots.length) return;
  const cx = S.dots.reduce((a, d) => a + d.x, 0) / S.dots.length, cy = S.dots.reduce((a, d) => a + d.y, 0) / S.dots.length;
  const pal = PALETTES[S.dots.length % PALETTES.length];
  const g = svgEl("g", { filter: "url(#grain)" }, L.fill);
  const diamond = (x, y) => svgEl("path", { d: `M${x} ${y - 1.02}L${x + 1.02} ${y}L${x} ${y + 1.02}L${x - 1.02} ${y}Z`, fill: pal[Math.min(Math.floor((Math.abs(x - cx) + Math.abs(y - cy)) / 2), pal.length - 1)] }, g);
  const at = new Set(S.dots.map((d) => d.x + "," + d.y));
  for (const d of S.dots) diamond(d.x, d.y);
  for (const d of S.dots) if ([[2, 0], [0, 2], [2, 2]].every(([a, b]) => at.has(d.x + a + "," + (d.y + b)))) diamond(d.x + 1, d.y + 1);
}
const dOf = (pts) => "M" + pts.map((p) => p.x.toFixed(2) + " " + p.y.toFixed(2)).join("L");
const inkLine = (pts, extra) => podi(dOf(pts), L.ink, FLOUR, extra);
const kolam = (st, g, attrs = {}, colours = false) => {
  const gg = svgEl("g", { transform: `translate(${S.off.x} ${S.off.y})` }, g), ds = loopsOf(st);
  ds.forEach((d, i) => {
    // Guides (the dashed right path) stay plain; the kolam itself is drawn in podi.
    if (attrs.stroke) svgEl("path", { d, fill: "none", "stroke-width": STROKE, "stroke-linecap": "round", "stroke-linejoin": "round", ...attrs }, gg);
    else podi(d, gg, colours && ds.length > 1 ? LOOPS[i % LOOPS.length] : FLOUR);
  });
  return gg;
};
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

function render() {
  for (const k of ["fill", "guide", "path", "kolam", "ties", "ink", "marks"]) L[k].replaceChildren();
  if (S.dots.length) { const xs = S.dots.map((d) => d.x), ys = S.dots.map((d) => d.y), r = $("#colour"); r.setAttribute("x1", Math.min(...xs) - 1); r.setAttribute("y1", Math.max(...ys) + 1); r.setAttribute("x2", Math.max(...xs) + 1); r.setAttribute("y2", Math.min(...ys) - 1); }
  drawDots();
  board.setAttribute("class", S.tool);
  $("#tidy").hidden = S.tool !== "line";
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
  if (!n) { status("Tap the floor to put the pulli down."); say(""); return keepLink(); }
  const symWords = S.help.symmetry ? (sym.list.length ? `the same ${sym.list.join(", ")}` : "not symmetric yet") : "";
  if (S.tool === "pulli") {
    for (const s of S.ink) inkLine(s, { opacity: 0.35 });
    status([plural(n, "pulli", "pulli"), symWords].filter(Boolean).join(", "));
    return keepLink();
  }
  ensureGrid();
  if (S.tool === "line") drawLineTool(symWords); else drawTieTool(symWords);
  keepLink();
}
function drawDots() {
  L.dots.replaceChildren();
  for (const d of S.dots) {
    const c = svgEl("circle", { cx: d.x, cy: d.y, r: 0.2, fill: FLOUR }, L.dots);
    if (d.from && !reduced) {
      c.style.transform = `translate(${d.from.x - d.x}px, ${d.from.y - d.y}px)`;
      requestAnimationFrame(() => requestAnimationFrame(() => { c.style.transition = "transform .38s cubic-bezier(.3,.7,.4,1)"; c.style.transform = "none"; }));
    }
    d.from = null;
  }
}

function drawLineTool(symWords) {
  const n = S.dots.length;
  for (const s of S.ink) inkLine(s);
  if (!S.ink.length) {
    status([plural(n, "pulli", "pulli"), symWords].filter(Boolean).join(", "));
    return say("Now drag the line round the dots with your finger. Never through a dot; cross between two dots where you like.");
  }
  const st = read(), t = trace(S.grid, st);
  // What went wrong: through a dot, off on its own, or a dot left out.
  const through = new Set(), left = [];
  let wander = false;
  if (S.help.mistakes) {
    for (const s of S.ink) {
      let run = [];
      const flush = () => { if (run.length > 1) line(run, { stroke: RED, "stroke-width": STROKE * 1.3 }, L.marks); run = []; };
      for (const p of s) {
        const near = S.dots.reduce((b, d) => (dist(d, p) < dist(b, p) ? d : b));
        const bad = dist(near, p) < 0.32 || dist(near, p) > 2.6;
        if (dist(near, p) < 0.32) through.add(near);
        if (dist(near, p) > 2.6) wander = true;
        if (bad) run.push(p); else flush();
      }
      flush();
    }
    for (const d of S.dots) if (!S.ink.some((s) => s.some((p) => dist(p, d) < 1.6))) left.push(d);
    for (const d of through) ring(d, RED, 0.42);
    for (const d of left) ring(d, RED, 0.5);
  }
  if (S.help.colours && t.count > 1) kolam(st, L.path, { opacity: 0.45 }, true);
  let fix = null;
  if (S.help.path && t.count > 1) {
    fix = oneLine(st);
    kolam(fix.state, L.path, { stroke: HI, "stroke-width": STROKE * 0.8, "stroke-dasharray": "0.35 0.25", opacity: 0.85 });
  }
  if (S.help.join && t.count > 1) { const e = joinGap(st); if (e) { const [a, b] = gapEnds(e); ring({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, HI, 0.55, "pulse"); } }
  status([plural(n, "pulli", "pulli"), symWords, t.count === 1 ? "one line" : `${plural(t.count, "line")} so far`].filter(Boolean).join(", "));
  if (t.count === 1 && !through.size) rangoli();
  if (t.count === 1 && !through.size) say(`One line round every dot: a kolam. <button id="tidy-now">Tidy it</button>`, "good");
  else if (S.help.mistakes && (through.size || left.length || wander)) say([through.size && "Red: the line went through a dot; go round it.", left.length && `${plural(left.length, "dot")} left out, ringed in red.`, wander && "Red: the line wandered off, away from the dots."].filter(Boolean).join(" "), "warn");
  else if (fix && fix.count === 1) say(`The dashed line is the nearest way to make it one line. <button id="use-fix">Use it</button>`);
  else say(S.help.join ? "Cross between the two dots in the pulsing ring to join two lines." : "");
  $("#tidy-now")?.addEventListener("click", tidy);
  $("#use-fix")?.addEventListener("click", () => { remember(); S.ink = inkOf(fix.state); render(); });
}

function drawTieTool(symWords) {
  const t = trace(S.grid, S.state);
  kolam(S.state, L.kolam, {}, S.help.colours);
  for (const e of S.grid.internal) if (S.state[e.index]) {
    const [a, b] = gapEnds(e), ux = (b.x - a.x) / 2, uy = (b.y - a.y) / 2;
    svgEl("line", { x1: a.x + ux * 0.3, y1: a.y + uy * 0.3, x2: b.x - ux * 0.3, y2: b.y - uy * 0.3, stroke: HI, "stroke-width": 0.11, "stroke-linecap": "round", opacity: 0.85 }, L.ties);
  }
  let fix = null;
  if (S.help.path && t.count > 1) { fix = oneLine(S.state); kolam(fix.state, L.path, { stroke: HI, "stroke-width": STROKE * 0.8, "stroke-dasharray": "0.35 0.25", opacity: 0.85 }); }
  if (S.help.join && t.count > 1) { const e = joinGap(S.state); if (e) { const [a, b] = gapEnds(e); ring({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, HI, 0.55, "pulse"); } }
  status([plural(S.dots.length, "pulli", "pulli"), symWords, t.count === 1 ? "one line" : plural(t.count, "line")].filter(Boolean).join(", "));
  if (t.count === 1) { rangoli(); say("One line round every dot: a kolam.", "good"); }
  else if (fix && fix.count === 1) { say(`The dashed line is the nearest one-line kolam. <button id="use-fix">Use it</button>`); $("#use-fix").addEventListener("click", () => { remember(); S.state = fix.state; render(); }); }
  else say("Drag from a dot to the next to tie them: the line turns back there. Drag again to untie.");
}

// ---- Tools ----------------------------------------------------------------------------
function setTool(name) {
  if (name === S.tool) return;
  if (name !== "pulli" && !S.dots.length) { say("Put some pulli down first.", "warn"); return; }
  // The line needs the dots on the grid: any that are off it slide on.
  if (name !== "pulli" && S.dots.some((d) => dist(d, snapPt(d)) > 0.01)) {
    const seen = new Map();
    for (const d of S.dots) { const p = snapPt(d), k = p.x + "," + p.y; if (!seen.has(k)) seen.set(k, { ...p, from: { x: d.x, y: d.y } }); }
    S.dots = [...seen.values()];
    say("The dots slid onto the grid, so the line has the same room round each.");
  }
  ensureGrid();
  if (S.tool === "line" && name === "tie" && S.ink.length) { remember(); S.state = read(); }
  if (S.tool === "tie" && name === "line" && !S.ink.length && S.state.some((v, i, a) => v !== 0 || a.length)) { S.ink = S.state.some((v) => v === 0) ? inkOf(S.state) : []; }
  S.tool = name;
  for (const b of $$("[data-tool]")) b.setAttribute("aria-pressed", b.dataset.tool === name);
  render();
}
for (const b of $$("[data-tool]")) b.addEventListener("click", () => setTool(b.dataset.tool));

const mirrorsOf = (p) => S.mirror === "lr" ? [{ x: -p.x, y: p.y }] : S.mirror === "four" ? [{ x: -p.x, y: p.y }, { x: p.x, y: -p.y }, { x: -p.x, y: -p.y }] : [];
const dotNear = (p, r = 0.7) => S.dots.find((d) => dist(d, p) < r);
const tools = {
  pulli: {
    down(p) {
      if (!onFloor(p)) return;
      remember();
      const hit = dotNear(p);
      if (hit) {
        const gone = [hit, ...mirrorsOf(hit).map((q) => dotNear(q, 0.4)).filter(Boolean)];
        S.dots = S.dots.filter((d) => !gone.includes(d));
      } else {
        const q = S.snap ? snapPt(p) : p;
        for (const r of [q, ...mirrorsOf(q)]) if (onFloor(r) && !S.dots.some((d) => dist(d, r) < (S.snap ? 0.01 : 0.6))) S.dots.push({ x: r.x, y: r.y, from: S.snap && r === q ? p : null });
      }
      say("");
      render();
    },
  },
  line: (() => {
    let cur = null;
    return {
      down(p) { remember(); cur = [p]; S.ink.push(cur); },
      move(p) {
        if (!cur || dist(p, cur.at(-1)) < 0.1) return;
        cur.push(p);
        L.ink.lastChild?.remove();
        inkLine(cur);
      },
      up() { if (cur && cur.length < 2) S.ink.pop(); cur = null; render(); },
    };
  })(),
  tie: (() => {
    let from = null;
    const flip = (i) => { if (S.mirrorTies && S.sym) flipOrbit(S.state, S.sym.orbits[S.sym.orbitOf[i]]); else S.state[i] ^= 1; render(); };
    return {
      down(p) {
        from = dotNear(p, 0.8) || null;
        if (from) { remember(); return; }
        let best = null, bd = 0.7;
        for (const e of S.grid.internal) { const [a, b] = gapEnds(e), d = dist({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, p); if (d < bd) { bd = d; best = e; } }
        if (best) { remember(); flip(best.index); }
      },
      move(p) {
        if (!from) return;
        const to = dotNear(p, 0.7);
        if (!to || to === from) return;
        const g = gapBetween(from, to);
        if (g >= 0) flip(g);
        from = to;
      },
      up() { from = null; },
    };
  })(),
};
let pen = null;
board.addEventListener("pointerdown", (e) => { closeMenus(); pen = e.pointerId; board.setPointerCapture?.(e.pointerId); tools[S.tool].down?.(toBoard(e)); });
board.addEventListener("pointermove", (e) => { if (pen === e.pointerId) tools[S.tool].move?.(toBoard(e)); });
const lift = (e) => { if (pen !== e.pointerId) return; pen = null; tools[S.tool].up?.(); };
board.addEventListener("pointerup", lift);
board.addEventListener("pointercancel", lift);

function tidy() {
  if (S.tool !== "line" || !S.ink.length) return;
  remember();
  S.ink = inkOf(read());
  render();
  say("Tidied: the same line, drawn clean.", "good");
}
$("#tidy").addEventListener("click", tidy);
$("#undo").addEventListener("click", () => {
  const u = S.undo.pop();
  if (!u) return say("Nothing to undo.");
  S.dots = u.dots; S.ink = u.ink; ensureGrid();
  if (u.state && S.key === u.key) S.state = u.state;
  render();
});
$("#clear").addEventListener("click", () => {
  if (!S.dots.length) return;
  remember(); S.dots = []; S.ink = []; ensureGrid();
  S.tool = "line"; setTool("pulli");
  say("Cleared. Undo brings it back.");
});
$("#replay").addEventListener("click", () => {
  if (S.tool === "pulli" || !S.grid) return say("Make the line first.");
  const st = S.tool === "line" ? read() : S.state;
  L.ink.style.opacity = "0.12";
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
    else { L.ink.style.opacity = ""; render(); }
  };
  requestAnimationFrame(step);
});
$("#share").addEventListener("click", async () => {
  const url = location.href.split("#")[0] + "#" + link();
  try { await navigator.clipboard.writeText(url); say("Link copied: it opens these pulli and this line."); } catch { say(url); }
});

// ---- Menus ----------------------------------------------------------------------------
const menus = [["#start-btn", "#start-menu"], ["#opt-btn", "#opt-menu"], ["#help-btn", "#help-menu"]];
function closeMenus(except) { for (const [b, m] of menus) if (m !== except) { $(m).hidden = true; $(b).setAttribute("aria-expanded", "false"); } }
for (const [b, m] of menus) $(b).addEventListener("click", (e) => { e.stopPropagation(); document.documentElement.style.setProperty("--above", innerHeight - $(".tools").getBoundingClientRect().top + 8 + "px"); const open = $(m).hidden; closeMenus(m); $(m).hidden = !open; $(b).setAttribute("aria-expanded", String(open)); });
document.addEventListener("click", (e) => { if (!e.target.closest(".pick")) closeMenus(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenus(); });
function syncMenus() {
  $('[data-opt="snap"]').setAttribute("aria-checked", S.snap);
  $('[data-opt="mirrorTies"]').setAttribute("aria-checked", S.mirrorTies);
  for (const b of $$("[data-mirror]")) b.setAttribute("aria-checked", b.dataset.mirror === S.mirror);
  for (const b of $$("[data-help]")) b.setAttribute("aria-checked", !!S.help[b.dataset.help]);
  const on = Object.values(S.help).filter(Boolean).length;
  $("#help-btn").textContent = on ? `Help · ${on}` : "Help";
}
for (const b of $$("[data-opt]")) b.addEventListener("click", () => { S[b.dataset.opt] = !S[b.dataset.opt]; keep(); syncMenus(); render(); });
for (const b of $$("[data-mirror]")) b.addEventListener("click", () => { S.mirror = b.dataset.mirror; keep(); syncMenus(); });
for (const b of $$("[data-help]")) b.addEventListener("click", () => { S.help[b.dataset.help] = !S.help[b.dataset.help]; keep(); syncMenus(); render(); });

const PRESETS = ["3 × 3", "5 × 5", "7 × 7", "1-3-5-3-1", "1-3-5-7-5-3-1", "3-5-7-7-7-5-3", "1-3-5-7-9-7-5-3-1", "5-3-1-3-5"];
$("#presets").innerHTML = PRESETS.map((v) => `<button data-v="${v}">${v}</button>`).join("");
const startFrom = (v) => {
  const r = parseSpec(v);
  if (typeof r === "string") return say(r, "warn");
  remember(); S.dots = r; S.ink = []; ensureGrid(); closeMenus();
  if (S.tool !== "pulli") { S.tool = "line"; setTool("pulli"); } else render();
  say("Set out. Tap to add or take away a dot, then Line to draw.");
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
// d=u.v,u.v,…~line: the pulli in steps from the middle, and the line as gap bits.
function link() {
  if (!S.dots.length) return "";
  const dots = S.dots.map((d) => { const p = snapPt(d); return p.x / 2 + "." + p.y / 2; }).join(",");
  if (S.tool === "pulli" || !S.grid) return "d=" + dots;
  let b = 1n;
  for (const v of S.tool === "line" ? read() : S.state) b = (b << 1n) | BigInt(v);
  return "d=" + dots + "~" + b.toString(16);
}
function keepLink() { const h = link(); history.replaceState(null, "", h ? "#" + h : location.pathname + location.search); }
function fromLink() {
  const m = /^#d=([-\d.,]+)(?:~([0-9a-f]+))?$/.exec(location.hash);
  if (!m) return;
  S.dots = m[1].split(",").map((s) => { const [u, v] = s.split(".").map(Number); return { x: 2 * u, y: 2 * v }; }).filter((d) => Number.isFinite(d.x) && Number.isFinite(d.y));
  if (!S.dots.length) return;
  ensureGrid();
  if (m[2]) {
    const bits = BigInt("0x" + m[2]).toString(2).slice(1);
    if (bits.length === S.state.length) { S.state = Uint8Array.from(bits, Number); S.ink = inkOf(S.state); S.tool = "line"; }
  }
}

fromLink();
syncMenus();
for (const b of $$("[data-tool]")) b.setAttribute("aria-pressed", b.dataset.tool === S.tool);
requestAnimationFrame(render);
