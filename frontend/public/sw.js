// TripsQueen service worker: makes the site installable and lets pages people have
// already opened (trips, activities, checklists) load again with no signal.
//
// How it works: "network first". Every request still goes to the server like normal,
// so nobody ever sees an old page while online. Each good answer is also saved on the
// phone. Only when the server can't be reached (offline) is the saved copy shown.
//
// To ship a change to this file, bump VERSION so phones throw away the old saved copies.

const VERSION = "v1";
const CACHE = `tripsqueen-${VERSION}`;
// always kept, so the "You're offline" page works even right after signing out
const OFFLINE_FILES = ["/offline.html", "/icons/icon-192.png"];

// install: save the offline page (and its icon) right away, then take over
// without waiting for every open tab to close
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(OFFLINE_FILES))
      .then(() => self.skipWaiting()),
  );
});

// activate: delete saved copies from older versions, then control open pages
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // only this site's own requests; map tiles, Google sign-in and fonts go straight through
  if (url.origin !== self.location.origin) return;

  // signing in or out: forget every saved page, so the next person on this phone
  // never sees the last person's trips; then let the request go through as normal
  if (url.pathname.startsWith("/api/sign-in") || url.pathname.startsWith("/api/sign-out")) {
    event.waitUntil(forgetSavedPages());
    return;
  }

  // only reads are saved; saving a form (POST, PUT, DELETE) always goes to the server
  if (request.method !== "GET") return;

  // skip sign-in callbacks and Vite's live-reload files during local development
  if (url.pathname.startsWith("/oauth") || url.pathname.startsWith("/@") || url.pathname.startsWith("/node_modules")) return;

  event.respondWith(networkFirst(request));
});

// delete every saved page except the offline page and its icon
async function forgetSavedPages() {
  const cache = await caches.open(CACHE);
  const saved = await cache.keys();
  await Promise.all(saved
    .filter((request) => !OFFLINE_FILES.includes(new URL(request.url).pathname))
    .map((request) => cache.delete(request)));
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    // save good answers only (not errors or redirects)
    if (response.ok && response.type === "basic") {
      cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    // offline: use the saved copy if there is one
    const saved = await cache.match(request);
    if (saved) return saved;
    // a page they never opened before: show the friendly offline page
    if (request.mode === "navigate") {
      const offline = await cache.match("/offline.html");
      if (offline) return offline;
    }
    throw error;
  }
}
