// แจ้งเตือนเด้งบนมือถือ + นับร้านที่ติดตั้งแอป (27 ธ.ค. 2569) — Cloudflare Pages Function: POST /api/push
// DB = D1 navabike อ่านอย่างเดียว ห้ามเขียน · PDB = D1 navabike-push (คำสั่งสร้างตารางอยู่ในเอกสารโปรเจกต์ แอปบนหน้าจอมือถือ-PWA)
// VAPID = กุญแจส่วนตัว (secret) ห้ามเปลี่ยน ไม่งั้นทุกเครื่องต้องกดเปิดแจ้งเตือนใหม่ · TICK = รหัสของ Worker navabike-push-cron ที่เรียก a:'tick' ทุก 1 นาที
const SITE = 'https://order.navabike.com', SITES = [SITE, 'https://hq.navabike.com'], NO_PRE = { SOM: 1 };           // SOM ไม่ขาย DAHON ให้ (ตรงกับ PRE_NO ใน navabike-api)
const HEAD = { 'content-type': 'application/json;charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' };
const J = (o, s) => new Response(JSON.stringify(o), { status: s || 200, headers: HEAD });
const te = new TextEncoder(), sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode(s)))].map(b => b.toString(16).padStart(2, '0')).join(''), norm = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const ub = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const okHost = u => { try { const x = new URL(u); return x.protocol === 'https:' && !x.port && /^(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)+notify\.windows\.com)$/.test(x.hostname); } catch (_) { return false; } };

// ---- ร้าน: คีย์ร้าน (ck) → {ชื่อร้าน, รหัส} จากชีตรหัสร้านค้า ----
export async function shops(env) {
  const R = (await env.DB.prepare("SELECT cells FROM rows WHERE k='c:codes' AND r>1").all()).results, m = {};
  for (const x of R) { const c = JSON.parse(x.cells), code = norm(c[1]), s = String(c[0] ?? '').trim(); if (code && s) m[(await sha('navacart|' + code)).slice(0, 32)] = { s, code }; }
  return m;
}
// ---- Web Push: RFC 8291 (aes128gcm) + VAPID RFC 8292 ----
const hk = async (salt, ikm, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8));
export async function seal(sub, text) {
  const ua = ub(sub.p256), eph = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const as = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey)), peer = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ss = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: peer }, eph.privateKey, 256));
  const ikm = await hk(ub(sub.auth), ss, cat(te.encode('WebPush: info\0'), ua, as), 32), salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', await hk(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const iv = await hk(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, cat(te.encode(text), new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0, 65]), as, ct);
}
const JWT = {};
export async function vapid(env, aud) {
  const now = Math.floor(Date.now() / 1e3); if (JWT[aud] && JWT[aud].x > now + 600) return JWT[aud].h;
  const jwk = JSON.parse(env.VAPID), x = now + 36e3, key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const d = b64(te.encode('{"typ":"JWT","alg":"ES256"}')) + '.' + b64(te.encode(JSON.stringify({ aud, exp: x, sub: SITE })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, te.encode(d)), pub = b64(cat(new Uint8Array([4]), ub(jwk.x), ub(jwk.y)));
  JWT[aud] = { x, h: `vapid t=${d}.${b64(sig)}, k=${pub}` }; return JWT[aud].h;
}
// คืน true = ส่งถึงผู้ให้บริการแล้ว · เครื่องที่ถอนแอป/ปิดแจ้งเตือน (404/410) เอาที่อยู่ออก
async function push(env, d, m, T = 'dev') {      // T = ตาราง: dev ร้านค้า · sdev พนักงาน
  let s = 0;
  try { s = (await fetch(d.ep, { method: 'POST', body: await seal(d, JSON.stringify(m)), headers: { authorization: await vapid(env, new URL(d.ep).origin), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '86400', urgency: 'high' } })).status; } catch (e) { console.log('push', String(e)); }
  if (s >= 200 && s < 300) { if (d.fails) await env.PDB.prepare(`UPDATE ${T} SET fails=0 WHERE id=?`).bind(d.id).run(); return true; }
  console.log('push status', s, new URL(d.ep).hostname);
  const gone = s === 404 || s === 410;
  await env.PDB.prepare(`UPDATE ${T} SET ${gone || (d.fails || 0) >= 30 ? 'ep=NULL,fails=0' : 'fails=fails+1'} WHERE id=? AND ep=?`).bind(d.id, d.ep).run();
  return false;
}
// ---- เรื่องที่ร้านเลือกรับได้ (27 ธ.ค. 2569) · เปิดให้ทุกเรื่อง ร้านปิดเองทีละเรื่องต่อเครื่อง · dev.no = เรื่องที่ปิดไว้ ----
const DTOP = { wait: 'ของที่รอเข้าแล้ว', bill: 'เปิดบิลแล้ว', ship: 'ส่งของแล้ว (มีเลขพัสดุ)', lot: 'เปิดจองรถ DAHON ล็อตใหม่', msg: 'ข้อความจากนาวาไบค์' };
const wants = (d, k) => !String(d.no || '').split(',').includes(k);
const dtops = (shop, no) => Object.keys(DTOP).filter(k => k !== 'lot' || !NO_PRE[norm(shop)]).map(k => [k, DTOP[k], wants({ no }, k) ? 1 : 0]);
// ---- ทุก 1 นาที 8:00–20:00: หาเรื่องที่ต้องแจ้ง ----
const ORD = `SELECT json_extract(cells,'$[1]') id,json_extract(cells,'$[10]') st,json_extract(cells,'$[11]."$d"') u,json_extract(cells,'$[14]') k,json_extract(cells,'$[20]') via,json_extract(cells,'$[22]') trk FROM rows WHERE k='m:ออเดอร์' AND r>(SELECT last FROM sheets WHERE k='m:ออเดอร์')-500 AND r>1 AND json_extract(cells,'$[10]') IN ('เปิดบิลแล้ว','ส่งของแล้ว') AND json_extract(cells,'$[11]."$d"')>?`;
export async function tick(env, now = Date.now(), max = 20) {
  const h = new Date(now + 7 * 36e5).getUTCHours(); if (h < 8 || h >= 20) return 0;
  let D = (await env.PDB.prepare('SELECT * FROM dev WHERE ep IS NOT NULL').all()).results; if (!D.length) return 0;
  const S = await shops(env); D = D.filter(d => S[d.k]); if (!D.length) return 0;     // รหัสร้านถูกยกเลิก = ไม่ส่ง
  const [W, O, L] = (await env.DB.batch([env.DB.prepare("SELECT cells FROM rows WHERE k='m:แจ้งเมื่อมีของ' AND r>1 AND json_extract(cells,'$[5]')='รอ'"), env.DB.prepare(ORD).bind(now - 864e5), env.DB.prepare("SELECT cells FROM rows WHERE k='m:จองรถ-ล็อต' AND r=2")])).map(x => x.results);
  const ks = new Set(D.map(d => d.k)), Q = [];
  const w = W.map(x => JSON.parse(x.cells)).filter(c => ks.has(c[7]));
  if (w.length) {
    const r = await env.DB.prepare("SELECT cells FROM rows WHERE k='m:สต๊อกเว็บ' AND r=2").first(), st = r ? JSON.parse(JSON.parse(r.cells)[0]).s : {};
    for (const d of D) if (wants(d, 'wait')) { const I = w.filter(c => c[7] === d.k && Number(st[c[4]]) > 0); if (I.length) Q.push({ d, w: I.map(c => ({ id: `w|${d.id}|${c[4]}|${c[0] && c[0].$d || c[0]}`, n: String(c[2]) + (c[3] && c[3] !== 'มาตรฐาน' ? ` (${c[3]})` : ''), q: String(c[2]) })) }); }
  }
  for (const o of O) for (const d of D) if (d.k === o.k && o.u > d.subt && wants(d, o.st === 'ส่งของแล้ว' ? 'ship' : 'bill')) Q.push(o.st === 'ส่งของแล้ว'
    ? { d, id: `o|${d.id}|${o.id}|s`, m: { t: 'ส่งของแล้ว', b: `ออเดอร์ ${o.id}` + (o.trk ? ` · เลขพัสดุ ${o.trk}` : o.via === 'ขับรถไปส่ง' ? ' · นาวาไบค์ขับรถไปส่ง' : ''), u: '/?go=ord', g: 'o' + o.id } }
    : { d, id: `o|${d.id}|${o.id}|b`, m: { t: 'เปิดบิลแล้ว', b: `ออเดอร์ ${o.id} · กำลังเตรียมส่งของ`, u: '/?go=ord', g: 'o' + o.id } });
  const lot = L[0] && JSON.parse(L[0].cells)[0] ? JSON.parse(JSON.parse(L[0].cells)[0]) : null, end = lot ? Date.parse(lot.deadline) : 0;
  if (lot && lot.phase === 'book' && end > now) {                                       // รอ 10 นาทีหลังเปิดจอง เผื่อหลังร้านยังแก้รายการอยู่
    const a = await env.PDB.prepare('SELECT v FROM st WHERE k=?').bind('lot' + lot.id).first();
    if (!a) await env.PDB.prepare('INSERT OR IGNORE INTO st(k,v) VALUES(?,?)').bind('lot' + lot.id, String(now)).run();
    else if (now - Number(a.v) >= 6e5) { const e = new Date(end + 7 * 36e5), M = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
      for (const d of D) if (!NO_PRE[norm(S[d.k].s)] && wants(d, 'lot')) Q.push({ d, id: `l|${d.id}|${lot.id}`, m: { t: 'เปิดจองรถ DAHON ล็อตใหม่', b: `${lot.name} · จองได้ถึง ${e.getUTCDate()} ${M[e.getUTCMonth()]} ${e.toISOString().slice(11, 16)} น.`, u: '/?go=pre', g: 'l' + lot.id } }); }
  }
  // ข้อความที่ผู้บริหารส่งถึงร้าน (ภายใน 24 ชม.)
  for (const x of (await env.PDB.prepare('SELECT m.id,m.t,m.ti,o.k,o.b FROM msg m JOIN mto o ON o.id=m.id WHERE m.t>? AND o.rd IS NULL').bind(now - 864e5).all()).results)
    for (const d of D) if (d.k === x.k && x.t > d.subt && wants(d, 'msg')) Q.push({ d, id: `m|${d.id}|${x.id}`, m: { t: x.ti, b: x.b.slice(0, 220), u: '/?go=msg', g: 'm' + x.id } });
  return send(env, Q, now, max);
}
async function send(env, Q, now, max, T) {
  const ids = Q.flatMap(q => q.w ? q.w.map(x => x.id) : [q.id]), done = new Set();
  for (let i = 0; i < ids.length; i += 90) { const p = ids.slice(i, i + 90); for (const x of (await env.PDB.prepare(`SELECT id FROM sent WHERE id IN (${p.map(() => '?').join()})`).bind(...p).all()).results) done.add(x.id); }
  let n = 0;
  for (const q of Q) {
    if (n >= max) break; let I = [q.id], m = q.m;
    if (q.w) { const N = q.w.filter(x => !done.has(x.id)); if (!N.length) continue; I = N.map(x => x.id);
      m = { t: 'ของที่รอเข้าแล้ว', b: N.slice(0, 3).map(x => x.n).join(', ') + (N.length > 3 ? ` และอีก ${N.length - 3} รายการ` : ''), u: N.length === 1 ? '/?go=item&q=' + encodeURIComponent(N[0].q) : '/', g: 'w' + now }; }
    else if (done.has(q.id)) continue;
    n++; await env.PDB.batch(I.map(id => env.PDB.prepare('INSERT OR IGNORE INTO sent(id,t) VALUES(?,?)').bind(id, now)));   // จดก่อนส่ง กันส่งซ้ำ
    if (!await push(env, q.d, m, T)) await env.PDB.batch(I.map(id => env.PDB.prepare('DELETE FROM sent WHERE id=?').bind(id)));   // ส่งไม่ถึง ลองใหม่นาทีหน้า
  }
  return n;
}
// ---- แจ้งเตือนพนักงาน 7:00–22:00 · r = สิทธิ์ที่เลือกรับได้ · d = เปิดให้ตั้งแต่แรก ----
// ค่าเริ่มต้นตามที่คุณอาทิตย์ตกลง 27 ธ.ค. 2569
export const TOP = {
  ord: { n: 'ออเดอร์ร้านค้าใหม่', r: ['all', 'acct'], d: ['all', 'acct'] }, ret: { n: 'ออเดอร์ลูกค้าปลีกใหม่', r: ['all', 'acct', 'shop'], d: ['all', 'shop'] },
  pay: { n: 'ร้านแจ้งโอนเงิน', r: ['all', 'acct'], d: ['all', 'acct'] }, pre: { n: 'ร้านจองรถล็อตใหม่', r: ['all', 'acct'], d: ['all'] },
  acc: { n: 'ใบเบิกจัดเสร็จ รอย้ายคลัง / เปิดบิล', r: ['all', 'acct'], d: ['acct'] }, hp: { n: 'คุณโอมขอจัดของ รออนุมัติ', r: ['all', 'acct'], d: ['all', 'acct'] },
  req: { n: 'ใบเบิกใหม่ รอจัดของ', r: ['all', 'acct', 'pick'], d: ['pick'] }, bil: { n: 'ออเดอร์ร้านค้า รอจัดของ', r: ['all', 'pick'], d: ['pick'] },
  rdy: { n: 'ใบเบิกจัดเสร็จ มารับได้', r: ['all', 'shop'], d: ['shop'] }, lon: { n: 'ของหน้าร้านถูกยืม รอรับทราบ', r: ['shop'], d: ['shop'] },
  ldn: { n: 'ของยืมที่โกดังไม่มี รอย้ายคลัง 30→02', r: ['all', 'acct', 'shop'], d: ['acct'] }, ldw: { n: 'ของยืมที่โกดังไม่มี รอหน้าร้านเปิดบิลคืนหวานรถพับ', r: ['all', 'shop'], d: ['shop'] }, okp: { n: 'ได้รับอนุมัติให้จัดของ', r: ['tech'], d: ['tech'] } };
const topOf = (role, tp) => Object.keys(TOP).filter(k => TOP[k].r.includes(role) && (tp == null ? TOP[k].d.includes(role) : tp.split(',').includes(k)));
async function crew(env) { const m = {}; for (const x of (await env.DB.prepare("SELECT cells FROM rows WHERE k='m:พนักงาน' AND r>1").all()).results) { const c = JSON.parse(x.cells).map(v => String(v ?? '').trim()); if (c[0] && c[2] && c[3]) m[c[0]] = { u: c[0], role: c[2], pin: c[3] }; } return m; }
const last = k => `r>1 AND k='${k}' AND r>(SELECT last FROM sheets WHERE k='${k}')`;
export async function tickStaff(env, now = Date.now(), max = 20) {
  const h = new Date(now + 7 * 36e5).getUTCHours(); if (h < 7 || h >= 22) return 0;
  let D = (await env.PDB.prepare('SELECT * FROM sdev WHERE ep IS NOT NULL').all()).results; if (!D.length) return 0;
  const C = await crew(env), A = []; for (const d of D) if (C[d.u] && await sha(d.id + '|' + C[d.u].pin) === d.ph) A.push(d); D = A; if (!D.length) return 0;      // ลาออก / เปลี่ยน PIN = ไม่ส่ง
  for (const d of D) d.tops = topOf(C[d.u].role, d.tp);
  const from = now - 864e5, Q = [], E = (k, id, t, m, only) => { for (const d of D) if ((!only || d.u === only) && t > d.subt && d.tops.includes(k)) Q.push({ d, id: `s|${d.id}|${k}|${id}`, m }); };
  const [O, P, R, V, Y] = (await env.DB.batch([
    env.DB.prepare(`SELECT json_extract(cells,'$[1]') id,json_extract(cells,'$[2]') ty,json_extract(cells,'$[4]') shop,json_extract(cells,'$[6]') n,json_extract(cells,'$[7]') sum,json_extract(cells,'$[10]') st,json_extract(cells,'$[11]."$d"') u FROM rows WHERE ${last('m:ออเดอร์')}-500 AND json_extract(cells,'$[10]') IN ('ใหม่','เปิดบิลแล้ว') AND json_extract(cells,'$[11]."$d"')>?`).bind(from),
    env.DB.prepare(`SELECT json_extract(cells,'$[1]') id,json_extract(cells,'$[2]') co,json_extract(cells,'$[3]') shop,json_extract(cells,'$[6]') amt,json_extract(cells,'$[0]."$d"') t FROM rows WHERE ${last('m:แจ้งโอน')}-200 AND json_extract(cells,'$[11]')='รอตรวจ' AND json_extract(cells,'$[0]."$d"')>?`).bind(from),
    env.DB.prepare(`SELECT json_extract(cells,'$[13]') d FROM rows WHERE ${last('m:เบิกหน้าร้าน')}-200 AND json_extract(cells,'$[3]') IN ('รอจัดของ','จัดของแล้ว','รับของแล้ว')`),
    env.DB.prepare(`SELECT json_extract(cells,'$[1]') lot,json_extract(cells,'$[3]') shop,json_extract(cells,'$[6]') n,json_extract(cells,'$[11]') st,json_extract(cells,'$[13]') d,json_extract(cells,'$[14]') k,json_extract(cells,'$[0]."$d"') t FROM rows WHERE ${last('m:จองรถ')}-300 AND json_extract(cells,'$[0]."$d"')>?`).bind(from),
    env.DB.prepare(`SELECT json_extract(cells,'$[1]') d FROM rows WHERE ${last('d:ยืมหน้าร้าน')}-200`)])).map(x => x.results);
  const B = n => Number(n || 0).toLocaleString('en-US') + ' บาท';
  for (const o of O) { const ret = o.ty === 'ลูกค้าปลีก' || o.ty === 'ปลีกออนไลน์', u = '/admin#' + o.id, g = 'a' + o.id;
    if (o.st === 'ใหม่') E(ret ? 'ret' : 'ord', o.id, o.u, { t: ret ? 'ออเดอร์ลูกค้าปลีกใหม่' : o.ty === 'ส่งแทน' ? 'ออเดอร์ส่งแทนใหม่' : 'ออเดอร์ร้านค้าใหม่', b: `${o.shop} · ${o.n} ชิ้น · ${B(o.sum)}`, u, g });
    else if (!ret) E('bil', o.id, o.u, { t: 'เปิดบิลแล้ว รอจัดของ', b: `${o.id} · ร้าน ${o.shop} · ${o.n} ชิ้น`, u, g }); }
  for (const p of P) E('pay', p.id, p.t, { t: 'ร้านแจ้งโอนเงิน', b: `ร้าน ${p.shop} · ${B(p.amt)} · ${p.co}`, u: '/admin#pay', g: 'a' + p.id });
  for (const x of R) { let q; try { q = JSON.parse(x.d); } catch (_) { continue; } const n = (q.items || []).reduce((a, i) => a + (Number(i.q) || 0), 0), u = '/admin#reqs', g = 'a' + q.id;
    if (q.st === 'รอจัดของ') { if (q.t > from) E('req', q.id, q.t, { t: q.ln ? 'ใบเบิกคืนของยืม รอจัดของ' : 'ใบเบิกใหม่ รอจัดของ', b: `${q.id} · คุณ${q.by} เบิก ${(q.items || []).length} รายการ ${n} ชิ้น`, u, g });
      if (q.hp && !q.hp.ok && q.hp.t > from) E('hp', q.id + '|' + q.hp.t, q.hp.t, { t: 'ขอจัดของ รออนุมัติ', b: `คุณ${q.hp.by} ขอจัดใบ ${q.id}`, u, g });
      if (q.hp && q.hp.ok && q.hp.ok.t > from) E('okp', q.id + '|' + q.hp.ok.t, q.hp.ok.t, { t: 'อนุมัติแล้ว จัดของได้เลย', b: `ใบ ${q.id} · อนุมัติโดยคุณ${q.hp.ok.by}`, u, g }, q.hp.by); }
    else { const t = q.pick && q.pick.t, has = co => !q.ln && (q.items || []).some(x => x.co === co && !x.no && (x.got == null || x.got > 0)); if (!(t > from)) continue;
      if (q.st === 'จัดของแล้ว') E('rdy', q.id, t, q.ln ? { t: 'ของที่ยืมไปกำลังมาคืน', b: `${q.id} · ได้ของแล้วกดรับของคืนด้วย`, u, g } : { t: 'ใบเบิกจัดเสร็จแล้ว', b: `${q.id} · มารับของได้`, u, g });
      const need = [has('nava') && !q.mv && 'ย้ายคลังนาวาไบค์', has('wan') && !q.bill && 'เปิดบิลหวานรถพับ'].filter(Boolean); if (need.length) E('acc', q.id, t, { t: 'ใบเบิกจัดเสร็จ รอบัญชี', b: `${q.id} · รอ${need.join(' และ')}`, u, g }); } }
  for (const x of Y) { let l; try { l = JSON.parse(x.d); } catch (_) { continue; } if (!l || l.x) continue; const u = '/admin#loan', I = l.items || [];      // ยืมของหน้าร้าน (31 ธ.ค. 2569)
    if (!l.ak && l.t > from && I.some(i => i.q > (i.ret || 0) + (i.nb || 0) + (i.dn || 0))) E('lon', l.id, l.t, { t: 'ของหน้าร้านถูกยืม กดรับทราบด้วย', b: `คุณ${l.by} ยืมส่งให้ ${l.shop} · ${I.slice(0, 2).map(i => `${i.n} × ${i.q}`).join(', ')}${I.length > 2 ? ` และอีก ${I.length - 2} รายการ` : ''}`, u, g: 'a' + l.id });
    (l.dc || []).forEach((d, j) => { if (d.ok || d.x || !(d.t > from)) return; const b = `${(I[d.i] || {}).n || ''} × ${d.q} · ยืมส่งให้ ${l.shop}`, g = 'a' + l.id + j;
      if (d.co === 'wan') E('ldw', l.id + '|' + j, d.t, { t: 'รอหน้าร้านเปิดบิลคืนหวานรถพับ', b, u, g }); else E('ldn', l.id + '|' + j, d.t, { t: 'รอย้ายคลัง 30→02 คืนนาวาไบค์', b, u, g }); }); }
  for (const v of V) { let x = {}; try { x = JSON.parse(v.d); } catch (_) {} const u = '/admin#pre', g = 'v' + v.lot + v.k;
    if (v.st === 'จองแล้ว' && v.n > 0) E('pre', `${v.lot}|${v.k}`, v.t, { t: 'ร้านจองรถล็อตใหม่', b: `ร้าน ${v.shop} · ${v.n} คัน`, u, g });
    for (const e of x.extra || []) if (e.t > from) E('pre', `${v.lot}|${v.k}|${e.t}`, e.t, { t: 'ร้านสั่งรถล็อตใหม่เพิ่ม', b: `ร้าน ${v.shop} · ${Object.values(e.items || {}).reduce((a, n) => a + Number(n || 0), 0)} คัน`, u, g }); }
  return send(env, Q, now, max, 'sdev');
}
// ---- หลังร้าน: ชื่อ + PIN ชุดเดิม เฉพาะผู้บริหาร / รหัสแอดมิน ----
export const used = async (env, k) => { const r = await env.PDB.prepare('SELECT n FROM lim WHERE k=? AND x>?').bind(k, Date.now()).first(); return r ? r.n : 0; };
export const hit = (env, k, sec) => { const now = Date.now(); return env.PDB.prepare('INSERT INTO lim(k,n,x) VALUES(?1,1,?2) ON CONFLICT(k) DO UPDATE SET n=CASE WHEN x<?3 THEN 1 ELSE n+1 END, x=CASE WHEN x<?3 THEN ?2 ELSE x END').bind(k, now + sec * 1e3, now).run(); };
export async function auth(env, o, ip) {
  if (await used(env, 'a' + ip) >= 10 || await used(env, 'a') >= 30) return null; let me = null;
  if (o.u && o.pin) { const c = (await crew(env))[String(o.u).trim()]; if (c && c.pin === String(o.pin).trim()) me = c; }
  else if (o.pw) { const h = await env.DB.prepare("SELECT v FROM props WHERE k='ADMIN_HASH'").first(); if (h && h.v === await sha('navaadmin|' + o.pw)) me = { u: '', role: 'admin' }; }
  if (!me) { await hit(env, 'a' + ip, 600); await hit(env, 'a', 600); } return me;
}
const okSub = b => b && okHost(b.endpoint) && b.endpoint.length < 1200 && b.keys && /^[\w-]{87}=?$/.test(b.keys.p256dh) && /^[\w-]{22}(==)?$/.test(b.keys.auth);
async function api(env, o, ip) {
  const now = Date.now();
  if (o.a === 'list') {
    const me = await auth(env, o, ip); if (!me || !['all', 'admin'].includes(me.role)) return { ok: false, err: 'auth' };
    const S = await shops(env), D = (await env.PDB.prepare('SELECT k,os,t0,t,n,ep IS NOT NULL nt FROM dev ORDER BY t DESC').all()).results, L = [];
    for (const k in S) if (norm(S[k].s) !== 'ADMIN' && S[k].code !== 'ADMIN') L.push({ me: norm(S[k].s) === 'NAVABIKE' ? 1 : undefined, s: S[k].s, code: S[k].code, d: D.filter(d => d.k === k).map(({ k, ...d }) => d) });
    return { ok: true, L };
  }
  // ---- ข้อความถึงร้าน (27 ธ.ค. 2569): msgs / msend / mdel = ผู้บริหาร (ชื่อ + PIN) · mine / read = ร้านด้วยคีย์ร้าน ----
  if (o.a === 'msgs' || o.a === 'msend' || o.a === 'mdel') {
    const me = await auth(env, o, ip); if (!me) return { ok: false, err: 'auth' }; if (me.role !== 'all') return { ok: false, msg: 'เฉพาะผู้บริหาร' };
    if (o.a === 'mdel') { await env.PDB.batch([env.PDB.prepare('DELETE FROM mto WHERE id=?').bind(String(o.id)), env.PDB.prepare('DELETE FROM msg WHERE id=?').bind(String(o.id))]); return { ok: true }; }
    if (o.a === 'msend') {
      const mid = String(o.id || ''), ti = String(o.ti || '').trim(), I = Array.isArray(o.to) ? o.to : []; if (!/^[a-f0-9]{16}$/.test(mid) || !ti || ti.length > 60 || !I.length || I.length > 100) return { ok: false, msg: 'ข้อมูลไม่ครบ' };
      if (await env.PDB.prepare('SELECT id FROM msg WHERE id=?').bind(mid).first()) return { ok: true, dup: true };      // กดซ้ำ / เน็ตสะดุด ไม่ส่งซ้ำ
      const S = await shops(env), by = {}; for (const k in S) by[norm(S[k].s) || S[k].s] = [k, S[k].s];
      const L = [], seen = {}; for (const x of I) { const h = by[norm(x.s) || x.s], b = String(x.b || '').trim(); if (!h || !b || b.length > 600 || /[{}]/.test(b)) return { ok: false, msg: 'ตรวจข้อความของร้าน ' + String(x.s).slice(0, 40) }; if (!seen[h[0]]) { seen[h[0]] = 1; L.push([h[0], h[1], b]); } }
      await env.PDB.batch([env.PDB.prepare('INSERT INTO msg(id,t,u,ti) VALUES(?,?,?,?)').bind(mid, now, me.u, ti), ...L.map(x => env.PDB.prepare('INSERT INTO mto(id,k,s,b) VALUES(?,?,?,?)').bind(mid, ...x))]);
      return { ok: true, n: L.length };
    }
    const M = (await env.PDB.prepare('SELECT * FROM msg ORDER BY t DESC LIMIT 30').all()).results, T = (await env.PDB.prepare('SELECT id,s,b,rd FROM mto WHERE id IN (SELECT id FROM msg ORDER BY t DESC LIMIT 30)').all()).results;
    return { ok: true, M: M.map(m => ({ ...m, to: T.filter(x => x.id === m.id).map(({ id, ...x }) => x) })) };
  }
  if (o.a === 'mine' || o.a === 'read') {
    if (await used(env, 's' + ip) >= 120) return { ok: false, err: 'busy' }; await hit(env, 's' + ip, 600);
    const k = String(o.k || ''); if (!(await shops(env))[k]) return { ok: false, err: 'auth' };
    if (o.a === 'read') { await env.PDB.prepare('UPDATE mto SET rd=? WHERE k=? AND rd IS NULL AND id=?').bind(now, k, String(o.id)).run(); return { ok: true }; }
    return { ok: true, M: (await env.PDB.prepare('SELECT m.id,m.t,m.ti,o.b,o.rd FROM mto o JOIN msg m ON m.id=o.id WHERE o.k=? AND m.t>? ORDER BY m.t DESC LIMIT 20').bind(k, now - 90 * 864e5).all()).results };
  }
  const id = String(o.dev || ''); if (!/^[a-f0-9]{32}$/.test(id)) return { ok: false };
  if (o.a === 'aout') { await env.PDB.prepare('DELETE FROM sdev WHERE id=?').bind(id).run(); return { ok: true }; }
  if (o.a === 'aseen') {      // เครื่องของพนักงาน · tp = เรื่องที่เลือกรับ
    const me = await auth(env, o, ip); if (!me || !me.u) return { ok: false, err: 'auth' };
    const tp = typeof o.tp === 'string' ? o.tp.split(',').filter(k => TOP[k]).join() : null, ph = await sha(id + '|' + me.pin);
    await env.PDB.prepare('INSERT INTO sdev(id,u,ph,tp,t0,t,subt,fails) VALUES(?1,?2,?3,?4,?5,?5,?5,0) ON CONFLICT(id) DO UPDATE SET tp=CASE WHEN u<>?2 THEN ?4 ELSE COALESCE(?4,tp) END,subt=CASE WHEN u<>?2 THEN ?5 ELSE subt END,u=?2,ph=?3,t=?5').bind(id, me.u, ph, tp, now).run();
    if (o.off) await env.PDB.prepare('UPDATE sdev SET ep=NULL WHERE id=?').bind(id).run();
    else if (okSub(o.sub)) { const b = o.sub, K = b.keys;
      await env.PDB.batch([env.PDB.prepare('UPDATE sdev SET ep=NULL WHERE ep=? AND id<>?').bind(b.endpoint, id), env.PDB.prepare('UPDATE sdev SET subt=CASE WHEN ep IS NULL THEN ? ELSE subt END,ep=?,p256=?,auth=?,fails=0 WHERE id=?').bind(now, b.endpoint, K.p256dh, K.auth, id)]); }
    const d = await env.PDB.prepare('SELECT * FROM sdev WHERE id=?').bind(id).first(), on = topOf(me.role, d.tp);
    if (o.hi && d.ep && !await push(env, d, { t: 'เปิดแจ้งเตือนแล้ว', b: on.map(k => TOP[k].n).join(' · ') || 'ยังไม่ได้เลือกเรื่องที่จะรับ', u: '/admin', g: 'hi' }, 'sdev')) return { ok: false };
    return { ok: true, on: !!d.ep, T: Object.keys(TOP).filter(k => TOP[k].r.includes(me.role)).map(k => [k, TOP[k].n, on.includes(k) ? 1 : 0]) };
  }
  if (o.a === 'out') { await env.PDB.prepare('DELETE FROM dev WHERE id=?').bind(id).run(); return { ok: true }; }
  if (o.a === 'off') { await env.PDB.prepare('UPDATE dev SET ep=NULL WHERE id=?').bind(id).run(); return { ok: true }; }
  if (o.a !== 'seen') return { ok: false };
  if (await used(env, 's' + ip) >= 120) return { ok: false, err: 'busy' }; await hit(env, 's' + ip, 600);
  const s = (await shops(env))[String(o.k || '')]; if (!s) return { ok: false, err: 'auth' };
  await env.PDB.prepare('INSERT INTO dev(id,k,shop,os,t0,t,n,subt,fails) VALUES(?1,?2,?3,?4,?5,?5,1,?5,0) ON CONFLICT(id) DO UPDATE SET subt=CASE WHEN k<>?2 THEN ?5 ELSE subt END,k=?2,shop=?3,os=?4,t=?5,n=n+1').bind(id, o.k, s.s, ['iPhone', 'Android'].includes(o.os) ? o.os : 'อื่นๆ', now).run();
  if (typeof o.no === 'string') await env.PDB.prepare('UPDATE dev SET no=? WHERE id=?').bind(o.no.split(',').filter(k => DTOP[k]).join(), id).run();
  const T = dtops(s.s, (await env.PDB.prepare('SELECT no FROM dev WHERE id=?').bind(id).first()).no);
  const b = o.sub, K = b && b.keys;
  if (okSub(b)) {
    await env.PDB.batch([env.PDB.prepare('UPDATE dev SET ep=NULL WHERE ep=? AND id<>?').bind(b.endpoint, id), env.PDB.prepare('UPDATE dev SET subt=CASE WHEN ep IS NULL THEN ? ELSE subt END,ep=?,p256=?,auth=?,fails=0 WHERE id=?').bind(now, b.endpoint, K.p256dh, K.auth, id)]);
    if (o.hi) return { ok: await push(env, { id, ep: b.endpoint, p256: K.p256dh, auth: K.auth }, { t: 'เปิดแจ้งเตือนแล้ว', b: `ร้าน ${s.s} จะได้รับแจ้งเมื่อของที่รอเข้า เปิดบิล${NO_PRE[norm(s.s)] ? ' และส่งของ' : ' ส่งของ และเปิดจองรถล็อตใหม่'} เลือกเรื่องได้ในออเดอร์ของฉัน`, u: '/?go=ord', g: 'hi' }), T };
  }
  return { ok: true, T };
}
export async function onRequest({ request: req, env }) {
  if (req.method !== 'POST') return J({ ok: true, app: 'push' });
  try {
    const t = await req.text(); if (t.length > 1e5) return J({ ok: false }, 413); const o = JSON.parse(t);
    if (o.a === 'tick') {
      if (!env.TICK || o.key !== env.TICK) return J({ ok: false }, 403);
      const R = await Promise.allSettled([tick(env), tickStaff(env)]); R.forEach(x => x.reason && console.log('tick', x.reason.stack || String(x.reason)));
      return J({ ok: R.every(x => !x.reason), n: R.map(x => x.value) });
    }
    if (!SITES.includes(req.headers.get('origin'))) return J({ ok: false }, 403);
    return J(await api(env, o, req.headers.get('cf-connecting-ip') || ''));
  } catch (e) { console.log('ERR', e && e.stack || String(e)); return J({ ok: false, err: 'server' }); }
}
