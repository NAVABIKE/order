// ลิงก์ขายของร้าน (29 ธ.ค. 2569) — Cloudflare Pages Function: POST /api/shoplink
// ร้านส่ง order.navabike.com/?shop=<slug> ให้ลูกค้าของร้าน · ลูกค้าเห็นราคาปลีก สั่งแล้วส่งเข้า LINE OA ของร้าน จ่ายเงินกับร้าน (ไม่มี QR นาวาไบค์)
// ออเดอร์พวกนี้ไม่ลงแท็บ "ออเดอร์" และไม่ตัดสต๊อก · ผู้บริหารดูยอดแยกร้านในหลังร้าน เมนู 🔗 ลิงก์ขายของร้าน
// DB = D1 navabike อ่านอย่างเดียว · PDB = D1 navabike-push (ใช้ฐานเดิม จะได้ไม่ต้องแก้การตั้งค่า Pages):
//   CREATE TABLE IF NOT EXISTS slshop(slug TEXT PRIMARY KEY, name TEXT NOT NULL, oa TEXT NOT NULL, shop TEXT NOT NULL, act INTEGER NOT NULL, btn INTEGER NOT NULL, t INTEGER NOT NULL) WITHOUT ROWID;
//   CREATE TABLE IF NOT EXISTS slord(d TEXT NOT NULL, n INTEGER NOT NULL, op TEXT NOT NULL UNIQUE, slug TEXT NOT NULL, t INTEGER NOT NULL, name TEXT NOT NULL, tel TEXT NOT NULL, rcv TEXT NOT NULL, addr TEXT NOT NULL, note TEXT NOT NULL, items TEXT NOT NULL, qty INTEGER NOT NULL, sum REAL NOT NULL, st TEXT NOT NULL, PRIMARY KEY(d,n));
//   CREATE INDEX IF NOT EXISTS slord_t ON slord(slug,t);
import { auth, shops, used, hit } from './push.js';
const SITE = 'https://order.navabike.com', SITES = [SITE, 'https://hq.navabike.com'], SLUG = /^[a-z0-9][a-z0-9-]{1,39}$/, OA = /^@[a-z0-9._-]{2,40}$/, ST = ['ใหม่', 'ขายแล้ว', 'ยกเลิก', 'ทดสอบ'];
const J = (o, s) => new Response(JSON.stringify(o), { status: s || 200, headers: { 'content-type': 'application/json;charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
const cut = (s, n) => String(s ?? '').replace(/[\u0000-\u0009\u000b-\u001f]/g, '').trim().slice(0, n), oid = x => `SL${x.d}-${String(x.n).padStart(3, '0')}`;
const url = slug => `${SITE}/?shop=${slug}`;

// ราคาจากระบบเท่านั้น ไม่เชื่อราคาที่หน้าเว็บส่งมา
async function price(env, req, L) {
  if (!Array.isArray(L) || !L.length || L.length > 60) return null;
  const P = await (await env.ASSETS.fetch(new URL('/all.json', req.url))).json(), M = new Map(P.map(p => [p.id, p])), E = {};
  for (const x of (await env.DB.prepare("SELECT cells FROM rows WHERE k='m:แก้ไขสินค้า' AND r>1").all()).results) { const w = JSON.parse(x.cells); try { E[w[0]] = JSON.parse(w[2]); } catch (_) {} }
  const out = [], seen = {};
  for (const [k, q] of L) {
    const m = /^(\d{1,9}):(\d{1,3})$/.exec(String(k)); if (!m || seen[k] || !Number.isInteger(q) || q < 1 || q > 999) return null; seen[k] = 1;
    const e = E[m[1]] || {}, p = M.get(+m[1]) || (e.np && !e.np.hide ? { name: e.name || e.np.name, retail: e.retail ?? e.np.retail, brand: e.np.brand, v: (e.np.colors || []).map(c => [typeof c === 'string' ? c : c && (c.l || c.name) || '']) } : null);
    if (!p || !p.v || !p.v[+m[2]] || p.brand === 'KENDA') return null;
    const r = Number(e.retail ?? p.retail), l = String(p.v[+m[2]][0] || '');
    out.push({ k: String(k), n: cut(e.name || p.name, 160), l: l === 'มาตรฐาน' ? '' : l, q, p: r > 0 ? r : null });
  }
  return out;
}
async function api(env, req, o, ip) {
  const now = Date.now(), one = s => env.PDB.prepare('SELECT * FROM slshop WHERE slug=?').bind(s).first();
  if (o.a === 'shop') { const s = String(o.slug || ''), x = SLUG.test(s) && await one(s); return x && x.act ? { ok: true, slug: s, name: x.name, oa: x.oa } : { ok: false, err: 'none' }; }
  if (o.a === 'order') {
    const s = String(o.slug || ''), op = String(o.op || ''), x = SLUG.test(s) && await one(s); if (!x || !x.act) return { ok: false, err: 'none' };
    if (!/^[a-f0-9]{24}$/.test(op)) return { ok: false, err: 'data' };
    const done = r => ({ ok: true, id: oid(r), sum: r.sum, items: JSON.parse(r.items), oa: x.oa, name: x.name }), old = () => env.PDB.prepare('SELECT * FROM slord WHERE op=? AND slug=?').bind(op, s).first();
    { const r = await old(); if (r) return done(r); }                                  // กดซ้ำ / เน็ตสะดุด = ออเดอร์เดิม
    if (await used(env, 'l' + ip) >= 20) return { ok: false, err: 'busy' }; await hit(env, 'l' + ip, 600);
    const name = cut(o.name, 80).replace(/\n/g, ' '), tel = String(o.tel || '').replace(/[\s-]/g, ''), rcv = o.rcv === 'ship' ? 'ship' : 'pick', addr = rcv === 'ship' ? cut(o.addr, 400) : '', note = cut(o.note, 400);
    if (!name || !/^0\d{8,9}$/.test(tel) || (rcv === 'ship' && addr.length < 8)) return { ok: false, err: 'data' };
    const I = await price(env, req, o.items); if (!I) return { ok: false, err: 'items' };
    const sum = I.reduce((a, i) => a + (i.p || 0) * i.q, 0), qty = I.reduce((a, i) => a + i.q, 0); if (Number(o.sum) !== sum) return { ok: false, err: 'price' };
    const d = new Date(now + 7 * 36e5).toISOString().slice(2, 10).replace(/-/g, '');
    await env.PDB.prepare("INSERT OR IGNORE INTO slord(d,n,op,slug,t,name,tel,rcv,addr,note,items,qty,sum,st) SELECT ?1,COALESCE(MAX(n),0)+1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,'ใหม่' FROM slord WHERE d=?1").bind(d, op, s, now, name, tel, rcv, addr, note, JSON.stringify(I), qty, sum).run();
    const r = await old(); return r ? done(r) : { ok: false, err: 'busy' };
  }
  if (o.a === 'mine') {                                                                // ร้านเข้าระบบแล้ว: ลิงก์ของร้านตัวเอง (เฉพาะที่ผู้บริหารเปิดปุ่มให้)
    if (await used(env, 'm' + ip) >= 120) return { ok: false, err: 'busy' }; await hit(env, 'm' + ip, 600);
    const me = (await shops(env))[String(o.k || '')]; if (!me) return { ok: false, err: 'auth' };
    const x = await env.PDB.prepare('SELECT slug,name FROM slshop WHERE shop=? AND act=1 AND btn=1 LIMIT 1').bind(me.s).first(); return { ok: true, url: x ? url(x.slug) : '', name: x ? x.name : '' };
  }
  // ---- ผู้บริหารเท่านั้น (ชื่อ + PIN) ----
  if (!['list', 'save', 'st'].includes(o.a)) return { ok: false };
  const me = await auth(env, o, ip); if (!me) return { ok: false, err: 'auth' }; if (me.role !== 'all') return { ok: false, msg: 'เฉพาะผู้บริหาร' };
  if (o.a === 'save') {
    const slug = cut(o.slug, 40).toLowerCase(), name = cut(o.name, 60), oa = cut(o.oa, 41).toLowerCase(), S = Object.values(await shops(env)).map(x => x.s), shop = String(o.shop || '');
    if (!SLUG.test(slug)) return { ok: false, msg: 'ชื่อในลิงก์ใช้ a-z 0-9 และขีดกลาง อย่างน้อย 2 ตัว' }; if (!name) return { ok: false, msg: 'ใส่ชื่อร้านที่ลูกค้าเห็น' };
    if (!OA.test(oa)) return { ok: false, msg: 'LINE ต้องเป็น LINE OA ขึ้นต้นด้วย @' }; if (!S.includes(shop)) return { ok: false, msg: 'เลือกร้านก่อน' };
    const a = await one(slug), b = await env.PDB.prepare('SELECT slug FROM slshop WHERE shop=? AND slug<>?').bind(shop, slug).first();
    if (o.nw && a) return { ok: false, msg: 'ชื่อในลิงก์นี้มีร้านใช้แล้ว' }; if (b) return { ok: false, msg: `ร้าน ${shop} มีลิงก์อยู่แล้ว (${b.slug})` };
    await env.PDB.prepare('INSERT INTO slshop(slug,name,oa,shop,act,btn,t) VALUES(?1,?2,?3,?4,?5,?6,?7) ON CONFLICT(slug) DO UPDATE SET name=?2,oa=?3,shop=?4,act=?5,btn=?6').bind(slug, name, oa, shop, o.act ? 1 : 0, o.btn ? 1 : 0, now).run(); return { ok: true };
  }
  if (o.a === 'st') { const m = /^SL(\d{6})-(\d{3,})$/.exec(String(o.id || '')); if (!m || !ST.includes(o.st)) return { ok: false }; await env.PDB.prepare('UPDATE slord SET st=? WHERE d=? AND n=?').bind(o.st, m[1], +m[2]).run(); return { ok: true }; }
  const [S, T, O] = (await env.PDB.batch([env.PDB.prepare('SELECT * FROM slshop ORDER BY name'),
    env.PDB.prepare("SELECT slug,substr(d,1,4) ym,st,COUNT(*) c,SUM(sum) s FROM slord GROUP BY slug,ym,st"), env.PDB.prepare('SELECT * FROM slord ORDER BY t DESC LIMIT 300')])).map(x => x.results);
  return { ok: true, S: S.map(x => ({ ...x, url: url(x.slug) })), T, O: O.map(({ op, d, n, items, ...x }) => ({ id: oid({ d, n }), items: JSON.parse(items), ...x })), codes: [...new Set(Object.values(await shops(env)).map(x => x.s))].filter(s => s !== 'ADMIN').sort() };
}
export async function onRequest({ request: req, env }) {
  if (req.method !== 'POST') return J({ ok: true, app: 'shoplink' });
  try {
    if (!SITES.includes(req.headers.get('origin'))) return J({ ok: false }, 403);
    const t = await req.text(); if (t.length > 2e4) return J({ ok: false }, 413);
    return J(await api(env, req, JSON.parse(t), req.headers.get('cf-connecting-ip') || ''));
  } catch (e) { console.log('ERR', e && e.stack || String(e)); return J({ ok: false, err: 'server' }); }
}
