// Service worker ของ นาวาไบค์ (ใช้ไฟล์เดียวกันสองที่)
// order.navabike.com (ร้านค้า): รับแจ้งเตือนอย่างเดียว ไม่แคชอะไรเลย
// hq.navabike.com (NAVA HQ): เก็บตัวหน้า ฟอนต์ โลโก้ ไว้ในเครื่องให้เปิดเร็ว (1 ม.ค. 2570) · ข้อมูลออเดอร์ สต๊อก ราคา ไม่เก็บ ดึงสดทุกครั้ง
if (self.location.hostname === 'hq.navabike.com') {
  const C = 'hq-shell-1', PAGE = '/admin', LOGO = '/logo-nava.png';
  const FONTS = ['thai', 'latin', 'extra'].flatMap((s) => [400, 500, 600, 700].map((w) => `/font/plex-${s}-${w}.woff2`));
  // เทียบเฉพาะเนื้อหน้าเรา (ก่อน <!--hq-end-->) เผื่อ Cloudflare แทรกสคริปต์ที่เปลี่ยนทุกครั้งไว้ท้ายหน้า จะได้ไม่เตือนเวอร์ชันใหม่ผิดๆ
  const body = (t) => t.split('<!--hq-end-->')[0];
  // ดึงหน้าใหม่จากเว็บ เก็บเฉพาะเมื่อเป็นหน้า NAVA HQ จริง (กันหน้า error ช่วงกำลังอัปเดต) · คืน true = ต่างจากที่เก็บไว้
  const refresh = async () => {
    const r = await fetch(PAGE, { cache: 'no-cache' });
    if (!r.ok || r.redirected) return false;
    const t = await r.clone().text();
    if (!t.includes('<title>NAVA HQ</title>') || !t.trimEnd().endsWith('</html>')) return false;
    const c = await caches.open(C), o = await c.match(PAGE);
    if (o && body(await o.text()) === body(t)) return false;
    await c.put(PAGE, r);
    return !!o;
  };
  const keep = async (q) => { const c = await caches.open(C), p = new URL(q.url || q, self.location).pathname, o = await c.match(p); if (o) return o; const r = await fetch(q); if (r.ok) await c.put(p, r.clone()); return r; };
  self.addEventListener('install', (e) => e.waitUntil(Promise.all([refresh(), ...[LOGO, ...FONTS].map(keep)].map((p) => p.catch(() => {})))));
  self.addEventListener('fetch', (e) => {
    const q = e.request, u = new URL(q.url);
    if (q.method !== 'GET' || u.origin !== self.location.origin) return;
    if (u.pathname === LOGO || FONTS.includes(u.pathname)) return e.respondWith(keep(q).catch(() => fetch(q)));
    if (q.mode !== 'navigate' || u.pathname !== PAGE) return;
    const old = caches.open(C).then((c) => c.match(PAGE)).catch(() => null);
    e.respondWith(old.then((o) => o || fetch(q)));
    e.waitUntil(old.then(refresh).then(async (n) => { if (n) (await self.clients.matchAll({ type: 'window' })).forEach((c) => c.postMessage({ hqNew: 1 })); }).catch(() => {}));
  });
}
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('navabike-order-')).map((x) => caches.delete(x)))).then(() => self.clients.claim())));

self.addEventListener('push', (e) => {
  let m = {};
  try { m = e.data.json(); } catch (_) {}
  e.waitUntil(self.registration.showNotification(m.t || 'นาวาไบค์', { body: m.b || '', tag: m.g || 'nava', icon: String(m.u || '').startsWith('/admin') ? '/icon-admin-192.png' : '/icon-dahon-192.png', data: { u: m.u || '/?app=1' } }));
});

// กดแจ้งเตือน: ถ้าแอปเปิดอยู่ให้แอปไปหน้านั้นเอง ถ้าไม่มีแอปตอบให้เปิดใหม่ (แท็บเบราว์เซอร์ที่เป็นราคาปลีกจะไม่ตอบ)
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const u = (e.notification.data || {}).u || '/?app=1';
  const ask = (c) => new Promise((ok) => {
    const ch = new MessageChannel();
    ch.port1.onmessage = () => ok(c);
    c.postMessage({ go: u }, [ch.port2]);
    setTimeout(() => ok(null), 500);
  });
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((L) => Promise.all(L.map(ask))).then((L) => {
    const c = L.find(Boolean);
    return c ? c.focus() : self.clients.openWindow(u);
  }));
});
