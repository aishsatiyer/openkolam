// How hard a kolam is to draw by hand, on a scale of 1 to 5.
// Scored from its length (log of the segments), how often the line crosses itself per dot,
// how little symmetry it has to lean on, and how often it curls right round a dot.
// The thresholds were set on the library so the levels climb with grid size:
// 1 is every kolam on up to six dots, 5 is mostly the 8 × 8 and 9 × 9 grids.
import { analyse } from "./kolam-math.js";
import { symKind } from "./kolam-engine.js";

export const LEVEL_NAMES = ["First steps", "Easy", "Steady", "Hard", "Master"];
const SYM = { c4: 0, d2: 0.5, c2: 1, none: 1.5 };
const T = [10.9, 12.6, 14.4, 16.1];

export function difficulty(grid, state, sym = "none") {
  const a = analyse(grid, state, sym);
  const score = 1.6 * Math.log2(a.segs) + 2 * (a.c / a.dots) + SYM[symKind(sym)] + 0.5 * (a.curls / a.dots);
  return 1 + T.filter((t) => score >= t).length;
}

/** Five small dots, the first `lv` filled: pulli as the badge. */
export function levelDots(lv) {
  return `<span class="lv" title="Level ${lv} of 5: ${LEVEL_NAMES[lv - 1]}" aria-label="Level ${lv} of 5, ${LEVEL_NAMES[lv - 1]}">${[1, 2, 3, 4, 5].map((i) => `<i${i <= lv ? ' class="on"' : ""}></i>`).join("")}</span>`;
}
