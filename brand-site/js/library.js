import { KolamView } from "./kolam-render.js";
import { symKind } from "./kolam-engine.js";
import { loadLibrary, modelFor, pad3, rowsName, outlineName } from "./lib-data.js";
import { KOLAM, mountWordmark, getLevel } from "./theme.js";
import { levelDots, duration } from "./difficulty.js";
import { MOTIFS } from "./kolam-motifs.js";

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

// Dots menu choices that are a kind of layout (the rest are first kolams or n × n grids).
const KINDS = ["rows", "idukku", "diamond", "circle", "hex", "cross", "star", "ring"];
const matches = (k) => {
    const kind = k.shape ? k.shape.split("-")[0] : "";
    const ok = (filter.size === "all" || (filter.size === "easy" ? !!k.easy : KINDS.includes(filter.size) ? kind === filter.size : !k.easy && !k.shape && String(k.n) === filter.size)) && (filter.sym === "all" || symKind(k.sym) === filter.sym) && (filter.lv === "all" || String(k.lv) === filter.lv)
    && (filter.pat === "all" || family(k) === filter.pat)
    && (filter.time === "all" || (k.t >= TIMES[filter.time][0] && k.t < TIMES[filter.time][1]));
  return ok;
};

/** Show the kolams that pass the filters, one page of them, and the page numbers. */
function apply() {
  const cards = $$(".grid a"), hits = cards.filter((a) => matches(list[+a.dataset.i]));
  const pages = Math.max(1, Math.ceil(hits.length / PER));
  page = Math.min(Math.max(1, page), pages);
  const from = (page - 1) * PER, on = new Set(hits.slice(from, from + PER));
  for (const a of cards) a.hidden = !on.has(a);
  for (const s of $$("#groups section")) s.hidden = !$$("a:not([hidden])", s).length;
  const of = hits.length === list.length ? `${list.length} kolams` : `${hits.length} of ${list.length}`;
  $("#shown").textContent = pages > 1 ? `${from + 1}–${from + on.size} of ${hits.length === list.length ? list.length + " kolams" : hits.length + " found"}` : of;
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
for (const b of $$("#f-lv [data-v]")) if (b.dataset.v !== "all") b.innerHTML = levelDots(+b.dataset.v);
const closeMenus = (except) => { for (const m of $$(".menu")) if (m !== except) { m.hidden = true; m.previousElementSibling.setAttribute("aria-expanded", "false"); } };
const showChoice = (menu) => { const on = $(":scope > .pill.on", menu); menu.previousElementSibling.querySelector(".v").innerHTML = on.innerHTML; };
for (const [id, key] of [["#f-size", "size"], ["#f-pat", "pat"], ["#f-lv", "lv"], ["#f-time", "time"], ["#f-sym", "sym"]]) {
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

  const host = $("#groups");
  // The easiest first: every one-line kolam on up to six dots. Then the square grids.
  const groups = [["First kolams", list.filter((k) => k.easy), "all "]];
  const rowsOf = (n) => { const r = (n - 1) / 2; return Array.from({ length: n }, (_, j) => 2 * (r - Math.abs(j - r)) + 1).join("·"); };
  const isRows = (k, kind) => (k.shape || "").startsWith(kind + "-");
  groups.push(["Rows of dots", list.filter((k) => isRows(k, "rows")), ""]);
  groups.push(["Staggered rows", list.filter((k) => isRows(k, "idukku")), ""]);
  // Outlines: one group each, in this order.
  for (const [kind, title] of [["circle", "Circles"], ["hex", "Hexagons"], ["cross", "Crosses"], ["star", "Stars"], ["ring", "Rings"]]) groups.push([title, list.filter((k) => isRows(k, kind)), ""]);
  for (const n of [...new Set(list.filter((k) => k.shape === "diamond").map((k) => k.n))]) groups.push([rowsOf(n), list.filter((k) => k.shape === "diamond" && k.n === n), n <= 5 ? "all " : "four-fold, all "]);
  for (const n of [...new Set(list.filter((k) => !k.easy && !k.shape).map((k) => k.n))]) groups.push([`${n} × ${n}`, list.filter((k) => !k.easy && !k.shape && k.n === n), n === 3 ? "all " : ""]);
  for (const [title, items, all] of groups) {
    const sec = document.createElement("section");
    sec.innerHTML = `<h2>${title}<span>${all}${items.length}</span></h2><div class="grid"></div>`;
    const grid = $(".grid", sec);
    for (const k of items) {
      const a = document.createElement("a");
      a.href = `index.html#k-${k.id}`;
      a.dataset.i = list.indexOf(k);
      a.setAttribute("aria-label", `Nº ${k.id}, ${rowsName(k.shape) ? "dots in rows of " + rowsName(k.shape) : outlineName(k.shape) ? "dots in a " + outlineName(k.shape) + (k.loops ? ", " + k.loops + " loops" : "") : k.shape ? "diamond of " + k.n + " rows" : `${k.w ?? k.n} by ${k.h ?? k.n} dots`}, ${k.p ? "drawn from " + MOTIFS[k.p].name.toLowerCase() + ", " : ""}level ${k.lv} of 5, about ${duration(k.t).replace(" s", " seconds").replace(" min", " minutes")} to draw, ${SYM[symKind(k.sym)]}. Open in the studio.`);
      a.innerHTML = `<div class="art"></div><div class="cap"><b>Nº ${pad3(k.id)}</b><span class="meta">${levelDots(k.lv)}<span>${rowsName(k.shape) ? rowsName(k.shape).split(" ")[0] + " · " : ""}${duration(k.t)}</span></span></div>`;
      a.addEventListener("mouseenter", () => a._view?.play(Math.min(3.2, 0.9 + k.n * 0.25)));
      grid.append(a);
      drawIO.observe(a);
    }
    sec.dataset.group = title;
    host.append(sec);
  }
  apply();
  // Open where the visitor's level begins: a few kolams drawn, the diamonds; many, the big grids.
  const at = { some: "1·3·5·3·1", many: "7 × 7" }[getLevel()];
  const sec = at && !location.hash && !location.search.includes("page=") && host.querySelector(`[data-group="${at}"]`);
  if (sec) {
    // Turn to the page where that group starts, then bring it into view.
    page = Math.floor($$(".grid a").indexOf($("a", sec)) / PER) + 1;
    apply();
    scrollTo({ top: sec.getBoundingClientRect().top + scrollY - 110 });
  }
}

loadLibrary().then(build).catch(() => ($("#shown").textContent = "The library could not load."));
