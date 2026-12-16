// Copies the few Lucide icons the site uses into brand-site/js/icons.js (no runtime dependency).
// Lucide is ISC licensed: https://lucide.dev/license
import fs from "fs";
const NAMES = ["step-back", "step-forward", "play", "pause", "snail", "footprints", "rabbit", "grip", "route", "split"];
const dir = new URL("./node_modules/lucide-static/icons/", import.meta.url);
const body = (n) => fs.readFileSync(new URL(n + ".svg", dir), "utf8").replace(/<!--[\s\S]*?-->/g, "").replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "").replace(/\s*\n\s*/g, "").trim();
const map = Object.fromEntries(NAMES.map((n) => [n, body(n)]));
const out = `// Icons from Lucide (https://lucide.dev), ISC licence. Made by tools/make-icons.mjs; do not edit by hand.
const P = ${JSON.stringify(map, null, 1)};
/** An inline icon, sized to the text around it. */
export const icon = (name) => \`<svg class="ic" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">\${P[name]}</svg>\`;
`;
fs.writeFileSync(new URL("../brand-site/js/icons.js", import.meta.url), out);
console.log(Object.keys(map).length, "icons");
