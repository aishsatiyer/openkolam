// A lesson for one kolam: set the dots, find the turns, draw it stroke by stroke, practise reading it.
import { createGrid, computeOrbits, pathD, symKind } from "./kolam-engine.js";
import { KolamView } from "./kolam-render.js";
import { kolamFromHash } from "./lib-data.js";
import { walk, moves, strokes } from "./kolam-walk.js";
import { KOLAM, FLOUR, HI, mountWordmark, setKolamLinks } from "./theme.js";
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

  document.title = `Learn to draw ${src.title}`;
  const lesson = lessonOf(+(src.hash.match(/^#k-(\d+)$/) || [])[1]);
  $("#lesson").hidden = false;
  $("#kicker").textContent = lesson ? `Lesson ${lesson.n} of ${LESSONS.length} · ${lesson.name}` : `${src.title} · ${grid.dots.length} pulli`;
  $("#to-maths").href = "maths.html" + src.hash;
  setKolamLinks(src.hash);
  $("#to-studio").href = src.studio;

  // ---- The board -------------------------------------------------------------------
  const view = new KolamView($("#board"), { ...KOLAM, ornament: false, texture: false, showLines: false, dotR: 0.17, pad: 0.6 + Math.max(0, 3 - Math.max(w, h)) * 1.1, label: `${src.title}, drawn step by step` });
  view.setModel({ grid, state, ...computeOrbits(grid, "none") });
  const root = view.root;
  const layer = (attrs = {}) => svgEl("g", attrs, root);
  const guideG = layer({ opacity: 0.16 }), doneG = layer(), curG = layer(), marksG = layer(), hotG = layer();
  root.appendChild(view.dotsG);
  const ring = svgEl("circle", { r: 0.45, fill: "none", stroke: HI, "stroke-width": 0.09, opacity: 0 }, root);
  const head = svgEl("circle", { r: 0.2, fill: HI, opacity: 0 }, root);

  for (const l of loops) {
    const d = pathD(l.P, "arc");
    const line = { fill: "none", "stroke-width": 0.2, "stroke-linecap": "round", "stroke-linejoin": "round" };
    svgEl("path", { d, ...line, stroke: FLOUR }, guideG);
    l.done = svgEl("path", { d, ...line, stroke: FLOUR }, doneG);
    l.cur = svgEl("path", { d, ...line, stroke: HI, "stroke-width": 0.24 }, curG);
    l.total = l.done.getTotalLength();
    l.scale = l.total / l.cum[l.k];
    l.at = (p) => { const j = Math.min(Math.floor(p), l.k - 1), f = p - j; return (l.cum[j] + (l.cum[j + 1] - l.cum[j]) * f) * l.scale; };
  }
  for (const e of grid.internal) {
    if (!state[e.index]) continue;
    const [dx, dy] = e.dir === "v" ? [0, 0.62] : [0.62, 0];
    svgEl("line", { x1: e.x - dx, y1: e.y - dy, x2: e.x + dx, y2: e.y + dy, stroke: HI, "stroke-width": 0.14, "stroke-linecap": "round" }, marksG);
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
  const S = loops.flatMap((l, li) => strokes(l.steps, target).map(([a, b]) => ({ li, a, b })));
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
  };

  const STEPS = {
    dots() {
      $("#title").textContent = `Set ${grid.dots.length} dots`;
      $("#panel").innerHTML = `
        ${grid.rows
          ? `<p>Every kolam starts with pulli, the dots. This one has ${grid.dots.length}, in rows of</p>
        <p class="rows">${grid.rows.join("·")}</p>
        <p>${grid.tilt ? "Set each row so its dots sit in the gaps of the row above, half a step along." : "Set each row under the one above, every dot directly over the one beneath."} Keep the spacing even: the line has to fit between every pair of neighbouring dots.</p>`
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
        <p class="hint">Gold marks where the line turns.</p>
        <div class="player">
          <button class="ib" id="prev" aria-label="Previous stroke">${icon("step-back")}</button>
          <button class="ib play" id="play" aria-label="Play">${icon("play")}</button>
          <button class="ib" id="next" aria-label="Next stroke">${icon("step-forward")}</button>
          <div class="track" id="track">${S.map((_, i) => `<button aria-label="Stroke ${i + 1}" data-i="${i}"></button>`).join("")}</div>
          <button class="speed" id="speed" aria-label="Speed">steady</button>
        </div>
        <span class="sr" id="n" aria-live="polite"></span>
`;
      show(guideG, true); show(marksG, true); head.setAttribute("opacity", 1);
      const go = (i, auto = false) => {
        stop();
        cur = Math.max(0, Math.min(S.length - 1, i));
        const st = S[cur], l = loops[st.li];
        drawUpTo(st.li, st.a);
        curStroke(st.li, st.a, st.a);
        ringAt(l.P[st.a]);
        const mv = moves(l.steps, st.a, st.b);
        hot(mv.filter((m) => m.kind === "t").map((m) => m.dot));
        $("#n").textContent = `Stroke ${cur + 1} of ${S.length}`;
        $$("#track button").forEach((b, j) => (b.className = j < cur ? "done" : j === cur ? "cur" : ""));
        if (auto) play(true);
        else setPlaying(false);
      };
      const setPlaying = (on) => { playing = on; const b = $("#play"); b.innerHTML = icon(on ? "pause" : "play"); b.setAttribute("aria-label", on ? "Pause" : "Play"); };
      const play = (chain = false) => {
        const st = S[cur];
        setPlaying(true);
        animate((p) => curStroke(st.li, st.a, p), st.a, st.b, 2.2 * speed, () => {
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
      let li = 0, len = 0, pen = null, lost = 0;
      const lenToStep = (l, d) => { let j = 0; while (j < l.k && l.cum[j + 1] * l.scale <= d) j++; return j; };
      $("#title").textContent = "Trace it";
      $("#panel").innerHTML = String.raw`
        <p>Follow the line from the gold dot.</p>
        <div class="now" aria-live="polite"><span class="n" id="t-pct"></span><span id="t-next"></span></div>
        <div class="ctrl">
          <label class="tog"><input type="checkbox" id="t-guide" checked> Guide</label>
          <label class="tog"><input type="checkbox" id="t-marks"> Marks</label>
          <button class="pill" id="t-again">Again</button>
        </div>
`;
      goNext("Draw it", () => open("yourself"));
      show(guideG, true); show(marksG, false); hot([]); ring.setAttribute("opacity", 0); head.setAttribute("opacity", 1);
      const paint = () => {
        const l = loops[li];
        drawUpTo(li, 0);
        loops.forEach((x, i) => { if (i < li) { x.done.removeAttribute("stroke-dasharray"); x.done.setAttribute("visibility", "visible"); } });
        l.cur.setAttribute("visibility", "hidden");
        if (len > 0.01) { l.done.setAttribute("visibility", "visible"); l.done.setAttribute("stroke-dasharray", `${len} ${1e6}`); }
        const p = l.done.getPointAtLength(Math.min(len, l.total - 0.001));
        head.setAttribute("cx", p.x); head.setAttribute("cy", p.y);
        head.setAttribute("r", lost > 6 ? 0.3 : 0.22);
        const doneLen = loops.slice(0, li).reduce((a, x) => a + x.total, 0) + len;
        const all = loops.reduce((a, x) => a + x.total, 0);
        const finished = li === loops.length - 1 && len >= l.total - 0.05;
        $("#t-pct").textContent = finished ? "Traced." : `${Math.round((100 * doneLen) / all)}%`;
        if (finished) { $("#t-next").textContent = ""; return; }
        const j = lenToStep(l, len);
        const mv = moves(l.steps, j, Math.min(l.k, j + 4))[0];
        $("#t-next").textContent = lost > 6 ? "Back to the gold dot." : mv ? (mv.kind === "x" ? "Straight" : `Turn ${mv.dir}`) : "";
      };
      const toLocal = (e) => new DOMPoint(e.clientX, e.clientY).matrixTransform(root.getScreenCTM().inverse());
      const follow = (e) => {
        if (!pen) return;
        const q = toLocal(e), l = loops[li];
        let best = null, bd = 0.75 * 0.75;
        for (const [d, x, y] of l.samples) {
          if (d < len - 0.3) continue;
          if (d > len + 2.6) break;
          const dd = (x - q.x) ** 2 + (y - q.y) ** 2;
          if (dd < bd) { bd = dd; best = d; }
        }
        if (best !== null && best > len) { len = best; lost = 0; }
        else if (best === null) lost++;
        if (len >= l.total - 0.2) { len = l.total; if (li < loops.length - 1) { li++; len = 0; } }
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
      $("#t-again").addEventListener("click", () => { li = 0; len = 0; lost = 0; paint(); });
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
        cur = { pts: [toLocal(e)], el: svgEl("path", { fill: "none", stroke: FLOUR, "stroke-width": 0.2, "stroke-linecap": "round", "stroke-linejoin": "round" }, inkG) };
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
          const flush = () => { if (run.length > 1) svgEl("path", { d: pathOf(run), fill: "none", stroke: HI, "stroke-width": 0.24, "stroke-linecap": "round", opacity: 0.9 }, checkG); run = []; };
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
          if (nx) goNext(`On to ${nx.name.toLowerCase()}`, () => (location.href = `learn.html#k-${nx.id}`));
          else goNext("Back to the lessons", () => (location.href = "learn.html"));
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
    STEPS[name]();
  }
  for (const host of [$(".steps"), $(".more")]) host.addEventListener("click", (e) => { const b = e.target.closest("button[data-step]"); if (b) open(b.dataset.step); });
  document.addEventListener("keydown", (e) => { if (!e.ctrlKey && !e.metaKey && !e.altKey) keys?.(e); });
  open("draw");
}

function home() {
  $("#home").hidden = false;
  document.title = "Learn to draw kolams · OpenKolam";
  const done = learned(), next = nextLesson();
  loadLibrary().then((list) => {
    for (const l of LESSONS) {
      const k = list.find((x) => x.id === l.id);
      const li = document.createElement("li");
      li.className = done.has(l.id) ? "done" : l === next ? "up" : "";
      li.innerHTML = `<a href="learn.html#k-${l.id}"><div class="art"></div><div class="cap"><b>${l.n}. ${l.name}</b><small>${done.has(l.id) ? "Done" : l === next ? "Start here" : ""}</small></div></a>`;
      $("#path").append(li);
      new KolamView($(".art", li), { ...KOLAM, ornament: false, texture: false, stroke: 0.14, dotR: 0.17, pad: 0.9 + Math.max(0, 3 - k.n) * 0.9, label: l.name }).setModel(modelFor(k));
    }
  });
}

for (const el of document.querySelectorAll("[data-ic]")) el.outerHTML = icon(el.dataset.ic);

if (!location.hash) home();
else kolamFromHash().then(build).catch((e) => { $("#panel").textContent = "This kolam could not be read: " + e.message; console.error(e); });
window.addEventListener("hashchange", () => location.reload());
