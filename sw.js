const V = 'revo-v7';
const FILES = ['./','index.html','styles.css','app.js','backend.js','media.js','i18n.js','links.js','youtube.js','tools.js','effects.js','overlay.js','config.js','manifest.webmanifest','icon-192.png','icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x))))));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(V).then(x=>x.put(e.request,c)); return r; }).catch(() => caches.match(e.request)));
});
