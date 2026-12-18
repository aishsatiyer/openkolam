// SVG renderer + rice-flour animation for the mini engine.
import { trace, pathD, flipOrbit } from "./kolam-engine.js";

const NS = "http://www.w3.org/2000/svg";
let uid = 0;

function el(tag, attrs = {}, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}

export const LOOP_COLORS = ["#f7efe2", "#f2b33d", "#7fc8b6", "#f08a6c", "#c9a6e8", "#a6d56f", "#f5a3c0", "#7fb2e6"];
const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export class KolamView {
  constructor(container, opts = {}) {
    this.opts = {
      rotate: true,
      interactive: false,
      line: "#f7efe2",
      dot: "#f7efe2",
      gap: "#f2b33d",
      loopColors: LOOP_COLORS,
      colorLoops: true,
      texture: true,
      smooth: true,
      style: "arc",
      showLines: true,
      showGaps: false,
      stroke: 0.2,
      dotR: 0.15,
      pad: 0.7,
      label: "Kolam drawing",
      onChange: null,
      ...opts,
    };
    this.id = ++uid;
    this.count = 0;
    this.raf = 0;

    const svg = (this.svg = el("svg", { class: "kolam-svg", role: "img", "aria-label": this.opts.label }, container));
    const defs = el("defs", {}, svg);
    // The textures of the media, as noise filters. A plain drawing (the library cards) needs none.
    if (this.opts.texture !== false) {
      const f = el("filter", { id: `grain${this.id}`, x: "-10%", y: "-10%", width: "120%", height: "120%" }, defs);
      el("feTurbulence", { type: "fractalNoise", baseFrequency: "2.4", numOctaves: "2", seed: String(this.id), result: "n" }, f);
      el("feDisplacementMap", { in: "SourceGraphic", in2: "n", scale: String(this.opts.wobble ?? 0.16), xChannelSelector: "R", yChannelSelector: "G" }, f);
      // The other media: fine powder, wet batter, chalk.
      const fine = el("filter", { id: `fine${this.id}`, x: "-10%", y: "-10%", width: "120%", height: "120%" }, defs);
      el("feTurbulence", { type: "fractalNoise", baseFrequency: "0.75", numOctaves: "2", seed: String(this.id), result: "n" }, fine);
      el("feDisplacementMap", { in: "SourceGraphic", in2: "n", scale: "0.16", xChannelSelector: "R", yChannelSelector: "G", result: "d" }, fine);
      el("feGaussianBlur", { in: "d", stdDeviation: "0.03" }, fine);
      // Fine podi scatters: loose grains, densest on the line and thinning out either side of it.
      [["core", 4.2, -1.55, 0.06], ["mid", 6, -3.1, 0.12], ["far", 8, -5.4, 0.22]].forEach(([k, a, b, disp], i) => {
        const sc = el("filter", { id: `scatter${k}${this.id}`, x: "-20%", y: "-20%", width: "140%", height: "140%" }, defs);
        el("feTurbulence", { type: "fractalNoise", baseFrequency: "26", numOctaves: "1", seed: String(this.id + 11 + i), result: "n" }, sc);
        el("feColorMatrix", { in: "n", values: `0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${a} 0 0 0 ${b}`, result: "g" }, sc);
        el("feDisplacementMap", { in: "SourceGraphic", in2: "n", scale: String(disp), xChannelSelector: "R", yChannelSelector: "G", result: "d" }, sc);
        el("feComposite", { in: "d", in2: "g", operator: "in" }, sc);
      });
      const wet = el("filter", { id: `wet${this.id}`, x: "-10%", y: "-10%", width: "120%", height: "120%" }, defs);
      el("feTurbulence", { type: "fractalNoise", baseFrequency: "0.9", numOctaves: "1", seed: String(this.id + 3), result: "n" }, wet);
      el("feDisplacementMap", { in: "SourceGraphic", in2: "n", scale: "0.1", xChannelSelector: "R", yChannelSelector: "G" }, wet);
      const chalk = el("filter", { id: `chalk${this.id}`, x: "-10%", y: "-10%", width: "120%", height: "120%" }, defs);
      el("feTurbulence", { type: "fractalNoise", baseFrequency: "5", numOctaves: "2", seed: String(this.id + 7), result: "n" }, chalk);
      el("feColorMatrix", { in: "n", values: "0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  4.5 0 0 0 -1.7", result: "a" }, chalk);
      el("feDisplacementMap", { in: "SourceGraphic", in2: "n", scale: "0.08", xChannelSelector: "R", yChannelSelector: "G", result: "d" }, chalk);
      el("feComposite", { in: "d", in2: "a", operator: "in" }, chalk);
      }
    this.rainbow = el("linearGradient", { id: `colour${this.id}`, gradientUnits: "userSpaceOnUse" }, defs);
    [["0", "#e8336f"], [".3", "#f2a516"], [".55", "#2fa35c"], [".8", "#2f6fd6"], ["1", "#9b3fd0"]].forEach(([offset, c]) => el("stop", { offset, "stop-color": c }, this.rainbow));
    this.mask = el("mask", { id: `reveal${this.id}`, maskUnits: "userSpaceOnUse" }, defs);

    this.root = el("g", {}, svg);
    this.fillG = el("g", { class: "rangoli" }, this.root);
    this.gapsG = el("g", { class: "gaps" }, this.root);
    this.ornG = el("g", { class: "orn" }, this.root);
    this.lines = el("g", { class: "lines" }, this.root);
    this.dotsG = el("g", { class: "dots" }, this.root);
    this.tip = el("circle", { r: "0.17", fill: this.opts.tip || "#fffaf0", class: "tip", opacity: "0" }, this.root);
    this.hint = el("circle", { r: "0.42", fill: "none", stroke: this.opts.gap, "stroke-width": "0.09", opacity: "0", class: "hint" }, this.root);

    if (this.opts.interactive) this.bindPointer();
  }

  setModel(model) {
    this.model = model;
    this.layout();
    this.draw();
  }

  layout() {
    const { W, H } = this.model.grid;
    const p = this.opts.pad;
    if (this.opts.rotate && W === H && !this.model.grid.shape) {
      const hx = (W + H) / (2 * Math.SQRT2);
      const cx = W / 2, cy = H / 2;
      this.root.setAttribute("transform", `rotate(45 ${cx} ${cy})`);
      this.svg.setAttribute("viewBox", `${cx - hx - p} ${cy - hx - p} ${2 * (hx + p)} ${2 * (hx + p)}`);
    } else if (this.model.grid.padi) {
      // A padi kolam fills its own box: the lines, not the few dots, set its size.
      this.root.removeAttribute("transform");
      this.svg.setAttribute("viewBox", `${-p} ${-p} ${W + 2 * p} ${H + 2 * p}`);
    } else if (this.model.grid.free) {
      // Fit the box to the dots; staggered rows are the square grid turned 45°.
      const { dots, tilt } = this.model.grid, cx = W / 2, cy = H / 2, s = Math.SQRT1_2;
      const pts = dots.flatMap(([x, y]) => [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]])
        .map(([x, y]) => tilt ? [cx + (x - cx - (y - cy)) * s, cy + (x - cx + (y - cy)) * s] : [x, y]);
      const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
      const x0 = Math.min(...xs) - p, y0 = Math.min(...ys) - p;
      if (tilt) this.root.setAttribute("transform", `rotate(45 ${cx} ${cy})`); else this.root.removeAttribute("transform");
      this.svg.setAttribute("viewBox", `${x0} ${y0} ${Math.max(...xs) + p - x0} ${Math.max(...ys) + p - y0}`);
    } else {
      this.root.removeAttribute("transform");
      this.svg.setAttribute("viewBox", `${-p} ${-p} ${W + 2 * p} ${H + 2 * p}`);
    }
    for (const [k, v] of Object.entries({ x: -2, y: -2, width: W + 4, height: H + 4 })) this.mask.setAttribute(k, v);
  }

  draw() {
    const o = this.opts;
    const { grid, state } = this.model;
    this.stop();
    this.dotsG.replaceChildren();
    this.lines.replaceChildren();
    this.mask.replaceChildren();
    this.gapsG.replaceChildren();
    this.ornG.replaceChildren();
    this.fillG.replaceChildren();
    if (o.rangoli || o.medium === "rangoli") this.drawRangoli();
    // Kaavi: the red earth a padi kolam is filled with, under the flour lines.
    if (grid.kaavi && o.kaavi !== false) for (const d of grid.kaavi) el("path", { d, fill: o.kaavi || "#5a1a0f", "fill-opacity": 0.85 }, this.fillG);

    // The medium the kolam is drawn in: arisi podi (coarse rice flour, the default), fine podi,
    // maavu (wet rice batter), chalk, marker, semman (white edged in red ochre) or colour podi.
    const med = o.texture === false ? "plain" : o.medium || "arisi";
    const M = { arisi: ["grain", 1, 1], podi: ["fine", 0.85, 0.9], fine: [null, 1, 0.85], maavu: ["wet", 1.35, 1.3], chalk: ["chalk", 1.05, 1], marker: [null, 0.82, 0.95], semman: ["grain", 1, 1], colour: ["grain", 1.1, 1], plain: [null, 1, 1] }[med] || ["grain", 1, 1];
    const sw = o.stroke * M[1], dr = o.dotR * M[2];
    if (med === "colour") for (const [k, v] of Object.entries({ x1: 0, y1: grid.H, x2: grid.W, y2: 0 })) this.rainbow.setAttribute(k, v);
    const centre = o.ornament && grid.w % 2 && grid.h % 2 && grid.dots.some(([x, y]) => x === grid.W / 2 && y === grid.H / 2) ? grid.W / 2 + "," + grid.H / 2 : "";
    if (o.showDots !== false && !grid.hideDots) for (const [x, y] of grid.dots) if (x + "," + y !== centre) {
      if (med === "semman") el("circle", { cx: x, cy: y, r: dr * 1.9, fill: o.semman || "#b5432a" }, this.dotsG);
      el("circle", { cx: x, cy: y, r: dr, fill: med === "rangoli" ? "#fffaf0" : med === "colour" ? o.loopColors[1] || o.dot : o.dot }, this.dotsG);
    }

    if (o.showGaps) {
      for (const e of grid.internal) {
        const m = state[e.index];
        const a = { stroke: o.gap, "stroke-width": 0.08, "stroke-linecap": "round", opacity: m ? 1 : 0.55 };
        if (m) {
          const [dx, dy] = e.dir === "v" ? [0, 0.62] : [0.62, 0];
          el("line", { x1: e.x - dx, y1: e.y - dy, x2: e.x + dx, y2: e.y + dy, ...a, "stroke-width": 0.13 }, this.gapsG);
        } else {
          const s = 0.16;
          el("path", { d: `M${e.x - s} ${e.y - s}L${e.x + s} ${e.y + s}M${e.x - s} ${e.y + s}L${e.x + s} ${e.y - s}`, ...a }, this.gapsG);
        }
      }
    }

    // A radial kolam (kolam-radial.js) brings its loops already traced, each with its path.
    const t = this.model.loops ? { count: this.model.loops.length, loops: this.model.loops } : trace(grid, state);
    this.count = t.count;
    this.paths = [];
    if (o.showLines) {
      if (M[0]) this.lines.setAttribute("filter", `url(#${M[0]}${this.id})`);
      else this.lines.removeAttribute("filter");
      this.lines.setAttribute("mask", `url(#reveal${this.id})`);
      t.loops.forEach((loop, i) => {
        const d = loop.d || pathD(loop.points, o.smooth === false ? "straight" : o.style);
        let color = t.count > 1 && o.colorLoops && !grid.padi ? o.loopColors[i % o.loopColors.length] : o.line;
        if (med === "colour") color = `url(#colour${this.id})`;
        if (med === "rangoli") color = "#fffaf0";
        if (med === "semman") el("path", { d, fill: "none", stroke: o.semman || "#b5432a", "stroke-width": sw * 2.3, "stroke-linecap": "round", "stroke-linejoin": "round" }, this.lines);
        if (med === "fine") {
          for (const [k, w] of [["far", 3.6], ["mid", 2], ["core", 1.05]]) el("path", { d, fill: "none", stroke: color, "stroke-width": sw * w, "stroke-linecap": "round", "stroke-linejoin": "round", filter: `url(#scatter${k}${this.id})` }, this.lines);
        }
        if (med === "podi") el("path", { d, fill: "none", stroke: color, "stroke-opacity": 0.16, "stroke-width": sw * 2.6, "stroke-linecap": "round", "stroke-linejoin": "round" }, this.lines);
        if (med !== "fine") el("path", { d, fill: "none", stroke: color, "stroke-width": sw, "stroke-linecap": "round", "stroke-linejoin": "round" }, this.lines);
        if (med === "maavu") el("path", { d, fill: "none", stroke: "#ffffff", "stroke-opacity": 0.28, "stroke-width": sw * 0.28, "stroke-linecap": "round", transform: `translate(${-sw * 0.12} ${-sw * 0.12})` }, this.lines);
        if ((med === "arisi" || med === "semman") && o.sparkle !== false) {
          el("path", { d, fill: "none", stroke: "#ffffff", "stroke-opacity": 0.5, "stroke-width": sw * 0.45, "stroke-dasharray": "0.015 0.13", "stroke-linecap": "round" }, this.lines);
        }
        // The reveal: just wide enough for the line, its widest halo and the flour grain. Wider, and a
        // crossing line would show a stub before the drawing reaches it.
        const m = el("path", { d, fill: "none", stroke: "#fff", "stroke-width": sw * ({ semman: 2.3, podi: 2.6, fine: 3.6 }[med] || 1) + 0.25, "stroke-linecap": "round" }, this.mask);
        this.paths.push(m);
      });
    }
    if (o.ornament) this.drawOrnaments(centre);
    o.onChange?.(this);
  }

  /** Decoration, the way kolams are dressed at the doorstep. Each kolam gets its own dressing,
   *  picked from its shape, so no two neighbours in the library look alike:
   *  petals, a single petal, a trail of dots, short rays, a curl or an open loop, all easy by hand,
   *  with flowers of a colour taken from the doorstep (kumkum, turmeric, leaf, marigold). */
  drawOrnaments(centre) {
    const o = this.opts, { grid, state } = this.model, g = this.ornG;
    let h = grid.W * 131 + grid.H * 7;
    for (let k = 0; k < state.length; k++) h = (Math.imul(h, 33) + (state[k] ? 1 : 0) + k) >>> 0;
    h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h = (h ^ (h >>> 16)) >>> 0;
    const style = o.ornStyle ?? h % 6;
    const COLOURS = ["#c8201c", "#e0a21f", "#2f8a3f", "#ee7a1e"];
    const fill = COLOURS[(h >>> 4) % COLOURS.length];
    const edge = o.line, sw = o.stroke * 0.45, dot = o.dotR;
    const W = grid.W, H = grid.H, cx0 = W / 2, cy0 = H / 2;
    // The outermost dots: the four corners, the diamond's four points, or for rows the dots
    // furthest out on the two diagonals (on staggered rows, furthest up, down and to the sides).
    const far = (f) => grid.dots.reduce((a, d) => (f(d) > f(a) ? d : a));
    const tips = grid.shape === "diamond" ? [[W / 2, 1], [W - 1, H / 2], [W / 2, H - 1], [1, H / 2]]
      : grid.free ? [far(([x, y]) => x - y), far(([x, y]) => x + y), far(([x, y]) => y - x), far(([x, y]) => -x - y)]
      : [[1, 1], [W - 1, 1], [1, H - 1], [W - 1, H - 1]];
    const out = (x, y) => Math.atan2(y - cy0, x - cx0);
    const at = (x, y, a, r) => [x + Math.cos(a) * r, y + Math.sin(a) * r];
    const leaf = (cx, cy, ang, from, len, wid, f = fill) => {
      const ux = Math.cos(ang), uy = Math.sin(ang), px = -uy, py = ux;
      const ax = cx + ux * from, ay = cy + uy * from, bx = cx + ux * (from + len), by = cy + uy * (from + len);
      const mx = (ax + bx) / 2, my = (ay + by) / 2;
      el("path", { d: `M${ax} ${ay}Q${mx + px * wid} ${my + py * wid} ${bx} ${by}Q${mx - px * wid} ${my - py * wid} ${ax} ${ay}Z`, fill: f, stroke: edge, "stroke-width": sw, "stroke-linejoin": "round" }, g);
    };
    const pulli = (x, y, r = dot * 0.8, f = edge) => el("circle", { cx: x, cy: y, r, fill: f }, g);
    const curl = (x, y, a, from, side) => {
      // A suzhi: a line leaving the tip and rolling into a small spiral.
      const [ax, ay] = at(x, y, a, from), [bx, by] = at(x, y, a + side * 0.35, from + 1.3);
      const [qx, qy] = at(bx, by, a + side * 1.9, 0.42);
      el("path", { d: `M${ax} ${ay}Q${at(x, y, a - side * 0.25, from + 0.8).join(" ")} ${bx} ${by}A0.32 0.32 0 1 ${side > 0 ? 1 : 0} ${qx} ${qy}`, fill: "none", stroke: edge, "stroke-width": o.stroke * 0.7, "stroke-linecap": "round" }, g);
    };

    const stroke = (x1, y1, x2, y2) => el("line", { x1, y1, x2, y2, stroke: edge, "stroke-width": o.stroke * 0.7, "stroke-linecap": "round" }, g);
    const loop = (x, y, a, from, len, wid) => {
      // A petal drawn as one stroke of flour, left open inside.
      const ux = Math.cos(a), uy = Math.sin(a), px = -uy, py = ux;
      const [ax, ay] = [x + ux * from, y + uy * from], [bx, by] = [x + ux * (from + len), y + uy * (from + len)];
      el("path", { d: `M${ax} ${ay}C${ax + px * wid + ux * len * 0.3} ${ay + py * wid + uy * len * 0.3} ${bx + px * wid * 0.9} ${by + py * wid * 0.9} ${bx} ${by}C${bx - px * wid * 0.9} ${by - py * wid * 0.9} ${ax - px * wid + ux * len * 0.3} ${ay - py * wid + uy * len * 0.3} ${ax} ${ay}Z`, fill: "none", stroke: edge, "stroke-width": o.stroke * 0.7, "stroke-linejoin": "round" }, g);
    };

    // Every dressing is a few movements of a pinch of flour: a dot, a petal, a short stroke or one curl.
    for (const [x, y] of tips) {
      const a = out(x, y);
      if (style === 0) {
        // Three petals and a dot: the most common dressing at the doorstep.
        leaf(x, y, a, 1.2, 1.6, 0.5);
        leaf(x, y, a - 0.6, 1.15, 1, 0.3);
        leaf(x, y, a + 0.6, 1.15, 1, 0.3);
        pulli(...at(x, y, a, 3.3));
      } else if (style === 1) {
        // One petal, filled with a pinch of colour.
        leaf(x, y, a, 1.2, 1.7, 0.55);
      } else if (style === 2) {
        // Three dots walking away from the tip.
        for (let k = 0; k < 3; k++) pulli(...at(x, y, a, 1.35 + k * 0.6), dot * (1 - k * 0.18));
      } else if (style === 3) {
        // Three short strokes, like rays.
        for (const d of [-0.45, 0, 0.45]) stroke(...at(x, y, a + d, 1.25), ...at(x, y, a + d, d ? 2.1 : 2.5));
      } else if (style === 4) {
        // One curl, the suzhi.
        curl(x, y, a, 1.1, 1);
      } else {
        // An open loop with a dot in it.
        loop(x, y, a, 1.15, 1.7, 0.5);
        pulli(...at(x, y, a, 2), dot * 0.7, fill);
      }
    }

    // The centre pulli gets a pinch of colour.
    if (centre) {
      const [cx, cy] = centre.split(",").map(Number);
      el("circle", { cx, cy, r: dot * 1.35, fill }, g);
    }
  }

  /** Rangoli: the spaces the line leaves are filled with colour powder, worked outward from
   *  the centre in bands, the way rangoli is filled by hand. Each dot sits in a diamond whose corners
   *  are the gaps round it, and between every four dots is another; together they tile the kolam.
   *  Every cell takes the colour of its band, so the fill keeps every symmetry the kolam has.
   *  One palette per kolam, picked from its shape: marigold, peacock or lotus. */
  drawRangoli() {
    const { grid, state } = this.model, g = this.fillG, cx = grid.W / 2, cy = grid.H / 2;
    const PALETTES = [
      ["#9e1b32", "#d6336c", "#ef6c1a", "#f59f00", "#ffd43b", "#ef6c1a", "#d6336c"],
      ["#1c2f80", "#2b5fc9", "#1098ad", "#2b9a66", "#82c91e", "#2b9a66", "#1098ad"],
      ["#5f1e6e", "#9c36b5", "#d6336c", "#f783ac", "#ffc9de", "#f783ac", "#d6336c"],
    ];
    let h = grid.W * 17;
    for (let k = 0; k < state.length; k++) h = (Math.imul(h, 31) + (state[k] ? 7 : 1)) >>> 0;
    const pal = PALETTES[h % PALETTES.length];
    // Distance from the centre in rings: dot cells and the cells between them share bands.
    const band = (x, y) => Math.floor((Math.abs(x - cx) + Math.abs(y - cy)) / 2);
    const diamond = (x, y) => {
      const fill = pal[Math.min(band(x, y), pal.length - 1)];
      el("path", { d: `M${x} ${y - 1.02}L${x + 1.02} ${y}L${x} ${y + 1.02}L${x - 1.02} ${y}Z`, fill }, g);
    };
    for (const [x, y] of grid.dots) diamond(x, y);
    const at = new Set(grid.dots.map(([x, y]) => x + "," + y));
    for (let x = 2; x < grid.W; x += 2) for (let y = 2; y < grid.H; y += 2) if ([[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([a, b]) => at.has(x + a + "," + (y + b)))) diamond(x, y);
    if (this.opts.texture !== false) g.setAttribute("filter", `url(#grain${this.id})`);
  }

  /** Pour the flour: reveal every loop along its traced order. */
  play(seconds) {
    this.stop();
    if (!this.paths.length || reduceMotion()) return;
    const lens = this.paths.map((p) => p.getTotalLength());
    const longest = Math.max(...lens);
    const dur = (seconds ?? Math.min(9, Math.max(2.5, longest / 32))) * 1000;
    const lead = this.paths[lens.indexOf(longest)];
    this.paths.forEach((p, i) => {
      p.setAttribute("stroke-dasharray", `${lens[i]} ${lens[i] + 1}`);
      p.setAttribute("stroke-dashoffset", lens[i]);
    });
    this.tip.setAttribute("opacity", "1");
    // The flour texture is a noise filter over the whole line; redrawn every frame it makes the
    // animation stutter on big kolams. Draw plain while the line runs, texture it once it stops.
    this.unfiltered = [this.lines, ...this.lines.querySelectorAll("[filter]")].filter((e) => e.hasAttribute("filter")).map((e) => [e, e.getAttribute("filter")]);
    for (const [e] of this.unfiltered) e.removeAttribute("filter");
    this.ornG.style.transition = this.fillG.style.transition = "none";
    this.ornG.style.opacity = this.fillG.style.opacity = "0";
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur);
      this.paths.forEach((p, i) => p.setAttribute("stroke-dashoffset", lens[i] * (1 - k)));
      const pt = lead.getPointAtLength(longest * k);
      this.tip.setAttribute("cx", pt.x);
      this.tip.setAttribute("cy", pt.y);
      if (k < 1) this.raf = requestAnimationFrame(step);
      else this.stop();
    };
    this.raf = requestAnimationFrame(step);
  }

  stop() {
    cancelAnimationFrame(this.raf);
    for (const [e, f] of this.unfiltered || []) e.setAttribute("filter", f);
    this.unfiltered = null;
    this.ornG.style.transition = this.fillG.style.transition = "opacity .7s ease";
    this.ornG.style.opacity = this.fillG.style.opacity = "1";
    this.raf = 0;
    this.tip.setAttribute("opacity", "0");
    for (const p of this.paths || []) {
      p.removeAttribute("stroke-dasharray");
      p.removeAttribute("stroke-dashoffset");
    }
  }

  nearestGap(evt) {
    const m = this.root.getScreenCTM();
    if (!m) return null;
    const pt = new DOMPoint(evt.clientX, evt.clientY).matrixTransform(m.inverse());
    let best = null, bd = 0.85;
    for (const e of this.model.grid.internal) {
      const d = Math.hypot(e.x - pt.x, e.y - pt.y);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  bindPointer() {
    this.svg.classList.add("interactive");
    this.svg.addEventListener("pointermove", (e) => {
      const g = this.nearestGap(e);
      this.hint.setAttribute("opacity", g ? "0.9" : "0");
      if (g) { this.hint.setAttribute("cx", g.x); this.hint.setAttribute("cy", g.y); }
      this.svg.style.cursor = g ? "pointer" : "default";
    });
    this.svg.addEventListener("pointerleave", () => this.hint.setAttribute("opacity", "0"));
    this.svg.addEventListener("click", (e) => {
      const g = this.nearestGap(e);
      if (!g) return;
      const { orbits, orbitOf, state } = this.model;
      flipOrbit(state, orbits[orbitOf[g.index]]);
      this.draw();
    });
  }
}
