// Use a kolam: print it as a practice sheet (dots, then the answer), or copy it for a website.
import { createGrid, computeOrbits } from "./kolam-engine.js";
import { KolamView } from "./kolam-render.js";
import { loadLibrary, modelFor, kolamFromHash, pad3 } from "./lib-data.js";
import { THEMES, MEDIA, THEME, MEDIUM, kolamFor, mountWordmark } from "./theme.js";

mountWordmark();
const $ = (s) => document.querySelector(s);
const NS = "http://www.w3.org/2000/svg";
const S = { kolam: null, list: [], paper: "a4", copies: 1, theme: THEME, medium: MEDIUM.id };

// ---- Print ------------------------------------------------------------------------
// Dark ink on white paper, no texture: it has to copy cleanly on any printer.
const INK = "#1f1a17";

const STEPS = 6;
const SAY = {
  dots: "Draw one line round the dots. It never touches a dot, and it ends where it began.",
  steps: `The same line in ${STEPS} steps. Start at the open ring and follow the pen.`,
  answer: "The answer: one line, round every dot.",
};
// A padi kolam is bands of lines, not one line round the dots: its own words.
const SAY_PADI = {
  dots: "Mark these dots first. Draw the square in bands of lines that cross at the corners, then open the bands into petals.",
  steps: `The same kolam in ${STEPS} steps: each line a little further every time.`,
  answer: "The answer: bands of lines in a square, crossing at the corners, opening into petals.",
};
const KINDS = ["dots", "steps", "answer"];

function sheet(kind) {
  const s = document.createElement("article");
  s.className = "sheet" + (S.paper === "letter" ? " letter" : "");
  const n = kind === "dots" ? S.copies : kind === "steps" ? STEPS : 1;
  s.innerHTML = `<div class="top"><span>OpenKolam · ${S.kolam.title.replace("Kolam ", "")}</span><span>${KINDS.indexOf(kind) + 1} of 3</span></div>
    <p class="say">${(S.kolam.model.grid.padi ? SAY_PADI : SAY)[kind]}</p>
    <div class="k${n === 4 ? " four" : n === STEPS ? " steps" : ""}">${"<div></div>".repeat(n)}</div>`;
  [...s.querySelectorAll(".k > div")].forEach((host, i) => {
    const v = new KolamView(host, { line: INK, dot: INK, gap: INK, colorLoops: false, kaavi: false, texture: false, ornament: false, medium: "marker", sparkle: false, showLines: kind !== "dots", stroke: kind === "steps" ? 0.2 : 0.16, dotR: kind === "dots" ? 0.15 : 0.13, pad: 0.6, label: kind === "dots" ? "Dots to draw on" : kind === "steps" ? `Step ${i + 1} of ${STEPS}` : "The answer" });
    // A padi kolam keeps its guide dots hidden on screen; the practice sheet needs them.
    const m = S.kolam.model;
    v.setModel(m.grid.padi ? { ...m, grid: { ...m.grid, hideDots: false } } : m);
    if (kind === "steps") { host.dataset.step = i + 1; host._view = v; }
  });
  return s;
}

/** Steps: show the first part of the line in each panel, with where it starts and where the pen is. */
function cutSteps(page) {
  for (const host of page.querySelectorAll("[data-step]")) {
    const svg = host._view.svg, frac = +host.dataset.step / STEPS;
    const paths = [...svg.querySelectorAll(".lines path")];
    if (!paths.length) continue;
    const main = paths.reduce((a, b) => (b.getTotalLength() > a.getTotalLength() ? b : a));
    const len = main.getTotalLength();
    for (const p of paths) { p.style.strokeDasharray = `${p.getTotalLength() * frac} ${1e6}`; p.style.strokeDashoffset = "0"; }
    if (frac === 1) continue;
    const g = main.parentNode;
    const mark = (pt, open) => {
      const c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      Object.entries({ cx: pt.x, cy: pt.y, r: open ? 0.34 : 0.24, fill: open ? "none" : INK, stroke: INK, "stroke-width": open ? 0.09 : 0 }).forEach(([k, v]) => c.setAttribute(k, v));
      g.append(c);
    };
    mark(main.getPointAtLength(0), true);
    mark(main.getPointAtLength(len * frac), false);
  }
}
function drawSheets() {
  const pages = KINDS.map(sheet);
  $("#sheets").replaceChildren(...pages);
  cutSteps(pages[1]);
  // The page size the printer gets.
  let st = $("#page-size");
  if (!st) { st = document.createElement("style"); st.id = "page-size"; document.head.append(st); }
  st.textContent = `@page{size:${S.paper === "letter" ? "letter" : "A4"} portrait;margin:14mm}`;
}
for (const [id, key, num] of [["#paper", "paper", false], ["#copies", "copies", true]]) {
  $(id).addEventListener("click", (e) => {
    const b = e.target.closest("button[data-v]");
    if (!b) return;
    S[key] = num ? +b.dataset.v : b.dataset.v;
    for (const x of $(id).children) x.classList.toggle("on", x === b);
    drawSheets();
  });
}
$("#go").addEventListener("click", () => print());

// ---- Code -------------------------------------------------------------------------
/** The kolam drawn once off screen, plain, with only the definitions it uses. */
function plainSVG() {
  const box = document.createElement("div");
  box.style.cssText = "position:absolute;left:-9999px;top:0;width:400px;height:400px";
  document.body.append(box);
  const v = new KolamView(box, { ...kolamFor(S.theme), medium: S.medium, ornament: false, texture: false, stroke: 0.2, dotR: 0.17, pad: 0.9, label: "Kolam" });
  v.setModel(S.kolam.model);
  const k = v.svg.cloneNode(true);
  box.remove();
  for (const g of k.querySelectorAll("[opacity='0']")) if (!g.matches(".tip,.hint")) g.removeAttribute("opacity");
  for (const g of k.querySelectorAll("[style]")) g.removeAttribute("style");
  for (const g of k.querySelectorAll(".tip,.hint")) g.remove();
  for (const a of ["class", "role", "aria-label"]) k.removeAttribute(a);
  const used = new Set([...k.querySelectorAll("*")].flatMap((n) => [...n.attributes].flatMap((a) => [...a.value.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]))));
  for (const d of k.querySelectorAll("defs > [id]")) if (!used.has(d.id)) d.remove();
  for (const d of k.querySelectorAll("defs")) if (!d.children.length) d.remove();
  for (const g of [...k.querySelectorAll("g")].reverse()) if (!g.children.length) g.remove();
  for (const n of k.querySelectorAll("*")) for (const a of [...n.attributes]) if (/^[-\d.\s,MLACQZmlacqz]+$/.test(a.value) && /\d\.\d{3,}/.test(a.value)) n.setAttribute(a.name, a.value.replace(/(\d+\.\d{2})\d+/g, "$1"));
  for (const n of [k, ...k.querySelectorAll("[class]")]) n.removeAttribute("class");
  return k;
}
function snippets() {
  const k = plainSVG();
  const body = k.innerHTML, vb = k.getAttribute("viewBox");
  const tile = `<svg xmlns="${NS}" width="160" height="160" viewBox="0 0 160 160"><rect width="160" height="160" fill="${S.theme.bg}"/><svg x="30" y="30" width="100" height="100" viewBox="${vb}">${body}</svg></svg>`;
  $("#css").textContent = `.kolam-floor {\n  background: ${S.theme.bg} url("data:image/svg+xml,${encodeURIComponent(tile.replace(/\s+/g, " "))}") 0 0 / 160px 160px;\n}`;
  $("#inline").textContent = `<svg xmlns="${NS}" viewBox="${vb}" role="img" aria-label="${S.kolam.title}">${body}</svg>`;
}
const fill = (sel, items, cur) => { for (const x of items) sel.add(new Option(x.name, x.id, false, x.id === cur)); };
fill($("#floor"), THEMES, S.theme.id);
fill($("#medium"), MEDIA, S.medium);
$("#floor").addEventListener("change", (e) => { S.theme = THEMES.find((t) => t.id === e.target.value); snippets(); });
$("#medium").addEventListener("change", (e) => { S.medium = e.target.value; snippets(); });
for (const b of document.querySelectorAll("[data-copy]")) {
  b.addEventListener("click", async () => {
    await navigator.clipboard.writeText($("#" + b.dataset.copy).textContent);
    b.textContent = "Copied";
    setTimeout(() => (b.textContent = "Copy"), 1600);
  });
}

// ---- Which kolam ------------------------------------------------------------------
function show() {
  $("#which").textContent = S.kolam.title.replace("Kolam ", "");
  drawSheets();
  snippets();
}
function useLib(k) {
  S.kolam = { model: modelFor(k), title: `Kolam Nº ${pad3(k.id)}`, id: k.id };
  history.replaceState(null, "", `#k-${k.id}`);
  show();
}
const step = (d) => { const i = S.list.findIndex((k) => k.id === S.kolam.id); useLib(S.list[(i + d + S.list.length) % S.list.length]); };
$("#prev").addEventListener("click", () => step(-1));
$("#next").addEventListener("click", () => step(1));
$("#rand").addEventListener("click", () => useLib(S.list[Math.floor(Math.random() * S.list.length)]));

// Start from the kolam in the link (from the studio or the library), else Nº 001.
Promise.all([loadLibrary(), kolamFromHash()]).then(([list, src]) => {
  S.list = [...list].sort((a, b) => a.id - b.id);
  const k = src.id && list.find((x) => x.id === src.id);
  if (k) return useLib(k);
  const grid = createGrid(src.w, src.h, { shape: src.shape });
  const state = Uint8Array.from(BigInt("0x" + src.hex).toString(2).slice(1), (c) => +c);
  S.kolam = { model: { grid, state, ...computeOrbits(grid, src.sym) }, title: src.title, id: +(src.hash.match(/^#k-(\d+)$/) || [])[1] || 0 };
  show();
});
