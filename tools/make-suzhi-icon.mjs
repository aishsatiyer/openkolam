// Renders icon/suzhi.html to the site's icons (512, 192, 180, 48 px PNG) with headless Edge, then rebuilds favicon.ico.
import { execFileSync } from "child_process";
import path from "path";
const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const page = "file:///" + path.resolve("icon/suzhi.html").replace(/\\/g, "/");
// The 48 px icon (rounded, for browser tabs) is not made here: headless Edge hangs at that window
// size. Render icon/suzhi.html?round at 512 and shrink it to 48, then run make-favicon.mjs.
for (const n of [512, 192, 180]) {
  const out = path.resolve(`../brand-site/img/icon-${n}.png`);
  execFileSync(edge, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--default-background-color=00000000", `--window-size=${n},${n}`, "--virtual-time-budget=4000", `--screenshot=${out}`, page], { stdio: "ignore" });
  console.log("wrote", out);
}
