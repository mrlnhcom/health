// Service worker: keeps the app shell available offline and loads fast.
// App files: network first (so updates show right away), cache as fallback.
// Data calls to Supabase are never cached.
const CACHE = 'lnh-health-v3';
const SHELL = [
  './', './index.html', './manifest.webmanifest', './css/app.css',
  './js/app.js', './js/config.js', './js/lib/calc.js', './js/lib/ui.js', './js/lib/data.js', './js/lib/barcode.js',
  './js/views/login.js', './js/views/onboarding.js', './js/views/today.js', './js/views/food.js',
  './js/views/addfood.js', './js/views/progress.js', './js/views/train.js', './js/views/coach.js', './js/views/settings.js', './js/views/workout.js',
  './js/lib/exercises.js', './js/lib/training.js', './js/lib/session.js',
  './icons/icon.svg', './icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const cdn = /(^|\.)esm\.sh$|fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!sameOrigin && !cdn) return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
  );
});
