/* ร้านสาธิต (27 ธ.ค. 2569): ให้พนักงานลองใช้และสอนร้านค้า · โหลดเฉพาะเมื่อเข้าด้วยรหัสร้านสาธิต (demo:1 ใน dealer.json)
   ทุกคำขอไปเซิร์ฟเวอร์ถูกตอบจากเครื่องนี้แทน ยกเว้นสต๊อก/รูป/สินค้า (อ่านอย่างเดียว) จึงไม่มีออเดอร์ ยอดขาย หรือแจ้งเตือนไปถึงทีม
   ข้อมูลเก็บใน localStorage nava_demo เริ่มใหม่ทุกวัน */
(function(){
const on=()=>!!(DEALER&&DEALER.demo),DAY=864e5,H=36e5,KEY='nava_demo';
const pp=(n,l=2)=>String(n).padStart(l,'0'),ymd=t=>{const d=new Date(t);return''+d.getFullYear()+pp(d.getMonth()+1)+pp(d.getDate())},dmy=t=>{const d=new Date(t);return`${d.getDate()}/${d.getMonth()+1}/${String(d.getFullYear()+543).slice(2)}`};
const pr=k=>{const [id,i]=k.split(':').map(Number),p=P.find(x=>x.id==id);return p&&p.v[i]?{p,i,k,w:Number(unitPrice(p,i))||0,l:p.v[i][0]}:null};
const nm=x=>x.p.name+(x.l&&x.l!='มาตรฐาน'?` (${x.l})`:'');
let S=null;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(_){}};
/* ---------- สร้างข้อมูลสมมติ ---------- */
function mkOrder(id,t,L,st,note){const X=L.map(([k,n])=>[pr(k),n]).filter(x=>x[0]&&x[0].w),d={};let n=0,s=0;const g={};
 for(const [x,q] of X){d[x.k]=q;n+=q;s+=q*x.w;(g[x.p.brand]=g[x.p.brand]||[]).push([x,q])}
 let j=0,tx='';for(const b in g){tx+=`【${b=='KENDA'?'ยางใน KENDA':b}】\n`;for(const [x,q] of g[b])tx+=`${++j}. ${nm(x)} x${q} = ${fmt(q*x.w)}\n`;tx+='\n'}
 return{id,t,n,sum:s,items:tx+`รวม ${n} ชิ้น · ${fmt(s)} (ราคาส่ง)`,note:note||'',st,su:t,data:JSON.stringify(d)}}
function mkBill(o,t,miss){const d=JSON.parse(o.data),doc='DEMO'+pp(++S.bn,4),it=[],cmp={};let net=0;
 for(const k in d){const x=pr(k);if(!x)continue;const g=miss==k?Math.max(0,d[k]-1):d[k];cmp[k]=[d[k],g];if(g){it.push([nm(x),g,x.w,'',g*x.w]);net+=g*x.w}}
 S.det[doc]={it,net};o.bill={docs:[{doc,src:'nava',net}],cmp,extra:[]};S.bills.push({src:'nava',doc,dt:dmy(t),due:dmy(t+30*DAY),amt:net,bal:net});return doc}
function seed(){const t=Date.now();S={v:1,day:ymd(t),bn:120,on:0,orders:[],bills:[],det:{},pays:[],wait:[],msgs:[],no:[],dst:{it:[],t:0,c:''},pre:null,trk:{}};
 const A=(id,ago,L,st,note)=>{const o=mkOrder('DEMO-'+id,t-ago,L,st,note);S.orders.push(o);return o};
 A('105',2*H,[['4:0',3],['6:0',2]],'ใหม่','ฝากส่งพร้อมรอบหน้า');
 let o=A('104',1*DAY+3*H,[['161:0',2],['8:0',2]],'เปิดบิลแล้ว');mkBill(o,t-DAY);
 o=A('103',6*DAY,[['168:0',1],['162:0',2],['4:1',4]],'ส่งของแล้ว');mkBill(o,t-5*DAY,'4:1');
 A('102',12*DAY,[['11:0',4]],'ยกเลิก');
 o=A('101',34*DAY,[['160:0',1],['135:0',20]],'ส่งของแล้ว');mkBill(o,t-33*DAY);
 o=A('100',58*DAY,[['155:0',1]],'ส่งของแล้ว');const d0=mkBill(o,t-57*DAY),b0=S.bills.pop();
 S.pays.push({id:'DEMO-P1',src:'nava',amt:b0.bal,st:'ตรวจแล้ว',t:t-28*DAY,docs:[d0]});
 const w=mkOrder('w',t,[['49:0',1],['47:0',6]],''),wd='DEMOW'+pp(++S.bn,4);S.det[wd]={it:Object.entries(JSON.parse(w.data)).map(([k,q])=>[nm(pr(k)),q,pr(k).w,'',q*pr(k).w]),net:w.sum};if(w.sum)S.bills.push({src:'wan',doc:wd,dt:dmy(t-9*DAY),due:dmy(t+21*DAY),amt:w.sum,bal:w.sum});
 let z=0;for(const p of P){if(z>1)break;if(p.brand!='จักรยาน DAHON'&&p.brand!='อุปกรณ์ DAHON')continue;const i=p.v.findIndex(v=>v[1]<=0);if(i>=0){S.wait.push(p.id+':'+i);z++}}
 S.msgs=[{id:'d2',t:t-3*H,ti:'ใกล้ถึงเป้า rebate แล้ว',b:`ร้าน ${DEALER.shop} สั่งจักรยาน DAHON รอบนี้แล้ว 545,000 บาท ขาดอีก 55,000 บาท จะได้ rebate 5% ครับ (ข้อความตัวอย่าง)`,rd:null},{id:'d1',t:t-4*DAY,ti:'รถ DAHON ล็อตใหม่ใกล้ถึงแล้ว',b:'รถที่จองไว้จะถึงภายในสัปดาห์หน้าครับ (ข้อความตัวอย่าง)',rd:t-3*DAY}];
 const dl=new Date(t+5*DAY);dl.setHours(18,0,0,0);
 const it=[['168:0',10],['168:1',8],['161:0',12],['161:1',6],['162:0',20],['162:3',10],['160:0',6],['169:0',5]].map(([k,q],j)=>{const x=pr(k);return x&&x.w?{k:'d'+j,m:x.p.name.replace(/^DAHON /,''),c:x.l,q,r:x.p.retail,w:x.w,pid:x.p.id,vi:x.i}:null}).filter(Boolean);
 const rm={};it.forEach((x,j)=>rm[x.k]=j%3==2?0:Math.ceil(x.q/3));
 S.pre={lot:{id:'DEMO',name:'รถ DAHON ล็อตตัวอย่าง',deadline:dl.toISOString(),phase:'book',eta:thd(ymd(t+12*DAY).replace(/(\d{4})(\d\d)(\d\d)/,'$1-$2-$3')),items:it},mine:{req:it.length>2?{[it[0].k]:2,[it[2].k]:3}:{},alloc:null,extra:[]},remain:rm};
 try{localStorage.removeItem(K('nava_orders'))}catch(_){}save()}
function st(){if(S&&S.day==ymd(Date.now()))return S;try{S=JSON.parse(localStorage.getItem(KEY)||'null')}catch(_){S=null}if(!S||S.v!=1||S.day!=ymd(Date.now()))seed();return S}
/* สถิติ 12 เดือน + ปีก่อน: [สินค้า, ซื้อล่าสุดกี่วันก่อน, ทุกกี่วัน, ครั้งละ] */
const BUY=[['161:0',1,38,3],['168:0',6,52,2],['162:0',6,41,3],['160:0',34,64,2],['155:0',58,75,1],['154:0',20,88,1],['4:0',38,30,5],['8:0',26,30,3],['6:0',9,44,4],['11:0',70,31,4],['9:0',15,50,4],['135:0',34,33,20],['174:0',47,60,3],['47:0',9,48,6]];
async function stat(){const t=Date.now(),C=(await F('codemap.json').then(r=>r.json())).m,m={},it=[];
 for(const [k,last,gap,q] of BUY){const x=pr(k);if(!x||!x.w)continue;const ds={};let amt=0;
  for(let a=last,j=0;a<730;a+=gap,j++){const d=ymd(t-a*DAY),n=Math.max(1,a<365?q:Math.round(q*.8)),v=n*x.w;m[d]=(m[d]||0)+v;if(a<365){ds[d]=(ds[d]||0)+n;amt+=v}}
  it.push(['nava',(C[k]||['DEMO-'+k])[0],nm(x),ds,amt])}
 return{ok:true,at:ymd(t),d:{m,it,rb:{p:half(),t:545000},c:[]}}}
const half=()=>{const d=new Date();return d.getFullYear()+'H'+(d.getMonth()<6?1:2)};
const TP=[['wait','ของที่รอเข้าแล้ว'],['bill','เปิดบิลแล้ว'],['ship','ส่งของแล้ว (มีเลขพัสดุ)'],['lot','เปิดจองรถ DAHON ล็อตใหม่'],['msg','ข้อความจากนาวาไบค์']],topics=()=>TP.map(x=>[...x,S.no.includes(x[0])?0:1]);
const svg=()=>'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><rect width="240" height="240" fill="#f1f3f8"/><rect x="8" y="8" width="224" height="224" fill="none" stroke="#8a94a6" stroke-width="3" stroke-dasharray="10 8"/><text x="120" y="112" font-size="26" font-weight="700" text-anchor="middle" fill="#13213c" font-family="sans-serif">QR ตัวอย่าง</text><text x="120" y="146" font-size="17" text-anchor="middle" fill="#a14a05" font-family="sans-serif">ห้ามโอนเงินจริง</text></svg>');
/* ---------- ตอบแทนเซิร์ฟเวอร์ ---------- */
async function api(o){st();const a=o.a,t=Date.now();
 if(a=='mywait')return{vk:S.wait};
 if(a=='notify'){if(!S.wait.includes(o.vk))S.wait.push(o.vk);save();return{ok:true}}
 if(a=='getcart')return{ts:0,data:''};
 if(a=='myorders')return{orders:S.orders.slice().sort((x,y)=>y.t-x.t)};
 if(a=='order'){const old=o.replaces&&S.orders.find(x=>x.id==o.replaces);if(old&&old.st!='ใหม่')return{ok:false,err:'locked'};
  const n={id:old?old.id:'DEMO-'+(106+S.on++),t:old?old.t:t,n:o.n,sum:o.t,items:o.items,note:o.note||'',st:'ใหม่',su:t,data:o.data};if(old)Object.assign(old,n);else S.orders.push(n);save();return{ok:true,id:n.id}}
 if(a=='ocancel'){const x=S.orders.find(x=>x.id==o.id);if(!x||x.st!='ใหม่')return{ok:false,err:'locked',st:x&&x.st};x.st='ยกเลิก';save();return{ok:true}}
 if(a=='mydebt'){const co={},D=dmy(t);for(const s of ['nava','wan'])co[s]={d:D,bills:S.bills.filter(b=>b.src==s),pay:{bank:'ธนาคารตัวอย่าง',acc:'000-0-00000-0',name:'บัญชีตัวอย่าง (ห้ามโอนเงินจริง)',note:'ร้านจริงจะเห็นบัญชีและ QR ของบริษัทตรงนี้',qr:s=='nava'?1:0}};return{ok:true,shop:DEALER.shop,co:JSON.parse(JSON.stringify(co)),pays:S.pays.slice().sort((x,y)=>y.t-x.t)}}
 if(a=='payqr')return{ok:true,img:svg()};
 if(a=='bill')return S.det[o.d]?{ok:true,bill:S.det[o.d]}:{ok:false,err:'notfound'};
 if(a=='pay'){const id='DEMO-P'+(S.pays.length+1);S.pays.push({id,src:o.src,amt:o.amt,st:'รอตรวจ',t,docs:o.docs});S.bills.forEach(b=>{if(b.src==o.src&&o.docs.includes(b.doc))b.pend='รอตรวจ'});save();return{ok:true,id}}
 if(a=='shopstat')return stat();
 if(a=='dstget')return{ok:true,w:['Mu SL','Speed Falco','Curl i4'],...S.dst};
 if(a=='dstset'){S.dst={it:o.it,t,c:o.c||''};save();return{ok:true,...S.dst}}
 if(a=='dstphoto')return{ok:false,msg:'โหมดสาธิตไม่ส่งรูปขึ้นระบบ'};
 if(a=='pre'){const Q=S.pre;if(o.op=='book'){if(Q.lot.phase!='book')return{ok:false,err:'closed'};Q.mine.req=o.items||{};save();return{ok:true}}
  if(o.op=='extra'){if(Q.lot.phase!='open')return{ok:false,err:'notopen'};for(const k in o.items)Q.remain[k]=Math.max(0,(Q.remain[k]||0)-o.items[k]);Q.mine.extra.push({t,items:o.items});save();return{ok:true}}
  return Object.assign({ok:true},JSON.parse(JSON.stringify(Q)))}
 return{ok:false,err:'demo',msg:'โหมดสาธิตไม่รองรับเมนูนี้'}}
function push(o){st();if(o.a=='mine')return{ok:true,M:S.msgs.slice().sort((a,b)=>b.t-a.t)};
 if(o.a=='read'){const m=S.msgs.find(x=>x.id==o.id);if(m)m.rd=Date.now();save();return{ok:true}}
 if(o.a=='seen'){if(typeof o.no=='string'){S.no=o.no.split(',').filter(Boolean);save()}if(o.hi)setTimeout(()=>noti('','เปิดแจ้งเตือนแล้ว','จะได้รับแจ้งเมื่อของที่รอเข้า เปิดบิล ส่งของ และเปิดจองรถล็อตใหม่','/?go=ord'),300);return{ok:true,T:topics()}}
 return{ok:true}}
const F=window.fetch.bind(window),RD=['boot','stock','photos','prod'];
window.fetch=async(u,o)=>{if(!on())return F(u,o);const s=String(u&&u.url||u),lg=s.startsWith(LOGURL),ph=!lg&&s.split('?')[0].endsWith('/api/push');if(!lg&&!ph)return F(u,o);
 let q={};try{q=o&&o.body?JSON.parse(o.body):Object.fromEntries(new URL(s,location.href).searchParams)}catch(_){}
 if(lg&&!(o&&o.body)&&RD.includes(q.a)&&!q.k)return F(u,o);
 return new Response(JSON.stringify(ph?push(q):await api(q)),{headers:{'content-type':'application/json'}})};
/* ปุ่มส่งเข้า LINE: กันออเดอร์ตัวอย่างหลุดไปแชทจริง */
document.addEventListener('click',e=>{const a=on()&&e.target.closest&&e.target.closest('a[href*="line.me"]');if(a){e.preventDefault();e.stopImmediatePropagation();alert('โหมดสาธิต: ร้านจริงกดปุ่มนี้แล้ว LINE จะเปิดพร้อมข้อความออเดอร์ให้ส่ง')}},true);
/* ---------- เครื่องมือสาธิต ---------- */
async function noti(k,t,b,u){if(k&&S.no.includes(k))return tip(`ปิดเรื่องนี้ไว้ จึงไม่แจ้งเตือน: ${t}`);
 try{if(window.Notification&&Notification.permission=='granted'&&localStorage.getItem('nava_nt')!='off'){const r=await Promise.race([navigator.serviceWorker.ready,new Promise((_,n)=>setTimeout(n,1500))]);await r.showNotification(t,{body:b,tag:'demo'+Date.now(),icon:'/icon-dahon-192.png',data:{u}});return tip(t+' · '+b)}}catch(_){}
 tip(`${t} · ${b}`)}
let TT;function tip(x){const e=$('dmt');e.textContent='🔔 '+x;e.hidden=false;clearTimeout(TT);TT=setTimeout(()=>e.hidden=true,5000)}
const last=s=>S.orders.filter(o=>o.st==s).sort((a,b)=>b.t-a.t)[0];
async function fresh(){save();await debtInit();if($('dbt').classList.contains('on')&&window.DEBT!==null&&DSTEP=='list')dRender();if($('mo').classList.contains('on')&&$('mox').querySelector('[data-mof],.it'))openMy()}
const ACT={
 bill(){const o=last('ใหม่');if(!o)return tip('ยังไม่มีออเดอร์ที่รอเปิดบิล ลองส่งออเดอร์ก่อน');o.st='เปิดบิลแล้ว';mkBill(o,Date.now());fresh();noti('bill','เปิดบิลแล้ว',`ออเดอร์ ${o.id} · กำลังเตรียมส่งของ`,'/?go=ord')},
 ship(){const o=last('เปิดบิลแล้ว');if(!o)return tip('ยังไม่มีออเดอร์ที่เปิดบิลแล้ว กดเปิดบิลก่อน');o.st='ส่งของแล้ว';fresh();noti('ship','ส่งของแล้ว',`ออเดอร์ ${o.id} · เลขพัสดุ TH0000000000`,'/?go=ord')},
 paid(){const p=S.pays.find(p=>p.st=='รอตรวจ');if(!p)return tip('ยังไม่มีรายการแจ้งโอน ลองแจ้งโอนก่อน');p.st='ตรวจแล้ว';S.bills=S.bills.filter(b=>!(b.src==p.src&&p.docs.includes(b.doc)));fresh();tip('นาวาไบค์ตรวจยอดแล้ว บิลหายจากรายการรอชำระ')},
 wait(){const k=S.wait.shift();if(!k)return tip('ยังไม่มีสินค้าที่กดแจ้งเมื่อมีของ');const x=pr(k);save();loadWait();noti('wait','ของที่รอเข้าแล้ว',x?nm(x):'สินค้าตัวอย่าง','/')},
 msg(){S.msgs.push({id:'m'+Date.now(),t:Date.now(),ti:'ข้อความจากนาวาไบค์',b:`ร้าน ${DEALER.shop} ครับ มีของเข้าใหม่สัปดาห์นี้ เปิดดูในเว็บได้เลยครับ (ข้อความตัวอย่าง)`,rd:null});save();ntInit();noti('msg','ข้อความจากนาวาไบค์','มีของเข้าใหม่สัปดาห์นี้ เปิดดูในเว็บได้เลยครับ','/?go=msg')},
 lot(){const Q=S.pre,b=Q.lot.phase=='book';if(b){Q.mine.alloc={...Q.mine.req};Q.lot.phase='open'}else{Q.lot.phase='book';Q.mine.alloc=null;Q.mine.extra=[]}save();preInit().then(()=>{if($('pre').classList.contains('on')&&PRE)preDraw()});if(b)tip('นาวาไบค์สรุปจำนวนรถแล้ว ร้านสั่งเพิ่มจากที่เหลือได้');else noti('lot','เปิดจองรถ DAHON ล็อตใหม่',Q.lot.name,'/?go=pre')},
 reset(){if(!confirm('ล้างสิ่งที่ลองทำไว้ แล้วเริ่มข้อมูลตัวอย่างใหม่?'))return;try{localStorage.removeItem(KEY);localStorage.removeItem(K('nava_orders'))}catch(_){}cart={};window.save();location.reload()}};
const LB={bill:'เปิดบิลออเดอร์ล่าสุด',ship:'ส่งของแล้ว',paid:'ตรวจยอดโอนแล้ว',wait:'ของที่รอเข้าแล้ว',lot:'จองรถ: สลับ เปิดจอง / สรุปจำนวน',msg:'ส่งข้อความถึงร้าน',reset:'เริ่มข้อมูลตัวอย่างใหม่'};
function ui(){let b=$('dmb');if(!b){const s=document.createElement('style');s.textContent=`#dmb{background:#fff3d6;color:#6b3d00;border-bottom:1px solid #f0d491;padding:8px 14px;font-size:14px;line-height:1.45}
#dmp{position:fixed;left:10px;bottom:calc(var(--dk,0px) + 66px);z-index:1000;min-height:44px;border:0;border-radius:999px;background:#a14a05;color:#fff;font:inherit;font-size:14px;font-weight:600;padding:0 16px;box-shadow:0 3px 12px rgba(0,0,0,.28)}
#dmx{position:fixed;left:10px;right:10px;bottom:calc(var(--dk,0px) + 118px);z-index:1000;max-width:360px;background:#fff;border:1px solid var(--line);border-radius:16px;box-shadow:0 10px 34px rgba(0,0,0,.3);padding:14px;max-height:60vh;overflow:auto;box-sizing:border-box}
body:has(#dbt.on) #dmp{bottom:215px}body:has(#dbt.on) #dmx{bottom:267px}
#dmx p{margin:2px 0 8px;font-size:14px;color:#5a6270;line-height:1.45}#dmx button{display:block;width:100%;min-height:44px;margin-top:6px;border:1px solid var(--line);border-radius:10px;background:#f6f8fb;color:var(--navy);font:inherit;font-size:15px;text-align:left;padding:8px 12px}#dmx button[data-dm=reset]{background:#fff;color:#c81e1e}
#dmt{position:fixed;left:10px;right:10px;top:calc(10px + env(safe-area-inset-top));z-index:1001;max-width:460px;margin:auto;background:#13213c;color:#fff;border-radius:14px;padding:12px 16px;font-size:15px;line-height:1.45;box-shadow:0 8px 28px rgba(0,0,0,.35)}#dmx[hidden],#dmt[hidden],#dmp[hidden],#dmb[hidden]{display:none}`;document.head.appendChild(s);
  document.body.insertAdjacentHTML('afterbegin','<div id="dmb"><b>โหมดสาธิต</b> ออเดอร์ บิล และยอดทั้งหมดเป็นข้อมูลสมมติ ไม่ส่งถึงนาวาไบค์</div>');
  document.body.insertAdjacentHTML('beforeend',`<button type="button" id="dmp" aria-expanded="false">เครื่องมือสาธิต</button><div id="dmx" hidden><b>จำลองฝั่งนาวาไบค์</b><p>กดเพื่อให้ร้านเห็นว่าเกิดอะไรขึ้นในแอป</p>${Object.keys(LB).map(k=>`<button type="button" data-dm="${k}">${LB[k]}</button>`).join('')}</div><div id="dmt" role="status" hidden></div>`);
  $('dmp').onclick=e=>{e.stopPropagation();const x=$('dmx');x.hidden=!x.hidden;$('dmp').setAttribute('aria-expanded',!x.hidden)};
  $('dmx').onclick=e=>{e.stopPropagation();const k=e.target.dataset&&e.target.dataset.dm;if(!k)return;$('dmx').hidden=true;$('dmp').setAttribute('aria-expanded',false);st();ACT[k]()};b=$('dmb')}
 b.hidden=$('dmp').hidden=!on();if(!on())$('dmx').hidden=$('dmt').hidden=true;if(window.setHH)setHH()}
const lo=window.logout;window.logout=function(){lo();ui()};
window.DEMO={start(){DEALER.shop='ตัวอย่าง';DEALER.r={p:half(),t:545000,d:ymd(Date.now()).replace(/(\d{4})(\d\d)(\d\d)/,'$1-$2-$3')};ui()}};
})();
