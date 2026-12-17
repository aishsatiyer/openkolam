// Checks the site's engine and library. Run from the repository root:  node tools/check-engine.mjs
import fs from "node:fs";
import { execSync } from "node:child_process";
import {
  createGrid, emptyState, countLoops, generate, gcd, computeOrbits, rowLayout,
} from "../brand-site/js/kolam-engine.js";
import { analyse } from "../brand-site/js/kolam-math.js";
import { walk, pieces } from "../brand-site/js/kolam-walk.js";
import { isRadial, radialOf, hridayaLines, hridayaWalk } from "../brand-site/js/kolam-radial.js";
import { isPadi, padiModel } from "../brand-site/js/kolam-padi.js";

let fail = 0;
const ok = (cond, msg) => { if (!cond) { fail++; console.log("FAIL", msg); } };
const bitsOf = (hex) => Uint8Array.from(BigInt("0x" + hex).toString(2).slice(1), (c) => +c);

// 1. Plain grid (all gaps cross) has gcd(w, h) loops.
for (let w = 1; w <= 9; w++) for (let h = 1; h <= 9; h++) {
  const g = createGrid(w, h);
  ok(countLoops(g, emptyState(g)) === gcd(w, h), `plain ${w}x${h}`);
}

// 2. All mirrors: every dot gets its own little loop, on every kind of grid.
for (const [w, h, shape] of [[1, 1], [3, 3], [6, 6], [5, 5, "diamond"], [0, 0, "rows-2-3-2"], [0, 0, "idukku-2-4-4-2"]]) {
  const g = createGrid(w, h, { shape });
  ok(countLoops(g, emptyState(g).fill(1)) === g.dots.length, `all-mirror ${w}x${h} ${shape || ""}`);
}

// 3. Generator reaches one line, respects the symmetry, and repeats from a seed.
const tally = {};
for (const sym of ["none", "c2", "d2", "c4", "d4"]) for (let n = 3; n <= 9; n++) {
  let single = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const k = generate({ w: n, seed, symmetry: sym });
    if (k.count === 1) single++;
    for (const o of k.orbits) ok(o.every((i) => k.state[i] === k.state[o[0]]), `${sym} asym`);
    ok(generate({ w: n, seed, symmetry: sym }).state.join() === k.state.join(), `seed not reproducible ${sym} ${n}`);
  }
  tally[`${sym} ${n}x${n}`] = `${single}/20`;
}

// 4. Row layouts: the dots are where the pattern says, row by row.
for (const shape of ["rows-2-3-2", "rows-3-1-2", "idukku-2-3-2", "idukku-3-3-3", "idukku-1-3-5-3-1"]) {
  const L = rowLayout(shape), g = createGrid(0, 0, { shape });
  ok(g.dots.length === L.rows.reduce((a, b) => a + b, 0), `${shape} dot count`);
  // Display rows: straight rows are y; staggered rows are u + v (the grid turned 45°).
  const row = ([x, y]) => (L.tilt ? (x + y - 2) / 2 : (y - 1) / 2);
  const counts = new Map();
  for (const d of g.dots) counts.set(row(d), (counts.get(row(d)) || 0) + 1);
  const min = Math.min(...counts.keys());
  ok(L.rows.every((n, r) => counts.get(min + r) === n), `${shape} rows ${[...counts.values()]}`);
}

// 5. The loop count is n − rank L over F2 (the proposition on the mathematics page).
const rank2 = (rows) => {
  rows = rows.slice(); let r = 0;
  for (let c = 0; c < rows.length; c++) {
    const bit = 1n << BigInt(c), p = rows.findIndex((x, i) => i >= r && x & bit);
    if (p < 0) continue;
    [rows[r], rows[p]] = [rows[p], rows[r]];
    for (let i = 0; i < rows.length; i++) if (i !== r && rows[i] & bit) rows[i] ^= rows[r];
    r++;
  }
  return r;
};
for (const [w, h, shape] of [[3, 3], [4, 3], [5, 5, "diamond"], [0, 0, "idukku-2-3-2"], [0, 0, "rows-2-3-3"]]) {
  const g = createGrid(w, h, { shape }), at = new Map(g.dots.map((d, i) => [d + "", i]));
  const ends = g.internal.map((e) => (e.dir === "v" ? [[e.x - 1, e.y], [e.x + 1, e.y]] : [[e.x, e.y - 1], [e.x, e.y + 1]]).map((d) => at.get(d + "")));
  for (let m = 0; m < Math.min(2 ** g.internal.length, 4096); m++) {
    const s = Uint8Array.from(g.internal, (_, i) => (m >> i) & 1), L = Array(g.dots.length).fill(0n);
    ends.forEach(([a, b], i) => { if (!s[i]) { const v = (1n << BigInt(a)) | (1n << BigInt(b)); L[a] ^= v; L[b] ^= v; } });
    if (countLoops(g, s) !== g.dots.length - rank2(L)) { ok(false, `n - rank L on ${w}x${h} ${shape || ""} word ${m}`); break; }
  }
}

// 6. The library: unique numbers, valid shapes, every kolam's word fits its grid and its
//    symmetry, and the loop count matches what the entry says.
const libAll = JSON.parse(fs.readFileSync(new URL("../brand-site/data/library.json", import.meta.url)));
const lib = libAll.filter((k) => !isRadial(k.shape) && !isPadi(k.shape));
ok(new Set(libAll.map((k) => k.id)).size === libAll.length, "library ids unique");
// Hridaya kamalam: as many lines as the entry says, gcd(m, n), and every dot on its arms met once.
for (const k of libAll.filter((x) => isRadial(x.shape))) {
  const { m, n } = radialOf(k.shape), lines = hridayaLines(m, n), w = hridayaWalk(m, n);
  ok(lines > 0 && lines === (k.loops || 1) && w.length === lines, `Nº ${k.id}: hridaya lines`);
  const met = new Set(w.flat().map((p) => p.join(",")));
  ok(met.size === m * n && w.reduce((a, l) => a + l.length, 0) === m * n, `Nº ${k.id}: hridaya dots met once each`);
  ok(k.lv >= 1 && k.lv <= 5 && Number.isInteger(k.t) && k.t > 0, `Nº ${k.id}: level and time`);
}
// Padi kolam: the design traces (no cells meeting only at a corner), as many lines as the entry
// says, every corner square, no two lines crossing, and a level and time.
for (const k of libAll.filter((x) => isPadi(x.shape))) {
  let m;
  try { m = padiModel(k.shape); } catch (e) { ok(false, `Nº ${k.id}: padi ${e.message}`); continue; }
  ok(m.count === k.loops && k.set === "padi", `Nº ${k.id}: padi lines`);
  ok(m.loops.every((l) => l.points.every((p, i, P) => { const q = P[(i + 1) % P.length]; return Math.abs(p[0] - q[0]) < 1e-9 || Math.abs(p[1] - q[1]) < 1e-9; })), `Nº ${k.id}: padi corners square`);
  const segs = m.loops.map((l) => l.points.map((p, i, P) => [p, P[(i + 1) % P.length]]));
  const cross = (a, b) => { const [p, q] = a, [r, t] = b; const hA = Math.abs(p[1] - q[1]) < 1e-9, hB = Math.abs(r[1] - t[1]) < 1e-9; if (hA === hB) return false; const [H, V] = hA ? [a, b] : [b, a]; const y = H[0][1], x = V[0][0]; return x > Math.min(H[0][0], H[1][0]) + 1e-6 && x < Math.max(H[0][0], H[1][0]) - 1e-6 && y > Math.min(V[0][1], V[1][1]) + 1e-6 && y < Math.max(V[0][1], V[1][1]) - 1e-6; };
  let crossed = false;
  for (let i = 0; i < segs.length && !crossed; i++) for (let j = i + 1; j < segs.length && !crossed; j++) for (const a of segs[i]) { if (segs[j].some((b) => cross(a, b))) { crossed = true; break; } }
  ok(!crossed, `Nº ${k.id}: padi lines cross`);
  ok(k.lv >= 1 && k.lv <= 5 && Number.isInteger(k.t) && k.t > 0, `Nº ${k.id}: level and time`);
}
for (const k of lib) {
  const g = createGrid(k.w ?? k.n, k.h ?? k.n, { shape: k.shape }), s = bitsOf(k.g);
  if (s.length !== g.internal.length) { ok(false, `Nº ${k.id}: word has ${s.length} bits, grid has ${g.internal.length} gaps`); continue; }
  ok(countLoops(g, s) === (k.loops || 1), `Nº ${k.id}: loops`);
  ok(k.lv >= 1 && k.lv <= 5, `Nº ${k.id}: level`);
  ok(Number.isInteger(k.t) && k.t > 0, `Nº ${k.id}: drawing time`);
  const { orbits } = computeOrbits(g, k.sym);
  ok(orbits.every((o) => o.every((i) => s[i] === s[o[0]])), `Nº ${k.id}: not ${k.sym}-symmetric`);
}
// The analysis runs on one kolam of every kind without throwing.
for (const kind of [(k) => !k.shape, (k) => k.shape === "diamond", (k) => k.shape?.startsWith("rows-"), (k) => k.shape?.startsWith("idukku-")]) {
  const k = lib.find(kind), g = createGrid(k.w ?? k.n, k.h ?? k.n, { shape: k.shape });
  try { analyse(g, bitsOf(k.g), k.sym); } catch (e) { ok(false, `analyse Nº ${k.id}: ${e.message}`); }
}

// 7. Learning in pieces: on every kolam the pieces draw the whole line, each step exactly once.
for (const k of lib) {
  const g = createGrid(k.w ?? k.n, k.h ?? k.n, { shape: k.shape }), loops = walk(g, bitsOf(k.g));
  const p = pieces(g, loops, { tilted: !!g.tilt || (!g.shape && g.W === g.H), target: 8 });
  const seen = new Map();
  for (const st of p.strokes) for (let j = st.a; j < st.b; j++) { const key = st.li + ":" + (j % loops[st.li].k); seen.set(key, (seen.get(key) || 0) + 1); }
  const K = loops.reduce((a, l) => a + l.k, 0);
  ok(seen.size === K && [...seen.values()].every((v) => v === 1), `Nº ${k.id}: pieces miss or repeat a step`);
}

// 8. Offline: sw.js saves every file of the site that git keeps.
{
  const sw = fs.readFileSync(new URL("../brand-site/sw.js", import.meta.url), "utf8");
  const listed = new Set([...sw.slice(sw.indexOf("const FILES"), sw.indexOf("];")).matchAll(/"([^"]+)"/g)].map((m) => m[1]));
  const root = new URL("../brand-site/", import.meta.url);
  const tracked = execSync("git ls-files", { cwd: root }).toString().trim().split("\n");
  // robots.txt and sitemap.xml are for search engines, not for anyone reading offline.
  const SKIP = new Set(["sw.js", "robots.txt", "sitemap.xml"]);
  for (const f of tracked) if (!SKIP.has(f)) ok(listed.has(f), `sw.js does not save ${f}`);
  for (const f of listed) if (f !== "./") ok(fs.existsSync(new URL(f, root)), `sw.js lists ${f}, which is missing`);
}

// 9. Studio links carry every shape (the pattern in js/lib-data.js).
const hash = /^s-(\d+)-(\d+)-([a-z0-9]+)-([0-9a-f]+)(?:-(diamond|figure-[a-z]+|(?:rows|idukku|circle|hex|cross|star|ring-(?:square|diamond|circle))(?:-\d+)+))?$/;
for (const s of ["s-3-3-d2-100-rows-2-3-2", "s-5-5-c4-1f-diamond", "s-4-4-none-ab-idukku-3-3-3", "s-7-7-c4-1234"]) ok(hash.test(s), `hash ${s}`);
for (const k of lib) if (k.shape) ok(hash.exec(`s-${k.w}-${k.h}-${k.sym}-${k.g}-${k.shape}`)?.[5] === k.shape, `Nº ${k.id}: a studio link loses the shape ${k.shape}`);
ok(fs.readFileSync(new URL("../brand-site/js/lib-data.js", import.meta.url), "utf8").includes(hash.source.replace(/\\\//g, "/")), "lib-data.js hash pattern matches this check");

// 9. Every page preloads exactly the scripts it imports (so none is found late, none fetched for nothing).
{
  const site = new URL("../brand-site/", import.meta.url);
  const read = (f) => fs.readFileSync(new URL(f, site), "utf8");
  const deps = (f, seen = new Set()) => {
    if (seen.has(f)) return seen;
    seen.add(f);
    for (const m of read(f).matchAll(/from "\.\/([a-z-]+\.js)"/g)) deps("js/" + m[1], seen);
    return seen;
  };
  for (const h of fs.readdirSync(site).filter((f) => f.endsWith(".html"))) {
    const s = read(h);
    const need = new Set();
    for (const m of [...s.matchAll(/<script type="module" src="(js\/[a-z-]+\.js)"/g), ...s.matchAll(/from "\.\/(js\/[a-z-]+\.js)"/g)]) for (const d of deps(m[1])) need.add(d);
    const have = new Set([...s.matchAll(/<link rel="modulepreload" href="([^"]+)">/g)].map((m) => m[1]));
    ok(need.size === have.size && [...need].every((f) => have.has(f)), `${h} preloads [${[...have]}] but imports [${[...need]}]`);
  }
}

console.table(tally);
console.log(`${lib.length} library kolams checked.`, fail ? `${fail} failures` : "All checks passed.");
process.exit(fail ? 1 : 0);
