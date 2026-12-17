// Keeps OpenKolam working offline. The first visit saves every page, script, style and the
// library; after that, pages come from the network when there is one (so a new version shows
// at once) and from the saved copy when there is not. Fonts and KaTeX, which never change at
// their addresses, come from the saved copy first.
// tools/check-engine.mjs checks that FILES lists every file of the site.
const CACHE = "openkolam-1";
const FILES = [
  "./", "index.html", "library.html", "learn.html", "maths.html", "mathematics.html", "themes.html",
  "use.html", "about.html", "basics.html", "blog.html", "history.html",
  "styles.css", "manifest.webmanifest", "favicon.ico", "data/library.json",
  "img/icon-48.png", "img/icon-180.png", "img/icon-192.png", "img/icon-512.png",
  "js/difficulty.js", "js/icons.js", "js/kolam-engine.js", "js/kolam-math.js", "js/kolam-motifs.js", "js/kolam-render.js",
  "js/kolam-walk.js", "js/learn.js", "js/lessons.js", "js/lib-data.js", "js/library.js", "js/main.js",
  "js/mathematics.js", "js/maths.js", "js/theme.js", "js/themes.js", "js/use.js", "js/wordmark.js",
];
// From other sites: the two font sheets (their font files are read out of them) and KaTeX.
const FAR = [
  "https://fonts.googleapis.com/css2?family=Hind+Madurai:wght@400;500&display=swap",
  "https://fonts.googleapis.com/css2?family=Hind+Madurai:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap",
  "https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.css",
  "https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.js",
];

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(FILES);
    // The far files are a nicety: offline without them, the page falls back to system fonts.
    for (const url of FAR) {
      try {
        const r = await fetch(url);
        if (!r.ok) continue;
        await c.put(url, r.clone());
        if (url.endsWith(".css") || url.includes("fonts.googleapis")) {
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
  if (url.origin === location.origin) e.respondWith(nearFirst(req));
  else if (/fonts\.(googleapis|gstatic)\.com|cdnjs\.cloudflare\.com/.test(url.hostname)) e.respondWith(savedFirst(req));
});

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
