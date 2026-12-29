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
const benim = (s, m) => !!s.ben && (m.a === s.ben || m.b === s.ben);   // telefonun sahibinin kendi maçı
// "19:00'da", "18:45'te": saatin okunuşuna göre ek (son söylenen sayı belirler)
function saatte(s) {
  const n = +s.slice(3, 5) || +s.slice(0, 2);
  return s + "'" + (n % 10 ? ['', 'de', 'de', 'te', 'te', 'te', 'da', 'de', 'de', 'da'][n % 10] : ['da', 'da', 'de', 'da', 'ta', 'de'][n / 10]);
}
function hatirlatYazi(m, ben) {
  const ilk = m.a === ben, hnd = ilk ? m.hb : m.ha, rakip = (ilk ? m.b : m.a) + (hnd ? ` (handikap ${hnd})` : '');
  if (!m.s) return `Bugün ${rakip} ile maçınız var.\nMaç saatini İlhan Aydın veya Umut Öntaş'tan öğrenebilirsiniz.`;
  const d = +m.s.slice(0, 2) * 60 + +m.s.slice(3, 5) - 15, iki = x => ('0' + x).slice(-2);
  return `Bugün saat ${saatte(m.s)} ${rakip} ile maçınız var.\nLütfen ${saatte(iki(Math.floor(d / 60)) + ':' + iki(d % 60))} salonda yerinizi alın.`;
}
// Program haberi: maç eklendi, günü/saati değişti ya da iptal edildi. e: eski, y: yeni 'yyyy-MM-dd HH:mm' (saat boş olabilir)
function neZaman(v) {
  const d = new Date(v.slice(0, 10) + 'T12:00:00');
  return `${d.getDate()} ${['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'][d.getMonth()]} ${['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'][d.getDay()]}` + (v.length > 11 ? ' ' + v.slice(11) : ', saati belli değil');
}
function programYazi(m, ben) {
  const ilk = m.a === ben, hnd = ilk ? m.hb : m.ha, rakip = 'Rakip: ' + (ilk ? m.b : m.a) + (hnd ? ` (handikap ${hnd})` : '');
  if (!m.y) return ['❌ Maçınız iptal edildi', `${neZaman(m.e)}\n${rakip}\nYeni tarih için İlhan Aydın veya Umut Öntaş ile görüşün.`];
  if (!m.e) return ['📅 Maçınız ayarlandı', `${neZaman(m.y)}\n${rakip}`];
  return ['📅 Maçınızın zamanı değişti', `Yeni: ${neZaman(m.y)}\nEski: ${neZaman(m.e)}\n${rakip}`];
}
// Rakibin fotoğrafı varsa bildirimde görünür (Android; iPhone resim göstermez)
async function rakipFoto(m, ben) {
  const ad = (m.a === ben ? m.b : m.a).toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/[âàá]/g, 'a').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  try { const r = await Promise.race([fetch('foto/' + ad + '.jpg'), new Promise((ok, no) => setTimeout(no, 4000))]); return r.ok ? 'foto/' + ad + '.jpg' : 'icon-192.png'; } catch (e) { return 'icon-192.png'; }
}
async function bildir() {
  const secim = await ayarOku('secim', { hepsi: true }), gorulen = await ayarOku('gorulen', []);
  let l = [], r = [], h = [], p = [];
  try {
    const v = await (await fetch(VERI + '?bildirim=son&t=' + Date.now(), { cache: 'no-store' })).json();
    l = (v.maclar || []).filter(m => takip(secim, m) && !gorulen.includes(m.k));
    if (secim.gorevli) r = (v.sonuclar || []).filter(m => !gorulen.includes('s|' + m.k));
    p = (v.program || []).filter(m => benim(secim, m) && !gorulen.includes(m.k));
    if (!l.length && !r.length) h = (v.hatirlatma || []).filter(m => benim(secim, m) && !gorulen.includes(m.k));
  } catch (e) {}
  const ortak = { icon: 'icon-192.png', badge: 'favicon.png', lang: 'tr', data: { adres: './#canli' } };
  if (p.length) {
    gorulen.push(...p.map(m => m.k)); await ayarYaz('gorulen', gorulen.slice(-60));
    await Promise.all(p.map(async m => { const [b, y] = programYazi(m, secim.ben); return self.registration.showNotification(b, { ...ortak, icon: await rakipFoto(m, secim.ben), body: y, tag: m.k, data: { adres: './#program' } }); }));
    if (!l.length && !r.length && !h.length) return;
  }
  if (h.length) {
    await ayarYaz('gorulen', gorulen.concat(h.map(m => m.k)).slice(-60));
    await Promise.all(h.map(async m => self.registration.showNotification('🎱 Maç hatırlatması', { ...ortak, icon: await rakipFoto(m, secim.ben), body: hatirlatYazi(m, secim.ben), tag: m.k, data: { adres: './#program' } })));
    return;
  }
  // Telefon her gelen haberde bir bildirim göstermek zorunda; maç okunamazsa genel yazı çıkar
  if (!l.length && !r.length && secim.gorevli) return self.registration.showNotification('Bilardomax Ligi', { ...ortak, body: 'Yeni sonuç var, görmek için dokunun.', tag: 'genel', data: { adres: './#son' } });
  if (!l.length && !r.length) return self.registration.showNotification('🔴 Canlı maç başladı', { ...ortak, body: 'Skoru görmek için dokunun.', tag: 'genel' });
  await ayarYaz('gorulen', gorulen.concat(l.map(m => m.k), r.map(m => 's|' + m.k)).slice(-60));
  await Promise.all(l.map(m => self.registration.showNotification('🔴 Canlı maç başladı', { ...ortak, body: `${m.a} – ${m.b}\n${m.g}. Grup · Masa ${m.masa}`, tag: m.k }))
    .concat(r.map(m => self.registration.showNotification('✅ Sonuç girildi', { ...ortak, body: `${m.a} ${m.sa} - ${m.sb} ${m.b}\n${m.g}. Grup`, tag: 's|' + m.k, data: { adres: './#son' } }))));
}
self.addEventListener('push', e => { e.waitUntil(bildir()); });
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const yer = ((e.notification.data || {}).adres || '').split('#')[1] || 'canli';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => {
    const c = l.find(x => { const y = new URL(x.url).pathname; return y.endsWith('/') || y.endsWith('/index.html'); });
    if (c) { c.postMessage(yer); return c.focus(); }
    return self.clients.openWindow(new URL('./#' + yer, self.registration.scope).href);
  }));
});
