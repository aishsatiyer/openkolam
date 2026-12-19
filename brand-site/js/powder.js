// Colour powder, as a rangoli is filled by hand: pinched from the fingers, so the edges crumble
// into loose grains, the powder lies thicker in some places than others, and up close every
// colour is a mix of darker and lighter grains. Used by the Studio (kolam-render.js) and the
// playground, so both look the same.
//
// Units are the kolam's own: two between neighbouring dots.

// Colour sets, listed from the middle of the kolam outward; the last colour carries on to the edge.
export const RANGOLI_SETS = [
  { id: "marigold", name: "Marigold", colours: ["#9e1b32", "#d6336c", "#ef6c1a", "#f59f00", "#ffd43b", "#ef6c1a", "#d6336c"] },
  { id: "peacock", name: "Peacock", colours: ["#1c2f80", "#2b5fc9", "#1098ad", "#2b9a66", "#82c91e", "#2b9a66", "#1098ad"] },
  { id: "lotus", name: "Lotus", colours: ["#5f1e6e", "#9c36b5", "#d6336c", "#f783ac", "#ffc9de", "#f783ac", "#d6336c"] },
];
export const RANGOLI_PALETTES = RANGOLI_SETS.map((p) => p.colours);

/** Add the powder filter to defs. el(tag, attrs, parent) makes an SVG element. */
export function powderFilter(el, defs, id, seed = 5) {
  const f = el("filter", { id, x: "-5%", y: "-5%", width: "110%", height: "110%", "color-interpolation-filters": "sRGB" }, defs);
  const p = (tag, a, parent = f) => el(tag, a, parent);
  // The edge: pushed out by the fingers, never a clean line.
  p("feTurbulence", { type: "fractalNoise", baseFrequency: "1.3", numOctaves: "3", seed, result: "warp" });
  p("feDisplacementMap", { in: "SourceGraphic", in2: "warp", scale: "0.3", xChannelSelector: "R", yChannelSelector: "G", result: "rough" });
  // The colour carried a little past the edge, where the loose grains fall.
  p("feMorphology", { in: "rough", operator: "dilate", radius: "0.14", result: "wide" });
  const m = p("feMerge", { result: "full" });
  p("feMergeNode", { in: "wide" }, m);
  p("feMergeNode", { in: "rough" }, m);
  // Where the powder lies: solid inside, breaking up into separate grains towards the edge.
  p("feGaussianBlur", { in: "rough", stdDeviation: "0.09", result: "soft" });
  p("feColorMatrix", { in: "soft", values: "0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0", result: "sa" });
  p("feTurbulence", { type: "fractalNoise", baseFrequency: "11", numOctaves: "1", seed: seed + 1, result: "g1" });
  p("feColorMatrix", { in: "g1", values: "0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0", result: "ga" });
  p("feComposite", { in: "sa", in2: "ga", operator: "arithmetic", k1: 0, k2: 3, k3: 1.4, k4: -2.3, result: "mask" });
  p("feComposite", { in: "full", in2: "mask", operator: "in", result: "powder" });
  // Up close: darker and lighter grains through every colour.
  p("feTurbulence", { type: "fractalNoise", baseFrequency: "17", numOctaves: "1", seed: seed + 2, result: "g2" });
  p("feColorMatrix", { in: "g2", values: "0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  3 0 0 0 -1.75", result: "dark0" });
  p("feComposite", { in: "dark0", in2: "mask", operator: "in", result: "dark" });
  p("feColorMatrix", { in: "g2", values: "0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 4 0 0 -2.45", result: "light0" });
  p("feComposite", { in: "light0", in2: "mask", operator: "in", result: "light" });
  // Thicker and thinner: where the powder is thin, the floor darkens it a little.
  p("feTurbulence", { type: "fractalNoise", baseFrequency: "0.6", numOctaves: "2", seed: seed + 3, result: "lo" });
  p("feColorMatrix", { in: "lo", values: "0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1.2 0 -0.45", result: "thin0" });
  p("feComposite", { in: "thin0", in2: "mask", operator: "in", result: "thin" });
  const out = p("feMerge", {});
  for (const n of ["powder", "thin", "dark", "light"]) p("feMergeNode", { in: n }, out);
  return f;
}

/** Fill the spaces of a kolam with colour powder, in bands out from the middle: a diamond on
 *  every dot and on every square of four dots, kept inside the kolam's line.
 *  dots: [[x, y]]; loops: path data of the kolam's lines (clipped to what they enclose). */
export function rangoliFill(el, parent, { dots, cx, cy, loops = [], loopTransform = "", filter, clipId, pal }) {
  const g = el("g", filter ? { filter: `url(#${filter})` } : {}, parent);
  let inner = g;
  if (loops.length) {
    const clip = el("clipPath", { id: clipId }, g);
    for (const d of loops) el("path", { d, transform: loopTransform }, clip);
    inner = el("g", { "clip-path": `url(#${clipId})` }, g);
  }
  const band = (x, y) => Math.floor((Math.abs(x - cx) + Math.abs(y - cy)) / 2);
  const diamond = (x, y) => el("path", { d: `M${x} ${y - 1.06}L${x + 1.06} ${y}L${x} ${y + 1.06}L${x - 1.06} ${y}Z`, fill: pal[Math.min(band(x, y), pal.length - 1)] }, inner);
  const at = new Set(dots.map(([x, y]) => x + "," + y));
  for (const [x, y] of dots) diamond(x, y);
  for (const [x, y] of dots) if ([[2, 0], [0, 2], [2, 2]].every(([a, b]) => at.has(x + a + "," + (y + b)))) diamond(x + 1, y + 1);
  return g;
}
