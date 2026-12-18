// OpenKolam mini engine: square/rectangular grid mirror curves.
// Pure JS, no DOM. Works in the browser and in Node.
//
// Model
//   - Dots (pulli) sit at cell centres of a w x h grid. Coordinates are doubled
//     so everything is an integer: dot (i, j) is at (2i+1, 2j+1).
//   - Every cell holds 4 short diagonal "corner segments" that curl around its dot
//     (TR, BR, BL, TL). Each segment joins the midpoints of two sides of the cell.
//   - Every cell side is a "gap" between two neighbouring dots. An internal gap is
//     either CROSS (strands pass straight through diagonally) or MIRROR (strands
//     bounce back). The outer border always acts as a mirror.
//   - Tracing follows segment -> gap rule -> segment until it returns: one loop.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function gcd(a, b) {
  while (b) [a, b] = [b, a % b];
  return a;
}

const TR = 0, BR = 1, BL = 2, TL = 3;
const SIDES = [
  ["top", "right"],
  ["right", "bottom"],
  ["bottom", "left"],
  ["left", "top"],
];

/**
 * Dots set out in rows, written the way kolam books write them: "2-3-2" is a row of 2,
 * a row of 3, a row of 2.
 *   rows-2-3-2    straight (ner pulli): every dot sits directly over the one below. A row
 *                 is centred on the longest when it can be, otherwise it starts at the left.
 *   idukku-2-3-2  staggered (idukku pulli): every dot sits over a gap of the next row.
 *                 Staggered dots are a square grid turned 45°, so the engine works on the
 *                 square grid and the drawing is turned back (grid.tilt).
 * Returns { w, h, cells: [[i, j]], rows, tilt } or null if it is not a row pattern.
 */
export function rowLayout(shape) {
  // star-S: a six-pointed star in straight rows: two triangles 3S rows tall, one point up and
  // one down, laid over each other a third of the way in. A triangle widens by two dots every two
  // rows, so its sides rise at about 63°, close to the 60° of a true star, on the square grid.
  const st = /^star-(\d+)$/.exec(shape || "");
  if (st) {
    const S = +st[1];
    if (!(S >= 2 && S <= 5)) return null;
    const up = (j) => 2 * Math.ceil(j / 2) + 1;
    shape = "rows-" + Array.from({ length: 4 * S }, (_, j) => Math.max(j < 3 * S ? up(j) : 0, j >= S ? up(4 * S - 1 - j) : 0)).join("-");
  }
  const m = /^(rows|idukku)((?:-\d+)+)$/.exec(shape || "");
  if (!m) return null;
  const rows = m[2].slice(1).split("-").map(Number);
  if (!rows.length || rows.some((n) => !(n >= 1 && n <= 16))) return null;
  const cells = [];
  if (m[1] === "rows") {
    const w = Math.max(...rows);
    rows.forEach((n, j) => { const off = (w - n) % 2 ? 0 : (w - n) / 2; for (let i = 0; i < n; i++) cells.push([off + i, j]); });
    return { w, h: rows.length, cells, rows, tilt: false };
  }
  // Staggered: row r has dots at x = −(n−1), …, n−1 in steps of 2 (centred), nudged by one
  // where needed so that neighbouring rows interleave; then (x, r) → (u, v) = ((x+r)/2, (r−x)/2).
  const g = (rows[0] - 1) % 2;
  const pts = [];
  let turn = 1; // rows that must move a step go right and left in turn, to stay balanced
  rows.forEach((n, r) => {
    const want = (r + rows[0] - 1) % 2, shift = (n - 1) % 2 === want ? 0 : (turn = -turn, -turn);
    for (let k = 0; k < n; k++) { const x = -(n - 1) + 2 * k + shift + g; pts.push([(x + r) / 2, (r - x) / 2]); }
  });
  const u0 = Math.min(...pts.map((p) => p[0])), v0 = Math.min(...pts.map((p) => p[1]));
  for (const [u, v] of pts) cells.push([u - u0, v - v0]);
  return { w: Math.max(...cells.map((c) => c[0])) + 1, h: Math.max(...cells.map((c) => c[1])) + 1, cells, rows, tilt: true };
}

/**
 * Dots cut to an outline on the square grid, written name-size:
 *   circle-N        a round disc N dots across
 *   hex-N           a hexagon with sides of N dots: flat top and bottom, the other sides at 45°
 *   cross-A-N       a plus N dots across, its arms A dots wide
 *   star-N          an eight-pointed star N dots across: a square and a diamond laid over each other
 *   ring-O-N-H      outline O (square, diamond or circle) N across with a hole H across cut out
 *   ring-O-N-H-I    the same with an island I across left in the middle of the hole
 * N, H and I share a parity so everything stays centred. A missing dot is a border to the line,
 * so the line turns back at the edge of a hole as it does at the outside.
 * Returns { w, h, cells } or null.
 */
/**
 * Figures: the dots set out in the outline of a thing, the way a kolam for a festival or a
 * doorstep shows a lamp, a pot or a fish. Drawn as maps, one row of text per row of dots
 * (x a dot, . none). The sikku line runs round them, and the outline shows through it.
 * set groups them in the library: temple, gods, festival, lotus, animals, birds, puja, things.
 */
export const FIGURES = {
  lamp: { set: "puja", name: "Lamp", about: "Kuthu vilakku, the brass lamp: flame, bowl, stem and foot.", map: [
    ".....x.....",
    "....xxx....",
    "....xxx....",
    ".....x.....",
    "xxxxxxxxxxx",
    ".xxxxxxxxx.",
    "..xxxxxxx..",
    "....xxx....",
    "....xxx....",
    "....xxx....",
    "..xxxxxxx..",
    ".xxxxxxxxx.",
  ] },
  pot: { set: "things", name: "Pot", about: "The Pongal pot, mango leaves at its mouth, boiling over.", map: [
    ".x...x...x.",
    ".xx..x..xx.",
    "..xxxxxxx..",
    "....xxx....",
    "..xxxxxxx..",
    ".xxxxxxxxx.",
    "xxxxxxxxxxx",
    "xxxxxxxxxxx",
    ".xxxxxxxxx.",
    "..xxxxxxx..",
  ] },
  tower: { set: "temple", name: "Gopuram", about: "A temple tower: stepped tiers, the kalasam on top, the gate below.", map: [
    ".....x.....",
    "....xxx....",
    "...xxxxx...",
    "...xxxxx...",
    "..xxxxxxx..",
    "..xxxxxxx..",
    ".xxxxxxxxx.",
    ".xxxxxxxxx.",
    "xxxxxxxxxxx",
    "xxxx...xxxx",
    "xxxx...xxxx",
  ] },
  fish: { set: "animals", name: "Fish", about: "Meen, a sign of plenty: round body, forked tail.", map: [
    "....xxxx.....x",
    "..xxxxxxxx..xx",
    ".xxxxxxxxxxxxx",
    "xxxxxxxxxxxxx.",
    ".xxxxxxxxxxxxx",
    "..xxxxxxxx..xx",
    "....xxxx.....x",
  ] },
  butterfly: { set: "animals", name: "Butterfly", about: "Four wings that meet at a narrow body.", map: [
    "xxx.....xxx",
    "xxxx...xxxx",
    "xxxxx.xxxxx",
    ".xxxxxxxxx.",
    "...xxxxx...",
    ".xxxxxxxxx.",
    "xxxxx.xxxxx",
    "xxxx...xxxx",
    "xxx.....xxx",
  ] },
  lotus: { set: "lotus", name: "Lotus", about: "Thamarai: petals opening upward from a round heart.", map: [
    ".....x.....",
    "....xxx....",
    ".x..xxx..x.",
    ".xx.xxx.xx.",
    ".xxxxxxxxx.",
    "xxxxxxxxxxx",
    ".xxxxxxxxx.",
    "...xxxxx...",
    ".....x.....",
    "..xxxxxxx..",
  ] },
  bell: { set: "puja", name: "Bell", about: "The temple bell, its handle and tongue.", map: [
    ".....x.....",
    "....xxx....",
    "...xxxxx...",
    "...xxxxx...",
    "..xxxxxxx..",
    "..xxxxxxx..",
    ".xxxxxxxxx.",
    "xxxxxxxxxxx",
    ".....x.....",
  ] },
  mango: { set: "things", name: "Mango", about: "Manga, the paisley: a drop with its tip curled over.", map: [
    ".......xx..",
    ".....xxxx..",
    "...xxxxxxx.",
    "..xxxxxxxxx",
    ".xxxxxxxxxx",
    "xxxxxxxxxx.",
    "xxxxxxxxx..",
    ".xxxxxxx...",
    "..xxxxx....",
  ] },
  heart: { set: "things", name: "Heart", about: "Two rounds that meet in a point.", map: [
    ".xxx...xxx.",
    "xxxxx.xxxxx",
    "xxxxxxxxxxx",
    "xxxxxxxxxxx",
    ".xxxxxxxxx.",
    "..xxxxxxx..",
    "...xxxxx...",
    "....xxx....",
    ".....x.....",
  ] },
  kite: { set: "things", name: "Kite", about: "Pattam: a diamond on the wind, its tail behind.", map: [
    "....x......",
    "...xxx.....",
    "..xxxxx....",
    ".xxxxxxx...",
    "..xxxxx....",
    "...xxx.....",
    "....xx.....",
    ".....x.....",
    ".....xx....",
    "......x....",
  ] },
  flower: { set: "things", name: "Flower", about: "Poo: eight petals round a heart, a window between each pair.", map: [
    "....xxx....",
    "...xxxxx...",
    ".xx.xxx.xx.",
    "xxxx.x.xxxx",
    "xxxxxxxxxxx",
    "xxxx.x.xxxx",
    ".xx.xxx.xx.",
    "...xxxxx...",
    "....xxx....",
  ] },
  moon: { set: "things", name: "Crescent", about: "Pirai, the new moon: a curve thick in the middle, thin at the tips.", map: [
    "...xxxx..",
    ".xxxxx...",
    "xxxx.....",
    "xxx......",
    "xxx......",
    "xxxx.....",
    ".xxxxx...",
    "...xxxx..",
  ] },
  garland: { set: "things", name: "Thoranam", about: "The mango-leaf garland hung over a doorway.", map: [
    "xxxxxxxxxxxxxxx",
    "xxxxxxxxxxxxxxx",
    ".x...x...x...x.",
    "xxx.xxx.xxx.xxx",
    "xxx.xxx.xxx.xxx",
    ".x...x...x...x.",
  ] },
  elephant: { set: "animals", name: "Elephant", about: "Yaanai: the temple elephant, trunk curled.", map: [
    "...xxxx........",
    "..xxxxxxxxxxx..",
    ".xxxxxxxxxxxxx.",
    "xxxxxxxxxxxxxxx",
    "xx.xxxxxxxxxxxx",
    "x..xxxxxxxxxxx.",
    "x..xx.xx.xx.xx.",
    "x..xx.xx.xx.xx.",
    "xx.............",
  ] },
  cow: { set: "animals", name: "Cow", about: "Pasu, horned, as drawn for Maattu Pongal.", map: [
    "...........x.x.",
    "..........xxxx.",
    ".xxxxxxxxxxxxxx",
    "xxxxxxxxxxxxxx.",
    ".xxxxxxxxxxx...",
    ".xxxxxxxxxxx...",
    ".xx.xx..xx.xx..",
    ".xx.xx..xx.xx..",
  ] },
  turtle: { set: "animals", name: "Turtle", about: "Aamai, seen from above: shell, head, four feet.", map: [
    ".....xxx.....",
    "......x......",
    "..x.xxxxx.x..",
    "..xxxxxxxxx..",
    "...xxxxxxx...",
    "..xxxxxxxxx..",
    "...xxxxxxx...",
    "..xxxxxxxxx..",
    "..x.xxxxx.x..",
    "......x......",
  ] },
  cobra: { set: "animals", name: "Cobra", about: "Naagam: the hood spread, the body in an S below.", map: [
    "...xxxxx...",
    "..xxxxxxx..",
    ".xxxxxxxxx.",
    ".xxx.x.xxx.",
    ".xxxxxxxxx.",
    "..xxxxxxx..",
    "...xxxxx...",
    "....xxx....",
    "....xxx....",
    "...xxx.....",
    "..xxx......",
    "..xxx......",
    "...xxx.....",
    "....xxx....",
    ".....xxx...",
    ".....xxx...",
    "....xxx....",
  ] },
  peacock: { set: "birds", name: "Peacock", about: "Mayil, crested, its long tail sweeping behind.", map: [
    "..x.x..............",
    "..xxx..............",
    ".xxxx..............",
    "xxxxx..............",
    "..xxx..............",
    "..xxx..............",
    "..xxxxx............",
    "..xxxxxxxx.........",
    "...xxxxxxxxxx......",
    "....xxxxxxxxxxxx...",
    ".....xxxxxxxxxxxxxx",
    "......xx...xxxxxxxx",
    "......xx.......xxx.",
    ".....xxx...........",
  ] },
  swan: { set: "birds", name: "Swan", about: "Annam, long-necked, on the water.", map: [
    "..xx.........",
    ".xxxx........",
    "..xx.........",
    "..xx.........",
    "..xx...xx....",
    "..xxxxxxxxx..",
    "..xxxxxxxxxxx",
    "...xxxxxxxxx.",
    "....xxxxxxx..",
  ] },
  parrot: { set: "birds", name: "Parrot", about: "Kili, perched, its tail hanging.", map: [
    "..xxx.....",
    ".xxxxx....",
    "xxx.xx....",
    "x..xxxx...",
    "...xxxxx..",
    "...xxxxxx.",
    "....xxxxx.",
    "....xxxxx.",
    ".....xxx..",
    ".....xxx..",
    "......xx..",
    "......xx..",
    ".......x..",
  ] },
  kalasam: { set: "puja", name: "Kalasam", about: "The pot of the puja: a coconut on mango leaves.", map: [
    "....xxx....",
    "...xxxxx...",
    ".xx.xxx.xx.",
    "..xxxxxxx..",
    "....xxx....",
    "..xxxxxxx..",
    ".xxxxxxxxx.",
    "xxxxxxxxxxx",
    "xxxxxxxxxxx",
    ".xxxxxxxxx.",
    "...xxxxx...",
  ] },
  diya: { set: "puja", name: "Agal", about: "The small clay lamp of Karthigai.", map: [
    ".....x.....",
    "....xxx....",
    "....xxx....",
    ".....x.....",
    "xxxxxxxxxxx",
    ".xxxxxxxxx.",
    "...xxxxx...",
  ] },
  tulasi: { set: "puja", name: "Tulasi", about: "The tulasi plant in its raised stone pot.", map: [
    "..x.x.x..",
    "..xxxxx..",
    ".x.xxx.x.",
    ".xxxxxxx.",
    "...xxx...",
    ".xxxxxxx.",
    ".xxxxxxx.",
    ".xxxxxxx.",
    ".xxxxxxx.",
    "xxxxxxxxx",
  ] },
  plate: { set: "puja", name: "Aarti plate", about: "The plate of the aarti, a flame at its centre.", map: [
    "......x......",
    ".....xxx.....",
    "......x......",
    "...xxxxxxx...",
    ".xxxxxxxxxxx.",
    "xxxxxxxxxxxxx",
    ".xxxxxxxxxxx.",
    "...xxxxxxx...",
  ] },
  chariot: { set: "temple", name: "Chariot", about: "Ther, the temple car: a tiered canopy, bells hanging from the eaves, the shrine between its pillars, and two spoked wheels.", map: [
    "...........x...........",
    "..........xxx..........",
    "...........x...........",
    ".........xxxxx.........",
    "........xxxxxxx........",
    ".......xxxxxxxxx.......",
    "......xxxxxxxxxxx......",
    ".....xxxxxxxxxxxxx.....",
    "...xxxxxxxxxxxxxxxxx...",
    ".xxxxxxxxxxxxxxxxxxxxx.",
    "xxxxxxxxxxxxxxxxxxxxxxx",
    ".x..xx...xxxxx...xx..x.",
    ".x..xx...x...x...xx..x.",
    "xxx.xx...x...x...xx.xxx",
    "xxx.xx...xxxxx...xx.xxx",
    ".x..xx...........xx..x.",
    "..xxxxxxxxxxxxxxxxxxx..",
    ".xxxxxxxxxxxxxxxxxxxxx.",
    "..xxxxxxxxxxxxxxxxxxx..",
    "...xxxxx.......xxxxx...",
    "..xx.x.xx.....xx.x.xx..",
    ".xx..x..xx...xx..x..xx.",
    ".x...x...x...x...x...x.",
    ".xxxxxxxxx...xxxxxxxxx.",
    ".x...x...x...x...x...x.",
    ".xx..x..xx...xx..x..xx.",
    "..xx.x.xx.....xx.x.xx..",
    "...xxxxx.......xxxxx...",
  ] },
  temple: { set: "temple", name: "Temple", about: "Koil: the vimanam over the shrine, a row of pillars, the steps up.", map: [
    "......x......",
    ".....xxx.....",
    "....xxxxx....",
    ".....xxx.....",
    "...xxxxxxx...",
    "..xxxxxxxxx..",
    ".xxxxxxxxxxx.",
    "xxxxxxxxxxxxx",
    ".xx.xx.xx.xx.",
    ".xx.xx.xx.xx.",
    ".xx.xx.xx.xx.",
    "xxxxxxxxxxxxx",
    ".xxxxxxxxxxx.",
    "..xxxxxxxxx..",
  ] },
  mandapam: { set: "temple", name: "Mandapam", about: "The pillared hall, three kalasams on its roof.", map: [
    "..x...x...x..",
    ".xxx.xxx.xxx.",
    "xxxxxxxxxxxxx",
    "xxxxxxxxxxxxx",
    ".x..x...x..x.",
    ".x..x...x..x.",
    ".x..x...x..x.",
    "xxxxxxxxxxxxx",
  ] },
  vimanam: { set: "temple", name: "Vimanam", about: "The stepped tower over the sanctum, tier on tier to its dome.", map: [
    ".....x.....",
    "....xxx....",
    "...xxxxx...",
    "....xxx....",
    "..xxxxxxx..",
    "...xxxxx...",
    ".xxxxxxxxx.",
    "..xxxxxxx..",
    "xxxxxxxxxxx",
    ".xxxxxxxxx.",
    ".xx.xxx.xx.",
    ".xx.xxx.xx.",
    "xxxxxxxxxxx",
  ] },
  sthambam: { set: "temple", name: "Lamp pillar", about: "Deepa sthambam, the tall lamp post before a temple, lit tier by tier.", map: [
    "...x...",
    "..xxx..",
    "...x...",
    ".xxxxx.",
    "...x...",
    "..xxx..",
    "...x...",
    ".xxxxx.",
    "...x...",
    "..xxx..",
    "...x...",
    "xxxxxxx",
    ".xxxxx.",
  ] },
  openlotus: { set: "lotus", name: "Open lotus", about: "Thamarai in full bloom, its outer petals turned back.", map: [
    "......x......",
    ".....xxx.....",
    ".x...xxx...x.",
    ".xx..xxx..xx.",
    ".xxx.xxx.xxx.",
    "..xxxxxxxxx..",
    "xx.xxxxxxx.xx",
    ".xxxxxxxxxxx.",
    "..xxxxxxxxx..",
    "....xxxxx....",
  ] },
  bud: { set: "lotus", name: "Lotus bud", about: "A closed bud on its stem, two leaves below.", map: [
    "...x...",
    "..xxx..",
    ".xxxxx.",
    ".xxxxx.",
    "xxxxxxx",
    ".xxxxx.",
    "..xxx..",
    "...x...",
    "xx.x.xx",
    ".xxxxx.",
  ] },
  maadam: { set: "puja", name: "Tulasi maadam", about: "The tulasi in its stepped stone stand, a niche for the lamp.", map: [
    ".x.x.x.",
    ".xxxxx.",
    "x.xxx.x",
    "xxxxxxx",
    "..xxx..",
    ".xxxxx.",
    ".xx.xx.",
    ".xxxxx.",
    "xxxxxxx",
    "xxxxxxx",
  ] },
  tulasilamps: { set: "puja", name: "Tulasi with lamps", about: "The tulasi stand with a lit lamp either side.", map: [
    "...x.x.x...",
    "...xxxxx...",
    "..x.xxx.x..",
    "..xxxxxxx..",
    "....xxx....",
    "x..xxxxx..x",
    "xx.xxxxx.xx",
    "xx.xxxxx.xx",
    ".xxxxxxxxx.",
    "xxxxxxxxxxx",
  ] },
  vel: { set: "gods", name: "Muruga's vel", about: "The vel, Muruga's spear: a leaf-shaped blade on a long shaft.", map: [
    "....x....",
    "...xxx...",
    "..xxxxx..",
    ".xxxxxxx.",
    ".xxxxxxx.",
    "..xxxxx..",
    "...xxx...",
    "....x....",
    "..xxxxx..",
    "....x....",
    "....x....",
    "....x....",
    "....x....",
    "...xxx...",
  ] },
  trishul: { set: "gods", name: "Trident", about: "Shiva's trishulam, three prongs over a long shaft.", map: [
    "x...x...x",
    "x...x...x",
    "xx.xxx.xx",
    ".xxxxxxx.",
    "..xxxxx..",
    "....x....",
    "...xxx...",
    "....x....",
    "....x....",
    "....x....",
    "....x....",
    "...xxx...",
  ] },
  linga: { set: "gods", name: "Shiva lingam", about: "The lingam on its pedestal, the spout to one side.", map: [
    "....xxx......",
    "...xxxxx.....",
    "...xxxxx.....",
    "...xxxxx.....",
    ".xxxxxxxxx...",
    "xxxxxxxxxxxxx",
    ".xxxxxxxxx...",
    "..xxxxxxx....",
    "...xxxxx.....",
    ".xxxxxxxxx...",
  ] },
  veena: { set: "gods", name: "Veena", about: "Saraswati's veena: the pegbox, a small gourd, the fretted neck and the round body.", map: [
    "...x...",
    "..xxx..",
    "...x...",
    "..xxx..",
    ".xxxxx.",
    "..xxx..",
    "...x...",
    "...x...",
    "..xxx..",
    "...x...",
    "...x...",
    "..xxx..",
    "...x...",
    ".xxxxx.",
    "xxxxxxx",
    "xxxxxxx",
    "xxxxxxx",
    ".xxxxx.",
    "..xxx..",
  ] },
  flute: { set: "gods", name: "Krishna's flute", about: "The bansuri with its finger holes and a hanging tassel.", map: [
    ".xxxxxxxxxxxxxxx.",
    "xx.x.x.x.x.xxxxxx",
    ".xxxxxxxxxxxxxxx.",
    "...........x.....",
    "..........xxx....",
    "..........x.x....",
  ] },
  feather: { set: "gods", name: "Peacock feather", about: "Mayil peeli, the feather Krishna wears: its eye and its barbs.", map: [
    "...xxx...",
    "..xxxxx..",
    ".xxxxxxx.",
    "xxxx.xxxx",
    ".xxxxxxx.",
    "..xxxxx..",
    "...xxx...",
    ".x..x..x.",
    ".xx.x.xx.",
    "..xxxxx..",
    ".x..x..x.",
    ".xx.x.xx.",
    "..xxxxx..",
    "....x....",
    "....x....",
    "....x....",
  ] },
  damaru: { set: "gods", name: "Damaru", about: "Shiva's hourglass drum, its cord tied round the waist.", map: [
    "xxxxxxxxx",
    "xxxxxxxxx",
    ".xxxxxxx.",
    "..xxxxx..",
    "...xxx...",
    "xxxxxxxxx",
    "...xxx...",
    "..xxxxx..",
    ".xxxxxxx.",
    "xxxxxxxxx",
    "xxxxxxxxx",
  ] },
  chakra: { set: "gods", name: "Vishnu's chakra", about: "The sudarshana chakra: rim, hub and spokes, points round its edge.", map: [
    ".....x.....",
    "...xxxxx...",
    "..xx.x.xx..",
    ".xx..x..xx.",
    ".x...x...x.",
    "xxxxxxxxxxx",
    ".x...x...x.",
    ".xx..x..xx.",
    "..xx.x.xx..",
    "...xxxxx...",
    ".....x.....",
  ] },
  om: { set: "gods", name: "Om", about: "Om: the three curves, the crescent and the bindu above.", map: [
    "..........x..",
    "........x.x.x",
    "........xxxxx",
    "xxxxx.....xx.",
    "xxxxxx....xx.",
    "....xx....xx.",
    "..xxxx...xxx.",
    "..xxxxxxxxx..",
    "....xx.......",
    "....xx.......",
    "xxxxxx.......",
    "xxxxx........",
  ] },
  conch: { set: "gods", name: "Conch", about: "Vishnu's shankham, its spiral turning inside.", map: [
    "....xxx....",
    "...xxxxx...",
    "..xxxxxxx..",
    "..xx...xxx.",
    ".xx.xxx.xxx",
    ".xx.x.x.xxx",
    ".xx.xx..xx.",
    "..xx.xxxxx.",
    "..xxx.xxx..",
    "...xx.xx...",
    "...xxxxx...",
    "....xxx....",
    ".....x.....",
  ] },
  modakam: { set: "gods", name: "Modakam", about: "Ganesha's sweet dumpling, pleated up to its peak.", map: [
    ".....x.....",
    "....xxx....",
    "...xxxxx...",
    "..xx.x.xx..",
    ".xx.xxx.xx.",
    ".xxxxxxxxx.",
    "xxxxxxxxxxx",
    "xxxxxxxxxxx",
    ".xxxxxxxxx.",
    "..xxxxxxx..",
  ] },
  nandi: { set: "gods", name: "Nandi", about: "Shiva's bull, seated, his hump high and horns up.", map: [
    "..x.x..........",
    "..xxx...xxx....",
    ".xxxxx.xxxxx...",
    "xxxxxxxxxxxxxx.",
    "xxx.xxxxxxxxxxx",
    "..xxxxxxxxxxxxx",
    "..xxxxxxxxxxxx.",
    ".xxxxxxxxxxxxxx",
    "xxxxxxxxxxxxxxx",
  ] },
  gadha: { set: "gods", name: "Mace", about: "Hanuman's gadha: the round head on its handle.", map: [
    "....x....",
    "...xxx...",
    ".xxxxxxx.",
    "xxxxxxxxx",
    "xxxxxxxxx",
    "xxxxxxxxx",
    ".xxxxxxx.",
    "...xxx...",
    "....x....",
    "....x....",
    "...xxx...",
    "....x....",
    "....x....",
    "....x....",
    "...xxx...",
  ] },
  bow: { set: "gods", name: "Bow and arrow", about: "Rama's kodandam, strung, an arrow set on it.", map: [
    "xx...........",
    "x.xx.........",
    "x..xx........",
    "x...x....x...",
    "x...x....xx..",
    "xxxxxxxxxxxxx",
    "x...x....xx..",
    "x...x....x...",
    "x..xx........",
    "x.xx.........",
    "xx...........",
  ] },
  butterpot: { set: "gods", name: "Butter pot", about: "Krishna's uri: the pot of butter hung in its rope sling.", map: [
    "....x....",
    "..xxxxx..",
    "..x...x..",
    "..x...x..",
    ".xxxxxxx.",
    "xxxxxxxxx",
    "xxxxxxxxx",
    "xxxxxxxxx",
    ".xxxxxxx.",
    "..xxxxx..",
  ] },
  mouse: { set: "gods", name: "Ganesha's mouse", about: "Mooshikam, Ganesha's mount: pointed nose, round ears, a long tail.", map: [
    "...xx..........",
    "..xxxx...xxx...",
    ".xxxxxxxxxxxx..",
    "xxxxxxxxxxxxxx.",
    ".xxxxxxxxxxxxx.",
    "..x.x....x.x.xx",
  ] },
  thoranam: { set: "puja", name: "Mango leaf thoranam", about: "The string of mango leaves tied over a doorway.", map: [
    "xxxxxxxxxxxxxxxxxxx",
    ".x...x...x...x...x.",
    "xxx.xxx.xxx.xxx.xxx",
    "xxx.xxx.xxx.xxx.xxx",
    ".x...x...x...x...x.",
  ] },
  pongalpot: { set: "festival", name: "Pongal pot", about: "The pongal pot boiling over on its hearth, sugarcane either side.", map: [
    "x....x.x.x....x",
    "xx..xxxxxxx..xx",
    "x....xxxxx....x",
    "x...xxxxxxx...x",
    "xx.xxxxxxxxx.xx",
    "x.xxxxxxxxxxx.x",
    "x.xxxxxxxxxxx.x",
    "x.xxxxxxxxxxx.x",
    "xx.xxxxxxxxx.xx",
    "x...xxxxxxx...x",
    "x..x.x...x.x..x",
    "xxxxxxxxxxxxxxx",
  ] },
  sun: { set: "festival", name: "Sun", about: "Suryan, thanked at Pongal: the round sun and its rays.", map: [
    ".......x.......",
    ".......x.......",
    ".xx....x....xx.",
    "..xx.xxxxx.xx..",
    "...xxxxxxxxx...",
    "...xxxxxxxxx...",
    "..xxxxxxxxxxx..",
    "xxxxxxxxxxxxxxx",
    "..xxxxxxxxxxx..",
    "...xxxxxxxxx...",
    "...xxxxxxxxx...",
    "..xx.xxxxx.xx..",
    ".xx....x....xx.",
    ".......x.......",
    ".......x.......",
  ] },
  deepams: { set: "festival", name: "Karthigai lamps", about: "Three agal lamps lit in a row for Karthigai deepam.", map: [
    "..x.....x.....x..",
    ".xxx...xxx...xxx.",
    "..x.....x.....x..",
    "xxxxx.xxxxx.xxxxx",
    ".xxx...xxx...xxx.",
    "xxxxxxxxxxxxxxxxx",
  ] },
  lantern: { set: "festival", name: "Star lantern", about: "The kandil hung at the door for Diwali and Karthigai, tassels below.", map: [
    ".....x.....",
    ".....x.....",
    "....xxx....",
    "...xxxxx...",
    "xxxxxxxxxxx",
    ".xxxxxxxxx.",
    "..xxxxxxx..",
    ".xxxxxxxxx.",
    "xxxxxxxxxxx",
    "...xxxxx...",
    "...x.x.x...",
    "...x.x.x...",
  ] },
  poovanam: { set: "festival", name: "Flowerpot", about: "The Diwali poovanam: a cone throwing up a fountain of sparks.", map: [
    ".x..x..x.",
    ".xx.x.xx.",
    "..xxxxx..",
    "...xxx...",
    "....x....",
    "...xxx...",
    "..xxxxx..",
    ".xxxxxxx.",
    "xxxxxxxxx",
  ] },
  rocket: { set: "festival", name: "Rocket", about: "A Diwali rocket on its stick.", map: [
    "..x..",
    ".xxx.",
    ".xxx.",
    ".xxx.",
    ".xxx.",
    "xxxxx",
    "x.x.x",
    "..x..",
    "..x..",
    "..x..",
    "..x..",
  ] },
  kolu: { set: "festival", name: "Kolu steps", about: "The Navaratri kolu: dolls set out on stepped shelves.", map: [
    "....x.x.x....",
    "....xxxxx....",
    "..x.xxxxx.x..",
    "..xxxxxxxxx..",
    "x.xxxxxxxxx.x",
    "xxxxxxxxxxxxx",
  ] },
  boat: { set: "festival", name: "Snake boat", about: "The Onam chundan vallam, its stern raised high.", map: [
    "x...............",
    "xx..............",
    ".xx.............",
    "..xxxxxxxxxxxxxx",
    "...xxxxxxxxxxxx.",
    ".....xxxxxxxxx..",
  ] },
  xmastree: { set: "festival", name: "Christmas tree", about: "A star on top and three tiers of branches.", map: [
    ".....x.....",
    "....xxx....",
    ".....x.....",
    "....xxx....",
    "...xxxxx...",
    "..xxxxxxx..",
    "....xxx....",
    "...xxxxx...",
    "..xxxxxxx..",
    ".xxxxxxxxx.",
    "xxxxxxxxxxx",
    "....xxx....",
    "....xxx....",
  ] },
  kudai: { set: "festival", name: "Festival umbrella", about: "The silk kudai carried over the deity in a festival procession.", map: [
    ".....x.....",
    "...xxxxx...",
    ".xxxxxxxxx.",
    "xxxxxxxxxxx",
    ".x.x.x.x.x.",
    ".....x.....",
    ".....x.....",
    ".....x.....",
    "...xxx.....",
    "...x.......",
  ] },
};

export function shapeLayout(shape) {
  const fig = /^figure-([a-z]+)$/.exec(shape || "");
  if (fig) {
    const map = FIGURES[fig[1]]?.map;
    if (!map) return null;
    const cells = [];
    map.forEach((row, j) => [...row].forEach((c, i) => { if (c === "x") cells.push([i, j]); }));
    return { w: Math.max(...map.map((r) => r.length)), h: map.length, cells };
  }
  const m = /^(circle|hex|cross|ring-(?:square|diamond|circle))((?:-\d+)+)$/.exec(shape || "");
  if (!m) return null;
  const n = m[2].slice(1).split("-").map(Number), kind = m[1];
  const inside = {
    square: (dx, dy, c) => Math.max(Math.abs(dx), Math.abs(dy)) <= c,
    diamond: (dx, dy, c) => Math.abs(dx) + Math.abs(dy) <= c,
    circle: (dx, dy, c) => dx * dx + dy * dy <= (c + 0.5) * (c + 0.5) - 0.25,
  };
  let w, h, test;
  if (kind === "circle" && n.length === 1) { w = h = n[0]; test = (dx, dy) => inside.circle(dx, dy, (w - 1) / 2); }
  else if (kind === "hex" && n.length === 1) {
    const N = n[0]; w = 3 * N - 2; h = 2 * N - 1;
    test = (dx, dy) => Math.abs(dx) <= (w - 1) / 2 - Math.abs(dy);
  } else if (kind === "cross" && n.length === 2 && n[0] % 2 === n[1] % 2 && n[0] < n[1]) {
    w = h = n[1]; const a = (n[0] - 1) / 2, c = (w - 1) / 2;
    test = (dx, dy) => (Math.abs(dx) <= a || Math.abs(dy) <= a) && inside.square(dx, dy, c);
  } else if (kind === "star" && n.length === 1) {
    w = h = n[0]; const c = (w - 1) / 2, s = Math.floor(c * 0.6);
    test = (dx, dy) => inside.square(dx, dy, s) || inside.diamond(dx, dy, c);
  } else if (kind.startsWith("ring") && (n.length === 2 || n.length === 3) && n.every((v) => v % 2 === n[0] % 2) && n[0] > n[1] + 2 && (n.length < 3 || n[1] > n[2] + 2)) {
    const f = inside[kind.slice(5)]; w = h = n[0];
    const [c, ch, ci] = n.map((v) => (v - 1) / 2);
    test = (dx, dy) => f(dx, dy, c) && (!f(dx, dy, ch) || (n.length === 3 && f(dx, dy, ci)));
  } else return null;
  if (!(w >= 3 && w <= 21 && h <= 21)) return null;
  const cells = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (test(i - (w - 1) / 2, j - (h - 1) / 2)) cells.push([i, j]);
  return { w, h, cells };
}

/**
 * A w × h grid of dots. With { shape: "diamond" } (w = h, odd) only the dots within
 * |i − c| + |j − c| ≤ c are set: the traditional rows 1·3·5·3·1. With a row pattern
 * (see rowLayout) only those dots are set. A gap next to a missing dot acts like the
 * border: the line turns back there. With { cells, shape: "custom" }, any dots at all.
 */
export function createGrid(w, h = w, { shape, cells } = {}) {
  // cells: any set of dots [i, j] in a w × h box (the playground). Give a shape name with it.
  const L = cells ? { w, h, cells } : rowLayout(shape) || shapeLayout(shape);
  if (L) { w = L.w; h = L.h; }
  const W = 2 * w, H = 2 * h, c = (w - 1) / 2;
  const present = new Uint8Array(w * h);
  if (L) for (const [i, j] of L.cells) present[j * w + i] = 1;
  else for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) present[j * w + i] = shape === "diamond" ? +(Math.abs(i - c) + Math.abs(j - c) <= c) : 1;
  const has = (i, j) => i >= 0 && j >= 0 && i < w && j < h && present[j * w + i] === 1;
  const segCount = w * h * 4;
  const portCount = segCount * 2;
  const px = new Float64Array(portCount);
  const py = new Float64Array(portCount);
  const port = (i, j, corner, side) =>
    ((j * w + i) * 4 + corner) * 2 + (SIDES[corner][0] === side ? 0 : 1);

  const edges = [];
  const internal = [];
  const add = (e) => {
    for (const p of e.mirror) { px[p] = e.x; py[p] = e.y; }
    e.index = e.internal ? internal.length : -1;
    if (e.internal) internal.push(e);
    edges.push(e);
  };

  // Vertical gaps (between left and right neighbours)
  for (let j = 0; j < h; j++) {
    for (let i = 0; i <= w; i++) {
      const L = has(i - 1, j) ? [port(i - 1, j, TR, "right"), port(i - 1, j, BR, "right")] : null;
      const R = has(i, j) ? [port(i, j, TL, "left"), port(i, j, BL, "left")] : null;
      if (!L && !R) continue;
      const e = { x: 2 * i, y: 2 * j + 1, dir: "v", internal: !!(L && R), mirror: [] };
      if (L) e.mirror.push(L[0], L[1]);
      if (R) e.mirror.push(R[0], R[1]);
      // L.TR continues into R.BL, L.BR continues into R.TL
      if (e.internal) e.cross = [L[0], R[1], L[1], R[0]];
      add(e);
    }
  }
  // Horizontal gaps (between upper and lower neighbours)
  for (let j = 0; j <= h; j++) {
    for (let i = 0; i < w; i++) {
      const U = has(i, j - 1) ? [port(i, j - 1, BL, "bottom"), port(i, j - 1, BR, "bottom")] : null;
      const D = has(i, j) ? [port(i, j, TL, "top"), port(i, j, TR, "top")] : null;
      if (!U && !D) continue;
      const e = { x: 2 * i + 1, y: 2 * j, dir: "h", internal: !!(U && D), mirror: [] };
      if (U) e.mirror.push(U[0], U[1]);
      if (D) e.mirror.push(D[0], D[1]);
      // U.BR continues into D.TL, U.BL continues into D.TR
      if (e.internal) e.cross = [U[1], D[0], U[0], D[1]];
      add(e);
    }
  }

  const keyIndex = new Map(internal.map((e) => [e.x + "," + e.y, e.index]));
  const dots = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (has(i, j)) dots.push([2 * i + 1, 2 * j + 1]);

  return { w, h, W, H, shape, present, segCount, portCount, px, py, edges, internal, keyIndex, dots, rows: L?.rows || null, tilt: !!L?.tilt, free: !!L };
}

export function emptyState(grid) {
  return new Uint8Array(grid.internal.length); // 0 = cross, 1 = mirror
}

function buildLinks(grid, state) {
  const link = new Int32Array(grid.portCount);
  for (const e of grid.edges) {
    const p = e.internal && !state[e.index] ? e.cross : e.mirror;
    link[p[0]] = p[1]; link[p[1]] = p[0];
    if (p.length > 2) { link[p[2]] = p[3]; link[p[3]] = p[2]; }
  }
  return link;
}

/** Walk every loop. Returns { count, loops: [{ points, segments }], loopOf }. */
export function trace(grid, state, { points = true } = {}) {
  const link = buildLinks(grid, state);
  const seen = new Uint8Array(grid.segCount);
  // Cells without a dot have no line in them.
  if (grid.shape) for (let k = 0; k < grid.present.length; k++) if (!grid.present[k]) seen.fill(1, k * 4, k * 4 + 4);
  const loopOf = new Int32Array(grid.segCount);
  const loops = [];
  for (let s0 = 0; s0 < grid.segCount; s0++) {
    if (seen[s0]) continue;
    const id = loops.length;
    const pts = points ? [] : null;
    let segments = 0;
    const start = s0 * 2;
    let p = start;
    do {
      const s = p >> 1;
      seen[s] = 1;
      loopOf[s] = id;
      segments++;
      if (pts) pts.push([grid.px[p], grid.py[p]]);
      p = link[p ^ 1]; // leave by the other end, cross the gap into the next segment
    } while (p !== start);
    loops.push({ points: pts, segments });
  }
  return { count: loops.length, loops, loopOf };
}

export function countLoops(grid, state) {
  return trace(grid, state, { points: false }).count;
}

// ---- Symmetry -------------------------------------------------------------

const OPS = (W, H) => ({
  id: (x, y) => [x, y], r90: (x, y) => [W - y, x], r180: (x, y) => [W - x, H - y], r270: (x, y) => [y, W - x],
  mx: (x, y) => [W - x, y], my: (x, y) => [x, H - y], tr: (x, y) => [y, x], at: (x, y) => [W - y, W - x],
});

/** Does this move carry every dot and every gap of the grid onto the grid? */
export function keepsGrid(grid, op) {
  const dots = new Set(grid.dots.map((d) => d + ""));
  return grid.dots.every(([x, y]) => dots.has(op(x, y) + "")) && grid.internal.every((e) => grid.keyIndex.has(op(e.x, e.y).join(",")));
}

function symOps(grid, sym) {
  const { W, H } = grid;
  if (grid.free) {
    // A row layout or an outline keeps only some of the square's moves; take the largest group of the
    // kind asked for that it allows (a mirror may be an axis or a diagonal).
    const o = OPS(W, H), sq = W === H;
    const choices = {
      c4: [sq && ["id", "r90", "r180", "r270"], ["id", "r180"]],
      d2: [["id", "mx", "my", "r180"], sq && ["id", "tr", "at", "r180"], ["id", "mx"], ["id", "my"], sq && ["id", "tr"], sq && ["id", "at"]],
      c2: [["id", "r180"]],
    }[sym] || [];
    for (const names of choices) if (names && names.every((n) => keepsGrid(grid, o[n]))) return names.map((n) => o[n]);
    return [o.id];
  }
  const id = (x, y) => [x, y];
  const r90 = (x, y) => [W - y, x];
  const r180 = (x, y) => [W - x, H - y];
  const r270 = (x, y) => [y, W - x];
  const mx = (x, y) => [W - x, y];
  const my = (x, y) => [x, H - y];
  const tr = (x, y) => [y, x];
  const at = (x, y) => [W - y, W - x];
  switch (sym) {
    case "c2": return [id, r180];
    case "d2": return [id, mx, my, r180];
    case "d2d": return [id, tr, at, r180];
    case "mx": return [id, mx];
    case "my": return [id, my];
    case "md": return [id, tr];
    case "ma": return [id, at];
    case "c4": return [id, r90, r180, r270];
    case "d4": return [id, r90, r180, r270, mx, my, tr, at];
    default: return [id];
  }
}

export function normalizeSymmetry(grid, sym) {
  if (grid.free) {
    const n = symOps(grid, sym).length;
    return n === 1 ? "none" : sym === "c4" && n === 2 ? "c2" : sym;
  }
  if (grid.w !== grid.h && (sym === "c4" || sym === "d4")) return sym === "c4" ? "c2" : "d2";
  return sym || "none";
}

/**
 * The symmetry codes, and the four kinds the site names:
 *   c4 turning (quarter turns), d4 turning and every mirror,
 *   d2 both axis mirrors, d2d both diagonal mirrors, mx / my / md / ma a single mirror
 *   (vertical axis, horizontal axis, main diagonal, anti-diagonal), c2 half-turn, none.
 */
export const SYM_KIND = { c4: "c4", d4: "c4", d2: "d2", d2d: "d2", mx: "d2", my: "d2", md: "d2", ma: "d2", c2: "c2" };
export const symKind = (sym) => SYM_KIND[sym] || "none";

/** Groups internal gaps that must always share a state under the symmetry. */
export function computeOrbits(grid, symmetry = "none") {
  const sym = normalizeSymmetry(grid, symmetry);
  const ops = symOps(grid, sym);
  const orbitOf = new Int32Array(grid.internal.length).fill(-1);
  const orbits = [];
  for (const e of grid.internal) {
    if (orbitOf[e.index] >= 0) continue;
    const set = new Set();
    for (const op of ops) {
      const [x, y] = op(e.x, e.y);
      const k = grid.keyIndex.get(x + "," + y);
      if (k === undefined) throw new Error("symmetry maps gap off the grid");
      set.add(k);
    }
    const orbit = [...set];
    for (const k of orbit) orbitOf[k] = orbits.length;
    orbits.push(orbit);
  }
  return { orbits, orbitOf, symmetry: sym };
}

export function flipOrbit(state, orbit) {
  for (const k of orbit) state[k] ^= 1;
}

// ---- Generator ------------------------------------------------------------

/**
 * Make a kolam: random symmetric gap states, then greedily flip gap orbits that
 * reduce the loop count until it is one continuous line (or no flip helps,
 * in which case we restart from fresh randomness; the best result is kept).
 */
export function generate({
  w = 7, h = w, seed = 1, symmetry = "c4", density = 0.4, singleLoop = true, attempts = 60, shape, grid: given,
} = {}) {
  const grid = given || createGrid(w, h, { shape });
  const sym = computeOrbits(grid, symmetry);
  const rand = mulberry32(seed);
  let best = null;
  for (let a = 0; a < attempts; a++) {
    const state = emptyState(grid);
    sym.orbits.forEach((o) => { if (rand() < density) flipOrbit(state, o); });
    let count = countLoops(grid, state);
    if (singleLoop) {
      while (count > 1) {
        const better = [];
        for (const o of sym.orbits) {
          flipOrbit(state, o);
          const n = countLoops(grid, state);
          flipOrbit(state, o);
          if (n < count) better.push([o, n]);
        }
        if (!better.length) break;
        const [o, n] = better[Math.floor(rand() * better.length)];
        flipOrbit(state, o);
        count = n;
      }
    }
    if (!best || count < best.count) best = { state, count };
    if (best.count === 1 || !singleLoop) break;
  }
  return { grid, ...sym, state: best.state, count: best.count, seed, w, h, density };
}

// ---- Geometry -------------------------------------------------------------

/**
 * SVG path for one traced loop.
 *   "arc"      classic kolam: circular arcs around dots, straight diagonals through
 *              crossings. The circle around each dot touches all four diagonals at
 *              their midpoints, so arcs and lines join smoothly (teardrops, petals).
 *   "smooth"   quadratic curves through the gap points.
 *   "straight" the raw traced polyline.
 */
export function pathD(points, style = "arc") {
  if (style === true) style = "smooth";
  if (style === false) style = "straight";
  const f = (v) => +v.toFixed(3);
  const k = points.length;
  if (style === "straight") return "M" + points.map((p) => f(p[0]) + " " + f(p[1])).join("L") + "Z";
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  if (style === "arc") {
    const r = f(Math.SQRT1_2);
    const P = (i) => points[i % k];
    const M = (i) => mid(P(i), P(i + 1)); // midpoint of segment i = tangent point
    const m0 = M(0);
    let d = `M${f(m0[0])} ${f(m0[1])}`;
    for (let i = 0; i < k; i++) {
      const a = P(i), b = P(i + 1), c = P(i + 2);
      const m1 = M(i), m2 = M(i + 1);
      const turn = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
      if (Math.abs(turn) < 1e-9) {
        d += `L${f(m2[0])} ${f(m2[1])}`; // crossing: carry straight on
      } else {
        // bounce: curl round the dot between the two opposite sides a and c
        const cx = (a[0] + c[0]) / 2, cy = (a[1] + c[1]) / 2;
        const sweep = (m1[0] - cx) * (m2[1] - cy) - (m1[1] - cy) * (m2[0] - cx) > 0 ? 1 : 0;
        d += `A${r} ${r} 0 0 ${sweep} ${f(m2[0])} ${f(m2[1])}`;
      }
    }
    return d + "Z";
  }
  const m0 = mid(points[k - 1], points[0]);
  let d = `M${f(m0[0])} ${f(m0[1])}`;
  for (let i = 0; i < k; i++) {
    const p = points[i];
    const m = mid(p, points[(i + 1) % k]);
    d += `Q${f(p[0])} ${f(p[1])} ${f(m[0])} ${f(m[1])}`;
  }
  return d + "Z";
}
