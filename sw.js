// Service worker ของหน้าสั่งสินค้า นาวาไบค์
// แคชเฉพาะไอคอน เพื่อให้ติดตั้งเป็นแอปได้
// หน้าเว็บ ข้อมูลสินค้า ราคา สต๊อก และ API ไม่แคช ดึงจากเน็ตตรงทุกครั้ง จึงไม่ค้างเป็นข้อมูลเก่า

const CACHE = 'navabike-order-icons-v1';
const ICONS = /\/(icon-180|icon-192|icon-512|logo-dahon|logo-nava)\.png$/;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (!ICONS.test(url.pathname)) return; // ที่เหลือวิ่งไปเน็ตตามปกติ

  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(e.request);
      if (hit) return hit;
      const res = await fetch(e.request);
      if (res.ok) cache.put(e.request, res.clone());
      return res;
    })
  );
});
