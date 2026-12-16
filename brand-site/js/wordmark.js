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
export const GLYPHS = {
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

// The knot: "open" over "kolam". The p's stem runs down, curls once round a pulli
// between the two lines (the curl crosses the stem, as a kolam line does), and
// carries on as the k's stem. One line joins the two words.
function knot() {
  const xp = 13.3, top = 23.5;                // p stem x; y offset of "kolam"
  const o = GLYPHS.o(0, { tip: true, tipDeg: 270, tipK: 1.4 });
  const pBowl = circle(xp + 5, 15, 5);
  const e = GLYPHS.e(xp + 13.3).d, n = GLYPHS.n(xp + 26.6).d;
  // Loop round a dot to the right of the stem; its point sits on the stem.
  const T = [xp, 26.3], r = 3.4, k = 1.5, c = [xp + r * k, T[1]];
  const a = Math.acos(1 / k);
  const pa = [c[0] + r * Math.cos(Math.PI + a), c[1] + r * Math.sin(Math.PI + a)];
  const pb = [c[0] + r * Math.cos(Math.PI - a), c[1] + r * Math.sin(Math.PI - a)];
  const stem = `M${xp} 10V${T[1]}L${f(pb[0])} ${f(pb[1])}A${r} ${r} 0 1 0 ${f(pa[0])} ${f(pa[1])}L${xp} ${T[1]}V${top + 20}`;
  // "kolam" with the k's own stem left out: the knot is its stem.
  let x = xp;
  const kArms = `M${x + 8} ${top + 10}L${x} ${top + 16.5}M${f(x + 3.6)} ${f(top + 13.58)}L${f(x + 8.2)} ${top + 20}`;
  x += 8.2 + GAP;
  const rest = setWord("olam", x, top);
  const dots = [[5, 15], c, ...rest.dots];
  return { paths: [o.d + pBowl + e + n, stem, kArms + rest.d], dots, width: rest.width + x, height: top + 22 };
}

/**
 * layout "knot": the logo (open / kolam joined by one curl).
 * layout "line": openkolam on one line.  layout "stack": open / kolam.
 * Returns an SVG string. Paths carry pathLength=1 so CSS can draw them on.
 */
export function wordmarkSVG({ layout = "line", stroke = 1.15, color = "currentColor", title = "OpenKolam", cls = "", tipDeg, tipK, podi = false } = {}) {
  if (layout === "knot") {
    const kn = knot(), pad = 1.6;
    const dots = kn.dots.map(([x, y]) => `<circle cx="${f(x)}" cy="${f(y)}" r="1.25"/>`).join("");
    const paths = kn.paths.map((d) => `<path d="${d}" pathLength="1"/>`).join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" class="wm ${cls}" viewBox="${-pad - 1.2} 1 ${f(kn.width + 2 * pad + 1.2)} ${kn.height}" role="img" aria-label="${title}"><title>${title}</title><g fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" class="wm-line">${paths}</g><g fill="${color}" class="wm-dots">${dots}</g></svg>`;
  }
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
  let paths = words.map((w) => `<path d="${w.d}" pathLength="1"/>`).join("");
  if (podi) return podiSVG(words, width, height, pad, stroke, color, title, cls);
  return `<svg xmlns="http://www.w3.org/2000/svg" class="wm ${cls}" viewBox="${-pad - 1.2} 1 ${f(width + 2 * pad + 1.2)} ${height}" role="img" aria-label="${title}"><title>${title}</title><g fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" class="wm-line">${paths}</g><g fill="${color}" class="wm-dots">${dots}</g></svg>`;
}

// The wordmark written in fine podi: loose grains, densest on the line and thinning either side,
// the same recipe the kolams use, scaled to the wordmark's units.
let podiId = 0;
function podiSVG(words, width, height, pad, stroke, color, title, cls) {
  // At header size one unit is about one pixel: grains of about a pixel, scattered a few pixels wide.
  const id = "wmp" + ++podiId;
  // A solid core of flour so the name reads clearly, with the loose grains only at its edges.
  const layers = [["far", 3.2, 8, -5.6, 1.8], ["mid", 2, 6, -2.6, 1], ["core", 1.15, 3, -0.35, 0.35]];
  const defs = layers.map(([n, , a, b, disp], i) => `<filter id="${id}${n}" x="-10%" y="-30%" width="120%" height="160%"><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="1" seed="${7 + i}" result="n"/><feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${a} 0 0 0 ${b}" result="g"/><feDisplacementMap in="SourceGraphic" in2="n" scale="${disp}" xChannelSelector="R" yChannelSelector="G" result="d"/><feComposite in="d" in2="g" operator="in"/></filter>`).join("");
  const line = layers.map(([n, s]) => `<g stroke-width="${(stroke * s).toFixed(2)}" filter="url(#${id}${n})">${words.map((w) => `<path d="${w.d}" pathLength="1"/>`).join("")}</g>`).join("");
  const dots = words.flatMap((w) => w.dots).map(([x, y]) => `<circle cx="${f(x)}" cy="${f(y)}" r="1.35"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" class="wm podi ${cls}" viewBox="${-pad - 2.4} -0.2 ${f(width + 2 * pad + 3.6)} ${height + 2.4}" role="img" aria-label="${title}"><title>${title}</title><defs>${defs}</defs><g fill="none" stroke="${color}" stroke-linecap="round" stroke-linejoin="round" class="wm-line">${line}</g><g fill="${color}" class="wm-dots" filter="url(#${id}core)">${dots}</g></svg>`;
}
