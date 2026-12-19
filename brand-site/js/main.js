import { generate, symKind } from "./kolam-engine.js";
import { fromMotif, MOTIFS } from "./kolam-motifs.js";
import { KolamView } from "./kolam-render.js";
import { loadLibrary, modelFor, pad3 } from "./lib-data.js";
import { lessonOf } from "./lessons.js";
import { isRadial } from "./kolam-radial.js";
import { isPadi } from "./kolam-padi.js";
import { measure, levelDots, duration } from "./difficulty.js";
import { KOLAM, MEDIA, MEDIUM, PALETTES, PALETTE, setPalette, paletteColours, setMedium, mountWordmark, setKolamLinks, getLevel, setLevel, SMALL, thin } from "./theme.js";

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const randomSeed = () => 1 + Math.floor(Math.random() * 99999);

mountWordmark();

// figure: the outline grid while a figure kolam (a fish, a lamp) is showing. A figure has one
// size, so the dot buttons hide, and a symmetry button fills the same outline again.
// dots: the dots of a library kolam on screen, kept when its symmetry changes, so Turning on a
// two-dot kolam gives another two-dot kolam, not a new 7 by 7. A size button lets them go.
const state = { n: 7, sym: "c4", seed: randomSeed(), figure: null, dots: null, radial: false, lib: null };
const status = $("#status");
const view = new KolamView($("#kolam"), {
  ...KOLAM,
  ornament: false,
  interactive: true,
  stroke: 0.2 * thin(),
  dotR: 0.19 * (0.4 + 0.6 * thin()),
  pad: 2.2,
  label: "Kolam. Tap between two dots to change the line there.",
  onChange: (v) => {
    // A library kolam not yet changed keeps its number in every link (Learn it, Its maths, Print).
    // A library kolam drawn in several lines on purpose, or a hridaya kamalam: its own level and
    // time, and "lines", not "loops" (which means a kolam not finished yet).
    const lib = state.lib && Array.from(v.model.state).join("") === state.lib.bits ? state.lib.k : null;
    if (lib && (v.model.loops || v.count > 1)) {
      setKolamLinks("#k-" + lib.id);
      status.textContent = v.model.grid.padi ? "Padi kolam" : v.count === 1 ? "One line" : `${v.count} lines`;
      status.classList.remove("split");
      $("#level").innerHTML = `${levelDots(lib.lv)}<span class="time">${duration(lib.t)}</span>`;
      return;
    }
    const bits = Array.from(v.model.state).join("");
    const hash = lib ? "#k-" + lib.id : `#s-${v.model.grid.w}-${v.model.grid.h}-${v.model.symmetry || state.sym}-${BigInt("0b1" + bits).toString(16)}${v.model.grid.shape ? "-" + v.model.grid.shape : ""}`;
    setKolamLinks(hash);
    status.textContent = v.count === 1 ? "One line" : `${v.count} loops`;
    status.classList.toggle("split", v.count !== 1);
    // Level and time only mean something for a finished kolam: one line.
    const m = v.count === 1 ? measure(v.model.grid, v.model.state) : null;
    $("#level").innerHTML = m ? `${levelDots(m.lv)}<span class="time">${duration(m.sec)}</span>` : "";
  },
});

// Turning a tablet or resizing a window past phone width redraws at the right weight.
SMALL.addEventListener("change", () => {
  view.opts.stroke = 0.2 * thin();
  view.opts.dotR = 0.19 * (0.4 + 0.6 * thin());
  if (view.model) view.draw();
});

// Which symmetries an outline allows as one line, found once by trying each. A fish takes a mirror; an
// elephant, facing one way, takes none.
const allows = new WeakMap();
const allowed = (grid) => {
  if (!allows.has(grid)) allows.set(grid, new Set(["c4", "d2", "c2"].filter((sym) => { const r = generate({ grid, symmetry: sym, seed: 1, attempts: 8 }); return r.symmetry === sym && r.count === 1; })));
  return allows.get(grid);
};
const show = (el, on) => { el.style.display = on ? "" : "none"; };
function sync() {
  // A hridaya kamalam has no gaps: no size, no symmetry, no variations, nothing for Learn or Maths.
  const rad = !!state.radial, fig = state.figure, kept = fig || state.dots, ok = kept && allowed(kept);
  show($("#size"), !fig && !rad); show($("#size").nextElementSibling, !fig && !rad);
  for (const b of $$("#sym button")) show(b, !kept || ok.has(b.dataset.s));
  show($("#sym"), !rad && (!kept || ok.size > 0)); show($("#sym").nextElementSibling, !rad && (!kept || ok.size > 0));
  for (const a of $$("#vars-btn, [data-nav=learn], [data-nav=maths]")) show(a, !rad);
  if (rad && !varsBox.hidden) toggleVariations(false);
  for (const b of $$("#size button")) b.classList.toggle("on", +b.dataset.n === state.n);
  for (const b of $$("#sym button")) b.classList.toggle("on", b.dataset.s === state.sym);
}
function draw(seed = randomSeed()) {
  state.seed = seed;
  const grid = state.figure || state.dots;
  const m = grid ? generate({ grid, seed, symmetry: state.sym, attempts: 30 }) : generate({ w: state.n, seed, symmetry: state.sym });
  if (grid) state.sym = symKind(m.symmetry);
  view.setModel(m);
  view.play();
  $("#label").textContent = "";
  sync();
  if (location.hash) history.replaceState(null, "", location.pathname);
  refreshVariations();
}
// ---- Variations: the same dots, filled other ways --------------------------------------
// Each is one line on exactly these dots, made a different way: another symmetry, or drawn
// from a pattern. Its label says what changed, so trying them shows what each choice does.
const SYM_WORD = { c4: "Turning", d4: "Turning, mirrored", d2: "Mirror", c2: "Half-turn", none: "Free" };
const VAR_WAYS = [
  ...["c4", "d2", "c2", "none"].map((s) => ({ sym: s })),
  ...["bands-square", "bands-round", "chains", "weave", "spokes", "chains-diagonal"].map((m) => ({ motif: m })),
];
const varsBox = $("#vars"), varsBtn = $("#vars-btn");
let varsRun = 0;
const bitsOf = (st) => Array.from(st).join("");
async function fillVariations() {
  const run = ++varsRun, base = view.model, grid = base.grid;
  for (const t of varsBox.querySelectorAll(".art")) t._view?.stop();
  varsBox.replaceChildren();
  const seen = new Set([bitsOf(base.state)]);
  const pick = (m, label) => {
    const b = document.createElement("button");
    b.innerHTML = `<span class="art"></span><span>${label}</span>`;
    b.setAttribute("aria-label", `${label}: show this kolam`);
    varsBox.append(b);
    const mini = new KolamView(b.firstChild, { ...KOLAM, ornament: false, texture: false, stroke: 0.16, dotR: 0.17, pad: 0.7, label });
    mini.setModel(m);
    b.firstChild._view = mini;
    b.addEventListener("click", () => {
      for (const x of varsBox.children) x.removeAttribute("aria-current");
      b.setAttribute("aria-current", "true");
      state.sym = symKind(m.symmetry);
      view.setModel({ grid, state: m.state.slice(), symmetry: m.symmetry });
      view.play();
      $("#label").textContent = label;
      sync();
      if (location.hash) history.replaceState(null, "", location.pathname);
    });
  };
  for (const way of VAR_WAYS) {
    // One at a time, so the page stays responsive on big grids.
    await new Promise((r) => setTimeout(r, 0));
    if (run !== varsRun) return;
    const seed = 1 + Math.floor(Math.random() * 99999);
    let m, label;
    if (way.motif) {
      const r = fromMotif(grid, { motif: way.motif, k: 2, symmetry: "c4", seed });
      if (r.count !== 1) continue;
      m = { grid, state: r.state, symmetry: r.symmetry };
      label = MOTIFS[way.motif].name;
    } else {
      m = generate({ grid, symmetry: way.sym, seed });
      if (m.symmetry !== way.sym || countOf(m) !== 1) continue; // the dots do not allow it
      label = SYM_WORD[way.sym];
    }
    const key = bitsOf(m.state);
    if (seen.has(key)) continue;
    seen.add(key);
    pick(m, label);
  }
  if (run === varsRun && !varsBox.children.length) varsBox.innerHTML = `<p style="margin:0;color:var(--soft);font-size:14px">These dots have no other one-line kolam.</p>`;
}
const countOf = (m) => m.count ?? 1;
function toggleVariations(open = varsBox.hidden) {
  varsBox.hidden = !open;
  varsBtn.setAttribute("aria-expanded", String(open));
  if (open) fillVariations(); else varsRun++;
}
varsBtn.addEventListener("click", () => toggleVariations());
// A new kolam (not one picked from the row) brings a new row.
const refreshVariations = () => { if (!varsBox.hidden) fillVariations(); };

function toggleDecor() {
  view.opts.ornament = !view.opts.ornament;
  $("#decor").setAttribute("aria-pressed", String(view.opts.ornament));
  view.draw();
}

// A beginner's "New kolam" picks from the small ones in the library, not from a random big grid.
let easy = null;
function showLib(k, list) {
  const model = modelFor(k);
  state.lib = { k, bits: Array.from(model.state).join("") };
  state.radial = isRadial(k.shape) || isPadi(k.shape);
  const fig = /^figure-/.test(k.shape || "");
  Object.assign(state, { n: k.n, sym: symKind(k.sym), figure: fig ? model.grid : null, dots: fig || state.radial ? null : model.grid });
  view.setModel(model);
  view.play();
  const teach = easy || k.easy || lessonOf(k.id) || k.lv <= 2;
  $("#label").innerHTML = teach && !state.radial ? `Nº ${pad3(k.id)} · <a href="learn.html#k-${k.id}">Learn to draw it</a>` : `Nº ${pad3(k.id)}`;
  sync();
  if (location.hash) history.replaceState(null, "", location.pathname);
  refreshVariations();
}
function newKolam() {
  state.figure = null; state.dots = null; state.radial = false; state.lib = null;
  if (!easy) return draw();
  const next = easy.filter((k) => k.id !== view.model?.libId);
  const k = next[Math.floor(Math.random() * next.length)];
  showLib(k);
  view.model.libId = k.id;
}
function start(level, list) {
  if (level === "new") {
    easy = list.filter((k) => k.easy || (k.shape === "diamond" && k.n <= 5 && k.sym !== "none"));
    const k = list.find((x) => x.easy && x.w === 2 && x.h === 1);
    showLib(k);
    view.model.libId = k.id;
  } else if (level === "some") {
    const k = list.find((x) => x.shape === "diamond" && x.n === 5 && x.sym === "c4");
    showLib(k);
  } else if (level === "many") {
    state.n = 9;
    draw();
  } else draw();
}

$("#new").addEventListener("click", newKolam);
$("#replay").addEventListener("click", () => view.play());
$("#decor").addEventListener("click", toggleDecor);
// Style: what the kolam is drawn in. The same choice as on the Themes page, kept on this device.
const styleBtn = $("#style"), styleMenu = $("#styles");
const showStyle = () => { styleBtn.textContent = (MEDIA.find((m) => m.id === view.opts.medium) || MEDIA[0]).name; };
for (const m of MEDIA) {
  const b = document.createElement("button");
  b.setAttribute("role", "menuitemradio");
  b.dataset.m = m.id;
  b.textContent = m.name;
  styleMenu.append(b);
}
// While the kolam is in Rangoli, its colours are chosen here too; your own are made in Themes.
const palHead = document.createElement("p");
palHead.className = "menuhead";
palHead.textContent = "Rangoli colours";
styleMenu.append(palHead);
for (const p of PALETTES.filter((x) => x.id !== "mine" || PALETTE === "mine")) {
  const b = document.createElement("button");
  b.setAttribute("role", "menuitemradio");
  b.dataset.pal = p.id;
  b.textContent = p.name;
  styleMenu.append(b);
}
// Colouring by hand, space by space, is done in the playground.
const makeOwn = document.createElement("a");
makeOwn.href = "playground.html";
makeOwn.dataset.nav = "play";
makeOwn.textContent = "Colour it yourself";
styleMenu.append(makeOwn);
let palNow = PALETTE;
const syncStyle = () => {
  const rangoli = view.opts.medium === "rangoli";
  for (const b of styleMenu.querySelectorAll("[data-m]")) b.setAttribute("aria-checked", String(b.dataset.m === view.opts.medium));
  for (const b of styleMenu.querySelectorAll("[data-pal]")) { b.hidden = !rangoli; b.setAttribute("aria-checked", String(b.dataset.pal === palNow)); }
  palHead.hidden = makeOwn.hidden = !rangoli;
  showStyle();
};
const closeStyles = () => { styleMenu.hidden = true; styleBtn.setAttribute("aria-expanded", "false"); };
styleBtn.addEventListener("click", (e) => { e.stopPropagation(); styleMenu.hidden = !styleMenu.hidden; styleBtn.setAttribute("aria-expanded", String(!styleMenu.hidden)); });
styleMenu.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.pal) {
    palNow = b.dataset.pal;
    setPalette(palNow);
    view.opts.palette = paletteColours(palNow);
    syncStyle();
    return view.draw();
  }
  const m = MEDIA.find((x) => x.id === b.dataset.m);
  view.opts.medium = m.id;
  setMedium(m);
  syncStyle();
  closeStyles();
  view.draw();
});
addEventListener("click", (e) => { if (!e.target.closest(".stylepick")) closeStyles(); });
addEventListener("keydown", (e) => { if (e.key === "Escape") closeStyles(); });
view.opts.medium = MEDIUM.id;
syncStyle();
$("#size").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-n]");
  if (b) { easy = null; state.dots = null; state.figure = null; state.n = +b.dataset.n; draw(state.seed); }
});
$("#sym").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-s]");
  if (b) { state.sym = b.dataset.s; draw(state.seed); }
});
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === "n") newKolam();
  else if (k === "r") view.play();
  else if (k === "d") toggleDecor();
});

// Opened from the library: index.html#k-41
const fromLib = +(location.hash.match(/^#k-(\d+)$/) || [])[1];
const level = getLevel();
if (fromLib) {
  loadLibrary()
    .then((list) => {
      const k = list.find((x) => x.id === fromLib);
      if (!k) return draw();
      if (level === "new") easy = list.filter((x) => x.easy || (x.shape === "diamond" && x.n <= 5 && x.sym !== "none"));
      showLib(k);
    })
    .catch(() => draw());
} else if (level) {
  loadLibrary().then((list) => start(level, list)).catch(() => draw());
} else {
  // First visit: one question, asked once. The kolam behind it is the usual one.
  draw();
  const ask = $("#ask");
  // Escape or a click outside counts as Skip.
  ask.addEventListener("close", () => {
    const l = ask.returnValue || "skip";
    setLevel(l);
    if (l !== "skip") loadLibrary().then((list) => start(l, list)).catch(() => {});
  });
  ask.addEventListener("click", (e) => {
    const r = ask.getBoundingClientRect();
    if (e.target === ask && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) ask.close("skip");
  });
  ask.showModal();
  ask.querySelector(".answers button").focus();
}
