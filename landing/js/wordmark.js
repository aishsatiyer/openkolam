// OpenKolam wordmark. Monoline geometric lowercase, drawn like a kolam line:
// thin, even, round-ended. Both o's are pulli loops: a dot with the line curled
// round it; the first o ends in the teardrop point every kolam drawer knows.
// Pure string output: works in the browser and in Node (for the static SVG files).

const f = (v) => +v.toFixed(2);

function circle(cx, cy, r) {
  return `M${f(cx - r)} ${f(cy)}A${r} ${r} 0 1 1 ${f(cx + r)} ${f(cy)}A${r} ${r} 0 1 1 ${f(cx - r)} ${f(cy)}`;
}

function teardrop(cx, cy, r, deg, k = 1.62) {
  const d = k * r, a = Math.acos(r / d), t = (deg * Math.PI) / 180;
  const tip = [cx + d * Math.cos(t), cy + d * Math.sin(t)];
  const p1 = [cx + r * Math.cos(t + a), cy + r * Math.sin(t + a)];
  const p2 = [cx + r * Math.cos(t - a), cy + r * Math.sin(t - a)];
  return `M${f(p2[0])} ${f(p2[1])}L${f(tip[0])} ${f(tip[1])}L${f(p1[0])} ${f(p1[1])}A${r} ${r} 0 1 1 ${f(p2[0])} ${f(p2[1])}`;
}

// Baseline y=20, x-height top y=10, ascender y=3, descender y=27.
const GLYPHS = {
  o: (x, opt) => ({
    d: opt.tip ? teardrop(x + 5, 15, 5, opt.tipDeg ?? 270, opt.tipK ?? 1.4) : circle(x + 5, 15, 5),
    dots: [[x + 5, 15]],
    w: 10,
  }),
  p: (x) => ({ d: `M${x} 10V27` + circle(x + 5, 15, 5), w: 10 }),
  e: (x) => ({ d: `M${x} 15H${x + 10}A5 5 0 1 0 ${f(x + 8.83)} 18.21`, w: 10 }),
  n: (x) => ({ d: `M${x} 10V20M${x} 15A5 5 0 0 1 ${x + 10} 15V20`, w: 10 }),
  k: (x) => ({ d: `M${x} 3V20M${x + 8} 10L${x} 16.5M${f(x + 3.6)} 13.58L${f(x + 8.2)} 20`, w: 8.2 }),
  l: (x) => ({ d: `M${x} 3V20`, w: 0 }),
  a: (x) => ({ d: circle(x + 5, 15, 5) + `M${x + 10} 10V20`, w: 10 }),
  m: (x) => ({ d: `M${x} 10V20M${x} 14A4 4 0 0 1 ${x + 8} 14V20M${x + 8} 14A4 4 0 0 1 ${x + 16} 14V20`, w: 16 }),
};

// Optical spacing: round-to-round sits closer than stem-to-stem.
const GAP = 3.3;

function setWord(word, x0, y0, opts = {}) {
  let x = x0;
  const parts = [];
  const dots = [];
  [...word].forEach((ch, i) => {
    const g = GLYPHS[ch](x, { tip: opts.tipFirst && i === 0, tipDeg: opts.tipDeg, tipK: opts.tipK });
    parts.push(g.d);
    for (const [dx, dy] of g.dots || []) dots.push([dx, dy + y0]);
    x += g.w + GAP;
  });
  const d = parts.join("");
  return { d: y0 ? shiftY(d, y0) : d, dots, width: x - GAP - x0 };
}

// Shift every y in a path we generated (all commands are absolute M/L/H/V/A).
function shiftY(d, dy) {
  return d.replace(/([MLA])([^MLAHV]+)|V([\d.-]+)/g, (m, cmd, args, v) => {
    if (v !== undefined) return "V" + f(+v + dy);
    const n = args.trim().split(/[\s,]+/).map(Number);
    if (cmd === "A") { n[6] += dy; return "A" + n.map(f).join(" "); }
    for (let i = 1; i < n.length; i += 2) n[i] += dy;
    return cmd + n.map(f).join(" ");
  });
}

/**
 * layout "line": openkolam on one line.  layout "stack": open / kolam.
 * Returns an SVG string. Paths carry pathLength=1 so CSS can draw them on.
 */
export function wordmarkSVG({ layout = "line", stroke = 1.15, color = "currentColor", title = "OpenKolam", cls = "", tipDeg, tipK } = {}) {
  let words;
  if (layout === "stack") {
    words = [setWord("open", 0, 0, { tipFirst: true, tipDeg, tipK }), setWord("kolam", 0, 21)];
  } else {
    words = [setWord("openkolam", 0, 0, { tipFirst: true, tipDeg, tipK })];
  }
  const width = Math.max(...words.map((w) => w.width));
  const height = layout === "stack" ? 50 : 29;
  const pad = 1.6;
  const dots = words.flatMap((w) => w.dots).map(([x, y]) => `<circle cx="${f(x)}" cy="${f(y)}" r="1.25"/>`).join("");
  const paths = words.map((w) => `<path d="${w.d}" pathLength="1"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" class="wm ${cls}" viewBox="${-pad - 1.2} 1 ${f(width + 2 * pad + 1.2)} ${height}" role="img" aria-label="${title}"><title>${title}</title><g fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" class="wm-line">${paths}</g><g fill="${color}" class="wm-dots">${dots}</g></svg>`;
}
