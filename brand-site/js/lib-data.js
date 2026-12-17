// The kolam library: loading entries and turning them back into engine models.
import { createGrid, computeOrbits, SYM_KIND, FIGURES } from "./kolam-engine.js";
import { isRadial, radialOf, hridayaModel } from "./kolam-radial.js";
import { isPadi, padiOf, padiModel, PADI } from "./kolam-padi.js";

export const pad3 = (n) => String(n).padStart(3, "0");
/** "2-3-2" for a kolam on rows of dots, with "staggered" when each row sits in the gaps of the next. */
export const rowsName = (shape) => { const m = /^(rows|idukku)-(.+)$/.exec(shape || ""); return m ? m[2] + (m[1] === "idukku" ? " staggered" : "") : ""; };

/** The outline of a kolam cut to a shape, in words: "circle", "diamond ring with an island" … */
export const outlineName = (shape) => {
  if (isRadial(shape)) { const { m, n } = radialOf(shape); return `hridaya kamalam, ${n} arms of ${m} dots`; }
  if (isPadi(shape)) { const { motif, lines } = padiOf(shape); return `padi kolam, ${PADI[motif].name.toLowerCase()}, bands of ${lines} lines`; }
  const f = /^figure-([a-z]+)$/.exec(shape || "");
  if (f) return FIGURES[f[1]]?.name.toLowerCase() || "";
  const m = /^(circle|hex|cross|star|ring-(square|diamond|circle))-((?:\d+-?)+)$/.exec(shape || "");
  if (!m) return "";
  if (m[2]) return `${m[2]} ring${m[3].split("-").length === 3 ? " with an island" : ""}`;
  return { circle: "circle", hex: "hexagon", cross: "cross", star: "star" }[m[1]];
};

let cache = null;
export function loadLibrary() {
  cache ??= fetch("data/library.json").then((r) => {
    if (!r.ok) throw new Error("library " + r.status);
    return r.json();
  });
  return cache;
}

const grids = new Map();
const gridFor = (w, h = w, shape) => { const key = `${w}x${h}${shape || ""}`; return grids.get(key) || grids.set(key, createGrid(w, h, { shape })).get(key); };

/** Entry -> { grid, state, orbits, orbitOf }. Gap bits are stored as hex with a leading 1. */
export function modelFor(k) {
  if (isRadial(k.shape)) { const { m, n, inward } = radialOf(k.shape); return hridayaModel(m, n, { inward }); }
  if (isPadi(k.shape)) return padiModel(k.shape);
  const grid = gridFor(k.w ?? k.n, k.h ?? k.n, k.shape);
  const bits = BigInt("0x" + k.g).toString(2).slice(1);
  const state = Uint8Array.from(bits, (c) => +c);
  return { grid, state, ...computeOrbits(grid, k.sym) };
}

const SYMS = [...Object.keys(SYM_KIND), "none"];
/**
 * The kolam a page is about, from its hash: #k-ID (library) or #s-W-H-SYM-HEX (studio).
 * Returns { w, h, sym, hex, title, hash, studio }. Falls back to Nº 001.
 */
export async function kolamFromHash(hash = location.hash) {
  const h = hash.replace(/^#/, "");
  let m = h.match(/^k-(\d+)$/);
  if (m) {
    const k = (await loadLibrary()).find((x) => x.id === +m[1]);
    // A radial kolam has no gaps to read: radial says so, and id finds it in the library.
    if (k) return { radial: isRadial(k.shape) || isPadi(k.shape), padi: isPadi(k.shape), id: k.id, shape: k.shape, w: k.w ?? k.n, h: k.h ?? k.n, sym: k.sym, hex: k.g, title: `Kolam Nº ${pad3(k.id)}`, hash: `#k-${k.id}`, studio: `index.html#k-${k.id}` };
  }
  m = h.match(/^s-(\d+)-(\d+)-([a-z0-9]+)-([0-9a-f]+)(?:-(diamond|figure-[a-z]+|(?:rows|idukku|circle|hex|cross|star|ring-(?:square|diamond|circle))(?:-\d+)+))?$/);
  if (m) return { shape: m[5], w: +m[1], h: +m[2], sym: SYMS.includes(m[3]) ? m[3] : "none", hex: m[4], title: "Your kolam", hash: "#" + h, studio: "index.html" };
  return { w: 3, h: 3, sym: "c4", hex: "184c", title: "Kolam Nº 001", hash: "#k-1", studio: "index.html#k-1" };
}
