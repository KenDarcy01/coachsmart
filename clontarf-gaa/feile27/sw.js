// Féile 2027 diary service worker (copied from the club diary's sw.js). Makes
// the diary installable and lets it open without signal. Always tries the
// network first so changes show at once; the saved copy is only used when the
// phone is offline. Supabase (plan, events) and other sites are never
// touched. The guide pages and check-ins under feile27/ sit inside the app's
// scope and are treated the same way.
const CACHE = 'feile27-v13';
const SHELL = ['./', 'feile27.css', 'plan.js', 'sheet-rules.js', 'diary.js', 'install.js', 'manifest.webmanifest',
  'icons/icon-192.png', '../images/clontarf-crest.png', '../images/clontarf-crest-white-border.png?v=20261217d', '../images/girls2012-shield-win.jpg'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {}));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('feile27-') && k !== CACHE).map(k => caches.delete(k))))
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
