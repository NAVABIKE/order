// จ่ายด้วยบัตรผ่าน Beam (28 ธ.ค. 2569) — Cloudflare Pages Function: /api/beam · ใช้กับออเดอร์จาก shop.html เท่านั้น
// GET            → {on,show}  เปิดใช้หรือยัง (on = ตั้งค่าครบ · show = โชว์ให้ลูกค้าทุกคน ถ้ายังไม่โชว์ ทดสอบได้ที่ shop.html?beam=1)
// POST {a:'link',id,k} → {ok,url}   สร้าง/ใช้ลิงก์จ่ายเงินเดิมของออเดอร์นี้
// POST {a:'st',id,k}   → {ok,paid}  เช็กสถานะ (ถาม Beam ตรงถ้ายังไม่ได้รับ webhook)
// POST ที่มี X-Beam-Signature = webhook ของ Beam (event payment_link.paid)
// ตั้งค่าใน Pages โปรเจกต์ navabike-order (production): BEAM_API_KEY, BEAM_HMAC = secret · BEAM_MID = Merchant ID · BEAM_ENV = live หรือ test · BEAM_SHOW = 1 เมื่อเปิดให้ลูกค้าใช้
// DB = D1 navabike (ออเดอร์) · BDB = D1 navabike-beam:
//   CREATE TABLE IF NOT EXISTS link(id TEXT PRIMARY KEY, oid TEXT NOT NULL, n INTEGER NOT NULL, amt INTEGER NOT NULL, url TEXT NOT NULL, st TEXT NOT NULL, exp INTEGER NOT NULL, t INTEGER NOT NULL, paid INTEGER, noted INTEGER NOT NULL DEFAULT 0);
//   CREATE TABLE IF NOT EXISTS err(t INTEGER NOT NULL, m TEXT NOT NULL);
//   CREATE UNIQUE INDEX IF NOT EXISTS link_oid ON link(oid,n);
const J = (o, s) => new Response(JSON.stringify(o), { status: s || 200, headers: { 'content-type': 'application/json;charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
const ready = e => !!(e.BEAM_API_KEY && e.BEAM_HMAC && e.BEAM_MID && e.BDB && e.DB);
const SHIP = 300, OK = 'm:ออเดอร์';                      // ค่าส่งต้องตรงกับ SHIP ใน shop.html
const base = e => e.BEAM_ENV === 'live' ? 'https://api.beamcheckout.com' : 'https://playground.api.beamcheckout.com';
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

async function beam(env, path, body, idem) {
  const h = { authorization: 'Basic ' + btoa(env.BEAM_MID.trim() + ':' + env.BEAM_API_KEY.trim()), 'content-type': 'application/json' }; if (idem) h['x-beam-idempotency-key'] = idem;
  const r = await fetch(base(env) + '/api/v1/payment-links' + path, { method: body ? 'POST' : 'GET', headers: h, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(12000) });
  const t = await r.text(); if (!r.ok) throw new Error('beam ' + r.status + ' ' + t.slice(0, 200)); return JSON.parse(t);
}
async function order(env, id) {
  const r = await env.DB.prepare(`SELECT r,cells FROM rows WHERE k=? AND r>1 AND json_extract(cells,'$[1]')=? ORDER BY r DESC LIMIT 1`).bind(OK, id).first();
  return r && { r: r.r, c: JSON.parse(r.cells) };
}
const mine = async (env, o) => { const id = String(o.id || ''), k = String(o.k || ''); if (!/^NB\d{6}-\d{3,}$/.test(id) || k.length < 16) return null; const x = await order(env, id); return x && String(x.c[14]) === k ? x : null; };
// คิดยอดใหม่จากราคาในระบบ ไม่เชื่อยอดที่หน้าเว็บส่งมา → หน่วยสตางค์ · null = คิดไม่ได้/ไม่ตรง
async function amount(env, url, c) {
  let L; try { L = JSON.parse(c[13]); } catch (e) { return null; } if (!Array.isArray(L) || !L.length) return null;
  const P = await (await env.ASSETS.fetch(new URL('/shop.json', url))).json(), M = new Map(P.map(p => [p.id, p])), E = {};
  for (const x of (await env.DB.prepare("SELECT cells FROM rows WHERE k='m:แก้ไขสินค้า' AND r>1").all()).results) { const w = JSON.parse(x.cells); try { E[w[0]] = JSON.parse(w[2]); } catch (e) {} }
  let s = 0; for (const x of L) { const p = M.get(Number(x.id)), q = Number(x.q); if (!p || !p.v[x.i] || !Number.isInteger(q) || q < 1 || q > 50) return null; const e = E[x.id] || {}, v = Number(e.retail ?? p.retail); if (!(v > 0)) return null; s += v * q; }
  return s === Number(c[7]) ? Math.round((s + SHIP) * 100) : null;
}
// เขียนผลลงหมายเหตุของออเดอร์ (หลังร้านเห็นทันที) · ใช้กติกาเลขรุ่นเดียวกับ worker navabike-api จึงไม่ทับงานคนอื่น
async function note(env, L) {
  for (let i = 0; i < 6; i++) {
    const s = await env.DB.prepare('SELECT ver FROM sheets WHERE k=?').bind(OK).first(), x = await order(env, L.oid); if (!s || !x) throw new Error('order ' + L.oid);
    const c = x.c, n = String(c[9] || ''); if (n.includes(L.id)) return;
    const baht = (L.amt / 100).toLocaleString('en-US'), now = Math.round((Number(c[7]) + (Number(c[15]) || 0)) * 100);
    let m = `✅ จ่ายบัตรแล้ว ฿${baht} (Beam ${L.id})`;
    if (c[10] === 'ยกเลิก') m = '⚠️ ออเดอร์ยกเลิกแล้วแต่มีเงินเข้า ต้องคืนเงิน · ' + m; else if (now !== L.amt) m = '⚠️ ยอดไม่ตรงกับออเดอร์ตอนนี้ · ' + m;
    const re = /💳 รอชำระเงิน[^\n]*/u; c[9] = re.test(n) ? n.replace(re, m) : m + '\n' + n;
    try { await env.DB.batch([env.DB.prepare('UPDATE sheets SET ver=CASE WHEN ver=?2 THEN ?3 ELSE NULL END WHERE k=?1').bind(OK, s.ver, s.ver + 1), env.DB.prepare('UPDATE rows SET cells=?,ver=? WHERE k=? AND r=?').bind(JSON.stringify(c), s.ver + 1, OK, x.r)]); return; }
    catch (e) { if (!/constraint/i.test(String(e && e.message))) throw e; await new Promise(r => setTimeout(r, 60 + Math.random() * 200)); }
  }
  throw new Error('busy');
}
// ยืนยันกับ Beam ทุกครั้งก่อนถือว่าจ่ายแล้ว
async function settle(env, L) {
  if (L.st !== 'PAID') {
    const b = await beam(env, '/' + encodeURIComponent(L.id)); if (b.status === 'EXPIRED' && L.st === 'ACTIVE') { await env.BDB.prepare("UPDATE link SET st='EXPIRED' WHERE id=? AND st='ACTIVE'").bind(L.id).run(); return false; }
    if (b.status !== 'PAID') return false; if (!b.order || b.order.referenceId !== L.oid || Number(b.order.netAmount) !== L.amt) throw new Error('mismatch ' + L.id);
    await env.BDB.prepare("UPDATE link SET st='PAID',paid=? WHERE id=?").bind(Date.now(), L.id).run(); L.st = 'PAID';
  }
  if (!L.noted) { await note(env, L); await env.BDB.prepare('UPDATE link SET noted=1 WHERE id=?').bind(L.id).run(); }
  return true;
}
const links = async (env, oid) => (await env.BDB.prepare('SELECT * FROM link WHERE oid=? ORDER BY n DESC').bind(oid).all()).results;
async function paid(env, oid) { let p = false; for (const L of await links(env, oid)) if (await settle(env, L)) p = true; return p; }

async function hook(env, request) {
  const raw = await request.arrayBuffer(); let good = false;
  try { const k = await crypto.subtle.importKey('raw', b64(env.BEAM_HMAC.trim()), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']); good = await crypto.subtle.verify('HMAC', k, b64(request.headers.get('x-beam-signature')), raw); } catch (e) {}
  if (!good) return J({ ok: false }, 401);
  if (request.headers.get('x-beam-event') !== 'payment_link.paid') return J({ ok: true, skip: 1 });
  const o = JSON.parse(new TextDecoder().decode(raw)), L = await env.BDB.prepare('SELECT * FROM link WHERE id=?').bind(String(o.paymentLinkId || o.id || '')).first();
  if (!L) return J({ ok: true, skip: 1 });                   // ลิงก์ที่สร้างเองใน Lighthouse ไม่ใช่ของเว็บ
  if (!await settle(env, L)) throw new Error('not paid yet ' + L.id);   // ตอบ 500 → Beam ส่งซ้ำ
  return J({ ok: true });
}
// ชั่วคราว: ตรวจว่า Beam รับคีย์ไหม (?diag=1) · จดผลลง BDB.err อย่างเดียว ไม่จดตัวคีย์ และไม่ตอบผลออกหน้าเว็บ
async function diag(env) {
  const last = await env.BDB.prepare('SELECT MAX(t) t FROM err').first(); if (last && last.t > Date.now() - 5000) return;
  const A = env.BEAM_API_KEY.trim(), H = env.BEAM_HMAC.trim(), sh = v => `len=${v.length} ascii=${/^[\x21-\x7e]+$/.test(v)} b64_32=${/^[A-Za-z0-9+/]{43}=$/.test(v)} star=${/[*•…]/.test(v)}`, out = [`API ${sh(A)}`, `HMAC ${sh(H)}`, `same=${A === H}`];
  for (const [n, u] of [['live', 'https://api.beamcheckout.com'], ['test', 'https://playground.api.beamcheckout.com']]) for (const [kn, k] of [['api', A], ['hmac', H]])
    try { const r = await fetch(u + '/api/v1/payment-links/xxxxxxxxxx', { headers: { authorization: 'Basic ' + btoa(env.BEAM_MID.trim() + ':' + k) }, signal: AbortSignal.timeout(8000) }); out.push(`${n}/${kn}=${r.status}`); } catch (e) { out.push(`${n}/${kn}=ERR`); }
  for (const [n, u] of [['live', 'https://api.beamcheckout.com'], ['test', 'https://playground.api.beamcheckout.com']]) for (const [kn, k] of [['api', A], ['bad', 'x'.repeat(43) + '=']])   // คีย์แบบ publishable ใช้ได้เฉพาะ /client · ส่งข้อมูลว่าง จึงไม่เกิดรายการ
    try { const r = await fetch(u + '/client/v1/card-tokens', { method: 'POST', body: '{}', headers: { 'content-type': 'application/json', authorization: 'Basic ' + btoa(env.BEAM_MID.trim() + ':' + k) }, signal: AbortSignal.timeout(8000) }); out.push(`${n}/client/${kn}=${r.status} ${(await r.text()).slice(0, 70)}`); } catch (e) { out.push(`${n}/client/${kn}=ERR`); }
  await env.BDB.prepare('INSERT INTO err(t,m) VALUES(?,?)').bind(Date.now(), 'diag ' + out.join(' | ')).run();
}
export async function onRequestGet({ env, request }) { if (ready(env) && new URL(request.url).searchParams.get('diag') === '1') try { await diag(env); } catch (e) {} return status(env); }
const status = env => J({ on: ready(env), show: ready(env) && env.BEAM_SHOW === '1' });
export async function onRequestPost({ request, env }) {
  if (!ready(env)) return J({ ok: false, err: 'off' }, 503);
  try {
    if (request.headers.get('x-beam-signature')) return await hook(env, request);
    let o; try { o = JSON.parse(await request.text()); } catch (e) { return J({ ok: false, err: 'json' }, 400); }
    const x = await mine(env, o); if (!x) return J({ ok: false, err: 'notfound' });
    const id = String(x.c[1]);
    if (o.a === 'st') return J({ ok: true, paid: await paid(env, id) });
    if (o.a !== 'link') return J({ ok: false, err: 'op' }, 400);
    if (await paid(env, id)) return J({ ok: true, paid: true });
    if (x.c[2] !== 'ปลีกออนไลน์' || x.c[10] !== 'ใหม่') return J({ ok: false, err: 'locked' });
    const amt = await amount(env, request.url, x.c); if (!amt) return J({ ok: false, err: 'price', msg: 'ราคาสินค้าเปลี่ยน ทักทีมงานทาง LINE @navabike' });
    const A = await links(env, id), now = Date.now(), live = A.find(l => l.st === 'ACTIVE' && l.amt === amt && l.exp > now + 6e5); if (live) return J({ ok: true, url: live.url });
    if (A.length >= 10) return J({ ok: false, err: 'limit' });
    for (const l of A) if (l.st === 'ACTIVE') { await beam(env, '/' + encodeURIComponent(l.id) + '/disable', {}).catch(() => {}); if (await settle(env, l)) return J({ ok: true, paid: true }); await env.BDB.prepare("UPDATE link SET st='OFF' WHERE id=? AND st='ACTIVE'").bind(l.id).run(); }
    const n = A.length ? A[0].n + 1 : 1, exp = Math.ceil(now / 36e5) * 36e5 + 864e5;
    const b = await beam(env, '', {
      order: { currency: 'THB', netAmount: amt, referenceId: id, description: 'NAVABIKE ' + id },
      linkSettings: { card: { isEnabled: true } },   // ช่องทางที่ไม่ส่งไป = ปิด (ตามเอกสาร Beam)
      collectDeliveryAddress: false, redirectUrl: new URL('/shop.html?pay=' + id, request.url).href, expiresAt: new Date(exp).toISOString()
    }, `nava-${id}-${n}-${amt}`);
    if (!b.id || !/^https:\/\//.test(b.url || '')) throw new Error('bad link');
    await env.BDB.prepare("INSERT OR IGNORE INTO link(id,oid,n,amt,url,st,exp,t) VALUES(?,?,?,?,?,'ACTIVE',?,?)").bind(b.id, id, n, amt, b.url, exp, now).run();
    return J({ ok: true, url: b.url });
  } catch (e) { console.log('beam', e && e.stack || String(e)); try { await env.BDB.prepare('INSERT INTO err(t,m) VALUES(?,?)').bind(Date.now(), String(e && e.message || e).slice(0, 400)).run(); } catch (x) {} return J({ ok: false, err: 'server', msg: 'ระบบบัตรไม่ว่าง ลองใหม่อีกครั้ง' }, 500); }
}
