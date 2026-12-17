import { generate, symKind } from "./kolam-engine.js";
import { fromMotif, MOTIFS } from "./kolam-motifs.js";
import { KolamView } from "./kolam-render.js";
import { loadLibrary, modelFor, pad3 } from "./lib-data.js";
import { measure, levelDots, duration } from "./difficulty.js";
import { KOLAM, MEDIA, MEDIUM, setMedium, mountWordmark, setKolamLinks, getLevel, setLevel, SMALL, thin } from "./theme.js";

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const randomSeed = () => 1 + Math.floor(Math.random() * 99999);

mountWordmark();

const state = { n: 7, sym: "c4", seed: randomSeed() };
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
    const bits = Array.from(v.model.state).join("");
    const hash = `#s-${v.model.grid.w}-${v.model.grid.h}-${v.model.symmetry || state.sym}-${BigInt("0b1" + bits).toString(16)}${v.model.grid.shape ? "-" + v.model.grid.shape : ""}`;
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

function sync() {
  for (const b of $$("#size button")) b.classList.toggle("on", +b.dataset.n === state.n);
  for (const b of $$("#sym button")) b.classList.toggle("on", b.dataset.s === state.sym);
}
function draw(seed = randomSeed()) {
  state.seed = seed;
  view.setModel(generate({ w: state.n, seed, symmetry: state.sym }));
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
  Object.assign(state, { n: k.n, sym: symKind(k.sym) });
  view.setModel(modelFor(k));
  view.play();
  $("#label").innerHTML = easy ? `Nº ${pad3(k.id)} · <a href="learn.html#k-${k.id}">Learn to draw it</a>` : `Nº ${pad3(k.id)}`;
  sync();
  if (location.hash) history.replaceState(null, "", location.pathname);
  refreshVariations();
}
function newKolam() {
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
const syncStyle = () => { for (const b of styleMenu.children) b.setAttribute("aria-checked", String(b.dataset.m === view.opts.medium)); showStyle(); };
const closeStyles = () => { styleMenu.hidden = true; styleBtn.setAttribute("aria-expanded", "false"); };
styleBtn.addEventListener("click", (e) => { e.stopPropagation(); styleMenu.hidden = !styleMenu.hidden; styleBtn.setAttribute("aria-expanded", String(!styleMenu.hidden)); });
styleMenu.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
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
  if (b) { easy = null; state.n = +b.dataset.n; draw(state.seed); }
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
