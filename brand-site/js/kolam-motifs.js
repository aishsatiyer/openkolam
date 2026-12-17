// Patterns: the idea a kolam is drawn from, before it is one line. Each pattern says, for every
// gap, how much it would like a mirror there (0 = cross, 1 = mirror). The generator sets the gaps
// to suit the pattern, then joins the loops into as few as it can, always making the join that
// goes least against the pattern, so the pattern survives the joining.
import { computeOrbits, countLoops, emptyState, mulberry32 } from "./kolam-engine.js";

/** The two dots a gap lies between, centred on the middle of the grid, in dot steps. */
function ends(grid, e) {
  const cx = grid.W / 2, cy = grid.H / 2;
  const [a, b] = e.dir === "v" ? [[e.x - 1, e.y], [e.x + 1, e.y]] : [[e.x, e.y - 1], [e.x, e.y + 1]];
  return [[(a[0] - cx) / 2, (a[1] - cy) / 2], [(b[0] - cx) / 2, (b[1] - cy) / 2]];
}
const HI = 0.92, LO = 0.06;
/** A mirror wherever the gap crosses from one level of f to the next: bands, sectors, stripes. */
const between = (f) => (grid, e) => { const [a, b] = ends(grid, e); return f(...a) !== f(...b) ? HI : LO; };
// Measures from the centre, in dot steps (plus a half so a band boundary falls between dots).
const sq = (x, y) => Math.max(Math.abs(x), Math.abs(y)), dia = (x, y) => Math.abs(x) + Math.abs(y), rad = (x, y) => Math.hypot(x, y);

/**
 * The patterns, by name: { name, about, pref(grid, gap, k) }. k is a small number the generator
 * varies (the band width, the box size …) so the same pattern comes out in different sizes.
 */
export const MOTIFS = {
  net: { name: "Net", about: "Crossings almost everywhere: a lattice woven between the dots.", pref: () => 0.04 },
  petals: { name: "Petals", about: "The line curls round nearly every dot.", pref: () => 0.85 },
  weave: {
    name: "Weave", about: "Turns set in a regular checker, so the line weaves in a steady rhythm.",
    pref: (grid, e, k) => ((((e.x + e.y) / 2) | 0) % (k + 1) === 0 ? HI : LO),
  },
  "bands-square": { name: "Square bands", about: "Square rings, one inside the other.", pref: (g, e, k) => between((x, y) => Math.floor(sq(x, y) / k + 0.5))(g, e) },
  "bands-diamond": { name: "Diamond bands", about: "Diamond rings, one inside the other.", pref: (g, e, k) => between((x, y) => Math.floor(dia(x, y) / k + 0.5))(g, e) },
  "bands-round": { name: "Round bands", about: "Round rings, one inside the other.", pref: (g, e, k) => between((x, y) => Math.floor(rad(x, y) / k + 0.5))(g, e) },
  spokes: {
    name: "Spokes", about: "Arms that run out from the centre.",
    pref: (g, e, k) => between((x, y) => (x === 0 && y === 0 ? -1 : Math.floor(((Math.atan2(y, x) / Math.PI + 1) * (2 + 2 * k)) / 2 + 0.5) % (2 + 2 * k)))(g, e),
  },
  chains: {
    name: "Chains", about: "Long braids that run in rows.",
    pref: (g, e, k) => (e.dir === "h" ? (((e.y / 2) | 0) % k === 0 ? HI : LO) : LO),
  },
  "chains-cross": {
    name: "Crossed chains", about: "Braids that run both ways and cross, making a grid of windows.",
    pref: (g, e, k) => (((e.dir === "h" ? e.y : e.x) / 2) % (k + 1) === 0 ? HI : LO),
  },
  "chains-diagonal": {
    name: "Diagonal chains", about: "Braids that run on the slant.",
    pref: (g, e, k) => between((x, y) => Math.floor((x + y + 0.5) / k))(g, e),
  },
  boxes: {
    name: "Boxes", about: "Small closed squares set in a grid, with paths between them.",
    pref: (g, e, k) => between((x, y) => Math.floor((x + 0.5 * k + 100 * k) / k) * 1000 + Math.floor((y + 0.5 * k + 100 * k) / k))(g, e),
  },
};

/**
 * A kolam drawn from a pattern. Returns { state, count, symmetry, faith }: as few loops as the
 * joining can reach (with join: false, the pattern as it stands, every band or box its own loop),
 * and faith, the share of gaps that still do what the pattern asked.
 */
export function fromMotif(grid, { motif, k = 2, symmetry = "c4", seed = 1, noise = 0.08, join = true } = {}) {
  const M = MOTIFS[motif];
  const { orbits, symmetry: sym } = computeOrbits(grid, symmetry);
  const rand = mulberry32(seed);
  // An orbit's wish is the average of its gaps' wishes, shaken a little so seeds differ.
  const want = orbits.map((o) => Math.min(1, Math.max(0, o.reduce((s, i) => s + M.pref(grid, grid.internal[i], k), 0) / o.length + (rand() - 0.5) * 2 * noise)));
  const state = emptyState(grid);
  orbits.forEach((o, i) => { if (rand() < want[i]) for (const g of o) state[g] = 1; });
  let count = countLoops(grid, state);
  // Join loops: of the flips that lower the count, take the one that goes least against the
  // pattern (ties at random). Stop when no flip helps.
  while (join && count > 1) {
    let best = [], cost = Infinity;
    orbits.forEach((o, i) => {
      for (const g of o) state[g] ^= 1;
      const n = countLoops(grid, state);
      for (const g of o) state[g] ^= 1;
      if (n >= count) return;
      const c = Math.abs(1 - state[o[0]] - want[i]) - 0.15 * (count - n);
      if (c < cost - 1e-9) { cost = c; best = [i]; } else if (Math.abs(c - cost) < 1e-9) best.push(i);
    });
    if (!best.length) break;
    const i = best[Math.floor(rand() * best.length)];
    for (const g of orbits[i]) state[g] ^= 1;
    count = countLoops(grid, state);
  }
  let faith = 0;
  grid.internal.forEach((e, i) => { faith += Math.abs(state[i] - M.pref(grid, e, k)) < 0.5; });
  return { state, count, symmetry: sym, faith: faith / grid.internal.length };
}
