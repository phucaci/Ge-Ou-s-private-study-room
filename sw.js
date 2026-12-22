const ROOT = new URL(self.registration.scope);
const CACHE_PREFIX = `private-study:${ROOT.pathname}:`;
const CACHE_NAME = CACHE_PREFIX + "v35";
const assetVersion = "?v=studio-29";
const shell = [
  "timer.html", "latest.html", "icon-192.png", "icon-512.png", "icon-maskable.png", "pet.html",
  "assets/studio/coin-facepalm.svg",
  ...[
    "strawberry-iso-wide", "cloud-iso-wide", "rose-front", "rose-iso-wide", "honey-iso-wide",
    "melody-front", "melody-iso", "kitty-reading", "cinnamoroll-reading", "cabinet-display", "cabinet-drawers",
    "plant-lavender", "plant-peach", "portrait-lavender", "portrait-peach",
    "meadow-garden", "garden-pot", "garden-tree-pot", "honey-front", "honey-iso", "bridge-garden", "stars-garden",
  ].map(name => `assets/studio/${name}.webp`),
  ...["kuromi", "pompompurin"].flatMap(role =>
    ["", "cabinet-", "side-table-", "stool-"].flatMap(piece =>
      ["front", "iso"].map(view => `assets/studio/${role}-preview-${piece}${view}.webp`))),
  ...["strawberry", "cloud", "honey", "rose"].flatMap(room =>
    ["side-table", "stool"].flatMap(item =>
      ["front", "iso"].map(view => `assets/studio/${room}-${item}-${view}.webp`))),
  ...["strawberry", "cloud"].flatMap(theme =>
    ["front", "front-desk", "iso", "iso-desk", "garden"].map(view => `assets/miniatures/${theme}-${view}.webp`)),
  ...["kitty", "cinnamoroll", "bear"].flatMap(role =>
    ["front", "iso"].map(view => `assets/miniatures/${role}-${view}.webp`)),
  ...["strawberry", "cloud"].flatMap(theme =>
    ["front", "iso", "garden"].map(view => `assets/studio/${theme}-${view}.webp`)),
  ...["kitty", "cinnamoroll"].flatMap(role =>
    ["front", "iso"].map(view => `assets/studio/${role}-${view}.webp`)),
  ...["sprout", "daisy", "tulip", "pine", "heart", "cloud", "sunflower", "berry", "apple"].flatMap(plant =>
    ["portrait", "plant"].map(type => `assets/studio/${type}-${plant}.webp`)),
  ...[
    "timer.css", "scene.css", "feature.css", "study-data.js", "timer.js", "study-clock.js",
    "learning-library.css", "learning-library.js", "learning-pages.js", "cet6-vocabulary.js",
    "art-catalog.js", "scene.js", "workspace-nav.js", "workspace.css", "room-motion.js", "study-workspace.js", "manifest.json",
  ].map(file => file + assetVersion),
];
const entry = new URL("timer.html", ROOT);
const updater = new URL("latest.html", ROOT);

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(shell.map(file => new Request(new URL(file, ROOT), { cache: "reload" })));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const legacyNames = new Set(["pomodoro-v7", "pomodoro-v8", "pomodoro-v9", "pomodoro-v10", "pomodoro-v11"]);
    for (const name of await caches.keys()) {
      if ((name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME) ||
          (ROOT.pathname === "/" && legacyNames.has(name))) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== ROOT.origin || !url.pathname.startsWith(ROOT.pathname)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    if (request.mode === "navigate") {
      const atRoot = url.pathname === ROOT.pathname || url.pathname + "/" === ROOT.pathname;
      if (atRoot || url.pathname === entry.pathname || url.pathname === updater.pathname) {
        const documentUrl = url.pathname === updater.pathname ? updater : entry;
        try {
          const response = await fetch(documentUrl, { cache: "no-cache" });
          if (response.ok) return response;
        } catch {}
        return (await cache.match(documentUrl)) ?? Response.error();
      }
    }
    const cached = await cache.match(request, { ignoreSearch: request.mode === "navigate" });
    if (cached) return cached;
    try {
      const response = await fetch(request);
      const optional = ["sounds/", "assets/"].some(directory => url.pathname.startsWith(ROOT.pathname + directory));
      if (response.status === 200 && request.mode !== "navigate" && optional) {
        await cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    } catch {
      if (request.mode === "navigate") return (await cache.match(entry)) ?? Response.error();
      return Response.error();
    }
  })());
});

