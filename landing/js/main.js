import { generate } from "./kolam-engine.js";
import { KolamView } from "./kolam-render.js";
import { mountWordmarks } from "./brand.js";

const $ = (s) => document.querySelector(s);
const randomSeed = () => 1 + Math.floor(Math.random() * 99999);

mountWordmarks();

const hero = { n: 7, seed: randomSeed() };
const status = $("#hero-status");
const view = new KolamView($("#hero-kolam"), {
  interactive: true,
  stroke: 0.14,
  dotR: 0.2,
  label: "Kolam. Tap between two dots to flip the line there.",
  onChange: (v) => {
    status.textContent = v.count === 1 ? "1 line" : `${v.count} loops`;
    status.classList.toggle("split", v.count !== 1);
  },
});

function draw(seed = randomSeed()) {
  hero.seed = seed;
  view.setModel(generate({ w: hero.n, seed, symmetry: "c4" }));
  view.play();
  for (const b of document.querySelectorAll("#hero-size button")) b.classList.toggle("on", +b.dataset.n === hero.n);
  history.replaceState(null, "", `#seed=${seed}&n=${hero.n}`);
}

$("#hero-new").addEventListener("click", () => draw());
$("#hero-replay").addEventListener("click", () => view.play());
$("#hero-size").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-n]");
  if (b) { hero.n = +b.dataset.n; draw(hero.seed); }
});
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === "n" || e.key === "N") draw();
  else if (e.key === "r" || e.key === "R") view.play();
});

const hash = new URLSearchParams(location.hash.slice(1));
if ([5, 7, 9].includes(+hash.get("n"))) hero.n = +hash.get("n");
draw(+hash.get("seed") || hero.seed);
