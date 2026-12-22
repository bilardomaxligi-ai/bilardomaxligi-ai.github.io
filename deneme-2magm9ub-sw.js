// Bilardomax Ligi: önce internetten en güncel sayfayı ister (tarayıcı önbelleğini atlar); internet yoksa kayıtlı kopyayı gösterir.
const ONBELLEK = 'bilardomax-v2', AYAR = 'bilardomax-bildirim';   // AYAR: bu telefonun bildirim seçimi, güncellemede silinmez
const DOSYALAR = ['./', 'index.html', 'logo.png', 'manifest.webmanifest', 'icon-192.png', 'favicon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(ONBELLEK).then(c => c.addAll(DOSYALAR.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== ONBELLEK && x !== AYAR).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('.json')) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { const k = r.clone(); caches.open(ONBELLEK).then(c => c.put(e.request, k)); return r; }).catch(() => caches.match(e.request)));
});

// ---- canlı maç bildirimi ----
const VERI = 'https://script.google.com/macros/s/AKfycbyQDjzNxQFmFrvgv81QPkcPoCan45LJureCexi0zVxUYZ52hntVW78ffgYPjLr4CgY9Pw/exec';
async function ayarOku(ad, yok) { try { const r = await (await caches.open(AYAR)).match('./__' + ad); return r ? await r.json() : yok; } catch (e) { return yok; } }
async function ayarYaz(ad, v) { try { await (await caches.open(AYAR)).put('./__' + ad, new Response(JSON.stringify(v))); } catch (e) {} }
const takip = (s, m) => !!s.hepsi || (s.gruplar || []).includes(m.g) || (s.oyuncular || []).includes(m.a) || (s.oyuncular || []).includes(m.b) || (s.maclar || []).includes(m.g + '|' + [m.a, m.b].sort().join('|'));
async function bildir() {
  const secim = await ayarOku('secim', { hepsi: true }), gorulen = await ayarOku('gorulen', []);
  let l = [];
  try {
    const v = await (await fetch(VERI + '?bildirim=son&t=' + Date.now(), { cache: 'no-store' })).json();
    l = (v.maclar || []).filter(m => takip(secim, m) && !gorulen.includes(m.k));
  } catch (e) {}
  const ortak = { icon: 'icon-192.png', badge: 'favicon.png', lang: 'tr', data: { adres: './deneme-2magm9ub.html#canli' } };
  // Telefon her gelen haberde bir bildirim göstermek zorunda; maç okunamazsa genel yazı çıkar
  if (!l.length && Date.now() - (await ayarOku('deneme', 0)) < 180000) return self.registration.showNotification('🔔 Deneme bildirimi', { ...ortak, body: 'Bildirimler çalışıyor. Canlı maç başlayınca böyle haber gelecek.', tag: 'deneme' });
  if (!l.length) return self.registration.showNotification('🔴 Canlı maç başladı', { ...ortak, body: 'Skoru görmek için dokunun.', tag: 'genel' });
  await ayarYaz('gorulen', gorulen.concat(l.map(m => m.k)).slice(-60));
  await Promise.all(l.map(m => self.registration.showNotification('🔴 Canlı maç başladı', { ...ortak, body: `${m.a} – ${m.b}\n${m.g}. Grup · Masa ${m.masa}`, tag: m.k })));
}
self.addEventListener('push', e => { e.waitUntil(bildir()); });
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => {
    const c = l.find(x => { const y = new URL(x.url).pathname; return y.endsWith('/deneme-2magm9ub.html'); });
    if (c) { c.postMessage('canli'); return c.focus(); }
    return self.clients.openWindow(new URL('./deneme-2magm9ub.html#canli', self.registration.scope).href);
  }));
});
