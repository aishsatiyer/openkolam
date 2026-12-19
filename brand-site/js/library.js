import { KolamView } from "./kolam-render.js";
import { symKind, FIGURES } from "./kolam-engine.js";
import { loadLibrary, modelFor, pad3, rowsName, outlineName } from "./lib-data.js";
import { KOLAM, mountWordmark, getLevel } from "./theme.js";
import { levelDots, duration } from "./difficulty.js";
import { MOTIFS } from "./kolam-motifs.js";
import { PADI, padiCentre } from "./kolam-padi.js";
import { nextLesson, learned } from "./lessons.js";

// New to kolam: the library points to the first lesson; part way through, to the next one.
{
  const l = nextLesson(), el = document.getElementById("start");
  const done = learned();
  if (!done.has("pulli") && !done.size) {
    el.innerHTML = `New to kolam? <a href="playground.html#learn-0">Start with lesson 0</a>, placing the pulli.`;
    el.hidden = false;
  } else if (!done.has("pulli")) {
    el.innerHTML = `Next lesson: <a href="playground.html#learn-0">0, placing the pulli</a>.`;
    el.hidden = false;
  } else if (l) {
    el.innerHTML = done.size > 1
      ? `Next lesson: <a href="playground.html#learn-${l.n}">${l.n}, ${l.name.toLowerCase()}</a>.`
      : `Pulli done. <a href="playground.html#learn-1">Lesson 1</a>, one dot.`;
    el.hidden = false;
  }
}

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const SYM = { c4: "Turning", d2: "Mirror", c2: "Half-turn", none: "Free" };

mountWordmark();

const filter = { size: "all", pat: "all", sym: "all", lv: "all", time: "all" };
// The pattern a kolam was drawn from (see kolam-motifs.js), by family: "bands-round" is bands.
const family = (k) => (k.p ? k.p.split("-")[0] : "");
// Drawing time, in seconds, for each choice of the Time filter.
const TIMES = { short: [0, 60], mid: [60, 180], long: [180, Infinity] };
let list = [];
// 48 kolams a page: eight rows of six on a wide screen, and it still divides into rows of 2, 3 and 4.
const PER = 48;
let page = Math.max(1, +new URLSearchParams(location.search).get("page") || 1);

// Dot layout menu choices that are a kind of layout (the rest are first kolams or n × n grids).
const KINDS = ["figure", "rows", "idukku", "diamond", "circle", "hex", "cross", "star", "ring", "hridaya", "padi"];
// Dot layout menu choices that are a set of kolams (see tools/add-set-kolams.mjs), not a layout.
const SETS = ["lines", "border"];
const matches = (k) => {
    const kind = k.shape ? k.shape.split("-")[0] : "";
    const ok = (filter.size === "all" || (filter.size === "easy" ? !!k.easy : SETS.includes(filter.size) ? k.set === filter.size : KINDS.includes(filter.size) ? kind === filter.size : !k.easy && !k.shape && !k.set && String(k.n) === filter.size)) && (filter.sym === "all" || symKind(k.sym) === filter.sym) && (filter.lv === "all" || String(k.lv) === filter.lv)
    && (filter.pat === "all" || family(k) === filter.pat)
    && (filter.time === "all" || (k.t >= TIMES[filter.time][0] && k.t < TIMES[filter.time][1]));
  return ok;
};

// Every kolam in the order the page shows them, each with its group: [{ k, group }].
let ordered = [];
// Builds one card; set by build() once the library has loaded.
let card = null, unit = null, drawn = null;

/** Show the kolams that pass the filters, one page of them, and the page numbers. Only the
 *  page on show is built: a few dozen cards, not the whole library. */
function apply() {
  const hits = ordered.filter((o) => matches(o.k));
  // Kolams next to each other on the same dots are ways of one kolam: one card, its ways inside.
  const units = [];
  for (const o of hits) { const u = units.at(-1); if (u && u.run === o.run) u.kids.push(o.k); else units.push({ ...o, kids: [] }); }
  const pages = Math.max(1, Math.ceil(units.length / PER));
  page = Math.min(Math.max(1, page), pages);
  const from = (page - 1) * PER, on = units.slice(from, from + PER);
  const host = $("#groups");
  for (const a of $$("#groups a")) { drawn?.unobserve(a); a._view?.stop(); }
  host.textContent = "";
  let sec = null;
  for (const o of on) {
    if (!sec || sec.dataset.group !== o.group.title) {
      sec = document.createElement("section");
      sec.dataset.group = o.group.title;
      sec.innerHTML = `<h2>${o.group.title}<span>${o.group.all}${o.group.items.length}</span></h2><div class="grid"></div>`;
      host.append(sec);
    }
    $(".grid", sec).append(unit(o));
  }
  const kolams = hits.length === list.length ? `${list.length} kolams` : `${hits.length} of ${list.length} kolams`;
  $("#shown").textContent = pages > 1 ? `${from + 1}–${from + on.length} of ${units.length}, ${kolams}` : `${units.length} kinds, ${kolams}`;
  drawPages(pages);
  const url = new URL(location.href);
  if (page > 1) url.searchParams.set("page", page); else url.searchParams.delete("page");
  history.replaceState(null, "", url);
}

/** Previous, the page numbers (the first, the last and the two either side of this one), Next.
 *  On a phone the numbers give way to "Page 6 of 12". */
function drawPages(pages) {
  const nav = $("#pages");
  if (pages < 2) { nav.replaceChildren(); return; }
  const nums = [...new Set([1, page - 2, page - 1, page, page + 1, page + 2, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  let html = `<button class="pill step" data-p="${page - 1}"${page === 1 ? " disabled" : ""}>Previous</button>`;
  nums.forEach((n, i) => {
    if (i && n - nums[i - 1] > 1) html += `<span class="gap" aria-hidden="true">…</span>`;
    html += `<button class="pill${n === page ? " on" : ""}" data-p="${n}"${n === page ? ' aria-current="page"' : ""} aria-label="Page ${n}">${n}</button>`;
  });
  html += `<span class="where">Page ${page} of ${pages}</span>`;
  html += `<button class="pill step" data-p="${page + 1}"${page === pages ? " disabled" : ""}>Next</button>`;
  nav.innerHTML = html;
}
$("#pages").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-p]");
  if (!b || b.disabled) return;
  page = +b.dataset.p;
  apply();
  scrollTo({ top: $(".top").getBoundingClientRect().top + scrollY - 90 });
});
const closeMenus = (except) => { for (const m of $$(".menu")) if (m !== except) { m.hidden = true; m.previousElementSibling.setAttribute("aria-expanded", "false"); } };
const showChoice = (menu) => { const on = $(":scope > .pill.on", menu); menu.previousElementSibling.querySelector(".v").innerHTML = on.innerHTML; };
for (const [id, key] of [["#f-size", "size"], ["#f-pat", "pat"], ["#f-time", "time"], ["#f-sym", "sym"]]) {
  const menu = $(id), btn = menu.previousElementSibling;
  showChoice(menu);
  btn.addEventListener("click", () => { const open = menu.hidden; closeMenus(); menu.hidden = !open; btn.setAttribute("aria-expanded", String(open)); });
  menu.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-v]");
    if (!b) return;
    filter[key] = b.dataset.v;
    page = 1;
    for (const x of $$(`${id} button`)) x.classList.toggle("on", x === b);
    showChoice(menu); closeMenus(); btn.focus();
    apply();
  });
}
document.addEventListener("click", (e) => { if (!e.target.closest(".dd")) closeMenus(); });

// Difficulty: five pulli on a line, easiest to hardest. Untouched, no dot sits on it and every level
// shows; drag or tap along it to choose one.
{
  const box = $("#lvl"), range = $("#f-lvl"), clear = $("#lvl-clear"), rail = $(".rail", box);
  const WORDS = ["", "Level 1, easiest", "Level 2", "Level 3", "Level 4", "Level 5, hardest"];
  const set = (v) => {
    filter.lv = v ? String(v) : "all";
    box.classList.toggle("unset", !v);
    box.dataset.v = v || "";
    rail.style.setProperty("--p", v ? (v - 1) / 4 : 0);
    $("#lvl-v").innerHTML = v ? levelDots(v) : "Any";
    clear.hidden = !v;
    range.setAttribute("aria-valuetext", v ? WORDS[v] : "Any level");
    page = 1;
    apply();
  };
  range.addEventListener("input", () => set(+range.value));
  // A tap where the hidden dot already sits still chooses that level.
  range.addEventListener("pointerup", () => { if (box.classList.contains("unset")) set(+range.value); });
  clear.addEventListener("click", () => { range.value = 1; set(0); });
}
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenus(); });

// Plain by default; Decorate dresses every kolam, each in its own way.
let decorate = false;
// Small kolams get more room round them, so a single dot does not fill the whole card.
const padFor = (k) => (decorate ? 2 : 0.9) + (rowsName(k.shape) ? 0.9 : Math.max(0, 3 - Math.max(k.w ?? k.n, k.h ?? k.n)) * 0.9);

function build(data) {
  list = data;
  const total = $("#total"); if (total) total.textContent = list.length;
  const drawIO = new IntersectionObserver((es) => {
    for (const e of es) {
      if (!e.isIntersecting) continue;
      drawIO.unobserve(e.target);
      const k = list[+e.target.dataset.i];
      const v = new KolamView($(".art", e.target), { ...KOLAM, colorLoops: false, ornament: decorate, texture: false, stroke: 0.14, dotR: 0.17, pad: padFor(k), label: `Kolam Nº ${k.id}` });
      v.setModel(modelFor(k));
      e.target._view = v;
    }
  }, { rootMargin: "400px 0px" });

  $("#decor").addEventListener("click", (ev) => {
    decorate = !decorate;
    ev.currentTarget.setAttribute("aria-pressed", String(decorate));
    for (const a of $$("[data-i]")) if (a._view) { a._view.opts.ornament = decorate; a._view.opts.pad = padFor(list[+a.dataset.i]); a._view.setModel(a._view.model); }
  });

  // The easiest first: every one-line kolam on up to six dots. Then the square grids.
  const groups = [["First kolams", list.filter((k) => k.easy), "all "]];
  const rowsOf = (n) => { const r = (n - 1) / 2; return Array.from({ length: n }, (_, j) => 2 * (r - Math.abs(j - r)) + 1).join("·"); };
  const isRows = (k, kind) => (k.shape || "").startsWith(kind + "-");
  // Figures: the dots in the outline of a thing, a lamp, a pot, a fish. New to most, so near the top.
  const figSet = (k) => FIGURES[k.shape.slice(7)]?.set;
  for (const [set, title] of [["temple", "Temples and chariots"], ["gods", "Gods' symbols"], ["festival", "Festivals"], ["lotus", "Lotus"], ["animals", "Animals"], ["birds", "Birds"], ["puja", "Puja and tulasi"], ["things", "Figures"]]) groups.push([title, list.filter((k) => isRows(k, "figure") && figSet(k) === set), ""]);
  // The classic on arms round a centre, then kolams in several woven lines, then doorstep borders.
  groups.push(["Hridaya kamalam", list.filter((k) => isRows(k, "hridaya")), ""]);
  groups.push(["Woven lines", list.filter((k) => k.set === "lines"), ""]);
  groups.push(["Borders", list.filter((k) => k.set === "border"), ""]);
  // Padi kolam: straight lines in steps, the one kind here that is not sikku.
  groups.push(["Padi kolam", list.filter((k) => isRows(k, "padi")), ""]);
  const base = list.filter((k) => !k.set);
  groups.push(["Rows of dots", base.filter((k) => isRows(k, "rows")), ""]);
  groups.push(["Staggered rows", base.filter((k) => isRows(k, "idukku")), ""]);
  // Outlines: one group each, in this order.
  for (const [kind, title] of [["circle", "Circles"], ["hex", "Hexagons"], ["cross", "Crosses"], ["star", "Stars"], ["ring", "Rings"]]) groups.push([title, base.filter((k) => isRows(k, kind)), ""]);
  for (const n of [...new Set(base.filter((k) => k.shape === "diamond").map((k) => k.n))]) groups.push([rowsOf(n), base.filter((k) => k.shape === "diamond" && k.n === n), n <= 5 ? "all " : "four-fold, all "]);
  for (const n of [...new Set(base.filter((k) => !k.easy && !k.shape).map((k) => k.n))]) groups.push([`${n} × ${n}`, base.filter((k) => !k.easy && !k.shape && k.n === n), n === 3 ? "all " : ""]);
  drawn = drawIO;
  ordered = groups.flatMap(([title, items, all]) => { const group = { title, items, all }; return items.map((k) => ({ k, group })); });
  // Runs: kolams one after another (by number) in a group, on the same dots.
  const dotsOf = (k) => [k.shape || "", k.w ?? k.n, k.h ?? k.n, k.set || ""].join("|");
  ordered.forEach((o, i) => { const p = ordered[i - 1]; o.run = p && p.group === o.group && p.k.id + 1 === o.k.id && dotsOf(p.k) === dotsOf(o.k) ? p.run : i; });
  card = (k) => {
      const a = document.createElement("a");
      a.href = `index.html#k-${k.id}`;
      a.dataset.i = list.indexOf(k);
      a.setAttribute("aria-label", `Nº ${k.id}, ${rowsName(k.shape) ? "dots in rows of " + rowsName(k.shape) : outlineName(k.shape) ? "dots in a " + outlineName(k.shape) + (k.loops ? ", " + k.loops + " loops" : "") : k.shape ? "diamond of " + k.n + " rows" : `${k.w ?? k.n} by ${k.h ?? k.n} dots`}, ${k.p ? "drawn from " + MOTIFS[k.p].name.toLowerCase() + ", " : ""}level ${k.lv} of 5, about ${duration(k.t).replace(" s", " seconds").replace(" min", " minutes")} to draw, ${SYM[symKind(k.sym)]}. Open in the studio.`);
      a.innerHTML = `<div class="art"></div><div class="cap"><b>Nº ${pad3(k.id)}</b><span class="meta">${levelDots(k.lv)}<span>${rowsName(k.shape) ? rowsName(k.shape).split(" ")[0] + " · " : ""}${duration(k.t)}</span></span></div>${isRows(k, "padi") ? `<div class="what">${PADI[k.shape.split("-")[1]].name}${padiCentre(k.shape) ? ", " + padiCentre(k.shape) + " centre" : ""}</div>` : isRows(k, "figure") ? `<div class="what">${FIGURES[k.shape.slice(7)].name}</div>` : k.set && k.loops > 1 ? `<div class="what">${k.loops} lines</div>` : isRows(k, "hridaya") ? `<div class="what">${k.shape.split("-")[2]} arms</div>` : ""}`;
      a.addEventListener("mouseenter", () => a._view?.play(Math.min(3.2, 0.9 + k.n * 0.25)));
      drawIO.observe(a);
      return a;
  };
  // One kind of kolam: its first card, and its other ways, opened in place.
  unit = (o) => {
    const a = card(o.k);
    if (!o.kids.length) return a;
    const box = document.createElement("div");
    box.className = "unit";
    const b = document.createElement("button");
    b.className = "ways";
    const n = o.kids.length + 1;
    const label = () => (b.getAttribute("aria-expanded") === "true" ? "Fewer" : `${n} ways`);
    b.setAttribute("aria-expanded", "false");
    b.setAttribute("aria-label", `${n} ways of Nº ${o.k.id}: show them`);
    b.textContent = label();
    b.addEventListener("click", () => {
      const open = b.getAttribute("aria-expanded") !== "true";
      b.setAttribute("aria-expanded", String(open));
      b.textContent = label();
      if (open) box.after(...o.kids.map((k) => { const c = card(k); c.classList.add("way"); return c; }));
      else { let x = box.nextElementSibling; while (x?.classList.contains("way")) { const y = x.nextElementSibling; drawn?.unobserve(x); x._view?.stop(); x.remove(); x = y; } }
    });
    box.append(a, b);
    return box;
  };
  apply();
  // Open where the visitor's level begins: a few kolams drawn, the diamonds; many, the big grids.
  const at = { some: "1·3·5·3·1", many: "7 × 7" }[getLevel()];
  const first = at && !location.hash && !location.search.includes("page=") ? ordered.filter((o) => matches(o.k)).findIndex((o) => o.group.title === at) : -1;
  if (first >= 0) {
    // Turn to the page where that group starts, then bring it into view.
    page = Math.floor(new Set(ordered.filter((o) => matches(o.k)).slice(0, first).map((o) => o.run)).size / PER) + 1;
    apply();
    const sec = $(`#groups [data-group="${at}"]`);
    if (sec) scrollTo({ top: sec.getBoundingClientRect().top + scrollY - 110 });
  }
}

loadLibrary().then(build).catch(() => ($("#shown").textContent = "The library could not load."));
