// Club training diary service worker. Makes the diary installable and lets it
// open without signal. Always tries the network first so changes show at once;
// the saved copy is only used when the phone is offline.
// Supabase (logins, ticks, plan) and other sites are never touched.
const CACHE = 'clontarf-diary-v3';
const SHELL = ['./', 'diary.css', 'account.js', 'diary.js', 'install.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/crest-white-edge.png', '../images/clontarf-crest.png'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {}));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('clontarf-diary-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (!url.pathname.startsWith('/clontarf-gaa/')) return;
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true })
      .then(hit => hit || (req.mode === 'navigate' ? caches.match('./', { ignoreSearch: true }) : undefined))
      .then(hit => hit || Response.error()))
  );
});
