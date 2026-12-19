// A lesson for one kolam: set the dots, find the turns, draw it stroke by stroke, practise reading it.
import { createGrid, computeOrbits, pathD, symKind } from "./kolam-engine.js";
import { KolamView } from "./kolam-render.js";
import { kolamFromHash, outlineName } from "./lib-data.js";
import { walk, moves, strokes, pieces } from "./kolam-walk.js";
import { KOLAM, FLOUR, HI, mountWordmark, setKolamLinks, thin } from "./theme.js";
// Line weight: thinner on a phone, where the board is small.
const T = thin();
import { loadLibrary, modelFor } from "./lib-data.js";
import { icon } from "./icons.js";
import { LESSONS, learned, markLearned, lessonOf, nextLesson } from "./lessons.js";

mountWordmark();
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const NS = "http://www.w3.org/2000/svg";
const svgEl = (tag, attrs, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  parent.appendChild(e);
  return e;
};
const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

function build(src) {
  const grid = createGrid(src.w, src.h, { shape: src.shape });
  const raw = BigInt("0x" + src.hex).toString(2).slice(1);
  if (raw.length !== grid.internal.length) throw new Error("this state does not fit the grid");
  const state = Uint8Array.from(raw, (c) => +c);
  const { w, h } = grid;
  const loops = walk(grid, state);
  const K = loops.reduce((s, l) => s + l.k, 0);
  const mirrors = state.reduce((s, v) => s + v, 0);
  const crossings = grid.internal.length - mirrors;

  document.title = `Learn to draw ${src.id ? src.title : "your kolam"}`;
  const lesson = lessonOf(+(src.hash.match(/^#k-(\d+)$/) || [])[1]);
  $("#lesson").hidden = false;
  $("#kicker").textContent = lesson ? `Lesson ${lesson.n} of ${LESSONS.length} · ${lesson.name}` : `${src.title} · ${grid.dots.length} pulli`;
  $("#to-maths").href = "maths.html" + src.hash;
  setKolamLinks(src.hash);
  $("#to-studio").href = src.studio;

  // ---- The board -------------------------------------------------------------------
  const view = new KolamView($("#board"), { ...KOLAM, ornament: false, texture: false, showLines: false, dotR: 0.17 * (0.4 + 0.6 * T), pad: 0.6 + Math.max(0, 3 - Math.max(w, h)) * 1.1, label: `${src.title}, drawn step by step` });
  view.setModel({ grid, state, ...computeOrbits(grid, "none") });
  const root = view.root;
  const layer = (attrs = {}) => svgEl("g", attrs, root);
  const guideG = layer({ opacity: 0.16 }), doneG = layer(), routeG = layer(), curG = layer(), marksG = layer(), hotG = layer();
  root.appendChild(view.dotsG);
  const ring = svgEl("circle", { r: 0.45, fill: "none", stroke: HI, "stroke-width": 0.09, opacity: 0 }, root);
  const head = svgEl("circle", { r: 0.2, fill: HI, opacity: 0 }, root);

  for (const l of loops) {
    const d = pathD(l.P, "arc");
    const line = { fill: "none", "stroke-width": 0.2 * T, "stroke-linecap": "round", "stroke-linejoin": "round" };
    svgEl("path", { d, ...line, stroke: FLOUR }, guideG);
    l.done = svgEl("path", { d, ...line, stroke: FLOUR }, doneG);
    l.cur = svgEl("path", { d, ...line, stroke: HI, "stroke-width": 0.24 * T }, curG);
    l.total = l.done.getTotalLength();
    l.scale = l.total / l.cum[l.k];
    l.at = (p) => { const j = Math.min(Math.floor(p), l.k - 1), f = p - j; return (l.cum[j] + (l.cum[j + 1] - l.cum[j]) * f) * l.scale; };
    // Length along the loop at step p, where p may run on past the end and round again (a stroke that wraps).
    l.atU = (p) => (p <= l.k ? l.at(p) : l.total + l.at(p - l.k));
  }
  for (const e of grid.internal) {
    if (!state[e.index]) continue;
    const [dx, dy] = e.dir === "v" ? [0, 0.62] : [0.62, 0];
    svgEl("line", { x1: e.x - dx, y1: e.y - dy, x2: e.x + dx, y2: e.y + dy, stroke: HI, "stroke-width": 0.14 * T, "stroke-linecap": "round" }, marksG);
  }
  const show = (g, on) => g.setAttribute("display", on ? "inline" : "none");
  const hide = (p) => p.setAttribute("visibility", "hidden");
  const dash = (p, len, arr) => { p.setAttribute("visibility", len > 0.01 ? "visible" : "hidden"); p.setAttribute("stroke-dasharray", arr); };
  // Draw every loop before `li` in full, loop `li` up to step p, the rest not at all.
  function drawUpTo(li, p) {
    loops.forEach((l, i) => {
      if (i < li) { l.done.removeAttribute("stroke-dasharray"); l.done.setAttribute("visibility", "visible"); }
      else if (i > li) hide(l.done);
      else dash(l.done, l.at(p), `${l.at(p)} ${1e6}`);
      hide(l.cur);
    });
  }
  function curStroke(li, a, p) {
    const l = loops[li], s = l.at(a), e = l.at(p);
    dash(l.cur, e - s, `0 ${s} ${Math.max(0, e - s)} ${1e6}`);
    const pt = l.cur.getPointAtLength(Math.min(e, l.total - 0.001));
    head.setAttribute("cx", pt.x); head.setAttribute("cy", pt.y);
  }
  // Show the part of a loop from length s to e (e may run past the end, round to the start).
  function span(el, l, s, e) {
    if (e - s < 0.01) { hide(el); return; }
    el.setAttribute("visibility", "visible");
    el.setAttribute("stroke-dasharray", e <= l.total + 1e-6 ? `0 ${s} ${e - s} ${1e6}` : `${e - l.total} ${s - (e - l.total)} ${l.total - s} ${1e6}`);
  }
  const pointAt = (l, u) => l.done.getPointAtLength(Math.min(u >= l.total ? u - l.total : u, l.total - 0.001));
  const ringAt = (pt) => { ring.setAttribute("cx", pt[0]); ring.setAttribute("cy", pt[1]); ring.setAttribute("opacity", 1); };
  function hot(dotsList) {
    hotG.replaceChildren();
    for (const [x, y] of dotsList) svgEl("circle", { cx: x, cy: y, r: 0.3, fill: HI }, hotG);
  }
  let stop = () => {};
  function animate(fn, from, to, rate, done) {
    stop();
    let p = from, last = 0, raf = 0;
    const tick = (t) => {
      p = Math.min(to, p + (last ? (t - last) / 1000 : 0) * rate);
      last = t;
      fn(p);
      if (p < to) raf = requestAnimationFrame(tick);
      else { stop = () => {}; done?.(); }
    };
    if (reduced) { fn(to); done?.(); return; }
    raf = requestAnimationFrame(tick);
    stop = () => { cancelAnimationFrame(raf); stop = () => {}; };
  }

  // ---- Strokes ---------------------------------------------------------------------
  const N = Math.max(3, Math.min(14, Math.round(K / 12)));
  const target = Math.max(6, Math.round(K / N));
  // Two ways in. One line: the line cut into strokes you draw one after another without lifting
  // your hand. In pieces: a quarter or a half at a time when the kolam has symmetry (each repeat
  // the same shape again), otherwise a band at a time from the top, lifting your hand between strokes.
  const LINE = loops.flatMap((l, li) => strokes(l.steps, target).map(([a, b]) => ({ li, a, b })));
  const tilted = !!grid.tilt || (!grid.shape && grid.W === grid.H); // the board shows the grid turned 45°
  const PIECES = K >= 24 ? pieces(grid, loops, { tilted, target }) : null;
  let route = "line";
  try { if (PIECES && localStorage.getItem("openkolam-route") === "pieces") route = "pieces"; } catch {}
  let S = [];
  function useRoute() {
    S = route === "pieces" ? PIECES.strokes : LINE;
    routeG.replaceChildren();
    for (const st of S) {
      const l = loops[st.li];
      st.s = l.atU(st.a); st.e = l.atU(st.b);
      st.steps = Array.from({ length: st.b - st.a }, (_, i) => l.steps[(st.a + i) % l.k]);
      st.el = svgEl("path", { d: l.done.getAttribute("d"), fill: "none", stroke: FLOUR, "stroke-width": 0.2 * T, "stroke-linecap": "round", "stroke-linejoin": "round", visibility: "hidden" }, routeG);
    }
  }
  useRoute();
  /** The first n strokes drawn in full, the rest not at all (and the loops' own paths put away). */
  const strokesDone = (n) => {
    loops.forEach((l) => { hide(l.done); hide(l.cur); });
    S.forEach((st, i) => (i < n ? span(st.el, loops[st.li], st.s, st.e) : hide(st.el)));
  };
  const routePick = () => PIECES ? `<div class="route" role="group" aria-label="How to draw it">${[["line", "One line"], ["pieces", "In pieces"]].map(([r, name]) => `<button class="pill" data-r="${r}" aria-pressed="${route === r}">${name}</button>`).join("")}</div>` : "";
  /** What the hint says for a stroke: where you are in the pieces, or the plain reminder. */
  const note = (st) => {
    if (route !== "pieces") return "Gold marks where the line turns.";
    const { kind, regions } = PIECES;
    if (kind === "bands") return `Part ${st.r + 1} of ${regions}, from the top.`;
    const part = kind === "turn" ? "quarter" : "half";
    if (st.r === 0) return `The first ${part}. ${kind === "turn" ? "The other three repeat it, turned." : kind === "mirror" ? "The other half mirrors it." : "The other half repeats it, upside down."}`;
    return kind === "turn" ? `Quarter ${st.r + 1}: the first one, turned.` : kind === "mirror" ? "The second half: the first one, mirrored." : "The second half: the first one, upside down.";
  };
  const say = (m) => {
    if (m.kind === "x") {
      const over = m.over === 0 ? "" : m.over === m.n ? (m.n === 1 ? ", crossing over your earlier line" : ", crossing over your earlier line each time") : `, crossing your earlier line ${m.over === 1 ? "once" : m.over === 2 ? "twice" : plural(m.over, "time")}`;
      return `Straight through ${m.n === 1 ? "the next gap" : `${m.n} gaps`}${over}.`;
    }
    const how = ["", `Turn ${m.dir} round the dot`, `Loop ${m.dir}, halfway round the dot`, `Curl ${m.dir}, three-quarters round the dot`, `Go ${m.dir} all the way round the dot`][Math.min(m.q, 4)];
    return `${how}${m.border === m.q ? " at the edge" : ""}.`;
  };
  const symTip = { c4: "Once you have drawn a quarter of it, the rest repeats each time you turn the board a quarter.", d2: "The two halves mirror each other, so the second half retraces the first in reverse.", c2: "The second half repeats the first, turned upside down." }[symKind(src.sym)] || "";

  // ---- Steps -----------------------------------------------------------------------
  const rowsOf = () => {
    const c = [];
    for (let s = 0; s <= w + h - 2; s++) { let n = 0; for (let i = 0; i < w; i++) { const j = s - i; if (j >= 0 && j < h) n++; } c.push(n); }
    return c;
  };
  const rows = rowsOf();
  let si = 0, speed = 1, keys = null, leave = null;

  /** One big button under the panel: what to do next. */
  const goNext = (label, fn) => {
    const b = document.createElement("button");
    b.textContent = label;
    b.addEventListener("click", fn);
    $("#go").replaceChildren(b);
    $("#go").hidden = false;
  };

  const STEPS = {
    dots() {
      $("#title").textContent = `Set ${grid.dots.length} dots`;
      $("#panel").innerHTML = `
        ${grid.rows
          ? `<p>Every kolam starts with pulli, the dots. This one has ${grid.dots.length}, in rows of</p>
        <p class="rows">${grid.rows.join("·")}</p>
        <p>${grid.tilt ? "Set each row so its dots sit in the gaps of the row above, half a step along." : "Set each row under the one above, every dot directly over the one beneath."} Keep the spacing even: the line has to fit between every pair of neighbouring dots.</p>`
          : grid.shape.startsWith("ring")
          ? (() => { const [, o, ...n] = grid.shape.split("-"); return `<p>Every kolam starts with pulli, the dots. This one has ${grid.dots.length}, set as a ring.</p>
        <p class="rows">${n.join(" · ")}</p>
        <p>Set a ${o} ${n[0]} dots across. Leave a ${o} ${n[1]} across in the middle bare${n[2] ? `, then set a ${o} ${n[2]} across again at its centre: an island, which is always a loop of its own` : ""}. The line turns back at the edge of the hole as it does at the outside. Keep the spacing even: the line has to fit between every pair of neighbouring dots.</p>`; })()
          : outlineName(grid.shape)
          ? `<p>Every kolam starts with pulli, the dots. This one has ${grid.dots.length}, set as a ${outlineName(grid.shape)}, in rows of</p>
        <p class="rows">${[...new Set(grid.dots.map((d) => d[1]))].map((y) => grid.dots.filter((d) => d[1] === y).length).join("·")}</p>
        <p>Set the rows from the top, each centred on the middle, every dot directly over the one beneath. Keep the spacing even: the line has to fit between every pair of neighbouring dots.</p>`
          : grid.shape
          ? `<p>Every kolam starts with pulli, the dots. This one has ${grid.dots.length}, set as a diamond in rows of</p>
        <p class="rows">${[...new Set(grid.dots.map((d) => d[1]))].map((y) => grid.dots.filter((d) => d[1] === y).length).join("·")}</p>
        <p>Put the longest row across the middle, then the shorter rows above and below it, each dot sitting directly over the one beneath. Keep the spacing even: the line has to fit between every pair of neighbouring dots.</p>`
          : w === h
          ? `<p>Every kolam starts with pulli, the dots. This one has ${w * h}, in a ${w} × ${h} square standing on its corner, so you lay them in rows of</p>
        <p class="rows">${rows.join("·")}</p>
        <p>Start with the longest row through the middle and work outwards. Keep the spacing even in both directions: the line has to fit between every pair of neighbouring dots.</p>`
          : w * h === 1
          ? `<p>Every kolam starts with pulli, the dots. This one has just one: put it in the middle.</p>`
          : `<p>Every kolam starts with pulli, the dots. This one has ${w * h}, ${h === 1 ? `in a single row of ${w}` : `in ${h} rows of ${w}`}, evenly spaced.</p>
        <p>Keep the gaps even: the line has to fit between every pair of neighbouring dots.</p>`}
        <p class="soft">The line never touches a dot. The dots only hold the shape in place.</p>
        <div class="ctrl"><button class="pill" id="again">Place them again</button></div>`;
      show(guideG, false); show(marksG, false); drawUpTo(0, 0); hot([]); ring.setAttribute("opacity", 0); head.setAttribute("opacity", 0);
      const dots = $$("circle", view.dotsG);
      const place = () => {
        if (reduced) { dots.forEach((d) => d.removeAttribute("opacity")); return; }
        const mid = (w + h - 2) / 2;
        const order = [...new Set(rows.map((_, s) => s))].sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
        dots.forEach((d) => { d.style.transition = "none"; d.setAttribute("opacity", 0); });
        dots.forEach((d) => {
          const s = (+d.getAttribute("cx") - 1) / 2 + (+d.getAttribute("cy") - 1) / 2;
          const i = (+d.getAttribute("cx") - 1) / 2;
          setTimeout(() => { d.style.transition = "opacity .25s"; d.setAttribute("opacity", 1); }, 120 + order.indexOf(s) * 320 + i * 45);
        });
      };
      $("#again").addEventListener("click", place);
      place();
    },
    turns() {
      $$("circle", view.dotsG).forEach((d) => d.setAttribute("opacity", 1));
      $("#title").textContent = `Find the ${plural(mirrors, "turn")}`;
      $("#panel").innerHTML = `
        <p>Look at any two dots side by side. The line passes between them in one of two ways: straight through, crossing over itself, or it turns back and curls round a dot.</p>
        <p>This kolam turns back at <b>${plural(mirrors, "place")}</b>, marked in gold. At the other ${crossings} it goes straight through. At the outside edge it always turns back: there is nowhere else to go.</p>
        <p>Those ${mirrors} marks are all you need to remember. Everything else follows from them.</p>
        <p class="soft">The faint line shows where you are heading.</p>`;
      show(guideG, true); show(marksG, true); drawUpTo(0, 0); hot([]); ring.setAttribute("opacity", 0); head.setAttribute("opacity", 0);
    },
    draw() {
      $$("circle", view.dotsG).forEach((d) => d.setAttribute("opacity", 1));
      let cur = 0, playing = false;
      $("#title").textContent = "Watch it";
      $("#panel").innerHTML = `
        ${routePick()}
        <p class="hint" id="hint">Gold marks where the line turns.</p>
        <div class="player">
          <button class="ib" id="prev" aria-label="Previous stroke">${icon("step-back")}</button>
          <button class="ib play" id="play" aria-label="Play">${icon("play")}</button>
          <button class="ib" id="next" aria-label="Next stroke">${icon("step-forward")}</button>
          <div class="track" id="track">${S.map((_, i) => `<button aria-label="Stroke ${i + 1}" data-i="${i}"></button>`).join("")}</div>
          <button class="speed" id="speed" aria-label="Speed">steady</button>
        </div>
        <span class="sr" id="n" aria-live="polite"></span>
`;
      show(guideG, true); show(marksG, true); show(routeG, true); head.setAttribute("opacity", 1);
      const drawCur = (st, p) => {
        const l = loops[st.li];
        span(l.cur, l, st.s, p);
        const pt = pointAt(l, p);
        head.setAttribute("cx", pt.x); head.setAttribute("cy", pt.y);
      };
      const go = (i, auto = false) => {
        stop();
        cur = Math.max(0, Math.min(S.length - 1, i));
        const st = S[cur], l = loops[st.li];
        strokesDone(cur);
        drawCur(st, st.s);
        ringAt(l.P[st.a % l.k]);
        hot(moves(st.steps, 0, st.steps.length).filter((m) => m.kind === "t").map((m) => m.dot));
        $("#hint").textContent = note(st);
        $("#n").textContent = `Stroke ${cur + 1} of ${S.length}`;
        $$("#track button").forEach((b, j) => (b.className = j < cur ? "done" : j === cur ? "cur" : ""));
        if (auto) play(true);
        else setPlaying(false);
      };
      const setPlaying = (on) => { playing = on; const b = $("#play"); b.innerHTML = icon(on ? "pause" : "play"); b.setAttribute("aria-label", on ? "Pause" : "Play"); };
      const play = (chain = false) => {
        const st = S[cur];
        setPlaying(true);
        animate((p) => drawCur(st, p), st.s, st.e, (2.2 * speed * (st.e - st.s)) / (st.b - st.a), () => {
          setPlaying(false);
          if (chain && cur < S.length - 1) setTimeout(() => go(cur + 1, true), 250);
          else if (cur === S.length - 1) $("#n").textContent = "Done";
        });
      };
      // Play runs on to the end; at the end it starts again from the first stroke.
      $("#play").addEventListener("click", () => (playing ? (stop(), setPlaying(false)) : (go($("#n").textContent === "Done" ? 0 : cur), play(true))));
      $("#prev").addEventListener("click", () => go(cur - 1));
      $("#next").addEventListener("click", () => go(cur + 1));
      $("#track").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) go(+b.dataset.i); });
      // The speed is a word you tap through: steady, quick, slow.
      const SPEEDS = [[1, "steady"], [2, "quick"], [0.5, "slow"]];
      $("#speed").addEventListener("click", () => {
        const k = (SPEEDS.findIndex(([v]) => v === speed) + 1) % SPEEDS.length;
        speed = SPEEDS[k][0]; $("#speed").textContent = SPEEDS[k][1];
      });
      keys = (e) => {
        if (e.key === " ") { e.preventDefault(); $("#play").click(); }
        else if (e.key === "ArrowLeft") go(cur - 1);
        else if (e.key === "ArrowRight") go(cur + 1);
      };
      go(0);
      goNext("Trace it", () => open("trace"));
      // Start drawing straight away: the first thing a lesson does is show you.
      setTimeout(() => { if (names[si] === "draw") { go(0); play(true); } }, 500);
    },
    trace() {
      $$("circle", view.dotsG).forEach((d) => d.setAttribute("opacity", 1));
      // Sample each loop finely so the pen can be matched to the nearest point ahead of it.
      for (const l of loops) if (!l.samples) {
        l.samples = [];
        for (let len = 0; len <= l.total; len += 0.08) { const p = l.done.getPointAtLength(len); l.samples.push([len, p.x, p.y]); }
      }
      // ti: the stroke being traced; u: how far along it (a length on its loop, past the end if it wraps).
      let ti = 0, u = S[0].s, pen = null, lost = 0, fresh = false;
      const all = S.reduce((a, st) => a + st.e - st.s, 0);
      $("#title").textContent = "Trace it";
      $("#panel").innerHTML = `
        ${routePick()}
        <p>Follow the line from the gold dot.</p>
        <div class="now" aria-live="polite"><span class="n" id="t-pct"></span><span id="t-next"></span></div>
        <div class="ctrl">
          <label class="tog"><input type="checkbox" id="t-guide" checked> Guide</label>
          <label class="tog"><input type="checkbox" id="t-marks"> Marks</label>
          <button class="pill" id="t-again">Again</button>
        </div>
`;
      goNext("Draw it", () => open("yourself"));
      // Draw it comes once most of the line is traced (the Draw tab above still goes there any time).
      $("#go").hidden = true;
      show(guideG, true); show(marksG, false); show(routeG, true); hot([]); ring.setAttribute("opacity", 0); head.setAttribute("opacity", 1);
      const paint = () => {
        const st = S[ti], l = loops[st.li];
        strokesDone(ti);
        span(l.done, l, st.s, u);
        const p = pointAt(l, u);
        head.setAttribute("cx", p.x); head.setAttribute("cy", p.y);
        head.setAttribute("r", lost > 6 ? 0.3 : 0.22);
        // In pieces, the ring marks where the next stroke starts once you have lifted your hand.
        if (fresh) ringAt(l.P[st.a % l.k]); else ring.setAttribute("opacity", 0);
        const done = S.slice(0, ti).reduce((a, x) => a + x.e - x.s, 0) + (u - st.s);
        const finished = ti === S.length - 1 && u >= st.e - 0.05;
        $("#t-pct").textContent = finished ? "Traced." : `${Math.round((100 * done) / all)}%`;
        if (finished || done >= 0.8 * all) $("#go").hidden = false;
        if (finished) { $("#t-next").textContent = ""; return; }
        if (fresh) { $("#t-next").textContent = "Lift your hand. Start at the ring."; return; }
        let j = 0;
        while (j < st.steps.length - 1 && l.atU(st.a + j + 1) <= u) j++;
        const mv = moves(st.steps, j, Math.min(st.steps.length, j + 4))[0];
        $("#t-next").textContent = lost > 6 ? "Back to the gold dot." : mv ? (mv.kind === "x" ? "Next, straight on between the dots." : mv.border ? `Next, turn ${mv.dir} round the dot at the edge.` : `Next, turn ${mv.dir} round the dot.`) : "";
      };
      const toLocal = (e) => new DOMPoint(e.clientX, e.clientY).matrixTransform(root.getScreenCTM().inverse());
      const follow = (e) => {
        if (!pen) return;
        const q = toLocal(e), st = S[ti], l = loops[st.li];
        let best = null, bd = 0.75 * 0.75;
        for (const [d, x, y] of l.samples) {
          const du = d < st.s - 1e-6 ? d + l.total : d; // past the end of the loop, for a stroke that wraps
          if (du < u - 0.3 || du > u + 2.6 || du > st.e + 1e-6) continue;
          const dd = (x - q.x) ** 2 + (y - q.y) ** 2;
          if (dd < bd) { bd = dd; best = du; }
        }
        if (best !== null && best > u) { u = best; lost = 0; fresh = false; }
        else if (best === null && !fresh) lost++;
        if (u >= st.e - 0.2) {
          u = st.e;
          if (ti < S.length - 1) {
            ti++; u = S[ti].s;
            // On one line the next stroke starts where this one ended; in pieces the hand lifts.
            fresh = route === "pieces";
          }
        }
        paint();
      };
      const svg = view.svg;
      svg.style.touchAction = "none";
      svg.style.cursor = "crosshair";
      const down = (e) => { pen = e.pointerId; svg.setPointerCapture?.(e.pointerId); follow(e); };
      const up = () => { pen = null; lost = 0; paint(); };
      svg.addEventListener("pointerdown", down);
      svg.addEventListener("pointermove", follow);
      svg.addEventListener("pointerup", up);
      svg.addEventListener("pointercancel", up);
      leave = () => {
        svg.removeEventListener("pointerdown", down); svg.removeEventListener("pointermove", follow);
        svg.removeEventListener("pointerup", up); svg.removeEventListener("pointercancel", up);
        svg.style.touchAction = ""; svg.style.cursor = "";
        head.setAttribute("r", 0.2);
      };
      $("#t-guide").addEventListener("change", (e) => { show(guideG, e.target.checked); paint(); });
      $("#t-marks").addEventListener("change", (e) => show(marksG, e.target.checked));
      $("#t-again").addEventListener("click", () => { ti = 0; u = S[0].s; lost = 0; fresh = false; paint(); });
      paint();
    },
    practise() {
      $$("circle", view.dotsG).forEach((d) => d.setAttribute("opacity", 1));
      const flat = loops.flatMap((l, li) => l.steps.map((s, j) => ({ li, j, s })));
      let g = 0, right = 0, busy = false;
      $("#title").textContent = "Practise";
      $("#panel").innerHTML = `
        <p>At the ringed gap: straight, or turn?</p>
        <div class="ask"><button class="pill" id="a-s">Straight</button><button class="pill" id="a-t">Turn</button></div>
        <p class="verdict" id="verdict" aria-live="polite"></p>
        <p class="score" id="score"></p>
        <div class="ctrl">
          <label class="tog"><input type="checkbox" id="g-guide" checked> Guide</label>
          <label class="tog"><input type="checkbox" id="g-marks"> Marks</label>
          <button class="pill" id="restart">Again</button>
        </div>
`;
      show(guideG, $("#g-guide").checked); show(marksG, false); hot([]); head.setAttribute("opacity", 1);
      const where = (i) => {
        if (i >= flat.length) { const l = loops.at(-1); return { li: loops.length - 1, p: l.k }; }
        return { li: flat[i].li, p: flat[i].j };
      };
      const sit = () => {
        const { li, p } = where(g);
        drawUpTo(li, p);
        curStroke(li, p, p);
        if (g < flat.length) ringAt(flat[g].s.at); else ring.setAttribute("opacity", 0);
        $("#score").innerHTML = `<b>${right}</b> / ${g} · ${flat.length - g} left`;
        $("#a-s").disabled = $("#a-t").disabled = g >= flat.length;
      };
      const answer = (turn) => {
        if (busy || g >= flat.length) return;
        const s = flat[g].s, isTurn = s.kind !== "x", ok = turn === isTurn;
        if (ok) right++;
        $("#verdict").innerHTML = (ok ? `<span class="right">Yes:</span> ` : `<span class="wrong">No:</span> `) +
          (s.kind === "x" ? "straight."
            : s.kind === "b" ? `turn ${s.dir}, at the edge.` : `turn ${s.dir}.`);
        busy = true;
        const { li, p } = where(g);
        ring.setAttribute("opacity", 0);
        animate((q) => { drawUpTo(li, q); curStroke(li, q, q); }, p, p + 1, 3, () => {
          busy = false; g++; sit();
          if (g >= flat.length) $("#verdict").innerHTML = `Done: <b>${right} of ${flat.length}</b> right. ${right === flat.length ? "Try it with the guide hidden." : "Start again, or switch on the turn marks while you learn them."}`;
        });
      };
      $("#a-s").addEventListener("click", () => answer(false));
      $("#a-t").addEventListener("click", () => answer(true));
      $("#g-guide").addEventListener("change", (e) => show(guideG, e.target.checked));
      $("#g-marks").addEventListener("change", (e) => show(marksG, e.target.checked));
      $("#restart").addEventListener("click", () => { stop(); busy = false; g = 0; right = 0; $("#verdict").textContent = ""; sit(); });
      keys = (e) => {
        if (e.target.closest("input")) return;
        if (e.key === "s" || e.key === "S") answer(false);
        else if (e.key === "t" || e.key === "T") answer(true);
      };
      sit();
    },

    // On your own: bare dots, no guide and no help while drawing. Check it at the end.
    yourself() {
      $$("circle", view.dotsG).forEach((d) => d.setAttribute("opacity", 1));
      show(guideG, false); show(marksG, false); hot([]); ring.setAttribute("opacity", 0); head.setAttribute("opacity", 0);
      loops.forEach((l) => { hide(l.done); hide(l.cur); });
      for (const l of loops) if (!l.samples) {
        l.samples = [];
        for (let len = 0; len <= l.total; len += 0.08) { const p = l.done.getPointAtLength(len); l.samples.push([len, p.x, p.y]); }
      }
      $("#title").textContent = "Draw it yourself";
      $("#panel").innerHTML = String.raw`
        <p>Draw it on the dots, then Check.</p>
        <div class="now" aria-live="polite"><span class="n" id="y-score"></span><span id="y-say"></span></div>
        <div class="ctrl">
          <button class="pill" id="y-check">Check</button>
          <button class="pill" id="y-peek">Peek</button>
          <button class="pill" id="y-clear">Clear</button>
        </div>
`;
      const inkG = layer(), checkG = layer();
      root.appendChild(view.dotsG);
      let strokesDrawn = [], cur = null, pen = null;
      const toLocal = (e) => new DOMPoint(e.clientX, e.clientY).matrixTransform(root.getScreenCTM().inverse());
      const pathOf = (pts) => "M" + pts.map((p) => p.x.toFixed(2) + " " + p.y.toFixed(2)).join("L");
      const svg = view.svg;
      svg.style.touchAction = "none";
      svg.style.cursor = "crosshair";
      const down = (e) => {
        pen = e.pointerId; svg.setPointerCapture?.(e.pointerId);
        checkG.replaceChildren(); $("#y-score").textContent = ""; $("#y-say").textContent = "";
        cur = { pts: [toLocal(e)], el: svgEl("path", { fill: "none", stroke: FLOUR, "stroke-width": 0.2 * T, "stroke-linecap": "round", "stroke-linejoin": "round" }, inkG) };
        strokesDrawn.push(cur);
      };
      const move = (e) => {
        if (pen !== e.pointerId || !cur) return;
        const q = toLocal(e), last = cur.pts[cur.pts.length - 1];
        if ((q.x - last.x) ** 2 + (q.y - last.y) ** 2 < 0.004) return;
        cur.pts.push(q);
        cur.el.setAttribute("d", pathOf(cur.pts));
      };
      const up = () => { pen = null; cur = null; };
      svg.addEventListener("pointerdown", down);
      svg.addEventListener("pointermove", move);
      svg.addEventListener("pointerup", up);
      svg.addEventListener("pointercancel", up);
      let peekT = 0;
      leave = () => {
        svg.removeEventListener("pointerdown", down); svg.removeEventListener("pointermove", move);
        svg.removeEventListener("pointerup", up); svg.removeEventListener("pointercancel", up);
        svg.style.touchAction = ""; svg.style.cursor = "";
        clearTimeout(peekT); inkG.remove(); checkG.remove();
      };
      $("#y-clear").addEventListener("click", () => { strokesDrawn = []; inkG.replaceChildren(); checkG.replaceChildren(); $("#y-score").textContent = ""; $("#y-say").textContent = ""; });
      $("#y-peek").addEventListener("click", () => { clearTimeout(peekT); show(guideG, true); peekT = setTimeout(() => show(guideG, false), 2000); });
      $("#y-check").addEventListener("click", () => {
        checkG.replaceChildren();
        const mine = strokesDrawn.flatMap((st) => {
          // Fill in between recorded points so a fast stroke still counts along its length.
          const out = [];
          st.pts.forEach((p, i) => {
            const q = st.pts[i + 1];
            out.push(p);
            if (q) { const n = Math.floor(Math.hypot(q.x - p.x, q.y - p.y) / 0.1); for (let k = 1; k < n; k++) out.push({ x: p.x + ((q.x - p.x) * k) / n, y: p.y + ((q.y - p.y) * k) / n }); }
          });
          return out;
        });
        if (!mine.length) { $("#y-say").textContent = "Draw first."; return; }
        const near = (x, y, pts, r) => pts.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 < r * r);
        const all = loops.flatMap((l) => l.samples.map(([, x, y]) => ({ x, y })));
        let got = 0;
        for (const l of loops) {
          let run = [];
          const flush = () => { if (run.length > 1) svgEl("path", { d: pathOf(run), fill: "none", stroke: HI, "stroke-width": 0.24 * T, "stroke-linecap": "round", opacity: 0.9 }, checkG); run = []; };
          for (const [, x, y] of l.samples) {
            if (near(x, y, mine, 0.38)) { got++; flush(); } else run.push({ x, y });
          }
          flush();
        }
        const stray = mine.filter((p) => !near(p.x, p.y, all, 0.5)).length / mine.length;
        const pct = Math.round((100 * got) / all.length);
        $("#y-score").textContent = pct + "%";
        if (pct >= 95 && stray < 0.08 && lesson) {
          markLearned(lesson.id);
          const nx = LESSONS[lesson.n];
          if (nx) goNext(`On to ${nx.name.toLowerCase()}`, () => (location.href = `playground.html#learn-${nx.n}`));
          else goNext("Back to the lessons", () => (location.href = "playground.html#learn"));
        }
        $("#y-say").textContent = pct >= 95 && stray < 0.08 ? "You drew it."
          : pct >= 95 ? "All there, but a bit wobbly. Once more."
          : pct >= 60 ? "Close. Gold is what you missed."
          : "Gold is what you missed. Watch it again?";
      });
    },
  };

  const names = Object.keys(STEPS);
  function open(name) {
    stop(); keys = null; leave?.(); leave = null;
    si = names.indexOf(name);
    $$("[data-step]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.step === name)));
    const main = !!$(`.steps [data-step="${name}"]`);
    $("#title").classList.toggle("sr", main);
    $("#lesson").classList.toggle("extra", !main);
    $("#go").replaceChildren();
    show(routeG, false);
    STEPS[name]();
  }
  $("#panel").onclick = (e) => {
    const b = e.target.closest("[data-r]");
    if (!b || b.dataset.r === route) return;
    route = b.dataset.r;
    try { localStorage.setItem("openkolam-route", route); } catch {}
    useRoute();
    open(names[si]);
  };
  for (const host of [$(".steps"), $(".more")]) host.addEventListener("click", (e) => { const b = e.target.closest("button[data-step]"); if (b) open(b.dataset.step); });
  document.addEventListener("keydown", (e) => { if (!e.ctrlKey && !e.metaKey && !e.altKey) keys?.(e); });
  open("draw");
}

function home() {
  $("#home").hidden = false;
  document.title = "Learn to draw kolams · OpenKolam";
  const done = learned(), next = nextLesson();
  // Lesson 0, before any line: putting the pulli down, in the playground.
  const pulli = done.has("pulli"), li0 = document.createElement("li");
  li0.className = pulli ? "done" : "up";
  li0.innerHTML = `<a href="pulli.html"><div class="art"></div><div class="cap"><b>0. Placing the pulli</b><small>${pulli ? "Done" : "Start here"}</small></div></a>`;
  $("#path").append(li0);
  const g0 = createGrid(5, 5, { shape: "diamond" });
  new KolamView($(".art", li0), { ...KOLAM, ornament: false, texture: false, showLines: false, dotR: 0.2, pad: 1.2, label: "Placing the pulli" }).setModel({ grid: g0, state: new Uint8Array(g0.internal.length), orbits: [], orbitOf: [] });
  loadLibrary().then((list) => {
    for (const l of LESSONS) {
      const k = list.find((x) => x.id === l.id);
      const li = document.createElement("li");
      li.className = done.has(l.id) ? "done" : l === next && pulli ? "up" : "";
      li.innerHTML = `<a href="learn.html#k-${l.id}"><div class="art"></div><div class="cap"><b>${l.n}. ${l.name}</b><small>${done.has(l.id) ? "Done" : l === next && pulli ? "Start here" : ""}</small></div></a>`;
      $("#path").append(li);
      new KolamView($(".art", li), { ...KOLAM, ornament: false, texture: false, stroke: 0.14, dotR: 0.17, pad: 0.9 + Math.max(0, 3 - k.n) * 0.9, label: l.name }).setModel(modelFor(k));
    }
  });
}

for (const el of document.querySelectorAll("[data-ic]")) el.outerHTML = icon(el.dataset.ic);

// The lessons in order now live in the playground; this page draws one kolam step by step.
if (!location.hash) location.replace("playground.html#learn");
else kolamFromHash().then((src) => { if (src.radial) throw new Error(src.padi ? "this is a padi kolam, drawn in bands of lines, not one line round dots. Open it in the Studio." : "this is a hridaya kamalam, drawn on arms round a centre, not on a grid. Open it in the Studio."); return build(src); }).catch((e) => { $("#panel").textContent = "This kolam could not be read: " + e.message; console.error(e); });
window.addEventListener("hashchange", () => location.reload());
