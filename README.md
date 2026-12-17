# OpenKolam

A free, open-source kolam studio for the web.

A kolam is a drawing made on a grid of dots (pulli): a line that loops round every dot and, in the classic sikku kolam, closes on itself as one unbroken line. OpenKolam makes them, teaches you to draw them by hand, and shows the maths that holds them together.

## What is here

- **Library**: 279 kolams, from one dot to 9 × 9, including the traditional 1·3·5·3·1 diamonds. Each has a level from 1 to 5 for how hard it is to draw by hand. Filter by size, level and symmetry.
- **Studio**: generates a new single-line kolam on 5, 7 or 9 dots, with four-fold, mirror or half-turn symmetry, drawn in rice flour, batter or colour.
- **Learn**: twelve lessons, from one dot to nine by nine. For each kolam: watch it drawn, trace it with your finger, then draw it yourself on bare dots and check it.
- **Maths**: for any kolam, the rule behind it (every gap is a crossing or a mirror), why it is one line, its symmetry, and how many kolams its grid holds.
- **Use it**: printable practice sheets (dots, step by step, answer) and snippets to put a kolam on a web page.
- **Themes**: floors, background patterns, edges and drawing media.

Everything runs in the browser. There is no build step, no framework and no server code.

## Run it

You need [Node.js](https://nodejs.org) (any recent version) for the small local server; the site itself is plain HTML, CSS and JavaScript modules.

```
node tools/serve.mjs brand-site 5174
```

Then open http://localhost:5174.

Opening the HTML files straight from disk does not work, because browsers block JavaScript modules on `file://`.

## How it is organised

```
brand-site/         the site
  index.html        studio
  library.html      library
  learn.html        lessons
  maths.html        the maths sheet for one kolam
  use.html          print and embed
  themes.html       themes
  data/library.json the library (each kolam stored as its grid size, symmetry and crossing/mirror bits)
  js/               kolam-engine.js (grid, loops, generation), kolam-render.js (drawing),
                    kolam-walk.js (the line as strokes), kolam-math.js, difficulty.js, and one script per page
tools/              the local server, the checks, and scripts for the library and the icons
```

`data/library.json` is the library itself; each kolam is about 80 bytes. To add kolams on new
row layouts, `node ../tools/add-shape-kolams.mjs` for circles, hexagons, crosses and rings, `node ../tools/add-figure-kolams.mjs` for figures (a lamp, a pot, a fish … drawn as dot maps in FIGURES in kolam-engine.js), `node ../tools/add-pattern-kolams.mjs` for kolams drawn from patterns (bands, chains, spokes, nets, weaves), or to recompute every level and drawing time after changing how they are scored (run from `brand-site`):

```
node ../tools/add-row-kolams.mjs
node ../tools/add-levels.mjs
```

Before pushing, run the checks from the repository root. They test the engine, the loop-count
formula, and every kolam in the library:

```
node tools/check-engine.mjs
```

## How a kolam is made

Lay out the dots and look at the gap between every pair of neighbouring dots. At each gap the line either crosses straight through or turns back, like a mirror. Those choices, one bit per gap, decide the whole kolam: the line bounces between the mirrors and curls round the dots. A choice of bits that leaves a single closed line that goes round every dot is a single-line kolam. The engine searches these choices, keeping the ones with the symmetry you ask for.

## Credits

- Icons from [Lucide](https://lucide.dev) (ISC licence).
- Type: [Hind Madurai](https://fonts.google.com/specimen/Hind+Madurai) (SIL Open Font Licence), served by Google Fonts.

## Licence

MIT. See [LICENSE](LICENSE).
