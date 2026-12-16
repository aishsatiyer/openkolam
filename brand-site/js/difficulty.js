// Two measures of a kolam drawn by hand.
// Level (1 to 5): how hard it is to keep track of, read off its easiest route (see pieces() in
// kolam-walk.js). It counts what you must learn before symmetry repeats it (on a log scale, so size
// counts for little), how often the line changes between straight, left and right, how often it
// crosses itself, and whether it is more than one line. A big regular kolam can be easy; a small
// irregular one can be hard.
// Time (seconds): how long it takes a learner, about a second a dot and most of a second a step.
import { walk, pieces } from "./kolam-walk.js";

export const LEVEL_NAMES = ["First steps", "Easy", "Steady", "Hard", "Master"];
// Set on the library so about a fifth of it is level 1 and a sixth level 5.
const T = [4.75, 5.2, 5.5, 5.85];

/** Level and seconds for a kolam: { lv, sec }. */
export function measure(grid, state) {
  const loops = walk(grid, state), K = loops.reduce((a, l) => a + l.k, 0);
  const p = pieces(grid, loops, { tilted: !!grid.tilt || (!grid.shape && grid.W === grid.H), target: 8 });
  const repeats = p.kind === "turn" ? 4 : p.kind === "bands" ? 1 : 2;
  let changes = 0, straight = 0;
  for (const l of loops) for (let i = 0; i < l.k; i++) {
    const x = l.steps[i], y = l.steps[(i + 1) % l.k];
    if (x.kind + x.dir !== y.kind + y.dir) changes++;
    if (x.kind === "x") straight++;
  }
  const score = 0.45 * Math.log2(K / repeats) + 4 * (changes / K) + 1.5 * (straight / K) + (loops.length > 1 ? 0.4 : 0);
  return { lv: 1 + T.filter((t) => score > t).length, sec: Math.round(grid.dots.length + 0.8 * K) };
}

export const difficulty = (grid, state) => measure(grid, state).lv;

/** About how long, in plain words: to ten seconds under a minute, then to the half minute. */
export function duration(sec) {
  if (sec < 55) return `${Math.max(10, Math.round(sec / 10) * 10)} s`;
  const m = Math.round(sec / 30) / 2;
  return `${m % 1 ? Math.floor(m) + "½" : m} min`;
}

/** Five small dots, the first `lv` filled: pulli as the badge. */
export function levelDots(lv) {
  return `<span class="lv" title="Level ${lv} of 5: ${LEVEL_NAMES[lv - 1]}" aria-label="Level ${lv} of 5, ${LEVEL_NAMES[lv - 1]}">${[1, 2, 3, 4, 5].map((i) => `<i${i <= lv ? ' class="on"' : ""}></i>`).join("")}</span>`;
}
