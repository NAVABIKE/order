// ทะเบียนรับประกันรถใหม่ (25 ธ.ค. 2569) — Cloudflare Pages Function: POST /api/warranty
// WDB = D1 navabike-warranty (ข้อมูลลูกค้า แยกจากระบบออเดอร์) · DB = D1 navabike (อ่านชื่อ/PIN พนักงานอย่างเดียว) · WIMG = R2 รูปเลขเฟรม (ไม่เปิดสาธารณะ)
// ตารางใน WDB:
//   CREATE TABLE IF NOT EXISTS reg(id TEXT PRIMARY KEY, k TEXT NOT NULL UNIQUE, fn TEXT NOT NULL, fk TEXT NOT NULL, model TEXT NOT NULL, pid INTEGER, color TEXT NOT NULL, bd TEXT NOT NULL, shop TEXT NOT NULL, name TEXT NOT NULL, tel TEXT NOT NULL, img TEXT NOT NULL DEFAULT '', st TEXT NOT NULL, src TEXT NOT NULL, wy INTEGER NOT NULL DEFAULT 0, t INTEGER NOT NULL, u INTEGER NOT NULL, ct INTEGER NOT NULL, log TEXT NOT NULL DEFAULT '[]');
//   CREATE UNIQUE INDEX IF NOT EXISTS reg_fk ON reg(fk) WHERE st<>'ยกเลิก';
//   CREATE INDEX IF NOT EXISTS reg_t ON reg(t);
//   CREATE TABLE IF NOT EXISTS lim(k TEXT PRIMARY KEY, n INTEGER NOT NULL, x INTEGER NOT NULL) WITHOUT ROWID;
// เงื่อนไขปีรับประกันอ้างอิง dahonthailand.com/warranty และ BICECO 5 ปี
const J = (o, s) => new Response(JSON.stringify(o), { status: s || 200, headers: { 'content-type': 'application/json;charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
const cut = (s, n) => String(s ?? '').replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n);
const key = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const dig = s => String(s ?? '').replace(/\D/g, '').replace(/^66(?=\d{8,9}$)/, '0');
const hex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');
const bkk = t => new Date((t || Date.now()) + 7 * 36e5).toISOString().slice(0, 10);
const years = m => /^BICECO/i.test(m) ? 5 : /^DAHON/i.test(m) ? 10 : 0;     // 0 = รุ่นที่พิมพ์เอง ให้ทีมงานดูเงื่อนไข
const until = (d, y) => { if (!y) return ''; const [a, b, c] = d.split('-').map(Number), t = new Date(Date.UTC(a + y, b - 1, c)); if (t.getUTCMonth() !== b - 1) t.setUTCDate(0); return t.toISOString().slice(0, 10); };
const pub = r => ({ id: r.id, k: r.k, fn: r.fn, model: r.model, pid: r.pid, color: r.color, bd: r.bd, shop: r.shop, name: r.name, st: r.st, wy: r.wy, until: until(r.bd, r.wy), t: r.t });

async function used(env, k) { const r = await env.WDB.prepare('SELECT n FROM lim WHERE k=? AND x>?').bind(k, Date.now()).first(); return r ? r.n : 0; }
async function hit(env, k, sec) { const now = Date.now(); await env.WDB.prepare('INSERT INTO lim(k,n,x) VALUES(?1,1,?2) ON CONFLICT(k) DO UPDATE SET n=CASE WHEN x<?3 THEN 1 ELSE n+1 END, x=CASE WHEN x<?3 THEN ?2 ELSE x END').bind(k, now + sec * 1e3, now).run(); }

// พนักงาน: ชื่อ + PIN ชุดเดียวกับหลังร้าน · แอดมิน: รหัสผ่านเดิม
async function auth(env, o, ip) {
  if (await used(env, 'sa:' + ip) >= 10 || await used(env, 'sa') >= 30) return null;
  let me = null;
  if (o.u && o.pin) {
    const R = (await env.DB.prepare("SELECT cells FROM rows WHERE k='m:พนักงาน' AND r>1").all()).results;
    for (const x of R) { const c = JSON.parse(x.cells), n = String(c[0] ?? '').trim(), p = String(c[3] ?? '').trim(), role = String(c[2] ?? '').trim(); if (n && p && role && n === String(o.u).trim() && p === String(o.pin).trim()) me = { name: 'คุณ' + n, role }; }
  } else if (o.pw) {
    const h = await env.DB.prepare("SELECT v FROM props WHERE k='ADMIN_HASH'").first();
    const d = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('navaadmin|' + o.pw)))].map(b => b.toString(16).padStart(2, '0')).join('');
    if (h && h.v === d) me = { name: 'แอดมิน', role: 'admin' };
  }
  if (!me) { await hit(env, 'sa:' + ip, 600); await hit(env, 'sa', 600); return null; }
  return me;
}
function check(o, staff) {
  const f = { fn: cut(o.fn, 40).toUpperCase(), model: cut(o.model, 80), pid: Number(o.pid) || null, color: cut(o.color, 40), bd: cut(o.bd, 10), shop: cut(o.shop, 80), name: cut(o.name, 80), tel: dig(o.tel) };
  const E = {}; f.fk = key(f.fn);
  if (!/^[A-Z0-9]{6,24}$/.test(f.fk) || (f.fk.match(/\d/g) || []).length < 4) E.fn = 'ตรวจเลขเฟรมอีกครั้ง ต้องเป็นตัวอักษรอังกฤษและตัวเลข 6 ตัวขึ้นไป';
  if (!f.model) E.model = 'เลือกรุ่นรถ'; if (!f.color) E.color = 'เลือกหรือพิมพ์สีรถ';
  const t = Date.parse(f.bd + 'T00:00:00Z');
  if (!/^\d{4}-\d\d-\d\d$/.test(f.bd) || isNaN(t) || new Date(t).toISOString().slice(0, 10) !== f.bd) E.bd = 'ใส่วันที่ซื้อ'; else if (f.bd > bkk()) E.bd = 'วันที่ซื้อเป็นวันในอนาคต'; else if (f.bd < '2000-01-01') E.bd = 'ตรวจปีที่ซื้ออีกครั้ง (ใส่เป็น ค.ศ.)';
  if (!f.shop) E.shop = 'เลือกร้านที่ซื้อ'; if (f.name.length < 2) E.name = 'ใส่ชื่อเจ้าของรถ';
  if (!/^0\d{8,9}$/.test(f.tel)) E.tel = 'ใส่เบอร์โทร 9–10 หลัก';
  if (!staff || !o.id) { if (o.ok !== true) E.ok = 'กดยินยอมก่อนลงทะเบียน'; }
  return { f, E };
}
function photo(b64) {
  const s = String(b64 || '').replace(/^data:image\/jpeg;base64,/, ''); if (!s || s.length > 4e6) return null;
  try { const u = Uint8Array.from(atob(s), c => c.charCodeAt(0)); return u[0] === 0xff && u[1] === 0xd8 && u.length > 2000 ? u : null; } catch (e) { return null; }
}
async function add(env, o, src, needPhoto) {
  const { f, E } = check(o, !needPhoto), img = photo(o.img);
  if (needPhoto && !img) E.img = 'ถ่ายหรือแนบรูปเลขเฟรม';
  if (Object.keys(E).length) return { ok: false, err: 'form', E };
  const dup = () => ({ ok: false, err: 'dup', msg: 'เลขเฟรมนี้ลงทะเบียนไว้แล้ว' });
  if (await env.WDB.prepare("SELECT 1 a FROM reg WHERE fk=? AND st<>'ยกเลิก'").bind(f.fk).first()) return dup();
  const now = Date.now(), k = hex(16), im = img ? hex(16) + '.jpg' : '', pre = 'DW' + bkk().slice(2).replace(/-/g, '') + '-', wy = years(f.model), st = src === 'ลูกค้า' ? 'รอตรวจ' : 'ยืนยันแล้ว';
  if (img) await env.WIMG.put(im, img, { httpMetadata: { contentType: 'image/jpeg' } });
  for (let i = 0; i < 6; i++) {
    const m = await env.WDB.prepare("SELECT MAX(CAST(SUBSTR(id,10) AS INTEGER)) n FROM reg WHERE id LIKE ?").bind(pre + '%').first(), id = pre + String((m && m.n || 0) + 1 + i).padStart(3, '0');
    try {
      await env.WDB.prepare('INSERT INTO reg(id,k,fn,fk,model,pid,color,bd,shop,name,tel,img,st,src,wy,t,u,ct,log) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
        .bind(id, k, f.fn, f.fk, f.model, f.pid, f.color, f.bd, f.shop, f.name, f.tel, im, st, src, wy, now, now, now, JSON.stringify([{ a: 'ลงทะเบียน', by: src, t: now }])).run();
      return { ok: true, reg: pub(await env.WDB.prepare('SELECT * FROM reg WHERE id=?').bind(id).first()) };
    } catch (e) { const s = String(e && e.message || e); if (/fk/.test(s) && /UNIQUE/i.test(s)) { if (im) await env.WIMG.delete(im); return dup(); } if (!/UNIQUE/i.test(s)) { if (im) await env.WIMG.delete(im); throw e; } }
  }
  if (im) await env.WIMG.delete(im); return { ok: false, err: 'busy', msg: 'ระบบไม่ว่าง ลองใหม่' };
}
async function staff(env, o, me) {
  if (o.op === 'list') {
    const q = cut(o.q, 60), w = q ? "WHERE fk LIKE ?1 OR tel LIKE ?2 OR name LIKE ?3 OR model LIKE ?3 OR shop LIKE ?3 OR id LIKE ?3" : '', L = '%' + q.replace(/[%_]/g, '') + '%', kk = key(q), dd = dig(q);
    const s = env.WDB.prepare(`SELECT * FROM reg ${w} ORDER BY t DESC LIMIT ${o.all ? 20000 : 300}`), R = (await (q ? s.bind(kk.length > 2 ? '%' + kk + '%' : '-', dd.length > 2 ? '%' + dd + '%' : '-', L) : s).all()).results;
    const C = (await env.WDB.prepare('SELECT st,COUNT(*) n FROM reg GROUP BY st').all()).results;
    return { ok: true, rows: R.map(r => ({ ...pub(r), tel: r.tel, img: !!r.img, src: r.src, log: JSON.parse(r.log || '[]') })), cnt: Object.fromEntries(C.map(c => [c.st, c.n])) };
  }
  if (o.op === 'add') return add(env, o, me.name, false);
  const r = await env.WDB.prepare('SELECT * FROM reg WHERE id=?').bind(cut(o.id, 20)).first(); if (!r) return { ok: false, msg: 'ไม่พบรายการนี้' };
  if (o.op === 'del') {                                      // ลบถาวรตามคำขอเจ้าของข้อมูล (PDPA) เฉพาะผู้บริหาร
    if (me.role !== 'all' && me.role !== 'admin') return { ok: false, msg: 'ลบได้เฉพาะผู้บริหาร' }; if (r.st !== 'ยกเลิก') return { ok: false, msg: 'ยกเลิกรายการก่อนแล้วค่อยลบ' };
    if (r.img) await env.WIMG.delete(r.img); await env.WDB.prepare('DELETE FROM reg WHERE id=?').bind(r.id).run(); return { ok: true }; }
  if (o.op === 'photo') { const g = r.img && await env.WIMG.get(r.img); return g ? new Response(g.body, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'no-store' } }) : { ok: false, msg: 'ไม่มีรูป' }; }
  const log = JSON.parse(r.log || '[]'), now = Date.now(), put = a => { log.push({ a, by: me.name, t: now }); return JSON.stringify(log.slice(-60)); };
  try {
    if (o.op === 'set') { if (!['ยืนยันแล้ว', 'รอตรวจ', 'ยกเลิก'].includes(o.st)) return { ok: false, msg: 'สถานะไม่ถูกต้อง' };
      await env.WDB.prepare('UPDATE reg SET st=?,u=?,log=? WHERE id=?').bind(o.st, now, put(o.st + (cut(o.note, 200) ? ' · ' + cut(o.note, 200) : '')), r.id).run(); return { ok: true }; }
    if (o.op === 'edit') { const { f, E } = check(o, true); if (Object.keys(E).length) return { ok: false, err: 'form', E };
      const N = { fn: 'เลขเฟรม', model: 'รุ่น', color: 'สี', bd: 'วันที่ซื้อ', shop: 'ร้าน', name: 'ชื่อ', tel: 'เบอร์' }, ch = Object.keys(N).filter(x => String(r[x]) !== String(f[x])).map(x => `${N[x]} ${r[x]} → ${f[x]}`); if (!ch.length) return { ok: true };
      await env.WDB.prepare('UPDATE reg SET fn=?,fk=?,model=?,pid=?,color=?,bd=?,shop=?,name=?,tel=?,wy=?,u=?,log=? WHERE id=?').bind(f.fn, f.fk, f.model, f.pid, f.color, f.bd, f.shop, f.name, f.tel, years(f.model), now, put('แก้ไข ' + ch.join(', ')), r.id).run(); return { ok: true }; }
  } catch (e) { if (/UNIQUE/i.test(String(e))) return { ok: false, err: 'dup', msg: 'เลขเฟรมนี้ลงทะเบียนอยู่ในรายการอื่นแล้ว' }; throw e; }
  return { ok: false, err: 'op' };
}
export async function onRequestPost({ request, env }) {
  try {
    if (Number(request.headers.get('content-length') || 0) > 5e6) return J({ ok: false, msg: 'รูปใหญ่เกินไป' }, 413);
    let o; try { o = JSON.parse(await request.text()); } catch (e) { return J({ ok: false, err: 'json' }, 400); }
    const ip = request.headers.get('cf-connecting-ip') || '-';
    if (o.a === 'staff' || o.a === 'admin') {
      const me = await auth(env, o, ip); if (!me) return J({ ok: false, err: 'auth' });
      if (!['all', 'acct', 'shop', 'admin'].includes(me.role)) return J({ ok: false, msg: 'ไม่มีสิทธิ์' });
      const r = await staff(env, o, me); return r instanceof Response ? r : J(r);
    }
    if (o.op === 'new') {
      if (o.web) return J({ ok: false, err: 'bot' });
      if (await used(env, 'n:' + ip) >= 40) return J({ ok: false, err: 'limit', msg: 'ลงทะเบียนจากเครือข่ายนี้หลายคันแล้ว รอสักครู่แล้วลองใหม่' });
      const r = await add(env, o, 'ลูกค้า', true); if (r.ok || r.err === 'dup') await hit(env, 'n:' + ip, 3600); return J(r);
    }
    if (o.op === 'get') { const r = /^[a-f0-9]{32}$/.test(o.k || '') && await env.WDB.prepare("SELECT * FROM reg WHERE k=?").bind(o.k).first(); return J(r && r.st !== 'ยกเลิก' ? { ok: true, reg: pub(r) } : { ok: false, err: 'none' }); }
    if (o.op === 'find') {
      if (await used(env, 'f:' + ip) >= 12) return J({ ok: false, err: 'limit', msg: 'ค้นหาหลายครั้งเกินไป รอ 10 นาทีแล้วลองใหม่' });
      const r = await env.WDB.prepare("SELECT * FROM reg WHERE fk=? AND tel=? AND st<>'ยกเลิก'").bind(key(o.fn), dig(o.tel)).first();
      if (!r) { await hit(env, 'f:' + ip, 600); return J({ ok: false, err: 'none' }); } return J({ ok: true, reg: pub(r) });
    }
    return J({ ok: false, err: 'op' }, 400);
  } catch (e) { console.log('warranty', e && e.stack || String(e)); return J({ ok: false, err: 'server', msg: 'ระบบไม่ว่าง ลองใหม่อีกครั้ง' }, 500); }
}
