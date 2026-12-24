// Stores the whole site on the phone, so it works without internet. The build puts `VERSION` and
// `FILES` (path to SHA-256) above this code; see scripts/service-worker.ts.
/* global VERSION, FILES */

const PREFIX = 'mex-caller-';
const CACHE = PREFIX + VERSION;
const urlOf = (path) => new URL(path, self.registration.scope).href;

async function hashOf(response) {
  const hash = await crypto.subtle.digest('SHA-256', await response.arrayBuffer());
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Stores a file: from the previous version when it has not changed, otherwise from the server. */
async function store(cache, path, hash) {
  const url = urlOf(path);
  const old = await caches.match(url);
  if (old && (await hashOf(old.clone())) === hash) return cache.put(url, old);
  const response = await fetch(url, { cache: 'no-cache' });
  // Also fails when a newer version is put on the server right now. The browser tries again later.
  if (!response.ok || (await hashOf(response.clone())) !== hash) throw new Error(`Bad ${path}`);
  return cache.put(url, response);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        Promise.all(Object.entries(FILES).map(([path, hash]) => store(cache, path, hash))),
      ),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith(PREFIX) && name !== CACHE)
            .map((name) => caches.delete(name)),
        ),
      ),
  );
});

// The start screen sends this. During play a new version waits.
self.addEventListener('message', (event) => {
  if (event.data === 'activate') void self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  const path = request.mode === 'navigate' ? urlOf('index.html') : url.origin + url.pathname;
  event.respondWith(
    caches
      .open(CACHE)
      .then((cache) => cache.match(path))
      .then((stored) => stored ?? fetch(request)),
  );
});
