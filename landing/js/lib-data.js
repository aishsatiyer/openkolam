// The kolam library: loading entries and turning them back into engine models.
import { createGrid, computeOrbits } from "./kolam-engine.js";

export const SYM_NAME = { c4: "4-fold", d2: "mirror", c2: "2-fold", none: "free" };
export const pad3 = (n) => String(n).padStart(3, "0");

let cache = null;
export function loadLibrary() {
  cache ??= fetch("data/library.json").then((r) => {
    if (!r.ok) throw new Error("library " + r.status);
    return r.json();
  });
  return cache;
}

const grids = new Map();
const gridFor = (n) => grids.get(n) || grids.set(n, createGrid(n)).get(n);

/** Entry -> { grid, state, orbits, orbitOf }. Gap bits are stored as hex with a leading 1. */
export function modelFor(k) {
  const grid = gridFor(k.n);
  const bits = BigInt("0x" + k.g).toString(2).slice(1);
  const state = Uint8Array.from(bits, (c) => +c);
  return { grid, state, ...computeOrbits(grid, k.sym) };
}
