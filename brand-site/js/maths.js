import { createGrid, computeOrbits, emptyState, trace, pathD, gcd } from "./kolam-engine.js";
import { KolamView } from "./kolam-render.js";
import { kolamFromHash, outlineName } from "./lib-data.js";
import { analyse, gridOps, transform } from "./kolam-math.js";
import { KOLAM, FLOUR, HI, LOOPS, mountWordmark, setKolamLinks } from "./theme.js";

mountWordmark();
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const R = String.raw;
const MINT = LOOPS[2];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const tex = (s, block = false) => {
  try { return window.katex ? katex.renderToString(s, { displayMode: block, throwOnError: false }) : esc(s); } catch { return esc(s); }
};
const ok = (v) => (v ? `<span class="ok">holds ✓</span>` : `<span class="no">fails ✗</span>`);
const NS = "http://www.w3.org/2000/svg";
const svgEl = (tag, attrs, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  parent.appendChild(e);
  return e;
};
const plain = { ...KOLAM, ornament: false, texture: false, loopColors: LOOPS, gap: HI };
const groupTex = (g) => g.replace("₄", "_4").replace("₂′", "_2'").replace("₂", "_2").replace("₁", "_1");
const big = (n) => { const t = n.toString(); return t.length < 7 ? Number(n).toLocaleString() : `${t[0]}.${t.slice(1, 3)} \\times 10^{${t.length - 1}}`; };
const opTex = (key) => key.replace("²", "^2").replace("³", "^3").replace(/_(\w)/, "_{$1}");

// ---- Page -------------------------------------------------------------------------
function build(src) {
  const grid = createGrid(src.w, src.h, { shape: src.shape });
  const raw = BigInt("0x" + src.hex).toString(2).slice(1);
  if (raw.length !== grid.internal.length) throw new Error("this state does not fit the grid");
  const state = Uint8Array.from(raw, (c) => +c);
  const a = analyse(grid, state, src.sym);
  const model = { grid, state, ...computeOrbits(grid, src.sym) };
  const { w, h } = a;
  const rowsTxt = grid.rows ? grid.rows.join("·") : grid.shape ? [...new Set(grid.dots.map((d) => d[1]))].map((y) => grid.dots.filter((d) => d[1] === y).length).join("·") : "";
  const lay = outlineName(grid.shape) ? `a ${outlineName(grid.shape)} of dots in rows of ${rowsTxt}` : grid.shape ? `${grid.tilt ? "staggered " : ""}rows of ${rowsTxt}` : `a ${w} × ${h} grid`;
  const N = grid.shape ? "n" : "wh";
  const lcm = (w * h) / a.g;
  const maxStep = Math.max(...a.walk.map((x) => x.size));
  $("#studio").href = src.studio;
  $("#learn").href = "learn.html" + src.hash;
  setKolamLinks(src.hash);

  // Opening
  const hero = new KolamView($("#hero"), { ...KOLAM, colorLoops: false, ornament: false, stroke: 0.16, dotR: 0.17, pad: 0.5, label: "The kolam this page is about" });
  hero.setModel(model);
  hero.play();
  $("#kicker").textContent = `${src.title} · ${outlineName(grid.shape) ? `${outlineName(grid.shape)} of ${grid.dots.length}` : grid.shape ? rowsTxt + (grid.tilt ? " staggered" : "") : `${w} × ${h}`} pulli`;
  $("#headline").textContent = a.L === 1 ? `One line, ${a.segs} steps long.` : `${a.L} loops round ${a.dots} dots.`;
  $("#lede").textContent = a.L === 1
    ? `This kolam sets ${a.dots} pulli in ${lay} and draws a single closed line around all of them. On its way home the line crosses itself ${a.c} times and is turned back by ${a.m} mirrors. Below, the engine shows why it is one line, and proves what else is true of it.`
    : `This pattern sets ${a.dots} pulli in ${lay}, but its line falls into ${a.L} separate loops. Below, the engine shows where they come from and what would join them.`;
  $("#figs").innerHTML = [
    [a.c, "self-crossings"], [a.m, "mirrors"], [a.length.toFixed(1), "length, in dot spacings"],
    [a.g, "loops before any mirror"], [a.gName, "symmetry group"], [a.variants, "turned or flipped copies"],
  ].map(([v, t]) => `<div><b>${esc(v)}</b><span>${t}</span></div>`).join("");
  $("#fp").textContent = `fingerprint ${a.code}`;

  // Chapters
  const CH = [];
  const ch = (id, short, text, stage) => CH.push({ id, short, html: `<section class="ch" id="${id}"><div class="text">${text}</div><div class="stage">${stage}</div></section>` });

  ch("rule", "The rule", `
    <h2>Dots first. Then one decision at every gap.</h2>
    <p>A kolam begins with pulli: here, ${a.dots} dots in ${lay}. The line never touches a dot. It runs round them, and its whole shape is decided in the gaps, the ${a.E} places where two neighbouring dots face each other.</p>
    <p>At each gap there are only two possibilities. The line passes straight through, crossing itself on the diagonal, or an invisible mirror turns it back so it curls round the dot it came from. In the figure, mirrors are drawn as bars and crossings as small crosses. This kolam has <b>${a.m} mirrors</b> and <b>${a.c} crossings</b>.</p>
    <p class="soft">The border of the grid always acts as a mirror: the line has nowhere else to go.</p>
    <div class="formal"><span class="lbl">The state</span>
      <p>Number the internal gaps ${tex(R`1,\dots,E`)} with ${tex(grid.shape ? `E = ${a.E}` : `E = 2wh - w - h = ${a.E}`)}. A kolam on this grid is a word ${tex(R`s \in \{0,1\}^{E}`)}, with ${tex("s_g = 1")} for a mirror. That gives ${tex(`2^{${a.E}} \\approx ${big(2n ** BigInt(a.E))}`)} patterns on this grid before we ask for one line; with this kolam's symmetry imposed there are ${tex(`2^{${a.orbitCount}} \\approx ${big(2n ** BigInt(a.orbitCount))}`)}.</p></div>
    <details><summary>How the engine represents it</summary><div>
      <p>Coordinates are doubled so every point is an integer: dot ${tex("(i,j)")} sits at ${tex(R`(2i+1,\,2j+1)`)}, and gaps are the points with one even and one odd coordinate. Each cell holds four short corner segments, each joining the midpoints of two neighbouring sides; the line is the union of all ${tex(`4${N} = ${a.segs}`)} of them.</p>
      <p>Each segment has two ends, called ports, ${tex(`8${N} = ${a.ports}`)} in all. A gap decides how the four ports that meet there are paired: straight across for a crossing, back into the same cell for a mirror. Nothing else is ever decided.</p></div></details>`,
    `<div class="panel"><div class="fig" id="f-rule"></div>
      <div class="duo"><div><div class="fig" id="f-cross"></div><p>Crossing: one line round both dots</p></div><div><div class="fig" id="f-mirror"></div><p>Mirror: each dot gets its own loop</p></div></div></div>
     <p class="cap">Bars are mirrors, crosses are crossings. The two small figures are the whole story in miniature: two dots, one gap, one decision.</p>`);

  ch("walk", "Walk it", `
    <h2>Walk it: ${a.segs} steps, each straight or a turn.</h2>
    <p>Put a finger on the line and follow it. At every gap you reach, one of two things happens: at a crossing you go straight through, at a mirror or at the border you swing a quarter circle round a dot. Walk this kolam one step at a time, or let it play slowly.</p>
    <p>Two counts fall out of the walk. Every crossing is passed twice, once on each strand, and every mirror is met twice, once from each side. Each border gap is met once. So there are ${tex(`S = 2c = ${a.S}`)} straight steps and ${tex(`T = 2m + B = ${a.T}`)} turns, and between them they use every corner segment exactly once: ${tex(`S + T = 4${N} = ${a.segs}`)}.</p>
    ${a.L > 1 ? `<p class="soft">This pattern has ${a.L} loops; the walk follows the first, ${a.loops[0].segments} steps long.</p>` : ""}
    <div class="formal"><span class="lbl">The walk is a permutation</span>
      <p>Let ${tex(R`\sigma`)} pair the two ends of every segment and ${tex(R`\tau_s`)} pair the ports across every gap as the state ${tex("s")} dictates. One step of the walk is ${tex(R`\pi_s = \tau_s\circ\sigma`)}, and each loop is a cycle of ${tex(R`\pi_s`)}:</p>
      ${tex(R`L(s) = \tfrac12\,\operatorname{cyc}(\tau_s\circ\sigma) = ${a.L}`, true)}</div>
    <details><summary>Why the cycles are halved</summary><div>
      <p>${tex(R`\pi_s`)} moves from a port to the next port along the line, always in one direction. Every loop can be walked two ways round, and the permutation sees each direction as its own cycle. Counting cycles therefore counts every loop twice.</p></div></details>`,
    `<div class="panel"><div class="fig" id="f-walk"></div>
      <div class="ctrl">
        <button class="pill" id="w-prev" aria-label="Previous step">←</button>
        <button class="pill on" id="w-play">Play</button>
        <button class="pill" id="w-next" aria-label="Next step">→</button>
        <input type="range" id="w-step" min="0" value="0" aria-label="Step">
        <span class="read" id="w-read"></span>
      </div>
      <div class="ctrl" id="w-speed" role="group" aria-label="Speed">
        <button class="pill" data-s="0.25">0.25×</button><button class="pill on" data-s="0.5">0.5×</button><button class="pill" data-s="1">1×</button><button class="pill" data-s="2">2×</button>
      </div>
      <p class="event" id="w-event" aria-live="polite"></p>
      <div class="tally" id="w-tally"></div>
      ${a.gauss ? `<div class="word" id="w-word" aria-label="Crossings in the order they are passed"></div>` : ""}</div>
     <p class="cap">The gold ring marks the gap just passed.${a.gauss ? " Under the counts, crossings are numbered in the order the line first meets them; the row fills in as you walk." : ""}</p>`);

  if (!grid.shape) ch("plain", "No mirrors", `
    <h2>Without mirrors, the line falls into ${tex(R`\gcd(w,h)`)} loops.</h2>
    <p>Take every mirror away and the line has no choices left. It runs diagonally and bounces off the border like a billiard ball on a ${w} × ${h} table. It does not reach every dot in one journey: on this grid it falls into ${tex(`\\gcd(${w},${h}) = ${a.g}`)} separate loop${a.g > 1 ? "s" : ""}, each ${4 * lcm} steps long.</p>
    <p>Try other tables. When the width and height share no factor, as with 5 × 7, the plain grid is already one line. When they share one, the line falls apart into exactly that many loops: 6 × 9 gives 3, 8 × 12 gives 4. A square grid of side ${tex("n")} starts as ${tex("n")} loops, which is why square kolams always need mirrors.</p>
    <div class="formal"><span class="lbl">Theorem</span>
      <p>With every gap crossing, a ${tex(R`w\times h`)} grid has ${tex(R`L(0)=\gcd(w,h)`)} loops, each of ${tex(R`4\operatorname{lcm}(w,h)`)} segments. Here ${tex(`L(0) = ${a.L0}`)}: ${ok(a.L0 === a.g)}.</p></div>
    <details><summary>Proof: unfold the table</summary><div>
      <p>Each time the ball hits a wall, reflect the table across that wall instead of reflecting the ball. The path becomes a straight diagonal line through a plane tiled with copies of the table. Two reflections in a row return a copy to its original orientation, so the path is back where it started, heading the same way, exactly when it has moved a multiple of ${tex("2w")} across and of ${tex("2h")} down (in dot spacings).</p>
      <p>A diagonal moves equally in both directions, so the first time both happen is after ${tex(R`2\operatorname{lcm}(w,h)`)} in each, which is ${tex(R`4\operatorname{lcm}(w,h)`)} corner segments. Every loop has that length, and together they use all ${tex("4wh")} segments, so the number of loops is</p>
      ${tex(R`\frac{4wh}{4\operatorname{lcm}(w,h)} = \frac{wh}{\operatorname{lcm}(w,h)} = \gcd(w,h).`, true)}</div></details>`,
    `<div class="panel"><div class="fig" id="f-plain" style="aspect-ratio:auto;height:min(52vh,460px)"></div>
      <div class="ctrl">
        <span class="stepper"><button class="pill" id="p-wd" aria-label="Narrower">−</button><span id="p-w">${w}</span><button class="pill" id="p-wu" aria-label="Wider">+</button></span>
        <span>×</span>
        <span class="stepper"><button class="pill" id="p-hd" aria-label="Shorter">−</button><span id="p-h">${h}</span><button class="pill" id="p-hu" aria-label="Taller">+</button></span>
        <button class="pill" id="p-reset">This kolam's grid</button>
      </div>
      <p class="event" id="p-read" aria-live="polite"></p></div>
     <p class="cap">Each loop of the plain grid in its own colour. Change the table and the loops re-form.</p>`);

  const orbitNote = maxStep > 1 ? `in groups of up to ${maxStep}, because this kolam's symmetry makes matching gaps move together` : "one gap at a time";
  ch("stitch", "Stitching", `
    <h2>Mirrors stitch ${a.g} loop${a.g > 1 ? "s" : ""} into ${a.L}.</h2>
    <p>To make one line, the engine adds mirrors. A mirror sits where two strands meet and re-pairs their ends. If the strands belong to different loops, the mirror splices them together: one loop fewer. If they belong to the same loop, it either cuts that loop in two or leaves it whole.</p>
    <p>The slider replays this kolam's own ${a.m} mirrors, starting from the plain grid, ${orbitNote}. Each loop has its own colour, so you can watch them fuse until a single colour is left.</p>
    <div class="formal"><span class="lbl">Lemma</span><p>Changing one gap changes the number of loops by ${tex(R`\Delta L \in \{-1, 0, +1\}`)}, and by ${tex("-1")} exactly when the two strands there lie on different loops.</p></div>
    <div class="formal"><span class="lbl">Corollary</span><p>A single line on this grid needs at least ${tex(grid.shape ? `L(0) - 1 = ${a.g - 1}` : `\\gcd(w,h) - 1 = ${a.g - 1}`)} mirror${a.g - 1 === 1 ? "" : "s"}. This kolam uses ${a.m}: ${ok(a.m >= a.g - 1)}. Mirrors beyond the minimum are not needed for the line to close; they are what gives a kolam its character.</p></div>
    <details><summary>Why one gap moves the count by at most one</summary><div>
      <p>Four line-ends meet at a gap. Switching it between crossing and mirror cuts the two strands there and reconnects the four ends the other way; nothing else on the grid changes.</p>
      <p>If the two strands were on different loops, the reconnection joins them into one. If they were on the same loop, cutting it at two points leaves two arcs, and the new pairing either joins those arcs back into one loop or closes each into its own. Only the loops through that gap are affected, so the count moves by at most one.</p>
      <p>That is also why the replay can climb: a step that flips several gaps on one loop can split it before a later step joins it again. Only the end point is fixed.</p></div></details>`,
    `<div class="panel"><div class="fig" id="f-stitch"></div>
      <div class="bars" id="s-bars" role="group" aria-label="Steps of the replay"></div>
      <div class="ctrl"><input type="range" id="s-step" min="0" value="0" aria-label="Replay step"><span class="read" id="s-read"></span></div></div>
     <p class="cap">Bar height is the number of loops after each step. Click a bar or drag the slider.</p>`);

  ch("curve", "The curve", `
    <h2>What the curve knows about itself.</h2>
    <p>Once the line is drawn, it has properties that do not depend on how it was made. The engine measures four.</p>
    <p><b>Length.</b> A straight step through a gap is ${tex(R`\tfrac{\sqrt2}{2}`)} of a dot spacing and a quarter turn round a dot is ${tex(R`\tfrac{\pi\sqrt2}{8}`)}, so the line is ${tex(R`\ell = S\tfrac{\sqrt2}{2} + T\tfrac{\pi\sqrt2}{8}`)} = <b>${a.length.toFixed(3)}</b> dot spacings long.</p>
    <p><b>Rotation index.</b> Drive along the line and count how many full turns the steering wheel makes before you are home. Each turn is a quarter, so the count is ${tex(R`(T_R - T_L)/4`)} = <b>${a.rot}</b>. Whitney and Graustein proved that this one number decides which closed curves can be smoothly deformed into one another without ever making a sharp corner.</p>
    ${a.L === 1 && a.c > 0 ? `<p><b>Regions.</b> The line divides the floor into ${tex(`F = c + 2 = ${a.c + 2}`)} pieces, counting the outside. Treat the crossings as ${a.c} corners and the stretches between them as ${2 * a.c} edges; Euler's formula ${tex("V - E + F = 2")} gives the rest.</p>` : ""}
    ${a.gauss ? `<p><b>Gauss's parity.</b> Number the crossings in the order the line first meets them and list every crossing it passes. Each number appears twice, and between the two appearances of every number there is an even count of symbols. Gauss noticed this holds for every closed curve drawn in a plane. For this kolam: ${ok(a.gauss.parityOk)}. Point at a number to check it.</p>
    <details><summary>Why Gauss's parity holds</summary><div>
      <p>Follow the line from one visit of a crossing to the next visit of the same crossing. That stretch is itself a closed curve, so by the Jordan curve theorem it has an inside and an outside. The rest of the line starts and ends at that same crossing, so every time it enters the inside it must leave again: it meets the closed stretch an even number of times. Those meetings are exactly the symbols between the two appearances.</p></div></details>` : ""}
    <div class="scroll"><table class="tbl"><tbody>
      <tr><td>Straight steps ${tex("S = 2c")}</td><td>${a.S} · ${ok(a.S === 2 * a.c)}</td></tr>
      <tr><td>Turns ${tex("T = 2m + B")}, right + left</td><td>${a.T} = ${a.loops.reduce((s, l) => s + l.right, 0)} + ${a.loops.reduce((s, l) => s + l.left, 0)} · ${ok(a.T === 2 * a.m + a.B)}</td></tr>
      <tr><td>Curls (wraps of 270° or more round one dot)</td><td>${a.curls}</td></tr>
      <tr><td>Length ${tex(R`\ell`)}</td><td>${a.length.toFixed(4)}</td></tr>
      <tr><td>Rotation index</td><td>${a.rot}</td></tr>
    </tbody></table></div>`,
    `<div class="panel"><div class="fig" id="f-curve"></div>
      <div class="ctrl" id="c-mode" role="group" aria-label="Mark on the curve">
        <button class="pill on" data-m="x">Crossings</button><button class="pill" data-m="t">Right and left turns</button><button class="pill" data-m="n">Plain</button>
      </div>
      ${a.gauss ? `<div class="word" id="c-word" aria-label="Gauss word: point at a number"></div>` : ""}</div>
     <p class="cap" id="c-cap"></p>`);

  ch("sym", "Symmetry", `
    <h2>Turn it, flip it: ${a.stab.length} of ${a.order} moves leave it unchanged.</h2>
    <p>A ${w === h ? "square" : "rectangular"} grid can be moved onto itself in ${a.order} ways: ${w === h ? "four turns (counting doing nothing) and four flips, across the two axes and the two diagonals" : "doing nothing, a half turn, and flips across the two axes"}. Each figure shows the kolam after one of those moves. The outlined ones are identical to the original.</p>
    <p>The moves that fix a kolam form a group of their own, its stabiliser. Here it is ${tex(groupTex(a.gName))}, ${esc(a.gDesc)}. The other moves produce genuinely different drawings, and the orbit–stabiliser theorem says exactly how many: ${tex(R`|G|/|\mathrm{Stab}(s)| = ${a.order}/${a.stab.length} = ${a.order / a.stab.length}`)}. Applying every move and comparing gives ${a.variants}: ${ok(a.checks.orbitStab)}.</p>
    <details><summary>Counting kolams up to symmetry</summary><div>
      <p>Two kolams that differ only by a turn or a flip are usually counted as one. Burnside's lemma counts them without listing them: average, over all ${a.order} moves, the number of patterns each move leaves unchanged,</p>
      ${tex(R`\#\{\text{kolams up to symmetry}\} = \frac{1}{|G|}\sum_{g\in G}\lvert\operatorname{Fix}(g)\rvert .`, true)}
      <p>For single-line patterns the engine instead lists every one on a 3 × 3 grid and keeps one per orbit, using the fingerprint in the next chapter. There are exactly 35, and all 35 are in the library.</p></div></details>`,
    `<div class="syms" id="f-sym"></div>
     <p class="cap">Outlined: the move leaves the kolam exactly as it was.</p>`);

  ch("name", "Fingerprint", `
    <h2>A name that survives turning: ${esc(a.code)}.</h2>
    <p>Write down every gap in order, 1 for a mirror and 0 for a crossing, and the kolam becomes a word of ${a.E} binary digits. The two grids beside the figure are that word folded into shape: ${tex("H")} holds the gaps between rows of dots, ${tex("V")} the gaps between columns. Point at any cell to find its gap on the kolam.</p>
    <p>The same kolam given a quarter turn produces a different word. To give it one name, the engine writes the word for all ${a.order} moves and keeps the smallest. Turned or flipped copies always pick the same smallest word, so they share the name. This is how the library knows its kolams are all different.</p>
    <div class="formal"><span class="lbl">Canonical form</span>${tex(R`\operatorname{canon}(s) = \min_{g\in G}\; g\cdot s \quad\text{(lexicographic)}`, true)}<p>The short code is a 32-bit FNV-1a hash of the grid size and the canonical word, written in hex.</p></div>
    <pre class="code">s      = ${a.bits}
canon  = ${a.canonical}
hex    = 0x${a.canonHex}
code   = ${a.code}</pre>`,
    `<div class="panel"><div class="fig" id="f-name"></div>
      <div class="mats"><div><h3>H · between rows</h3><div class="mat" id="m-h" style="grid-template-columns:repeat(${w},minmax(0,1fr))"></div></div>
      <div><h3>V · between columns</h3><div class="mat" id="m-v" style="grid-template-columns:repeat(${Math.max(1, w - 1)},minmax(0,1fr))"></div></div></div></div>
     <p class="cap">Filled cells are mirrors (1), empty cells crossings (0).</p>`);

  $("#essay").innerHTML = CH.map((c) => c.html).join("");
  $("#toc").innerHTML = CH.map((c) => `<a href="#${c.id}">${c.short}</a>`).join("");
  const tocIO = new IntersectionObserver((es) => {
    for (const e of es) if (e.isIntersecting) for (const l of $$("#toc a")) l.classList.toggle("on", l.getAttribute("href") === "#" + e.target.id);
  }, { rootMargin: "-40% 0px -55% 0px" });
  for (const c of CH) tocIO.observe($("#" + c.id));
  // Chapter links scroll without touching the hash (the hash names the kolam).
  $("#toc").addEventListener("click", (e) => {
    const l = e.target.closest("a");
    if (!l) return;
    e.preventDefault();
    $(l.getAttribute("href")).scrollIntoView({ behavior: "smooth" });
  });

  // ---- Figure: the rule ------------------------------------------------------------
  const rv = new KolamView($("#f-rule"), { ...plain, showGaps: true, stroke: 0.12, dotR: 0.15, pad: 0.4, label: "The kolam with every gap marked" });
  rv.setModel(model);
  rv.root.appendChild(rv.gapsG);
  for (const [id, bit] of [["#f-cross", 0], ["#f-mirror", 1]]) {
    const g2 = createGrid(2, 1);
    const v = new KolamView($(id), { ...plain, rotate: false, showGaps: true, stroke: 0.16, dotR: 0.2, pad: 0.35, label: bit ? "Two dots with a mirror" : "Two dots with a crossing" });
    v.setModel({ grid: g2, state: Uint8Array.of(bit), ...computeOrbits(g2, "none") });
    v.root.appendChild(v.gapsG);
  }

  // ---- Figure: the walk ------------------------------------------------------------
  const tr = trace(grid, state, { points: true });
  const P = tr.loops[0].points, k = P.length;
  const wv = new KolamView($("#f-walk"), { ...plain, showLines: false, dotR: 0.15, pad: 0.4, label: "Walking the line step by step" });
  wv.setModel(model);
  const d = pathD(P, "arc");
  svgEl("path", { d, fill: "none", stroke: FLOUR, "stroke-opacity": 0.16, "stroke-width": 0.13, "stroke-linecap": "round" }, wv.root);
  const prog = svgEl("path", { d, fill: "none", stroke: FLOUR, "stroke-width": 0.2, "stroke-linecap": "round", "stroke-linejoin": "round" }, wv.root);
  const ring = svgEl("circle", { r: 0.42, fill: "none", stroke: HI, "stroke-width": 0.08, opacity: 0 }, wv.root);
  const head = svgEl("circle", { r: 0.2, fill: HI }, wv.root);
  const turnAt = (i) => { const a0 = P[i % k], b = P[(i + 1) % k], c = P[(i + 2) % k]; return (b[0] - a0[0]) * (c[1] - b[1]) - (b[1] - a0[1]) * (c[0] - b[0]); };
  const pieceLen = Array.from({ length: k }, (_, i) => (Math.abs(turnAt(i)) < 1e-9 ? Math.SQRT2 : (Math.PI * Math.SQRT2) / 4));
  const cum = [0];
  pieceLen.forEach((l) => cum.push(cum.at(-1) + l));
  const total = prog.getTotalLength();
  const scale = total / cum[k];
  // What happens at each step: step j ends just past gap P[j].
  const labels = new Map(), seenTimes = new Map();
  const steps = [null];
  let sCount = 0, tR = 0, tL = 0, xIdx = 0, met = 0;
  for (let j = 1; j <= k; j++) {
    const i = j - 1, b = P[j % k], cr = turnAt(i);
    if (Math.abs(cr) < 1e-9) {
      sCount++;
      const key = b[0] + "," + b[1];
      if (!labels.has(key)) labels.set(key, labels.size + 1);
      const n = (seenTimes.get(key) || 0) + 1;
      seenTimes.set(key, n);
      if (n === 1) met++;
      steps.push({ b, kind: "x", label: labels.get(key), visit: n, s: sCount, r: tR, l: tL, wi: xIdx++, met });
    } else {
      cr > 0 ? tR++ : tL++;
      const a0 = P[i % k], c = P[(i + 2) % k];
      const dot = [(a0[0] + c[0]) / 2, (a0[1] + c[1]) / 2];
      const internal = grid.keyIndex.has(b[0] + "," + b[1]);
      steps.push({ b, kind: internal ? "m" : "b", dir: cr > 0 ? "right" : "left", dot, s: sCount, r: tR, l: tL, wi: xIdx, met });
    }
  }
  const gWord = a.gauss ? a.gauss.word : [];
  if (a.gauss) $("#w-word").innerHTML = gWord.map((v, i) => `<span data-i="${i}">${v}</span>`).join(" ");
  const range = $("#w-step");
  range.max = k;
  let pos = 0, playing = false, speed = 0.5, raf = 0, last = 0;
  function showWalk(p) {
    pos = Math.max(0, Math.min(k, p));
    const j = Math.floor(pos), frac = pos - j;
    const len = (cum[j] + (j < k ? pieceLen[j] * frac : 0)) * scale;
    prog.setAttribute("stroke-dasharray", `${len} ${total + 1}`);
    const pt = prog.getPointAtLength(Math.min(len, total - 0.001));
    head.setAttribute("cx", pt.x); head.setAttribute("cy", pt.y);
    range.value = j;
    $("#w-read").textContent = `step ${j} / ${k}`;
    const st = steps[j];
    if (!st) {
      ring.setAttribute("opacity", 0);
      $("#w-event").textContent = `Start. The walk will pass through all ${k} corner segments before it is back here.`;
    } else {
      ring.setAttribute("opacity", 1);
      ring.setAttribute("cx", st.b[0]); ring.setAttribute("cy", st.b[1]);
      const dotName = st.dot ? `(${(st.dot[0] + 1) / 2}, ${(st.dot[1] + 1) / 2})` : "";
      $("#w-event").innerHTML = st.kind === "x"
        ? `Step ${j}: straight through <b>crossing ${st.label}</b>, ${st.visit === 1 ? "first visit." : "second visit: the line has come back to cross itself."}`
        : `Step ${j}: turns ${st.dir} round dot ${dotName}, <b>${st.kind === "m" ? "sent back by a mirror" : "turned by the border"}</b>.`;
    }
    const cur = st || { s: 0, r: 0, l: 0, wi: 0, met: 0 };
    $("#w-tally").innerHTML = `<span>straight <b>${cur.s}</b></span><span>right turns <b>${cur.r}</b></span><span>left turns <b>${cur.l}</b></span><span>crossings met <b>${cur.met}</b> / ${a.c}</span>`;
    if (a.gauss) {
      const done = st ? (st.kind === "x" ? st.wi + 1 : st.wi) : 0;
      $$("#w-word span").forEach((s, i) => { s.className = i < done ? (st && st.kind === "x" && i === st.wi ? "now" : "done") : ""; });
      const now = $("#w-word .now");
      if (now) { const box = $("#w-word"); box.scrollTop = Math.max(0, now.offsetTop - box.offsetTop - box.clientHeight / 2); }
    }
  }
  function tick(t) {
    if (!playing) return;
    const dt = last ? (t - last) / 1000 : 0;
    last = t;
    let p = pos + dt * 3 * speed;
    if (p >= k) { p = k; showWalk(p); setPlay(false); return; }
    showWalk(p);
    raf = requestAnimationFrame(tick);
  }
  function setPlay(on) {
    playing = on;
    $("#w-play").textContent = on ? "Pause" : "Play";
    cancelAnimationFrame(raf);
    if (on) { if (pos >= k) pos = 0; last = 0; raf = requestAnimationFrame(tick); }
  }
  $("#w-play").addEventListener("click", () => setPlay(!playing));
  $("#w-prev").addEventListener("click", () => { setPlay(false); showWalk(Math.ceil(pos) - 1); });
  $("#w-next").addEventListener("click", () => { setPlay(false); showWalk(Math.floor(pos) + 1); });
  range.addEventListener("input", () => { setPlay(false); showWalk(+range.value); });
  $("#w-speed").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-s]");
    if (!b) return;
    speed = +b.dataset.s;
    for (const x of $$("#w-speed button")) x.classList.toggle("on", x === b);
  });
  showWalk(0);

  // ---- Figure: the plain grid ------------------------------------------------------
  if (!grid.shape) {
  const pv = new KolamView($("#f-plain"), { ...plain, rotate: false, stroke: 0.13, dotR: 0.14, pad: 0.4, label: "A grid with no mirrors, each loop in its own colour" });
  const pg = { w, h };
  function showPlain() {
    $("#p-w").textContent = pg.w; $("#p-h").textContent = pg.h;
    const g2 = createGrid(pg.w, pg.h);
    pv.setModel({ grid: g2, state: emptyState(g2), ...computeOrbits(g2, "none") });
    const gg = gcd(pg.w, pg.h), l = (pg.w * pg.h) / gg;
    $("#p-read").innerHTML = `${tex(`\\gcd(${pg.w},${pg.h}) = ${gg}`)}: <b>${pv.count} loop${pv.count > 1 ? "s" : ""}</b>, each ${tex(`4\\operatorname{lcm}(${pg.w},${pg.h}) = ${4 * l}`)} steps. ${gg === 1 ? "Already one line, with no mirrors at all." : `At least ${gg - 1} mirror${gg - 1 > 1 ? "s" : ""} needed to make one line.`}`;
  }
  const clamp = (v) => Math.max(1, Math.min(12, v));
  $("#p-wd").addEventListener("click", () => { pg.w = clamp(pg.w - 1); showPlain(); });
  $("#p-wu").addEventListener("click", () => { pg.w = clamp(pg.w + 1); showPlain(); });
  $("#p-hd").addEventListener("click", () => { pg.h = clamp(pg.h - 1); showPlain(); });
  $("#p-hu").addEventListener("click", () => { pg.h = clamp(pg.h + 1); showPlain(); });
  $("#p-reset").addEventListener("click", () => { pg.w = w; pg.h = h; showPlain(); });
  showPlain();
  }

  // ---- Figure: stitching -----------------------------------------------------------
  const sv = new KolamView($("#f-stitch"), { ...plain, stroke: 0.14, dotR: 0.15, pad: 0.4, label: "Loops merging as mirrors are added" });
  const maxL = Math.max(...a.walk.map((x) => x.loops));
  $("#s-bars").innerHTML = a.walk.map((x, i) => `<button style="height:${(x.loops / maxL) * 100}%" data-i="${i}" aria-label="Step ${i}: ${x.loops} loops"><span>${x.loops}</span></button>`).join("");
  const sr = $("#s-step");
  sr.max = a.walk.length - 1;
  function showStitch(i) {
    const st = a.walk[i];
    sv.setModel({ grid, state: st.state.slice(), ...computeOrbits(grid, src.sym) });
    sr.value = i;
    $$("#s-bars button").forEach((b, j) => b.classList.toggle("on", j <= i));
    $("#s-read").textContent = i === 0 ? `plain grid · ${st.loops} loop${st.loops > 1 ? "s" : ""}` : `step ${i} · +${st.size} mirror${st.size > 1 ? "s" : ""} · ${st.loops} loop${st.loops > 1 ? "s" : ""}`;
  }
  sr.addEventListener("input", () => showStitch(+sr.value));
  $("#s-bars").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) showStitch(+b.dataset.i); });
  showStitch(0);

  // ---- Figure: the curve -----------------------------------------------------------
  const cv = new KolamView($("#f-curve"), { ...plain, stroke: 0.14, dotR: 0.13, pad: 0.4, label: "The curve with its crossings or turns marked" });
  cv.setModel(model);
  const marks = svgEl("g", {}, cv.root);
  const crossAt = new Map();
  function showMarks(mode, only = 0) {
    marks.replaceChildren();
    for (const st of steps.slice(1)) {
      if (mode === "x" && st.kind === "x" && st.visit === 1 && (!only || st.label === only)) {
        crossAt.set(st.label, st.b);
        svgEl("circle", { cx: st.b[0], cy: st.b[1], r: only ? 0.42 : 0.24, fill: only ? "none" : HI, stroke: HI, "stroke-width": 0.1 }, marks);
      }
      if (mode === "t" && st.kind !== "x") {
        const [x, y] = [(st.b[0] + st.dot[0]) / 2, (st.b[1] + st.dot[1]) / 2];
        svgEl("circle", { cx: x, cy: y, r: 0.17, fill: st.dir === "right" ? HI : MINT }, marks);
      }
    }
    if (!only) $("#c-cap").innerHTML = mode === "x" ? `Gold: the ${a.c} crossings, each passed twice.`
      : mode === "t" ? `Gold: right turns (${tR}). Green: left turns (${tL}). Rotation index ${tex(`(${tR} - ${tL})/4 = ${(tR - tL) / 4}`)}.`
      : "The line on its own.";
    if (!only) for (const b of $$("#c-mode button")) b.classList.toggle("on", b.dataset.m === mode);
  }
  let mode = "x";
  $("#c-mode").addEventListener("click", (e) => { const b = e.target.closest("button[data-m]"); if (b) { mode = b.dataset.m; showMarks(mode); } });
  showMarks("x");
  if (a.gauss) {
    const where = new Map();
    gWord.forEach((v, i) => (where.get(v) || where.set(v, []).get(v)).push(i));
    $("#c-word").innerHTML = gWord.map((v) => `<span class="done" data-v="${v}" tabindex="0">${v}</span>`).join(" ");
    const hl = (v) => {
      $$("#c-word span").forEach((s) => (s.className = !v ? "done" : +s.dataset.v === v ? "now" : ""));
      if (!v) { showMarks(mode); return; }
      showMarks("x", v);
      const [p1, p2] = where.get(v);
      const between = p2 - p1 - 1;
      $("#c-cap").innerHTML = `Crossing ${v} (circled) is met at symbols ${p1 + 1} and ${p2 + 1}, with ${between} symbol${between === 1 ? "" : "s"} between: ${between % 2 === 0 ? "even, as Gauss requires." : "odd."}`;
    };
    $("#c-word").addEventListener("mouseover", (e) => { const s = e.target.closest("span"); if (s) hl(+s.dataset.v); });
    $("#c-word").addEventListener("focusin", (e) => { const s = e.target.closest("span"); if (s) hl(+s.dataset.v); });
    $("#c-word").addEventListener("mouseleave", () => hl(0));
  }

  // ---- Figure: symmetry ------------------------------------------------------------
  const symHost = $("#f-sym");
  for (const [key, name, op] of gridOps(grid)) {
    const st = transform(grid, state, op);
    const fixed = a.ops.find((o) => o.key === key).fixed;
    const fig = document.createElement("figure");
    if (fixed) fig.className = "fixed";
    fig.innerHTML = `<div class="fig"></div><figcaption>${tex(opTex(key))} · ${esc(name)}${fixed ? "<br>unchanged" : ""}</figcaption>`;
    symHost.append(fig);
    const v = new KolamView($(".fig", fig), { ...plain, stroke: 0.2, dotR: 0.18, pad: 0.4, label: `The kolam after: ${name}` });
    v.setModel({ grid, state: st, ...computeOrbits(grid, "none") });
  }

  // ---- Figure: fingerprint ---------------------------------------------------------
  const nv = new KolamView($("#f-name"), { ...plain, showGaps: true, stroke: 0.12, dotR: 0.14, pad: 0.4, label: "The kolam with the selected gap circled" });
  nv.setModel(model);
  nv.root.appendChild(nv.gapsG);
  nv.root.appendChild(nv.hint);
  nv.hint.setAttribute("stroke", HI);
  nv.hint.setAttribute("stroke-width", "0.12");
  const cell = (v, x, y, label) => v === null ? `<span class="none"></span>` : `<button class="${v ? "m1" : ""}" data-x="${x}" data-y="${y}" aria-label="${label}: ${v ? "mirror" : "crossing"}">${v}</button>`;
  $("#m-h").innerHTML = a.Hm.map((row, j) => row.map((v, i) => cell(v, 2 * i + 1, 2 * (j + 1), `Gap below dot row ${j + 1}, column ${i + 1}`)).join("")).join("");
  $("#m-v").innerHTML = a.Vm.map((row, j) => row.map((v, i) => cell(v, 2 * i + 2, 2 * j + 1, `Gap right of dot row ${j + 1}, column ${i + 1}`)).join("")).join("");
  const point = (e) => {
    const b = e.target.closest("button[data-x]");
    if (!b) return;
    nv.hint.setAttribute("cx", b.dataset.x); nv.hint.setAttribute("cy", b.dataset.y);
    nv.hint.setAttribute("opacity", "1");
  };
  for (const id of ["#m-h", "#m-v"]) {
    $(id).addEventListener("mouseover", point);
    $(id).addEventListener("focusin", point);
    $(id).addEventListener("mouseleave", () => nv.hint.setAttribute("opacity", "0"));
  }
}

kolamFromHash().then((src) => { if (src.radial) throw new Error(src.padi ? "this is a padi kolam, drawn in bands of lines, not one line round dots. Open it in the Studio." : "this is a hridaya kamalam, drawn on arms round a centre, not on a grid. Open it in the Studio."); return build(src); }).catch((e) => { $("#essay").innerHTML = `<p style="padding:40px 0">This kolam could not be read: ${esc(e.message)}</p>`; console.error(e); });
window.addEventListener("hashchange", () => location.reload());
