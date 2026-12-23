// Cached copy first, refreshed in the background: starts instantly, and a deploy shows up
// on the next launch without a version number to bump.
const CACHE = 'clack-mahjong';
const FILES = ['./', 'layouts.js', 'faces.js', 'game.js', 'manifest.webmanifest',
  'vendor/three.min.js', 'vendor/figtree.woff2', 'vendor/zen-antique.woff2', 'vendor/noto-serif-tc.woff2',
  'icons/180.png', 'icons/192.png', 'icons/512.png'].map(f => new URL(f, registration.scope).href);

// 'no-cache' revalidates with the server, so a long max-age can't pin an old build.
const refresh = async url => {
  const res = await fetch(url, { cache: 'no-cache' });
  if (res.ok && !res.redirected) await (await caches.open(CACHE)).put(url, res.clone());
  return res;
};

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })))));
});
self.addEventListener('activate', e => e.waitUntil(clients.claim()));

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  const url = (u.origin + u.pathname).replace(/\/index\.html$/, '/');
  // The scope can cover other pages when the game sits at a site's root; leave those alone.
  if (e.request.method !== 'GET' || !FILES.includes(url)) return;
  const fresh = refresh(url);
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(caches.open(CACHE).then(c => c.match(url)).then(hit => hit || fresh));
});
