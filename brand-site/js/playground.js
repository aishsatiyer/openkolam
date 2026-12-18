// The playground: put the pulli down (or have them set out), then make the line, by tying dots
// together or by drawing it. Lesson 0, placing the pulli, runs on the same board.
//
// The board is an 11 × 11 lattice of places for dots, at (2i + 1, 2j + 1) in board units. Between
// two neighbouring dots is a gap. The line either passes between them (crosses the gap) or turns
// back (a tie between the two dots: the engine's mirror). One line through every gap is a kolam.
import { createGrid, emptyState, trace, computeOrbits, flipOrbit, pathD, generate } from "./kolam-engine.js";
import { FLOUR, HI, LOOPS, mountWordmark, thin } from "./theme.js";
import { markLearned, learned } from "./lessons.js";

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
const N = 11, SZ = 22, C = 11; // places per side, board size, centre
const at = (i) => 2 * i + 1;
const T = thin();
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const cellOf = (p) => [clamp(Math.round((p.x - 1) / 2), 0, N - 1), clamp(Math.round((p.y - 1) / 2), 0, N - 1)];
const snapPt = (p) => { const [i, j] = cellOf(p); return { x: at(i), y: at(j) }; };
const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;

const board = $("#board");
const L = {};
for (const k of ["guide", "kolam", "ties", "ink", "dots", "marks"]) L[k] = svgEl("g", { class: k }, board);
const toBoard = (e) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(board.getScreenCTM().inverse()); return { x: p.x, y: p.y }; };

// ---- Shared state ------------------------------------------------------------------
const S = {
  dots: [], snap: true, mirror: "none", lattice: true, cap: Infinity, fixed: new Set(),
  grid: null, state: null, off: { x: 0, y: 0 }, sym: null, mirrorTies: false, undo: [],
  tool: "tie", ink: [], ghost: true, handler: null,
};
let say = () => {};

// ---- Drawing the board ----------------------------------------------------------------
function drawGuide() {
  L.guide.replaceChildren();
  if (S.lattice) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) svgEl("circle", { cx: at(i), cy: at(j), r: 0.07, fill: FLOUR, opacity: 0.28 }, L.guide);
  const axis = (x1, y1, x2, y2) => svgEl("line", { x1, y1, x2, y2, stroke: FLOUR, "stroke-width": 0.05, "stroke-dasharray": "0.3 0.3", opacity: 0.45 }, L.guide);
  if (S.mirror !== "none") axis(C, 0.3, C, SZ - 0.3);
  if (S.mirror === "four") axis(0.3, C, SZ - 0.3, C);
}
function drawDots() {
  L.dots.replaceChildren();
  for (const d of S.dots) {
    const c = svgEl("circle", { cx: d.x, cy: d.y, r: 0.22, fill: FLOUR }, L.dots);
    if (d.from && !reduced) {
      // Snapping: the dot lands where it was tapped, then slides to its place.
      c.style.transform = `translate(${d.from.x - d.x}px, ${d.from.y - d.y}px)`;
      requestAnimationFrame(() => requestAnimationFrame(() => { c.style.transition = "transform .38s cubic-bezier(.3,.7,.4,1)"; c.style.transform = "none"; }));
    }
    d.from = null;
  }
}
const ring = (p, opts = {}) => svgEl("circle", { cx: p.x, cy: p.y, r: opts.r || 0.42, fill: "none", stroke: opts.color || HI, "stroke-width": 0.08, class: opts.pulse ? "pulse" : "" }, L.marks);
const cross = (p) => svgEl("path", { d: `M${p.x - 0.35} ${p.y - 0.35}L${p.x + 0.35} ${p.y + 0.35}M${p.x - 0.35} ${p.y + 0.35}L${p.x + 0.35} ${p.y - 0.35}`, stroke: HI, "stroke-width": 0.09, "stroke-linecap": "round" }, L.marks);
const clearBoard = () => { for (const g of Object.values(L)) g.replaceChildren(); };

// Pointer events go to whatever the screen in front has set.
let pen = null;
board.addEventListener("pointerdown", (e) => { if (!S.handler) return; pen = e.pointerId; board.setPointerCapture?.(e.pointerId); S.handler.down?.(toBoard(e), e); });
board.addEventListener("pointermove", (e) => { if (S.handler && pen === e.pointerId) S.handler.move?.(toBoard(e), e); });
const lift = (e) => { if (pen !== e.pointerId) return; pen = null; S.handler?.up?.(e); };
board.addEventListener("pointerup", lift);
board.addEventListener("pointercancel", lift);

// ---- Dots -----------------------------------------------------------------------------
const mirrorsOf = (p) => S.mirror === "lr" ? [{ x: SZ - p.x, y: p.y }] : S.mirror === "four" ? [{ x: SZ - p.x, y: p.y }, { x: p.x, y: SZ - p.y }, { x: SZ - p.x, y: SZ - p.y }] : [];
const dotNear = (p, r = 0.75) => S.dots.find((d) => dist(d, p) < r);
function addDot(raw) {
  const p = S.snap ? snapPt(raw) : { x: raw.x, y: raw.y };
  if (p.x < 0.3 || p.y < 0.3 || p.x > SZ - 0.3 || p.y > SZ - 0.3) return;
  for (const q of [p, ...mirrorsOf(p)]) {
    if (S.dots.length >= S.cap) return say("That is enough dots for this one. Check it, or start again.");
    if (!S.dots.some((d) => dist(d, q) < (S.snap ? 0.01 : 0.6))) S.dots.push({ x: q.x, y: q.y, from: S.snap && q === p ? raw : null });
  }
}
function removeDot(d) {
  if (S.fixed.has(d)) return say("That dot is part of the lesson; leave it.");
  const gone = [d, ...mirrorsOf(d).map((q) => dotNear(q, S.snap ? 0.01 : 0.6)).filter(Boolean)];
  S.dots = S.dots.filter((x) => !gone.includes(x) || S.fixed.has(x));
}
const placing = (after) => ({
  down(p) {
    const d = dotNear(p, 0.7);
    if (d) removeDot(d); else addDot(p);
    drawDots(); after?.();
  },
});

/** Which symmetries a set of dots has, about the middle of the dots. */
function symmetries(dots, tol = 0.35) {
  if (dots.length < 2) return [];
  const xs = dots.map((d) => d.x), ys = dots.map((d) => d.y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const has = (f) => dots.every((d) => dots.some((e) => dist(e, f(d)) < tol));
  const out = [];
  if (has((d) => ({ x: 2 * cx - d.x, y: d.y }))) out.push("left to right");
  if (has((d) => ({ x: d.x, y: 2 * cy - d.y }))) out.push("top to bottom");
  if (has((d) => ({ x: cx - (d.y - cy), y: cy + (d.x - cx) }))) out.push("a quarter turn");
  else if (has((d) => ({ x: 2 * cx - d.x, y: 2 * cy - d.y }))) out.push("a half turn");
  return out;
}
const symText = (dots) => {
  const s = symmetries(dots);
  return s.length ? `the same ${s.length > 1 ? s.slice(0, -1).join(", ") + " and " + s.at(-1) : s[0]}` : "not symmetric yet";
};

// ---- Screens ------------------------------------------------------------------------
const panel = $("#panel");
/** The whole board, or zoomed to the dots when making the line. */
function view(dots) {
  if (!dots) return board.setAttribute("viewBox", `0 0 ${SZ} ${SZ}`);
  const xs = dots.map((d) => d.x), ys = dots.map((d) => d.y), m = 2.4;
  const side = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 6) + 2 * m;
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  board.setAttribute("viewBox", `${cx - side / 2} ${cy - side / 2} ${side} ${side}`);
}
function show(which) {
  view(null);
  $("#start").hidden = which !== "start";
  $("#play").hidden = which === "start";
  scrollTo(0, 0);
}
function setSay(el) {
  say = (text, kind = "") => { el.textContent = text; el.className = "say" + (kind ? " " + kind : ""); };
}
const foot = (html) => ($("#foot").innerHTML = html);

/** Put the dots: by hand, or set out from what the visitor types. */
function dotsScreen(kind) {
  show("play");
  clearBoard();
  Object.assign(S, { snap: S.snap, lattice: true, cap: Infinity, fixed: new Set(), handler: null });
  $("#kicker").textContent = kind === "tell" ? "Playground · dots set out for you" : "Playground · your dots";
  panel.innerHTML = `
    <h1>${kind === "tell" ? "Tell us the dots." : "Put the pulli."}</h1>
    ${kind === "tell" ? `<p>A size, like 5 × 5, or rows from top to bottom, like 1-3-5-3-1.</p>
    <div class="field"><input id="spec" value="5 × 5" aria-label="The dots" autocomplete="off" spellcheck="false"><button class="t" id="set">Set them out</button></div>
    <div class="picks" id="picks">${["3 × 3", "5 × 5", "7 × 7", "1-3-5-3-1", "1-3-5-7-5-3-1", "3-5-7-7-7-5-3", "2-4-6-4-2", "5-3-1-3-5"].map((v) => `<button class="t" data-v="${v}">${v}</button>`).join("")}</div>
    <p class="soft">Then tap to add more dots, or tap a dot to take it away.</p>` : `<p>Tap to put a dot down. Tap a dot to take it away.</p>`}
    <div class="row"><span class="k">Mirror</span><button class="t" data-m="none">Off</button><button class="t" data-m="lr">Left and right</button><button class="t" data-m="four">Four ways</button></div>
    <div class="row"><label class="tog"><input type="checkbox" id="snap"${S.snap ? " checked" : ""}> Snap to the grid</label><button class="t" id="clear">Clear</button></div>
    <p class="status" id="status"></p>
    <p class="say" id="say"></p>
    <button class="main" id="to-line">Make the line</button>`;
  setSay($("#say"));
  foot(`<a href="playground.html">Playground</a> · <a href="#pulli">Learn to put the pulli</a> · <a href="learn.html">Lessons</a>`);
  const status = () => {
    $("#status").textContent = S.dots.length ? `${plural(S.dots.length, "pulli", "pulli")}, ${symText(S.dots)}.` : "No dots yet.";
    $("#to-line").disabled = !S.dots.length;
  };
  const mirror = (m) => { S.mirror = m; for (const b of $$("[data-m]")) b.setAttribute("aria-pressed", b.dataset.m === m); drawGuide(); };
  mirror(S.mirror);
  for (const b of $$("[data-m]")) b.addEventListener("click", () => mirror(b.dataset.m));
  $("#snap").addEventListener("change", (e) => {
    S.snap = e.target.checked;
    say(S.snap ? "Dots now slide onto the grid. Watch where each one goes: that is where it belonged." : "Free hand: the dots stay exactly where you tap. They slide onto the grid only when you make the line.");
  });
  $("#clear").addEventListener("click", () => { S.dots = []; drawDots(); status(); say(""); });
  $("#to-line").addEventListener("click", () => lineScreen());
  if (kind === "tell") {
    const set = () => {
      const r = parseSpec($("#spec").value);
      if (typeof r === "string") return say(r, "warn");
      S.dots = r; drawDots(); status(); say(`${plural(r.length, "pulli", "pulli")} set out. Tap to add or take away, or make the line.`);
    };
    $("#set").addEventListener("click", set);
    $("#spec").addEventListener("keydown", (e) => { if (e.key === "Enter") set(); });
    for (const b of $$("#picks button")) b.addEventListener("click", () => { $("#spec").value = b.dataset.v; set(); });
    if (!S.dots.length) set();
  }
  drawGuide(); drawDots(); status();
  S.handler = placing(() => { status(); });
}

/** "5 × 5", "7", or rows "1-3-5-3-1": the dots, centred on the board. */
function parseSpec(v) {
  const s = v.trim().replace(/[·,\s]+/g, (m) => (/\s/.test(m) && !/[·,]/.test(m) ? " " : "-")).replace(/\s*[x×*]\s*/i, "x");
  let rows;
  let m = /^(\d+)(?:x(\d+))?$/.exec(s);
  if (m) {
    const w = +m[1], h = +(m[2] || m[1]);
    if (!(w >= 1 && h >= 1 && w <= N && h <= N)) return `Up to ${N} × ${N} fits on the board.`;
    rows = Array(h).fill(w);
  } else if (/^\d+([- ]\d+)+$/.test(s)) {
    rows = s.split(/[- ]/).map(Number);
    if (rows.length > N || rows.some((r) => r < 1 || r > N)) return `Up to ${N} rows of up to ${N} dots fit on the board.`;
    if (rows.some((r) => r % 2 !== rows[0] % 2)) return "On a square grid each row centres under the next only if they are all odd or all even. 1-3-5 works; 1-2-3 needs staggered dots, which the Studio has.";
  } else return "Write a size like 5 × 5, or rows like 1-3-5-3-1.";
  const wMax = Math.max(...rows), i0 = Math.floor((N - wMax) / 2), j0 = Math.floor((N - rows.length) / 2);
  const out = [];
  rows.forEach((r, j) => { for (let k = 0; k < r; k++) out.push({ x: at(i0 + (wMax - r) / 2 + k), y: at(j0 + j) }); });
  return out;
}

// ---- The line ------------------------------------------------------------------------
function buildGrid() {
  // Any dot off the grid slides onto it first; two that land on one place become one.
  const seen = new Map();
  for (const d of S.dots) {
    const p = snapPt(d), k = p.x + "," + p.y;
    if (!seen.has(k)) seen.set(k, { ...p, from: dist(d, p) > 0.01 ? { x: d.x, y: d.y } : null });
  }
  const moved = [...seen.values()].some((d) => d.from) || seen.size < S.dots.length;
  S.dots = [...seen.values()];
  const cells = S.dots.map(cellOf);
  const i0 = Math.min(...cells.map((c) => c[0])), j0 = Math.min(...cells.map((c) => c[1]));
  const w = Math.max(...cells.map((c) => c[0])) - i0 + 1, h = Math.max(...cells.map((c) => c[1])) - j0 + 1;
  S.grid = createGrid(w, h, { shape: "custom", cells: cells.map(([i, j]) => [i - i0, j - j0]) });
  S.off = { x: 2 * i0, y: 2 * j0 };
  S.state = emptyState(S.grid);
  S.sym = null;
  for (const k of ["d2", "c4", "c2"]) { const o = computeOrbits(S.grid, k); if (o.symmetry !== "none") { S.sym = o; break; } }
  S.undo = [];
  return moved;
}
/** The gap between two neighbouring dots (board units), as its index, or -1. */
function gapBetween(a, b) {
  if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) !== 2) return -1;
  const k = (a.x + b.x) / 2 - S.off.x + "," + ((a.y + b.y) / 2 - S.off.y);
  return S.grid.keyIndex.get(k) ?? -1;
}
const gapEnds = (e) => {
  const x = e.x + S.off.x, y = e.y + S.off.y;
  return e.dir === "v" ? [{ x: x - 1, y }, { x: x + 1, y }] : [{ x, y: y - 1 }, { x, y: y + 1 }];
};
function flip(idx, record = true) {
  if (record) S.undo.push(S.state.slice());
  if (S.mirrorTies && S.sym) flipOrbit(S.state, S.sym.orbits[S.sym.orbitOf[idx]]);
  else S.state[idx] ^= 1;
}
let lineStatus = () => {};
function drawLine({ faint = false } = {}) {
  L.kolam.replaceChildren(); L.ties.replaceChildren(); L.marks.replaceChildren();
  const t = trace(S.grid, S.state);
  const g = svgEl("g", { transform: `translate(${S.off.x} ${S.off.y})`, opacity: faint ? 0.5 : 1 }, L.kolam);
  t.loops.forEach((l, i) => svgEl("path", { d: pathD(l.points, "arc"), fill: "none", stroke: t.count > 1 ? LOOPS[i % LOOPS.length] : FLOUR, "stroke-width": 0.2 * T, "stroke-linecap": "round", "stroke-linejoin": "round" }, g));
  for (const e of S.grid.internal) if (S.state[e.index]) {
    const [a, b] = gapEnds(e), ux = (b.x - a.x) / 2, uy = (b.y - a.y) / 2;
    svgEl("line", { x1: a.x + ux * 0.3, y1: a.y + uy * 0.3, x2: b.x - ux * 0.3, y2: b.y - uy * 0.3, stroke: HI, "stroke-width": 0.11, class: "tie", opacity: S.tool === "tie" ? 0.9 : 0.35 }, L.ties);
  }
  lineStatus(t);
  return t;
}

function lineScreen(restore) {
  show("play");
  clearBoard();
  S.lattice = false; S.mirror = "none"; S.handler = null;
  const moved = buildGrid();
  view(S.dots);
  if (restore && restore.length === S.state.length) S.state = restore;
  keepLink();
  $("#kicker").textContent = "Playground · the line";
  panel.innerHTML = `
    <div class="tabs" role="tablist" aria-label="How to make the line"><button role="tab" data-tool="tie">Tie dots</button><button role="tab" data-tool="draw">Draw</button></div>
    <div id="tool"></div>
    <p class="status" id="status" aria-live="polite"></p>
    <p class="say" id="say"></p>
    <div class="row"><button class="t" id="replay">Watch it drawn</button><button class="t" id="copy">Copy link</button><button class="t" id="back">Change the dots</button></div>`;
  setSay($("#say"));
  foot(`<a href="playground.html">Playground</a> · <a href="#pulli">Learn to put the pulli</a> · <a href="learn.html">Lessons</a>`);
  lineStatus = (t) => {
    const sw = t.count > 1 ? t.loops.slice(0, 8).map((_, i) => `<i style="background:${LOOPS[i % LOOPS.length]}"></i>`).join("") : "";
    $("#status").innerHTML = t.count === 1 ? "One line. That is a kolam." : `${sw} ${plural(t.count, "line")}. A kolam is one.`;
  };
  drawGuide(); drawDots();
  if (moved) say("The dots slid onto the grid, so the line can go round each one the same.");
  const tool = (name) => {
    S.tool = name;
    for (const b of $$("[data-tool]")) b.setAttribute("aria-selected", b.dataset.tool === name);
    (name === "tie" ? tieTool : drawTool)();
  };
  for (const b of $$("[data-tool]")) b.addEventListener("click", () => tool(b.dataset.tool));
  $("#replay").addEventListener("click", replay);
  $("#copy").addEventListener("click", async () => {
    const url = location.href.split("#")[0] + "#" + linkHash();
    try { await navigator.clipboard.writeText(url); say("Link copied. It opens these dots and this line."); } catch { say(url); }
  });
  $("#back").addEventListener("click", () => { location.hash = "own"; });
  tool("tie");
}

function tieTool() {
  L.ink.replaceChildren(); S.ink = [];
  $("#tool").innerHTML = `
    <p>Between every two dots the line crosses over. Drag from a dot to the next one to tie them: the line then turns back there instead. Drag again to untie.</p>
    <div class="row"><label class="tog"><input type="checkbox" id="mt"${S.mirrorTies ? " checked" : ""}${S.sym ? "" : " disabled"}> Mirror my ties</label><button class="t" id="hint">Show me one</button><button class="t" id="undo">Undo</button><button class="t" id="untie">Untie all</button></div>`;
  if (!S.sym) $("#mt").parentElement.title = "These dots are not symmetric, so there is nothing to mirror.";
  $("#mt").addEventListener("change", (e) => { S.mirrorTies = e.target.checked; say(S.mirrorTies ? "Each tie is copied to its mirror places, so the kolam stays symmetric." : ""); });
  $("#undo").addEventListener("click", () => { if (S.undo.length) { S.state = S.undo.pop(); after(); } });
  $("#untie").addEventListener("click", () => { S.undo.push(S.state.slice()); S.state.fill(0); after(); });
  $("#hint").addEventListener("click", hint);
  const after = () => { const t = drawLine(); keepLink(); if (t.count === 1) say("Every gap is crossed or tied, and it closes on itself: draw it in one go without lifting your hand.", "good"); else say(""); };
  drawLine();
  let from = null;
  S.handler = {
    down(p) {
      from = dotNear(p, 0.8) || null;
      if (from) return;
      // A tap on the gap itself ties or unties it.
      let best = null, bd = 0.7;
      for (const e of S.grid.internal) { const d = Math.hypot(e.x + S.off.x - p.x, e.y + S.off.y - p.y); if (d < bd) { bd = d; best = e; } }
      if (best) { flip(best.index); after(); }
    },
    move(p) {
      if (!from) return;
      const to = dotNear(p, 0.7);
      if (!to || to === from) return;
      const g = gapBetween(from, to);
      if (g >= 0) { flip(g); after(); }
      from = to;
    },
    up() { from = null; },
  };
}

/** Suggest one tie (or untie) that joins two lines into one. */
function hint() {
  const count = trace(S.grid, S.state, { points: false }).count;
  if (count === 1) return say("It is already one line.", "good");
  const tried = new Set();
  let best = null;
  for (const e of S.grid.internal) {
    const key = S.mirrorTies && S.sym ? S.sym.orbitOf[e.index] : e.index;
    if (tried.has(key)) continue;
    tried.add(key);
    const st = S.state.slice(), keep = S.state;
    S.state = st; flip(e.index, false);
    const n = trace(S.grid, S.state, { points: false }).count;
    S.state = keep;
    if (n < count && (!best || n < best.n)) best = { e, n };
  }
  drawLine();
  if (!best) return say("No single tie joins two lines here. Untie one, then ask again.");
  const [a, b] = gapEnds(best.e);
  ring({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, { pulse: true, r: 0.55 });
  say(`${S.state[best.e.index] ? "Untie" : "Tie"} these two dots: ${plural(count, "line")} become ${plural(best.n, "line")}.`);
}

function drawTool() {
  $("#tool").innerHTML = `
    <p>Draw the line with your finger or the mouse: round the dots, never through one, crossing between two dots where you want. Lift and carry on as often as you like.</p>
    <div class="row"><label class="tog"><input type="checkbox" id="ghost"${S.ghost ? " checked" : ""}> Show the kolam my line makes</label><button class="t" id="tidy">Tidy it</button><button class="t" id="wipe">Clear</button></div>`;
  $("#ghost").addEventListener("change", (e) => { S.ghost = e.target.checked; read(); });
  $("#wipe").addEventListener("click", () => { S.ink = []; L.ink.replaceChildren(); S.state.fill(1); read(); say(""); });
  $("#tidy").addEventListener("click", () => {
    if (!S.ink.length) return say("Draw first.");
    S.undo.push(S.state.slice());
    $('[data-tool="tie"]').click();
    say("Your line, tidied into ties. Carry on by tying dots.");
  });
  // Nothing drawn yet: every gap tied, each dot its own ring, until the ink says otherwise.
  if (!S.ink.length) { S.undo.push(S.state.slice()); S.state.fill(1); }
  const stroke = (pts) => "M" + pts.map((p) => p.x.toFixed(2) + " " + p.y.toFixed(2)).join("L");
  for (const s of S.ink) s.el = svgEl("path", { d: stroke(s.pts), fill: "none", stroke: FLOUR, "stroke-width": 0.2 * T, "stroke-linecap": "round", "stroke-linejoin": "round" }, L.ink);
  read(true);
  let cur = null, warned = 0, wrong = false;
  S.handler = {
    down(p) {
      L.marks.replaceChildren(); wrong = false;
      cur = { pts: [p], el: svgEl("path", { fill: "none", stroke: FLOUR, "stroke-width": 0.2 * T, "stroke-linecap": "round", "stroke-linejoin": "round" }, L.ink) };
      S.ink.push(cur);
    },
    move(p) {
      if (!cur) return;
      const last = cur.pts.at(-1);
      if (dist(p, last) < 0.08) return;
      cur.pts.push(p);
      cur.el.setAttribute("d", stroke(cur.pts));
      // Going wrong, as it happens: through a dot, or away from the dots altogether.
      const hit = S.dots.find((d) => dist(d, p) < 0.3);
      const far = Math.min(...S.dots.map((d) => dist(d, p))) > 2.4;
      if ((hit || far) && Date.now() - warned > 900) {
        warned = Date.now(); wrong = true;
        if (hit) { ring(hit, { r: 0.4 }); say("That went through a dot. The line goes round each dot, never over it.", "warn"); }
        else say("That is wandering off. Stay within a step of the dots.", "warn");
      }
    },
    up() { if (cur && cur.pts.length > 1) read(); cur = null; },
  };
  function read(quiet) {
    // A gap is crossed if the ink passes between its two dots; otherwise the line turns back there.
    const segs = S.ink.flatMap((s) => s.pts.slice(1).map((q, i) => [s.pts[i], q]));
    for (const e of S.grid.internal) {
      const [a, b] = gapEnds(e), ux = (b.x - a.x) * 0.25, uy = (b.y - a.y) * 0.25;
      const A = { x: a.x + ux, y: a.y + uy }, B = { x: b.x - ux, y: b.y - uy };
      S.state[e.index] = segs.some(([p, q]) => crosses(p, q, A, B)) ? 0 : 1;
    }
    L.kolam.replaceChildren(); L.ties.replaceChildren();
    const t = trace(S.grid, S.state);
    if (S.ghost && S.ink.length) drawLine({ faint: true });
    else lineStatus(t);
    keepLink();
    // A warning from this stroke stays on screen until the next one.
    if (quiet || !S.ink.length || wrong) return;
    if (t.count === 1) say("Your line makes one line: a kolam. Tidy it to see it clean.", "good");
    else say(`So far your line makes ${plural(t.count, "line")}${S.ghost ? ", one colour each" : ""}. Where two colours meet, cross between the dots to join them.`);
  }
}
function crosses(p, q, a, b) {
  const o = (u, v, w) => Math.sign((v.x - u.x) * (w.y - u.y) - (v.y - u.y) * (w.x - u.x));
  return o(p, q, a) !== o(p, q, b) && o(a, b, p) !== o(a, b, q);
}

/** Pour the line: each loop drawn along its length. */
function replay() {
  L.ink.style.opacity = "0.15";
  const paths = [...L.kolam.querySelectorAll("path")];
  if (!paths.length) { drawLine(); return replay(); }
  L.kolam.querySelector("g").setAttribute("opacity", 1);
  const total = paths.reduce((a, p) => a + p.getTotalLength(), 0), dur = Math.min(9000, 1200 + total * 90);
  let t0 = null, done = 0;
  for (const p of paths) { const n = p.getTotalLength(); p.style.strokeDasharray = `${n} ${n}`; p.style.strokeDashoffset = n; }
  const step = (t) => {
    t0 ??= t;
    let left = ((t - t0) / dur) * total;
    for (const p of paths) { const n = p.getTotalLength(), k = clamp(left, 0, n); p.style.strokeDashoffset = n - k; left -= n; }
    if (t - t0 < dur && !done) requestAnimationFrame(step);
    else { for (const p of paths) p.style.strokeDasharray = ""; L.ink.style.opacity = ""; }
  };
  requestAnimationFrame(step);
}

// The address keeps the current dots and line, without a new history entry or a reroute.
function keepLink() { history.replaceState(null, "", "#" + linkHash()); }
/** d-<dots>-<line>: the dots on the 11 × 11 board and the ties, in hex. */
function linkHash() {
  let bits = 0n;
  for (const d of S.dots) { const [i, j] = cellOf(d); bits |= 1n << BigInt(j * N + i); }
  let st = 1n;
  for (const b of S.state) st = (st << 1n) | BigInt(b);
  return `d-${bits.toString(16)}-${st.toString(16)}`;
}
function fromHash(h) {
  const m = /^d-([0-9a-f]+)(?:-([0-9a-f]+))?$/.exec(h);
  if (!m) return false;
  const bits = BigInt("0x" + m[1]);
  S.dots = [];
  for (let k = 0; k < N * N; k++) if ((bits >> BigInt(k)) & 1n) S.dots.push({ x: at(k % N), y: at(Math.floor(k / N)) });
  if (!S.dots.length) return false;
  const st = m[2] ? Uint8Array.from(BigInt("0x" + m[2]).toString(2).slice(1), Number) : null;
  lineScreen(st);
  return true;
}

// ---- Lesson 0: placing the pulli -----------------------------------------------------
/** Fit evenly spaced places q (in steps) to points p, allowing a move, a turn and a size. */
function fit(p, q) {
  const n = p.length, mp = { x: p.reduce((a, v) => a + v.x, 0) / n, y: p.reduce((a, v) => a + v.y, 0) / n };
  const mq = { x: q.reduce((a, v) => a + v.x, 0) / n, y: q.reduce((a, v) => a + v.y, 0) / n };
  let re = 0, im = 0, qq = 0;
  p.forEach((v, k) => {
    const a = { x: v.x - mp.x, y: v.y - mp.y }, b = { x: q[k].x - mq.x, y: q[k].y - mq.y };
    re += a.x * b.x + a.y * b.y; im += a.y * b.x - a.x * b.y; qq += b.x * b.x + b.y * b.y;
  });
  const z = { x: re / qq, y: im / qq }, step = Math.hypot(z.x, z.y);
  const place = (b) => ({ x: mp.x + z.x * (b.x - mq.x) - z.y * (b.y - mq.y), y: mp.y + z.y * (b.x - mq.x) + z.x * (b.y - mq.y) });
  const ideal = q.map(place);
  return { ideal, place, step, err: p.map((v, k) => dist(v, ideal[k]) / step) };
}
const ORD = ["first", "second", "third", "fourth", "fifth"];

const LESSON = [
  {
    title: "A row of five",
    text: "Tap five dots in a row, evenly spaced, by eye. No grid to help: this is how it is on the floor.",
    setup() { Object.assign(S, { lattice: false, snap: false, mirror: "none", cap: 5 }); },
    check() {
      if (S.dots.length < 5) return { say: `${plural(5 - S.dots.length, "more dot")} to go.` };
      const xs = S.dots.map((d) => d.x), ys = S.dots.map((d) => d.y);
      const horiz = Math.max(...xs) - Math.min(...xs) >= Math.max(...ys) - Math.min(...ys);
      const p = [...S.dots].sort((a, b) => (horiz ? a.x - b.x : a.y - b.y));
      const f = fit(p, p.map((_, k) => ({ x: k, y: 0 })));
      f.ideal.forEach((q) => ring(q));
      const gaps = p.slice(1).map((v, k) => dist(v, p[k]) / f.step);
      const worstGap = gaps.reduce((b, g, k) => (Math.abs(g - 1) > Math.abs(gaps[b] - 1) ? k : b), 0);
      const worst = f.err.indexOf(Math.max(...f.err));
      if (Math.max(...f.err) < 0.2 && gaps.every((g) => Math.abs(g - 1) < 0.25)) return { ok: true, say: "Even and straight. With the dots like this the line curves the same way round every one." };
      if (Math.abs(gaps[worstGap] - 1) >= 0.25) return { say: `The gap between the ${ORD[worstGap]} and ${ORD[worstGap + 1]} dots is ${gaps[worstGap] > 1 ? "too wide" : "too narrow"}, about ${Math.round(Math.abs(gaps[worstGap] - 1) * 100)}% off. The rings show where each dot belongs.` };
      return { say: `The ${ORD[worst]} dot is off the line. The rings show where each dot belongs: a row is a straight line with equal steps.` };
    },
  },
  {
    title: "Three by three",
    text: "Now nine dots: three rows of three, square and even. Start in the middle, then the corners, then the rest, the way it is done on the floor.",
    setup() { Object.assign(S, { lattice: false, snap: false, mirror: "none", cap: 9 }); },
    check() {
      if (S.dots.length < 9) return { say: `${plural(9 - S.dots.length, "more dot")} to go.` };
      const byY = [...S.dots].sort((a, b) => a.y - b.y), rows = [0, 1, 2].map((j) => byY.slice(j * 3, j * 3 + 3).sort((a, b) => a.x - b.x));
      const p = rows.flat(), q = p.map((_, k) => ({ x: k % 3, y: Math.floor(k / 3) }));
      const f = fit(p, q), worst = f.err.indexOf(Math.max(...f.err));
      f.ideal.forEach((v) => ring(v));
      warpedKolam(p, f.ideal);
      const R = ["top", "middle", "bottom"][Math.floor(worst / 3)], Cl = ["left", "middle", "right"][worst % 3];
      if (Math.max(...f.err) < 0.2) return { ok: true, say: "Square and even. See how the line goes round each dot alike." };
      return { say: `The ${R} row's ${Cl} dot is off, and the line bends to follow it. That is what uneven pulli does to a kolam. Straighten them to see.`, straighten: true };
    },
  },
  {
    title: "The diamond",
    text: "Rows of 1, 3, 5, 3, 1, each row centred under the one above. The grid helps now: count, and centre.",
    setup() { Object.assign(S, { lattice: true, snap: true, mirror: "none", cap: 20 }); },
    check() {
      if (!S.dots.length) return { say: "Put the dots down first." };
      const have = new Set(S.dots.map((d) => cellOf(d).join(",")));
      let best = null;
      for (let cy = 2; cy < N - 2; cy++) for (let cx = 2; cx < N - 2; cx++) {
        const want = [];
        for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (Math.abs(i) + Math.abs(j) <= 2) want.push([cx + i, cy + j].join(","));
        const hit = want.filter((k) => have.has(k)).length;
        if (!best || hit > best.hit) best = { want, hit, cy };
      }
      const missing = best.want.filter((k) => !have.has(k)), extra = [...have].filter((k) => !best.want.includes(k));
      const P = (k) => { const [i, j] = k.split(",").map(Number); return { x: at(i), y: at(j) }; };
      missing.forEach((k) => ring(P(k)));
      extra.forEach((k) => cross(P(k)));
      if (!missing.length && !extra.length) return { ok: true, say: "1, 3, 5, 3, 1: each row two more than the last, centred. Count like this for any diamond, 1-3-5-7-5-3-1 and up." };
      for (let j = -2; j <= 2; j++) {
        const row = best.cy + j, n = [...have].filter((k) => +k.split(",")[1] === row).length, need = 5 - 2 * Math.abs(j);
        if (n !== need) return { say: `The ${ORD[j + 2]} row needs ${need}, centred; it has ${n}. The rings show the missing dots${extra.length ? ", the crosses the ones to take away" : ""}.` };
      }
      return { say: `The rows have the right counts, but not centred. The rings show where they go${extra.length ? ", the crosses the ones to take away" : ""}.` };
    },
  },
  {
    title: "Mirror it",
    text: "Half the pulli are down. Put the other half so the right side is the left side in a mirror. The dashed line is the mirror.",
    setup() {
      Object.assign(S, { lattice: true, snap: true, mirror: "none", cap: 40 });
      const art = ["...x...", "..xxx..", ".x.x.x.", "xxxxxxx", ".x.x.x.", "..x.x..", "...x..."];
      S.dots = [];
      art.forEach((r, j) => [...r].forEach((c, i) => { if (c === "x" && i <= 3) S.dots.push({ x: at(i + 2), y: at(j + 2) }); }));
      S.fixed = new Set(S.dots);
      S.axis = true;
    },
    check() {
      const has = (p) => S.dots.some((d) => dist(d, p) < 0.01);
      const missing = S.dots.map((d) => ({ x: 2 * at(5) - d.x, y: d.y })).filter((p) => !has(p));
      const uniq = missing.filter((p, k) => missing.findIndex((q) => dist(p, q) < 0.01) === k);
      uniq.forEach((p) => ring(p));
      if (!uniq.length) return { ok: true, say: "Mirrored. Most kolams are: draw from the middle out, each side matching the other, and the line will match too." };
      return { say: `${plural(uniq.length, "dot")} still to mirror. The rings show where: as far right of the dashed line as its twin is left.` };
    },
  },
  {
    title: "Spot the odd dot",
    text: "One of these pulli is a little out of place. Tap it.",
    setup() {
      Object.assign(S, { lattice: false, snap: false, mirror: "none", cap: 0 });
      S.dots = [];
      for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (Math.abs(i) + Math.abs(j) <= 3) S.dots.push({ x: at(5 + i), y: at(5 + j) });
      const pick = S.dots.filter((d) => !(d.x === C && d.y === C));
      S.odd = pick[Math.floor(Math.random() * pick.length)];
      S.home = { x: S.odd.x, y: S.odd.y };
      S.odd.x += 0.5 * (Math.random() < 0.5 ? -1 : 1); S.odd.y += 0.3 * (Math.random() < 0.5 ? -1 : 1);
      S.fixed = new Set(S.dots);
    },
    tap(p) {
      const d = dotNear(p, 0.9);
      if (!d) return null;
      if (d !== S.odd) { ring(d, { r: 0.4 }); return { say: "Not that one. Look along each row, then each column." }; }
      S.odd.from = { x: S.odd.x, y: S.odd.y }; Object.assign(S.odd, S.home); drawDots();
      return { ok: true, say: "That one: a quarter of a step out. Small, but the line round it would have bent. Your eye is learning the grid." };
    },
  },
];

function warpedKolam(p, ideal) {
  // The 3 × 3 kolam of lesson 7, drawn over the visitor's own dots: it bends where they bend.
  const g = generate({ w: 3, h: 3, symmetry: "c4", seed: 3 });
  const pts = trace(g.grid, g.state).loops.map((l) => l.points);
  const draw = (D) => {
    L.kolam.replaceChildren();
    const warp = ([x, y]) => {
      const u = (x - 1) / 2, v = (y - 1) / 2, i = clamp(Math.floor(u), 0, 1), j = clamp(Math.floor(v), 0, 1), fu = u - i, fv = v - j;
      const P = (a, b) => D[b * 3 + a];
      const w = [[P(i, j), (1 - fu) * (1 - fv)], [P(i + 1, j), fu * (1 - fv)], [P(i, j + 1), (1 - fu) * fv], [P(i + 1, j + 1), fu * fv]];
      return [w.reduce((a, [q, k]) => a + q.x * k, 0), w.reduce((a, [q, k]) => a + q.y * k, 0)];
    };
    for (const l of pts) svgEl("path", { d: pathD(l.map(warp), "smooth"), fill: "none", stroke: FLOUR, "stroke-width": 0.16 * T, opacity: 0.85, "stroke-linejoin": "round" }, L.kolam);
  };
  draw(p);
  S.straighten = () => {
    L.marks.replaceChildren();
    const from = p.map((v) => ({ ...v })), t0 = performance.now(), dur = reduced ? 1 : 800;
    const step = (t) => {
      const k = clamp((t - t0) / dur, 0, 1), e = 1 - (1 - k) ** 3;
      const D = from.map((v, n) => ({ x: v.x + (ideal[n].x - v.x) * e, y: v.y + (ideal[n].y - v.y) * e }));
      p.forEach((v, n) => Object.assign(v, D[n]));
      drawDots(); draw(D);
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
}

function lessonScreen() {
  show("play");
  $("#kicker").textContent = "Lesson 0 · Placing the pulli";
  foot(`<a href="learn.html">All lessons</a> · <a href="playground.html">Playground</a>`);
  let n = 0;
  const open = (k) => {
    n = k;
    clearBoard();
    S.dots = []; S.fixed = new Set(); S.axis = false; S.straighten = null;
    const ex = LESSON[k];
    ex.setup();
    panel.innerHTML = `
      <div class="track" aria-label="Try ${k + 1} of ${LESSON.length}">${LESSON.map((_, i) => `<span class="${i < k ? "done" : i === k ? "cur" : ""}"></span>`).join("")}</div>
      <h1>${ex.title}</h1>
      <p>${ex.text}</p>
      <p class="say" id="say" aria-live="polite"></p>
      <div class="row">${ex.tap ? "" : `<button class="main" id="check">Check</button>`}<button class="t" id="again">Start again</button><button class="t" id="skip">${k + 1 < LESSON.length ? "Skip" : "Finish"}</button></div>`;
    setSay($("#say"));
    S.mirror = "none"; drawGuide();
    if (S.axis) svgEl("line", { x1: C, y1: 1.5, x2: C, y2: SZ - 1.5, stroke: HI, "stroke-width": 0.06, "stroke-dasharray": "0.35 0.3", opacity: 0.8 }, L.guide);
    drawDots();
    const next = () => (k + 1 < LESSON.length ? open(k + 1) : finish());
    const result = (r) => {
      if (!r) return;
      say(r.say, r.ok ? "good" : "");
      if (r.ok) {
        const b = $("#check") || document.createElement("button");
        b.className = "main"; b.id = "check"; b.textContent = k + 1 < LESSON.length ? "Next" : "Finish";
        if (!b.parentElement) $(".row", panel).prepend(b);
        b.onclick = next;
      } else if (r.straighten && S.straighten) {
        const b = document.createElement("button");
        b.className = "t"; b.textContent = "Straighten them";
        b.onclick = () => { S.straighten(); b.remove(); say("Straight and even: now the line goes round each dot alike. That is what the spacing is for."); };
        $(".row", panel).append(b);
      }
    };
    $("#again").addEventListener("click", () => open(k));
    $("#skip").addEventListener("click", next);
    $("#check")?.addEventListener("click", () => { L.marks.replaceChildren(); L.kolam.replaceChildren(); result(ex.check()); });
    S.handler = ex.tap ? { down: (p) => { L.marks.replaceChildren(); result(ex.tap(p)); } } : placing(() => { L.marks.replaceChildren(); L.kolam.replaceChildren(); say(""); });
  };
  const finish = () => {
    markLearned("pulli");
    clearBoard();
    S.dots = []; S.lattice = true;
    for (const k of [[3, 3], [5, 3], [7, 3], [3, 5], [5, 5], [7, 5], [3, 7], [5, 7], [7, 7]]) S.dots.push({ x: at(k[0]), y: at(k[1]) });
    drawGuide(); drawDots();
    S.handler = null;
    panel.innerHTML = `
      <div class="track">${LESSON.map(() => `<span class="done"></span>`).join("")}</div>
      <h1>You can set the pulli.</h1>
      <p>Even steps, straight rows, counted and centred, mirrored. Now the line, one dot at a time.</p>
      <div class="row"><a class="main" href="learn.html#k-186">Lesson 1: one dot</a><a class="t" href="#own">Open the playground</a></div>`;
  };
  open(0);
}

// ---- Routes ------------------------------------------------------------------------
function route() {
  const h = location.hash.slice(1);
  S.handler = null; S.ink = [];
  if (h === "pulli") return lessonScreen();
  if (h === "tell") { S.dots = []; return dotsScreen("tell"); }
  if (h === "own") return dotsScreen("own");
  if (h.startsWith("d-") && fromHash(h)) return;
  show("start");
  if (learned().has("pulli")) $(".ways li").append(Object.assign(document.createElement("span"), { textContent: "Done.", style: "color:var(--soft);font-size:15px" }));
}
window.addEventListener("hashchange", route);
route();
