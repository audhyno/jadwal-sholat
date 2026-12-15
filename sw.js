// Service worker: simpan semua berkas supaya aplikasi tetap jalan tanpa internet.
const VERSI = 'jadwal-sholat-v1';
const BERKAS = ['./', 'index.html', 'app.js', 'hitung.js', 'data/wilayah.json', 'manifest.webmanifest',
  'ikon/ikon.svg', 'ikon/ikon-192.png', 'ikon/ikon-512.png', 'ikon/ikon-maskable-512.png', 'ikon/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSI).then(c => c.addAll(BERKAS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== VERSI).map(n => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // huruf Google: simpan setelah pertama kali dimuat
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(VERSI + '-huruf').then(async c => {
      const ada = await c.match(req);
      if (ada) return ada;
      const r = await fetch(req);
      if (r.ok || r.type === 'opaque') c.put(req, r.clone());
      return r;
    }).catch(() => caches.match(req)));
    return;
  }
  if (url.origin !== location.origin) return;
  // jaringan dulu (supaya pembaruan cepat masuk), cadangan dari cache saat offline
  e.respondWith(
    fetch(req).then(r => {
      if (r.ok) { const salin = r.clone(); caches.open(VERSI).then(c => c.put(req, salin)); }
      return r;
    }).catch(async () => (await caches.match(req, {ignoreSearch: true})) || (req.mode === 'navigate' ? caches.match('index.html') : Response.error()))
  );
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(daftar => {
    const ada = daftar.find(c => 'focus' in c);
    return ada ? ada.focus() : self.clients.openWindow('./');
  }));
});
