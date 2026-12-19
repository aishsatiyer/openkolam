// Keeps OpenKolam fast and working offline. The first visit saves every page, script, style,
// font and the library. After that, pages open from the saved copy at once while the network is
// asked behind them; if anything has changed, every file is fetched afresh together, so the next
// visit is the new version whole, never old pages with new scripts. KaTeX, which never changes at
// its address, comes from the saved copy first. On this computer (localhost) the network comes
// first, so edits show on reload.
// tools/check-engine.mjs checks that FILES lists every file of the site.
const CACHE = "openkolam-4";
const FILES = [
  "./", "index.html", "library.html", "learn.html", "playground.html", "pulli.html", "maths.html", "mathematics.html", "themes.html",
  "use.html", "about.html", "basics.html", "blog.html", "history.html",
  "styles.css", "fonts.css", "manifest.webmanifest", "favicon.ico", "data/library.json",
  "img/icon-48.png", "img/icon-180.png", "img/icon-192.png", "img/icon-512.png",
  "js/difficulty.js", "js/icons.js", "js/kolam-engine.js", "js/kolam-math.js", "js/kolam-motifs.js", "js/kolam-radial.js", "js/kolam-padi.js", "js/playground.js", "js/powder.js", "js/pulli.js", "js/kolam-render.js",
  "js/kolam-walk.js", "js/learn.js", "js/lessons.js", "js/lib-data.js", "js/library.js", "js/main.js",
  "js/mathematics.js", "js/maths.js", "js/theme.js", "js/themes.js", "js/use.js", "js/wordmark.js",
  "fonts/HindMadurai-latin-400.woff2", "fonts/HindMadurai-latin-500.woff2", "fonts/HindMadurai-latin-600.woff2",
  "fonts/HindMadurai-latin-ext-400.woff2", "fonts/HindMadurai-latin-ext-500.woff2", "fonts/HindMadurai-latin-ext-600.woff2",
  "fonts/HindMadurai-tamil-400.woff2", "fonts/HindMadurai-tamil-500.woff2", "fonts/HindMadurai-tamil-600.woff2",
  "fonts/JetBrainsMono-latin-var.woff2", "fonts/JetBrainsMono-latin-ext-var.woff2",
];
// From another site: KaTeX, for the mathematics pages (its fonts are read out of its sheet).
const FAR = [
  "https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.css",
  "https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.js",
];

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(FILES);
    // The far files are a nicety: offline without them, the maths shows as plain text.
    for (const url of FAR) {
      try {
        const r = await fetch(url);
        if (!r.ok) continue;
        await c.put(url, r.clone());
        if (url.endsWith(".css")) {
          const css = await r.text();
          const inner = [...css.matchAll(/url\(([^)]+)\)/g)].map((m) => new URL(m[1].replace(/["']/g, ""), url).href);
          await Promise.all(inner.map((u) => fetch(u).then((f) => f.ok && c.put(u, f)).catch(() => {})));
        }
      } catch {}
    }
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === location.origin) e.respondWith(LOCAL ? nearFirst(req) : savedThenCheck(e, req));
  else if (/cdnjs\.cloudflare\.com/.test(url.hostname)) e.respondWith(savedFirst(req));
});

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

/** The saved copy at once, and the network asked behind it. Falls back to the network when
 *  nothing is saved yet. */
async function savedThenCheck(e, req) {
  const c = await caches.open(CACHE);
  const hit = (await c.match(req)) || (await c.match(req, { ignoreSearch: true }));
  if (!hit) return nearFirst(req);
  e.waitUntil(check(c, req, hit.clone()));
  return hit;
}

/** Ask the network for one file; if it has changed, fetch every file afresh, together. */
let refreshing = null;
async function check(c, req, old) {
  try {
    // By address: a page request (mode "navigate") cannot be sent again with options.
    const r = await fetch(req.url, { cache: "no-cache" });
    if (!r.ok) return;
    const tag = (x) => x.headers.get("etag") || x.headers.get("last-modified") || "";
    let changed = tag(r) !== tag(old) || !tag(r);
    if (!tag(r)) changed = (await r.clone().text()) !== (await old.clone().text());
    if (!changed) return;
    await c.put(req, r);
    refreshing ||= Promise.all(FILES.map((f) => fetch(f, { cache: "no-cache" }).then((x) => x.ok && c.put(f, x)).catch(() => {}))).finally(() => (refreshing = null));
    await refreshing;
  } catch {}
}

/** The network, saving what comes back; the saved copy when offline (a page also without its ?query). */
async function nearFirst(req) {
  const c = await caches.open(CACHE);
  try {
    const r = await fetch(req);
    if (r.ok) c.put(req, r.clone());
    return r;
  } catch {
    const hit = (await c.match(req)) || (await c.match(req, { ignoreSearch: true }));
    if (hit) return hit;
    if (req.mode === "navigate") return (await c.match("index.html")) || Response.error();
    return Response.error();
  }
}

/** The saved copy; the network the first time. */
async function savedFirst(req) {
  const c = await caches.open(CACHE);
  const hit = await c.match(req);
  if (hit) return hit;
  try {
    const r = await fetch(req);
    if (r.ok || r.type === "opaque") c.put(req, r.clone());
    return r;
  } catch {
    return Response.error();
  }
}
