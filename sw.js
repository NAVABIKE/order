// Service worker ของหน้าสั่งสินค้า นาวาไบค์: รับแจ้งเตือนอย่างเดียว ไม่แคชอะไรเลย
// หน้าเว็บ ราคา สต๊อก และไอคอน ดึงจากเน็ตตรงทุกครั้ง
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
