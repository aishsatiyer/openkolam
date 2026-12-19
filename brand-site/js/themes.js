// Pick a floor, a background and an edge; every page reads the choice from theme.js.
import { KolamView } from "./kolam-render.js";
import { loadLibrary, modelFor } from "./lib-data.js";
import { THEMES, PATTERNS, EDGES, MEDIA, THEME, PATTERN, EDGE, MEDIUM, applyTheme, setMedium, PALETTES, PALETTE, MINE, MINE_MAX, setPalette, paletteColours, layers, kolamFor, mountWordmark, LEVELS, getLevel, setLevel } from "./theme.js";

mountWordmark();
const $ = (s) => document.querySelector(s);
let theme = THEME, pattern = PATTERN, edge = EDGE;
const NONE = EDGES[0];
let paint;
addEventListener("resize", () => paint?.());

const choice = (label, note, pressed) => {
  const b = document.createElement("button");
  b.className = "choice";
  b.setAttribute("aria-pressed", String(pressed));
  b.innerHTML = `<span class="swatch"></span><b></b><small></small>`;
  b.querySelector("b").textContent = label;
  if (note) b.querySelector("small").textContent = note;
  return b;
};
const press = (host, btn) => { for (const b of host.querySelectorAll(".choice")) b.setAttribute("aria-pressed", String(b === btn)); };
const save = () => applyTheme(theme, pattern, edge, { save: true });

async function build() {
  const list = await loadLibrary();
  const model = modelFor(list.find((k) => k.id === 47) || list[0]);

  // Floors: the same kolam on each floor, with the chosen background and edge.
  const floors = $("#floors"), floorSw = [];
  for (const t of THEMES) {
    const b = choice(t.name, t.note, t === theme);
    const sw = b.querySelector(".swatch");
    floors.append(b);
    floorSw.push([t, sw]);
    new KolamView(sw, { ...kolamFor(t), ornament: false, texture: false, stroke: 0.2, dotR: 0.18, pad: 1.6, label: `A kolam on the ${t.name} floor` }).setModel(model);
    b.addEventListener("click", () => { theme = t; press(floors, b); save(); paint(); drawMedia(); drawPals(); });
  }

  // Media: the same kolam drawn in each, on the chosen floor.
  const media = $("#media"), medViews = [];
  for (const m of MEDIA) {
    const b = choice(m.name, m.note, m === MEDIUM);
    media.append(b);
    medViews.push([m, b.querySelector(".swatch")]);
    b.addEventListener("click", () => { setMedium(m); press(media, b); });
  }
  const drawMedia = () => { for (const [m, sw] of medViews) { sw.replaceChildren(); sw.style.background = theme.bg; new KolamView(sw, { ...kolamFor(theme), medium: m.id, ornament: false, stroke: 0.2, dotR: 0.17, pad: 1.4, label: `A kolam in ${m.name}` }).setModel(model); } };
  drawMedia();

  // Rangoli colours: the same kolam filled with each set, and a maker for your own.
  const pals = $("#palettes"), palViews = [];
  const drawPal = (p, sw) => { sw.replaceChildren(); sw.style.background = theme.bg; new KolamView(sw, { ...kolamFor(theme), medium: "rangoli", palette: paletteColours(p.id), ornament: false, stroke: 0.2, dotR: 0.17, pad: 1.4, label: `A rangoli in ${p.name}` }).setModel(model); };
  for (const p of PALETTES) {
    const b = choice(p.name, p.note || "", p.id === PALETTE);
    pals.append(b);
    palViews.push([p, b.querySelector(".swatch"), b]);
    b.addEventListener("click", () => { setPalette(p.id); press(pals, b); drawMedia(); });
  }
  const drawPals = () => { for (const [p, sw] of palViews) drawPal(p, sw); };
  drawPals();
  const ownCard = palViews.find(([p]) => p.id === "mine");
  // Changing your own colours puts them in use.
  let colours = MINE.slice(), queued = 0;
  const useMine = () => {
    setPalette("mine", colours);
    press(pals, ownCard[2]);
    cancelAnimationFrame(queued);
    queued = requestAnimationFrame(() => { drawPal(ownCard[0], ownCard[1]); drawMedia(); });
  };
  const mine = $("#mine");
  const where = (i, n) => (i === 0 ? "middle" : i === n - 1 ? "edge" : "");
  const drawMine = () => {
    mine.replaceChildren();
    colours.forEach((c, i) => {
      const d = document.createElement("span");
      d.className = "dab";
      d.innerHTML = `<input type="color" value="${c}" aria-label="Colour ${i + 1} of ${colours.length}${where(i, colours.length) ? ", " + where(i, colours.length) : ""}"><span>${where(i, colours.length) || i + 1}</span>`;
      const inp = d.querySelector("input");
      inp.addEventListener("input", () => { colours[i] = inp.value; useMine(); });
      if (colours.length > 2) {
        const out = document.createElement("button");
        out.textContent = "Take out";
        out.setAttribute("aria-label", `Take out colour ${i + 1}`);
        out.addEventListener("click", () => { colours.splice(i, 1); drawMine(); useMine(); });
        d.append(out);
      }
      mine.append(d);
    });
    if (colours.length < MINE_MAX) {
      const add = document.createElement("button");
      add.className = "addc";
      add.textContent = "Add a colour";
      add.addEventListener("click", () => {
        // A new colour after the last: a lighter turn of it, to start from.
        const last = colours.at(-1), n = parseInt(last.slice(1), 16), mix = (v) => Math.round(v + (255 - v) * 0.35);
        colours.push("#" + [n >> 16, (n >> 8) & 255, n & 255].map((v) => mix(v).toString(16).padStart(2, "0")).join(""));
        drawMine();
        useMine();
        mine.querySelectorAll("input").item(colours.length - 1)?.focus();
      });
      mine.append(add);
    }
  };
  drawMine();

  // Backgrounds on their own, on the chosen floor.
  // Backgrounds, grouped by what they come from.
  const GROUPS = [
    ["Plain and kolam", ["plain", "pulli", "powder", "lattice", "kolam"]],
    ["Walls and floors", ["grain", "chaanam", "plaster", "stucco", "araish", "thappi", "kaavi", "lippan", "granite", "terracotta", "jaisalmer", "kota", "athangudi", "jaali", "ekra"]],
    ["Woven", ["khadi", "korai", "olai", "kodu", "venkatagiri", "chinnalampattu", "palum", "koorai", "kandangi", "kalyanam", "narayanpet", "mayilkann", "ikat"]],
    ["Printed and stitched", ["sungudi", "sungudikattam", "sungudijaal", "butta", "gopurambutta", "toda", "kasuti"]],
  ];
  const pats = $("#patterns"), patSw = [], patBtns = [];
  const grouped = new Set(GROUPS.flatMap((g) => g[1]));
  const rest = PATTERNS.filter((p) => !grouped.has(p.id)).map((p) => p.id);
  if (rest.length) GROUPS.push(["More", rest]);
  for (const [title, ids] of GROUPS) {
    const h = document.createElement("h3");
    h.textContent = title;
    const grid = document.createElement("div");
    grid.className = "grid";
    pats.append(h, grid);
    for (const id of ids) {
    const p = PATTERNS.find((x) => x.id === id);
    if (!p) continue;
    const b = choice(p.name, p.note || "", p === pattern);
    b.classList.add("pat");
    grid.append(b);
    patBtns.push(b);
    patSw.push([p, b.querySelector(".swatch")]);
    b.addEventListener("click", () => { pattern = p; press(pats, b); save(); paint(); });
    }
  }

  // Edges, shown round the chosen background.
  const edges = $("#edges"), edgeSw = [];
  for (const e of EDGES) {
    const b = choice(e.name, e.note || "", e === edge);
    b.classList.add("pat");
    edges.append(b);
    edgeSw.push([e, b.querySelector(".swatch")]);
    b.addEventListener("click", () => { edge = e; press(edges, b); save(); paint(); });
  }

  const box = (sw) => ({ w: sw.clientWidth || 150, h: sw.clientHeight || 90 });
  paint = function () {
    for (const [t, sw] of floorSw) sw.style.background = `${layers(t, pattern, edge, box(sw))}, ${t.bg}`;
    for (const [p, sw] of patSw) sw.style.background = `${layers(theme, p, NONE, box(sw))}, ${theme.bg}`;
    for (const [e, sw] of edgeSw) sw.style.background = `${layers(theme, pattern, e, box(sw))}, ${theme.bg}`;
  }
  paint();

  // Surprise me: a different floor and background each press; an edge about half the time.
  const other = (n, cur) => { let i; do i = Math.floor(Math.random() * n); while (n > 1 && i === cur); return i; };
  $("#shuffle").addEventListener("click", () => {
    floors.children[other(THEMES.length, THEMES.indexOf(theme))].click();
    patBtns[other(patBtns.length, patBtns.findIndex((b) => b.getAttribute("aria-pressed") === "true"))].click();
    edges.children[Math.random() < 0.5 ? 0 : 1 + Math.floor(Math.random() * (EDGES.length - 1))].click();
  });
}

build().catch((e) => { $("#floors").textContent = "Themes could not load: " + e.message; console.error(e); });

// Kolams drawn before: the studio's one question, to change later.
{
  const host = document.querySelector("#levels");
  for (const [id, name] of LEVELS) {
    const b = document.createElement("button");
    b.className = "pill";
    b.textContent = name;
    b.setAttribute("aria-pressed", String(getLevel() === id));
    b.addEventListener("click", () => { setLevel(id); for (const x of host.children) x.setAttribute("aria-pressed", String(x === b)); });
    host.append(b);
  }
}
