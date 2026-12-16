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
    const f = el("filter", { id: `grain${this.id}`, x: "-10%", y: "-10%", width: "120%", height: "120%" }, defs);
    el("feTurbulence", { type: "fractalNoise", baseFrequency: "2.4", numOctaves: "2", seed: String(this.id), result: "n" }, f);
    el("feDisplacementMap", { in: "SourceGraphic", in2: "n", scale: "0.16", xChannelSelector: "R", yChannelSelector: "G" }, f);
    this.mask = el("mask", { id: `reveal${this.id}`, maskUnits: "userSpaceOnUse" }, defs);

    this.root = el("g", {}, svg);
    this.gapsG = el("g", { class: "gaps" }, this.root);
    this.lines = el("g", { class: "lines" }, this.root);
    this.dotsG = el("g", { class: "dots" }, this.root);
    this.tip = el("circle", { r: "0.17", fill: "#fffaf0", class: "tip", opacity: "0" }, this.root);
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
    if (this.opts.rotate) {
      const hx = (W + H) / (2 * Math.SQRT2);
      const cx = W / 2, cy = H / 2;
      this.root.setAttribute("transform", `rotate(45 ${cx} ${cy})`);
      this.svg.setAttribute("viewBox", `${cx - hx - p} ${cy - hx - p} ${2 * (hx + p)} ${2 * (hx + p)}`);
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

    if (o.showDots !== false) for (const [x, y] of grid.dots) el("circle", { cx: x, cy: y, r: o.dotR, fill: o.dot }, this.dotsG);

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

    const t = trace(grid, state);
    this.count = t.count;
    this.paths = [];
    if (o.showLines) {
      if (o.texture) this.lines.setAttribute("filter", `url(#grain${this.id})`);
      else this.lines.removeAttribute("filter");
      this.lines.setAttribute("mask", `url(#reveal${this.id})`);
      t.loops.forEach((loop, i) => {
        const d = pathD(loop.points, o.smooth === false ? "straight" : o.style);
        const color = t.count > 1 && o.colorLoops ? o.loopColors[i % o.loopColors.length] : o.line;
        el("path", { d, fill: "none", stroke: color, "stroke-width": o.stroke, "stroke-linecap": "round", "stroke-linejoin": "round" }, this.lines);
        if (o.texture) {
          el("path", { d, fill: "none", stroke: "#ffffff", "stroke-opacity": 0.5, "stroke-width": o.stroke * 0.45, "stroke-dasharray": "0.015 0.13", "stroke-linecap": "round" }, this.lines);
        }
        const m = el("path", { d, fill: "none", stroke: "#fff", "stroke-width": o.stroke * 4, "stroke-linecap": "round" }, this.mask);
        this.paths.push(m);
      });
    }
    o.onChange?.(this);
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
