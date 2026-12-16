import { wordmarkSVG } from "./wordmark.js";

/** Run fn once, the first time node is mostly on screen. */
export function whenSeen(node, fn, threshold = 0.35) {
  const io = new IntersectionObserver((es) => {
    if (es.some((e) => e.isIntersecting)) { io.disconnect(); fn(); }
  }, { threshold });
  io.observe(node);
}

/** Fill every [data-wordmark] and draw it on, like a line of flour, when seen. */
export function mountWordmarks(root = document) {
  for (const el of root.querySelectorAll("[data-wordmark]")) {
    el.innerHTML = wordmarkSVG({ layout: el.dataset.wordmark, stroke: +(el.dataset.stroke || 1.15) });
    el.classList.add("pre");
    whenSeen(el, () => {
      el.classList.add("draw");
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove("pre")));
    }, 0.5);
  }
}
