// The general mathematics page: typeset the formulas and draw the figures.
import { KolamView } from "./kolam-render.js";
import { loadLibrary, modelFor } from "./lib-data.js";
import { KOLAM, HI, mountWordmark } from "./theme.js";

mountWordmark();
for (const e of document.querySelectorAll("[data-tex]")) {
  try { window.katex.render(e.dataset.tex, e, { displayMode: e.hasAttribute("data-block"), throwOnError: false }); } catch { e.textContent = e.dataset.tex; }
}

const fig = (host, k, caption, extra = {}) => {
  const f = document.createElement("figure");
  f.innerHTML = `<div class="art"></div><figcaption>${caption}</figcaption>`;
  host.append(f);
  new KolamView(f.firstChild, { ...KOLAM, ornament: false, texture: false, stroke: 0.16, dotR: 0.17, pad: 0.8, label: caption, ...extra }).setModel(modelFor(k));
};

loadLibrary().then((lib) => {
  fig(document.querySelector("#fig-gaps"), lib.find((k) => k.id === 1), "Nº 001 with its word drawn in: bars are mirrors, crosses are open gaps", { showGaps: true, gap: HI });
  const host = document.querySelector("#fig-sym");
  for (const [sym, name] of [["c4", "C₄ · turning"], ["d2", "D₂ · mirror"], ["c2", "C₂ · half-turn"], ["none", "C₁ · free"]]) {
    const k = lib.find((x) => x.sym === sym && x.n === 5) || lib.find((x) => x.sym === sym);
    fig(host, k, `${name}, Nº ${String(k.id).padStart(3, "0")}`);
  }
});
