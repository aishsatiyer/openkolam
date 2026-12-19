// Lesson 0: placing the pulli. Even spacing by eye, a square, a counted diamond, a mirror, the odd
// dot out, before any line.
//
// The board is an 11 × 11 lattice of places for dots, at (2i + 1, 2j + 1) in board units. Between
// two neighbouring dots is a gap. The line either passes between them (crosses the gap) or turns
// back (a tie between the two dots: the engine's mirror). One line through every gap is a kolam.
import { trace, pathD, generate } from "./kolam-engine.js";
import { FLOUR, HI, LOOPS, mountWordmark, thin } from "./theme.js";
import { markLearned } from "./lessons.js";

// Lesson 0 is taught in the playground now: this page sends you there.
location.replace("playground.html#learn-0");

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

// ---- Screens ------------------------------------------------------------------------
const panel = $("#panel");
function show() { scrollTo(0, 0); }
function setSay(el) {
  say = (text, kind = "") => { el.textContent = text; el.className = "say" + (kind ? " " + kind : ""); };
}
const foot = (html) => ($("#foot").innerHTML = html);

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
      <div class="row"><a class="main" href="learn.html#k-186">Lesson 1: one dot</a><a class="t" href="playground.html">Open the playground</a></div>`;
  };
  open(0);
}

lessonScreen();
