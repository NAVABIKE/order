// รถแต่ง 1 คันจากหน้าแต่งรถ (ปุ่มสแกน QR ของร้าน หรือลิงก์ ?b=สีรถ-ล้อ-ใบจาน-ขาจาน-ชุดแต่ง-เบาะ-บันได-ขากระติก-บังโคลน-ใบดิส) · index.html โหลดไฟล์นี้เมื่อต้องใช้ แล้วเรียก openBuild(รหัสรถ)
// ร้านเห็นราคาส่ง เลือกว่ามีรถแล้วหรือสั่งรถด้วย แล้วส่งออเดอร์แยกจากตะกร้าปกติ · 29 ธ.ค. 2569
window.openBuild=BLD=>{
if(document.getElementById('bld'))document.getElementById('bld').remove();
const SITE='https://www.dahonthailand.com',IMG=SITE+'/img/custom-p10-v2/';
const KEYS=['f','w','r','a','k','s','p','h','m','d'],V=Object.fromEntries(BLD.split('-').map((x,i)=>[KEYS[i],x]).filter(x=>x[0]));
// สีในหน้าแต่งรถ → รหัสสินค้าในเว็บนี้ (หลายตัว = ใช้ตัวแรกที่มีของ)
const M={f:{cream:['154:0'],titan:['154:1']},
w:{silver:['248:6'],white:['250:0'],pink:['248:3'],magenta:['248:4'],purple:['248:5'],gold:['248:0'],orange:['248:2'],lake:['250:1'],mint:['248:1']},
d:{black:['121:0'],silver:['121:5'],magenta:['121:2'],purple:['121:4'],gold:['121:3'],lake:['121:1']},
r:{black:['79:0','79:5'],silver:['79:4','79:7'],pink:['79:1'],magenta:['79:2'],purple:['79:3','79:9'],gold:['79:6'],green:['79:8']},
a:{black:['78:0'],gold:['78:1'],magenta:['78:2'],purple:['78:3'],silver:['78:4']},
k:{magenta:['128:0'],pink:['128:1'],purple:['128:2'],gold:['128:3'],orange:['128:4'],apple:['128:5']},
p:{black:['117:0'],blue:['117:1'],magenta:['117:2'],gold:['117:3'],green:['117:4'],red:['117:6'],silver:['117:7'],purple:['117:8'],pink:['117:9'],fblack:['119:0'],fmagenta:['119:1'],fpurple:['119:2'],fsilver:['119:3']},
h:{black:['37:0'],silver:['37:1'],pink:['37:2'],magenta:['37:3'],purple:['37:4']},m:{black:['123:0'],purple:['123:1'],brown:['123:2']},
s:{black:['3:0'],purple:['3:1'],pink:['3:2'],magenta:['3:3'],tiffany:['3:4'],matcha:['3:5'],cream:['3:6'],plum:['3:7']}};
const TUBE=['135:2','135:3'],PART={f:'ตัวรถ P10 PRO',w:'ล้อ G-PRO ONE DB406',d:'ใบดิส ONEGOO',r:'ใบจาน G-PRO ONE',a:'ขาจาน G-PRO ONE',k:'ชุดของแต่ง ONEGOO',p:'บันได ONEGOO',h:'ขากระติก DAHON',m:'บังโคลนม้วน ONEGOO',s:'เบาะ Colorflow'};
const CN={cream:'เบจ',titan:'ไทเทเนียม',silver:'เงิน',plum:'ม่วง',black:'ดำ',white:'ขาวมุก',pink:'ชมพู',magenta:'ชมพูเข้ม',purple:'ม่วง',gold:'ทอง',orange:'ส้ม',lake:'ฟ้าเข้ม',mint:'เขียวมิ้นต์',cyan:'ฟ้าอ่อน',green:'เขียว',blue:'น้ำเงิน',apple:'เขียว',rainbow:'รุ้ง',red:'แดง',lime:'เขียวอ่อน',teal:'เขียวอมฟ้า',brown:'น้ำตาล',yellow:'เหลือง',tiffany:'ฟ้าทิฟฟานี่',matcha:'เขียวมัทฉะ'};
const none=x=>!x||x==='stock'||x==='none',cname=(k,v)=>k==='s'&&v==='plum'?'ม่วงด้าน':k==='p'&&v[0]==='f'&&CN[v.slice(1)]?CN[v.slice(1)]+' (พับได้)':CN[v]||v;
let own=1,sending=false,doneId='';
const get=k=>{const [id,i]=k.split(':').map(Number),p=P.find(x=>x.id==id);return p&&p.v[i]?{k,p,st:p.v[i][1],lab:p.v[i][0],pr:unitPrice(p,i)||0,rt:p.retail||0}:null};
function items(){const L=[],add=(k,name,col,vks,n)=>{const A=(vks||[]).map(get).filter(Boolean),x=A.find(a=>a.st>=n)||A[0];L.push({key:k,name,col,n,x,ok:!!x&&x.st>=n})};
 if(!own)add('f',PART.f,cname('f',V.f),M.f[V.f],1);
 for(const k of ['w','d','r','a','k','p','h','m','s']){if(none(V[k]))continue;add(k,PART[k],cname(k,V[k]),M[k][V[k]],k==='d'?2:1);if(k==='w'&&L[L.length-1].ok)add('t','ยางใน (ใช้กับล้อใหม่)','',TUBE,2)}
 return L}
// รูปรถ: วางชั้นเดียวกับหน้าแต่งรถ
function pic(){const s=none,f=V.f,op=/-open$/.test(BLD),F={g:'g-stock',b:'b-'+f,m:s(V.m)?'':(op?'mo-':'m-')+V.m,d:s(V.d)?(s(V.w)?'':'d-stock'):'d-'+V.d,w:s(V.w)?(s(V.d)?'w-stock-':'w-bare-')+f:'w-'+V.w,t:'t-stock',f:'f-'+f,r:s(V.r)?'':'r-'+V.r,a:s(V.a)?(s(V.r)?'':'a-stock'+(f==='silver'?'-silver':'')):'a-'+V.a,p:'p-'+V.p,h:s(V.h)?'':'h-'+V.h,k:s(V.k)?'k-stock-'+f:'k-'+V.k,s:'s-'+V.s};
 return Object.entries(F).filter(x=>x[1]).map(([c,n])=>`<img class="b${c}" src="${IMG+n}.webp" alt="">`).join('')}
const css=document.getElementById('bldcss')||document.createElement('style');css.id='bldcss';css.textContent=`
#bld{position:fixed;inset:0;z-index:60;background:var(--bg);overflow:auto;-webkit-overflow-scrolling:touch}
#bld .w{max-width:640px;margin:0 auto;padding:14px 14px calc(24px + env(safe-area-inset-bottom))}
#bld .hd{display:flex;align-items:center;justify-content:space-between;gap:10px}#bld h2{margin:0;font-size:20px;line-height:1.3}
#bld .pc{position:relative;width:min(100%,480px);aspect-ratio:1880/1390;margin:6px auto 10px}#bld .pc img{position:absolute;display:block}
.bg{left:0;top:89.9281%;width:100%}.bb{left:0;top:0;width:100%}.bm{left:9.5745%;top:36.6906%;width:64.8936%}.bd{left:12.5%;top:66.9065%;width:75%}.bw{left:2.6596%;top:56.115%;width:93.617%}.bt,.bf{left:1.0638%;top:53.2374%;width:97.8723%}.br,.ba{left:34.5745%;top:61.8705%;width:16.4894%}.bp{left:41.4894%;top:85.3237%;width:6.9149%}.bh{left:47.8723%;top:36.6906%;width:12.766%}.bk{left:34.0426%;top:2.1583%;width:49.4681%}.bs{left:20.2128%;top:6.4748%;width:19.6809%}
#bld .cd{background:#fff;border-radius:14px;padding:14px;margin-top:10px}
#bld .sg{display:grid;grid-template-columns:1fr 1fr;gap:8px}#bld .sg button{min-height:48px;border:1.5px solid var(--line);border-radius:12px;background:#fff;font:inherit;font-size:16px;font-weight:600;cursor:pointer}
#bld .sg [aria-pressed=true]{border-color:var(--navy);background:var(--navy);color:#fff}
#bld .it{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 12px;padding:9px 0;border-top:1px solid var(--line);font-size:16px;line-height:1.35}#bld .it:first-child{border-top:0}
#bld .it small{font-size:14px;color:var(--muted)}#bld .it b{font-weight:600;white-space:nowrap;text-align:right}#bld .it small.r{text-align:right}
#bld .it.no b{color:var(--red)}#bld .it.no span{color:var(--muted)}
#bld .sm{display:flex;justify-content:space-between;gap:12px;padding:4px 0;font-size:16px}#bld .sm.t{font-size:21px;font-weight:700}#bld .sm.g{color:var(--green);font-weight:600}
#bld label{display:block;font-size:15px;margin-top:10px}#bld label:first-child{margin-top:0}#bld input{width:100%;box-sizing:border-box;min-height:46px;margin-top:4px;padding:8px 12px;border:1px solid var(--line);border-radius:10px;font:inherit;font-size:16px}
#bld .btn{width:100%;min-height:52px;margin-top:12px}#bld .hd h2{flex:1}#bld .hd .btn{width:auto;min-height:46px;margin:0;flex:none}#bld p{margin:0 0 8px;font-size:15px;line-height:1.5}#bld .er{color:var(--red);margin:10px 0 0}#bld .er:empty{display:none}
#bld a.k{display:inline-block;min-height:44px;line-height:44px;color:var(--navy);font-weight:600}`;
document.head.appendChild(css);
const el=document.createElement('div');el.id='bld';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','รถแต่งของลูกค้า');document.body.appendChild(el);document.body.style.overflow='hidden';
const view=SITE+'/custom-p10#'+BLD,esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const F={cust:'',shop:'',who:''};
function close(){el.remove();document.body.style.overflow='';history.replaceState(null,'',ISAPP?'/?app=1':location.pathname)}
function draw(){
 el.querySelectorAll('input[data-f]').forEach(i=>F[i.dataset.f]=i.value);
 let h=`<div class="w"><div class="hd"><h2>${doneId?'ส่งออเดอร์แล้ว':'รถแต่งของลูกค้า'}</h2><button class="btn xb" data-x="close" style="margin:0">✕ ปิด</button></div><div class="pc">${pic()}</div>`;
 if(doneId)h+=`<div class="okbox">เลขออเดอร์ <b class="id">${esc(doneId)}</b><br>ของออกจากนาวาไบค์วันถัดไป ถ้าสั่งก่อน 15:00 น. (เว้นวันหยุดนักขัตฤกษ์)<br>ดูสถานะได้ที่ "ออเดอร์ของฉัน"</div>`;
 else if(!DEALER)h+=`<div class="cd"><p><b>สำหรับร้านค้า</b><br>ใส่รหัสร้านเพื่อดูราคาส่งและส่งออเดอร์</p><label>รหัสร้าน<input id="bcode" autocapitalize="characters" autocomplete="off"></label><div class="er" id="ber" role="alert"></div><button class="btn xb w" data-x="login">เข้าระบบร้าน</button><a class="k" href="${view}">ไม่ใช่ร้านค้า ดูรถคันนี้และราคาปลีก</a></div>`;
 else{const L=items(),A=L.filter(x=>x.ok),no=L.length-A.length,ws=A.reduce((a,x)=>a+x.x.pr*x.n,0),rt=A.reduce((a,x)=>a+(x.x.rt||(x.key==='t'?180:0))*x.n,0),ask=A.some(x=>!x.x.pr);
  h+=`<div class="sg" role="group" aria-label="ตัวรถ"><button data-x="own1" aria-pressed="${!!own}">ร้านมีรถแล้ว</button><button data-x="own0" aria-pressed="${!own}">สั่งรถด้วย</button></div>
  <div class="cd">${L.map(x=>`<div class="it${x.ok?'':' no'}"><span>${x.name}${x.col?' สี'+x.col:''}${x.key==='r'&&x.x?' '+x.x.lab.slice(0,3):''}${x.n>1?' x'+x.n:''}</span><b>${x.ok?(x.x.pr?fmt(x.x.pr*x.n):'รอแจ้งราคา'):x.x&&x.x.st>0?'ของไม่พอ':'ไม่มีของ'}</b>${x.ok&&x.x.rt?`<small>ราคาส่ง</small><small class="r">ปลีก ${fmt(x.x.rt*x.n)}</small>`:''}</div>`).join('')||'<p>คันนี้ยังไม่ได้เลือกของแต่ง</p>'}</div>
  <div class="cd"><div class="sm"><span>ราคาปลีกรวม</span><span>${fmt(rt)}</span></div><div class="sm t"><span>ราคาส่งรวม</span><span>${fmt(ws)}</span></div>${ask?'<p>ยังไม่รวมรายการที่รอแจ้งราคา</p>':`<div class="sm g"><span>กำไรของร้าน</span><span>${fmt(rt-ws)}</span></div>`}
  ${no?`<p style="margin:8px 0 0"><b>${no} รายการไม่มีของ</b> จะไม่รวมในออเดอร์นี้ <a class="k" href="${view}">กลับไปเปลี่ยนสี</a></p>`:''}</div>
  <div class="cd"><label>ชื่อลูกค้า (เขียนติดกล่องให้)<input data-f="cust" value="${esc(F.cust)}" maxlength="60"></label><label>ชื่อร้าน<input data-f="shop" value="${esc(F.shop)}" maxlength="80"></label><label>ผู้สั่ง / เบอร์โทร<input data-f="who" value="${esc(F.who)}" maxlength="100"></label>
  <div class="er" id="ber" role="alert"></div><button class="btn xb w" data-x="send"${A.length?'':' disabled'}>ส่งออเดอร์ ${A.length} รายการ</button><p style="margin:10px 0 0">สั่งก่อน 15:00 น. ของออกวันถัดไป (เว้นวันหยุดนักขัตฤกษ์) แพ็กรวมเป็นกล่องเดียวต่อคัน</p></div>`}
 el.innerHTML=h+'</div>'}
const err=t=>{const e=el.querySelector('#ber');if(e)e.textContent=t};
async function login(){err('กำลังตรวจสอบ…');$('code').value=el.querySelector('#bcode').value;await doLogin();if(DEALER){fill();draw()}else err($('lmsg').textContent)}
function fill(){F.shop=F.shop||$('shop').value||(DEALER&&DEALER.shop)||'';F.who=F.who||$('who').value}
async function send(){
 if(sending)return;el.querySelectorAll('input[data-f]').forEach(i=>F[i.dataset.f]=i.value.trim());
 if(!F.shop){err('กรุณาใส่ชื่อร้าน');return}if(!F.who){err('กรุณาใส่ชื่อผู้สั่งหรือเบอร์โทร');return}
 sending=true;const b=el.querySelector('[data-x=send]');b.disabled=true;b.textContent='กำลังเช็กสต๊อก…';
 const sig=()=>JSON.stringify(items().map(x=>[x.x&&x.x.k,x.ok])),s0=sig();
 try{ // เช็กสต๊อกล่าสุดก่อนส่ง
  const st=await Promise.race([getJ(LOGURL+'?a=stock'),new Promise(r=>setTimeout(r,8000,null))]).catch(()=>null);if(st&&st.s)applyStock(st);
  if(sig()!==s0){draw();err('สต๊อกเพิ่งเปลี่ยน ตรวจรายการใหม่แล้วกดส่งอีกครั้ง');return}
  b.textContent='กำลังส่งออเดอร์…';
  const L=items(),A=L.filter(x=>x.ok),B={};A.forEach(x=>B[x.x.k]=(B[x.x.k]||0)+x.n);
  const note=`🎨 ชุดแต่งรถ P10 PRO ${cname('f',V.f)}${F.cust?' · ลูกค้า: '+F.cust:''}\n${own?'ร้านมีรถแล้ว ส่งเฉพาะของแต่ง':'สั่งตัวรถด้วย'} · แพ็กรวมกล่องเดียว${F.cust?' เขียนชื่อลูกค้าติดกล่อง':''}${L.length>A.length?'\nไม่มีของ ไม่รวมในออเดอร์: '+L.filter(x=>!x.ok).map(x=>x.name+(x.col?' '+x.col:'')).join(', '):''}\nดูรถ: ${view}`;
  // ใช้ตัวคิดยอดและข้อความเดิมของเว็บ: สลับตะกร้าชั่วคราว แล้วคืนตะกร้าเดิมของร้านทันที
  const old=[cart,$('note').value,$('shop').value,$('who').value];let text,T;
  try{cart=B;$('note').value=note;$('shop').value=F.shop;$('who').value=F.who;text=orderText();T=totals()}finally{[cart]=old;$('note').value=old[1];$('shop').value=old[2]||F.shop;$('who').value=old[3]||F.who;totals()}
  const its=text.split('\n').slice(5).join('\n'),r=await fetch(LOGURL,{method:'POST',body:JSON.stringify({a:'order',type:'ร้านค้า',code:DEALER.shop,shop:F.shop,who:F.who,n:T.c,t:T.s,items:its,note,text,data:JSON.stringify(B),v:DEV,k:myKey()})}).then(x=>x.json());
  if(r&&r.err==='paused'){draw();err(r.msg);return}if(!r||!r.ok||!r.id)throw 0;
  logv('ส่งออเดอร์',`ชุดแต่ง P10 · ${r.id} · ${T.c} ชิ้น · ${fmt(T.s)}`);
  try{const H=myHist().filter(x=>x.id!=r.id);H.unshift({id:r.id,t:Date.now(),n:T.c,s:T.s,items:its,st:'ใหม่'});localStorage.setItem(K('nava_orders'),JSON.stringify(H.slice(0,20)))}catch(_){}
  doneId=r.id;draw();el.scrollTop=0;acctUI();
 }catch(e){draw();err('ส่งออเดอร์ไม่สำเร็จ อินเทอร์เน็ตอาจมีปัญหา ลองกดอีกครั้ง')}finally{sending=false}}
el.addEventListener('click',e=>{const b=e.target.closest('[data-x]');if(!b)return;({close,login,send,own1(){own=1;draw()},own0(){own=0;draw()}})[b.dataset.x]()});
el.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='bcode')login();if(e.key==='Escape'&&!sending)close()});
if(DEALER)fill();draw();BOOTQ.then(()=>{if(!doneId&&!sending&&DEALER)draw()}).catch(()=>{});logv('เปิดรถแต่งจาก QR',BLD);
};

// ปุ่ม "สแกน QR ลูกค้า" (ร้านที่ล็อกอินแล้ว): เปิดกล้องในหน้านี้ อ่าน QR แล้วเข้าหน้าออเดอร์ของรถคันนั้นทันที
window.scanBuild=()=>{
 if(document.getElementById('scn'))return;
 const el=document.createElement('div');el.id='scn';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','สแกน QR ลูกค้า');
 el.innerHTML=`<style>#scn{position:fixed;inset:0;z-index:61;background:#0d1522;color:#fff;display:flex;flex-direction:column}#scn .hd{display:flex;align-items:center;gap:10px;padding:14px}#scn h2{margin:0;flex:1;font-size:20px}#scn .hd .btn{width:auto;min-height:46px;margin:0}
 #scn .cam{position:relative;flex:1;min-height:0;overflow:hidden;background:#000}#scn video{width:100%;height:100%;object-fit:cover;display:block}#scn .bx{position:absolute;inset:0;margin:auto;width:min(66vw,300px,60vh);aspect-ratio:1;border:3px solid #fff;border-radius:20px;box-shadow:0 0 0 2000px #0007}
 #scn .ft{padding:14px 14px calc(16px + env(safe-area-inset-bottom));text-align:center}#scn p{margin:0 0 10px;font-size:16px;line-height:1.45}#scn label{display:flex;align-items:center;justify-content:center;min-height:48px;border:1.5px solid #fff9;border-radius:12px;font-weight:600;font-size:16px;cursor:pointer}#scn label:focus-within{outline:3px solid #fff}#scn input{position:absolute;opacity:0;width:1px;height:1px}</style>
 <div class="hd"><h2>สแกน QR ลูกค้า</h2><button class="btn xb" id="scx">✕ ปิด</button></div><div class="cam"><video playsinline muted></video><div class="bx"></div></div><div class="ft"><p id="scm" role="status">เล็งกล้องไปที่ QR บนจอของลูกค้า</p><label><input type="file" accept="image/*">เลือกรูป QR จากเครื่อง</label></div>`;
 document.body.appendChild(el);const ov=document.body.style.overflow;document.body.style.overflow='hidden';
 const v=el.querySelector('video'),m=t=>el.querySelector('#scm').textContent=t,c=document.createElement('canvas'),x=c.getContext('2d',{willReadFrequently:true});let st=null,on=true,wrong=0;
 const lib=()=>window.jsQR?Promise.resolve():new Promise((ok,no)=>{const e=document.createElement('script');e.src='pay/jsqr.js';e.onload=ok;e.onerror=()=>{e.remove();no()};document.head.appendChild(e)});
 const read=(src,w,h,max)=>{const k=Math.min(1,max/Math.max(w,h));c.width=Math.round(w*k);c.height=Math.round(h*k);x.drawImage(src,0,0,c.width,c.height);const r=jsQR(x.getImageData(0,0,c.width,c.height).data,c.width,c.height,{inversionAttempts:'dontInvert'});return r&&r.data};
 const stop=()=>{on=false;if(st)st.getTracks().forEach(t=>t.stop());el.remove();document.body.style.overflow=ov};
 // รับเฉพาะ QR รถแต่ง: order.navabike.com/?b=… หรือ dahonthailand.com/custom-p10#…
 const got=t=>{let u,b='';try{u=new URL(t)}catch(_){}if(u&&u.hostname==='order.navabike.com')b=u.searchParams.get('b')||'';else if(u&&/(^|\.)dahonthailand\.com$/.test(u.hostname)&&/^\/custom-p10/.test(u.pathname))b=u.hash.slice(1);
  if(!/^[a-z]+(-[a-z]+){9}(-open)?$/.test(b)){m('QR นี้ไม่ใช่รถแต่ง ให้ลูกค้ากด "แต่งเสร็จแล้ว" แล้วสแกน QR ที่ขึ้นมา');return false}
  stop();if(navigator.vibrate)navigator.vibrate(60);openBuild(b);return true};
 const loop=()=>{if(!on)return;if(v.readyState>=2&&v.videoWidth){const t=read(v,v.videoWidth,v.videoHeight,900);if(t&&got(t))return}setTimeout(loop,140)};
 el.querySelector('#scx').onclick=stop;el.addEventListener('keydown',e=>{if(e.key==='Escape')stop()});el.querySelector('#scx').focus();
 el.querySelector('input').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{await lib();const i=new Image();i.src=URL.createObjectURL(f);await i.decode();const t=read(i,i.naturalWidth,i.naturalHeight,1600)||read(i,i.naturalWidth,i.naturalHeight,800);URL.revokeObjectURL(i.src);if(t)got(t);else m('อ่าน QR ในรูปนี้ไม่ได้ ลองรูปที่ชัดกว่านี้')}catch(_){m('เปิดรูปนี้ไม่ได้ ลองรูปอื่น')}};
 (async()=>{try{await lib();if(!on)return;const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280}},audio:false});if(!on){s.getTracks().forEach(t=>t.stop());return}st=s;v.srcObject=s;await v.play();loop()}
  catch(e){if(on)m(e&&e.name==='NotAllowedError'?'ยังไม่ได้อนุญาตให้ใช้กล้อง เปิดสิทธิ์กล้องในการตั้งค่าของเครื่อง หรือเลือกรูป QR แทน':'เปิดกล้องไม่ได้ เลือกรูป QR จากเครื่องแทนได้')}})();
};
