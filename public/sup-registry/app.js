'use strict';
const DAY='2026-12-09', KEY='sup-planner-v1', currencies=['RUB','CNY','USD','EUR','TRY','INR','GEL'];
const urgencyLabels = ['РћР±С‹С‡РЅС‹Р№ РїР»Р°С‚С‘Р¶','Р—Р°РїСЂРѕСЃ СЃСЂРѕС‡РЅРѕСЃС‚Рё РІ С‡РµСЂРЅРѕРІРёРєРµ','РЎСЂРѕС‡РЅРѕСЃС‚СЊ РЅР° СЃРѕРіР»Р°СЃРѕРІР°РЅРёРё','РЎСЂРѕС‡РЅС‹Р№ РїР»Р°С‚С‘Р¶'];
const urgencyOf = r => r.urgencyLabel || urgencyLabels[r.urgent ? 3 : 0];
const operations=['РћРїР»Р°С‚Р°','Р РµР·РµСЂРІ','Р›РўРўРљ'];
const demo=[['РЎРµРІРµСЂРЅР°СЏ Р»РѕРіРёСЃС‚РёРєР°','RUB',184500,1],['Р’РµРєС‚РѕСЂ РўСЂР°РЅСЃ','CNY',12400,12.4],['Р‘Р°Р»С‚РёРє РљР°СЂРіРѕ','USD',3800,86],['РўРµСЂРјРёРЅР°Р» Р’РѕСЃС‚РѕС‡РЅС‹Р№','RUB',96000,1],['РљР°РІРєР°Р· РўСЂР°РЅР·РёС‚','GEL',2100,32],['Р›РёРЅРёСЏ РЎРµСЂРІРёСЃ','EUR',760,93],['РђРІС‚РѕРїР°СЂРє в„– 7','RUB',42000,1],['Р’РѕР»РіР° Р­РєСЃРїСЂРµСЃСЃ','RUB',78000,1]];
const clone=o=>JSON.parse(JSON.stringify(o)), uid=()=>crypto.randomUUID(), rnd=n=>Math.round((n+Number.EPSILON)*100)/100;
function initial(){
 const requests=demo.map(([company,cur,amount,rate],i)=>({id:requestNumber(1264+i),company,cur,amount,rate,owner:['Рђ. Р’Р°СЃРёРЅ','Р”. РќР°Р·Р°СЂРѕРІР°','Рў. РљРѕСЂРЅРёР»РѕРІР°'][i%3],deal:i===6?'':'LT'+(113312+i),internal:i===6?'':'LT'+(113312+i)+'R1',invoice:'РЎР§-'+(418+i),docDate:'2026-12-07',due:i===2?'2026-12-08':DAY,source:i===6?'Р СѓС‡РЅР°СЏ':'РР· СЃРґРµР»РєРё',status:i===6?'РќР° СЃРѕРіР»Р°СЃРѕРІР°РЅРёРё':'РР· СЃРґРµР»РєРё',urgent:i===2,comment:['Р”РѕСЃС‚Р°РІРєР° РіСЂСѓР·Р°','РџРѕ РґРѕРіРѕРІРѕСЂСѓ РїРµСЂРµРІРѕР·РєРё','РћРїР»Р°С‚Р° С„СЂР°С…С‚Р°'][i%3],act:i%3?'РџРѕР»СѓС‡РµРЅ':'РћР¶РёРґР°РµС‚СЃСЏ',actDate:i%3?'':'2026-12-14',author:['Рђ. Р’Р°СЃРёРЅ','Р”. РќР°Р·Р°СЂРѕРІР°','Рў. РљРѕСЂРЅРёР»РѕРІР°'][i%3],createdAt:'2026-12-06',plannedPayment:i%2===0,readiness:i===6?'':i%3?'Р¤Р°РєС‚':'РџР»Р°РЅ',kind:'Р Р°СЃС…РѕРґ',paymentType:'РћРїР»Р°С‚Р° РїРѕСЃС‚Р°РІС‰РёРєСѓ',paymentCode:'',history:[]}));
 const lines=requests.slice(0,5).map((r,i)=>({id:uid(),rid:r.id,date:DAY,amount:r.amount,rate:r.rate,owner:r.owner,note:'',act:r.act,actDate:r.actDate,fee:0}));
 return {requests,lines,regs:[],balances:{}};
}
let db=JSON.parse(localStorage.getItem(KEY)||'null')||initial(),date=DAY,sel=new Set(),q='',who='',currency='',status='',urgent='',onlyOpen=false,due='',timer;
// Older local plans stored display sections. Keep only the accounting treatment.
function operation(l){return l.operation || (['Р РµР·РµСЂРІ','Р›РўРўРљ'].includes(l.group)?l.group:'РћРїР»Р°С‚Р°')}
const by=id=>db.requests.find(r=>r.id===id), line=id=>db.lines.find(l=>l.id===id), reg=id=>db.regs.find(g=>g.id===id);
const cash=(n,c='RUB')=>new Intl.NumberFormat('ru-RU',{style:'currency',currency:c,maximumFractionDigits:2}).format(n);
const fmt=d=>d?d.split('-').reverse().join('.'):'вЂ”', E=v=>String(v??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
const flat=()=>db.regs.filter(g=>!g.withdrawn).flatMap(g=>g.rows), paid=id=>rnd(flat().filter(x=>x.rid===id).reduce((s,x)=>s+(x.paid||0),0));
const spent=id=>rnd(db.lines.filter(l=>l.rid===id).reduce((s,l)=>s+l.amount,0));
// РћРґРёРЅ Рё С‚РѕС‚ Р¶Рµ СЃС‡С‘С‚ РјРѕР¶РµС‚ РІСЃС‚СЂРµС‚РёС‚СЊСЃСЏ РІ СЂР°Р·РЅС‹С… СЂРµРµСЃС‚СЂР°С… Рё РІ СЂР°Р·РЅС‹С… Р·Р°СЏРІРєР°С….
function invoiceKeys(r) {
 const keys=['request:'+r.id];
 if(r.sourceAccountId||r.internal)keys.push('account:'+(r.sourceAccountId||r.internal));
 if(r.company&&r.invoice&&r.docDate){
  const number=r.invoice.toUpperCase().replace(/[в„–\s]/g,'');
  keys.push(JSON.stringify([r.company.trim().toUpperCase(),number,r.docDate]));
 }
 return keys;
}
function sameInvoice(a,b){
 if(!a||!b)return false;
 const keys=invoiceKeys(a);
 return invoiceKeys(b).some(key=>keys.includes(key));
}
function debt(r){
 return rnd(r.amount-paid(r.id));
}
function unfinished(x){
 return !x.final && x.paid<x.amount;
}
function activeOrder(r, except) {
 if(!r?.id)return null;
 for(const g of db.regs){
  if(g.withdrawn)continue;
  for(const x of g.rows){
   if(x===except||!x.rid||!sameInvoice(r,by(x.rid)))continue;
   const name=orderName(g,x);
   if(g.rows.some(other=>orderName(g,other)===name&&unfinished(other)))return {g,name};
  }
 }
 return null;
}
function blockReason(r,except){
 const active=activeOrder(r,except);
 if(active)return 'РЎС‡С‘С‚ СѓР¶Рµ РІРєР»СЋС‡С‘РЅ РІ '+active.g.id+' В· '+active.name+'. РџРѕРІС‚РѕСЂРЅР°СЏ РїРµСЂРµРґР°С‡Р° Р·Р°Р±Р»РѕРєРёСЂРѕРІР°РЅР°.';
 const other=flat().find(x=>x.rid&&x.rid!==r.id&&x.paid&&sameInvoice(r,by(x.rid)));
 if(other)return 'РћРїР»Р°С‚Р° РїРѕ СЌС‚РѕРјСѓ СЃС‡С‘С‚Сѓ СѓР¶Рµ СѓС‡С‚РµРЅР° РІ '+other.rid+'. РџСЂРѕРІРµСЂСЊС‚Рµ РёСЃС…РѕРґРЅСѓСЋ Р·Р°СЏРІРєСѓ.';
 return '';
}
function available(r){
 if(blockReason(r)||db.lines.some(l=>!l.reg&&l.rid&&sameInvoice(r,by(l.rid))))return 0;
 return Math.max(0,debt(r));
}
function verifyInvoices(requests){
 const keys=new Set();
 for(const r of requests){
  for(const key of invoiceKeys(r)){
   if(keys.has(key))throw Error('РЎС‡С‘С‚ '+r.invoice+' РІС‹Р±СЂР°РЅ РґРІР°Р¶РґС‹. РћСЃС‚Р°РІСЊС‚Рµ РѕРґРЅСѓ СЃС‚СЂРѕРєСѓ.');
   keys.add(key);
  }
 }
}
function exportConflict(g){
 try{
  const ids=new Set();
  const replaced=new Set((g.history||[]).flatMap(h=>h.before.map(o=>o.id)));
  for(const [,items] of orders(g)){
   const id=items[0].exportId;
   if(!id||replaced.has(id)||ids.has(id)||items.some(x=>x.exportId!==id)||
    db.regs.some(other=>other!==g&&!other.withdrawn&&other.rows.some(x=>x.exportId===id)))
    return 'РџРѕСЂСѓС‡РµРЅРёРµ Р·Р°РјРµРЅРµРЅРѕ РёР»Рё ID РїРѕРІС‚РѕСЂСЏРµС‚СЃСЏ. РџСЂРѕРІРµСЂСЊС‚Рµ СЃРѕСЃС‚Р°РІ СЂРµРµСЃС‚СЂР°.';
   ids.add(id);
  }
  verifyInvoices(g.rows.filter(x=>x.rid).map(x=>by(x.rid)));
  for(const x of g.rows){
   if(!x.rid)continue;
   const r=by(x.rid);
   const reason=blockReason(r,x);
   if(reason)return reason;

  }
 }catch(err){return err.message}
 return '';
}
function orderNotice(r){
 const active=activeOrder(r);
 if(!active)return '';
 return '<small>'+btn(active.g.id+' В· '+active.name,'reg',active.g.id,'link')+'</small>';
}
function paymentSummary(r){
 const active=activeOrder(r);
 const blocked=blockReason(r);
 return '<div class="bankBlock"><b>Р”РѕР»Рі '+cash(debt(r),r.cur)+'</b> В· Р”РѕСЃС‚СѓРїРЅРѕ РґР»СЏ РЅРѕРІРѕРіРѕ РїР»Р°РЅР° '+cash(available(r),r.cur)+
  (active?'<p>'+btn(active.g.id+' В· '+active.name,'reg',active.g.id,'link')+' В· РџРѕРІС‚РѕСЂРЅР°СЏ РїРµСЂРµРґР°С‡Р° Р·Р°Р±Р»РѕРєРёСЂРѕРІР°РЅР° РґРѕ Р·Р°РІРµСЂС€РµРЅРёСЏ.</p>':blocked?'<p>'+E(blocked)+'</p>':'')+'</div>';
}
function currentRow(l){
 return l.reg?reg(l.reg)?.rows.find(x=>x.lid===l.id):null;
}
function canTransfer(l){
 return !l.reg&&operation(l)!=='Р РµР·РµСЂРІ'&&(!l.rid||(approved(by(l.rid))&&!blockReason(by(l.rid))));
}
function sendOrder(g){
 if(reg(g.id)!==g||registerLock(g)||g.rows.some(x=>x.cur!=='RUB'||!x.account||!x.payer||!x.company||!x.contract))throw Error('РџСЂРѕРІРµСЂСЊС‚Рµ СЂРµРєРІРёР·РёС‚С‹ РџРџ.');
 g.pending=true;
 logOrders(g,'РћС‚РїСЂР°РІР»РµРЅ РІ 1РЎ',[],orderSnapshot(orders(g)));
 return ()=>openReg(g);
}
function exchange(a,id){
 const g=a==='bankSent'?reg(line(id)?.reg):reg(id);
 if(!g||g.withdrawn)throw Error('РћР±РЅРѕРІРёС‚Рµ СЂРµРµСЃС‚СЂ');
 let label;
 if(a==='ack'&&g.pending){
  g.pending=false;g.sent=true;label='РџРџ СЃРѕР·РґР°РЅС‹';
  g.warnings=(g.warnings||[]).filter(w=>w.kind!=='exchange');
 }
 else if(a==='receiveFile'&&!registerLock(g)){exportRegister(g);g.received=true;label='РџРµСЂРµРґР°РЅ XLSX'}
 else if(a==='bankSent'&&g.sent){
  const item=g.rows.find(x=>x.lid===id);
  for(const x of g.rows)if(x.exportId===item.exportId)x.bankSent=true;
  label=orderName(g,item)+' В· РћС‚РїСЂР°РІР»РµРЅРѕ РІ Р±Р°РЅРє';
 }else throw Error('РћР±РЅРѕРІРёС‚Рµ СЂРµРµСЃС‚СЂ.');
 logOrders(g,label,[],orderSnapshot(orders(g)));
 return ()=>openReg(g);
}
// Р’РѕСЃСЃС‚Р°РЅР°РІР»РёРІР°РµРј С†РµР»С‹Р№ РѕСЃС‚Р°С‚РѕРє РІ СЃС‚Р°СЂС‹С… С‡РµСЂРЅРѕРІРёРєР°С…. РџСЂРѕРІРµРґС‘РЅРЅС‹Рµ СЃСѓРјРјС‹ РѕСЃС‚Р°СЋС‚СЃСЏ РІ РёСЃС‚РѕСЂРёРё.
function normalizePlans(){
 const kept=new Map();
 db.lines=db.lines.filter(l=>{
  if(l.reg||!l.rid)return true;
  const r=by(l.rid);
  if(!r)return true;
  if(kept.has(r.id)){
   const first=kept.get(r.id);
   first.fee=rnd((first.fee||0)+(l.fee||0));
   audit(r,'Р Р°РЅРµРµ Р·Р°РїР»Р°РЅРёСЂРѕРІР°РЅРЅР°СЏ С‡Р°СЃС‚СЊ РѕС‚ '+fmt(l.date)+' РІРєР»СЋС‡РµРЅР° РІ РµРґРёРЅС‹Р№ РѕСЃС‚Р°С‚РѕРє. '+(l.note||''));
   return false;
  }
  if(debt(r)<=0)return false;
  kept.set(r.id,l);
  return true;
 });
 for(const [id,l] of kept){
  const r=by(id);
  const open=activeOrder(r);
  const reserved=open?total(open.g.rows.filter(x=>x.rid===id),x=>x.amount-x.paid):0;
  l.amount=Math.max(0,rnd(debt(r)-reserved));
 }
}

const lines=()=>db.lines.filter(l=>l.date===date), route=()=>location.hash.slice(1)||'requests';
const model=l=>by(l.rid)||{id:'',company:l.title,cur:'RUB',amount:l.amount,comment:'',owner:'Р¤РёРЅР°РЅСЃС‹'};
const base=l=>rub(l.amount,l.rate,l.nominal), cost=l=>rnd(base(l)+bankFee(l)), total=(ls,fn)=>rnd(ls.reduce((a,l)=>a+fn(l),0));
const tag=(s,w=false)=>'<span class="tag '+(w?'warn':'')+'">'+E(s)+'</span>';
function btn(t,action,id='',cls=''){return '<button type="button" class="'+cls+'" data-action="'+action+'" data-id="'+E(id)+'">'+E(t)+'</button>'}
function opts(xs,v,all=''){return (all?'<option value="">'+all+'</option>':'')+xs.map(x=>'<option '+(x===v?'selected':'')+' value="'+E(x)+'">'+E(x)+'</option>').join('')}
function field(t,k,v='',type='text',extra=''){return '<label>'+E(t)+'<input name="'+k+'" type="'+type+'" value="'+E(v)+'" '+extra+'></label>'}
function pick(t,k,xs,v){return '<label>'+E(t)+'<select name="'+k+'">'+opts(xs,v)+'</select></label>'}
let savedState=localStorage.getItem(KEY);
function save(){
 const json=JSON.stringify(db);
 localStorage.setItem(KEY,json);
 savedState=json;
 render();
}
async function commitChange(change){
 const snapshot=savedState;
 const write=async()=>{
  if(snapshot!==savedState||localStorage.getItem(KEY)!==snapshot)throw Error('Р”Р°РЅРЅС‹Рµ РёР·РјРµРЅРёР»РёСЃСЊ. РћР±РЅРѕРІРёС‚Рµ СЃС‚СЂР°РЅРёС†Сѓ Рё РїСЂРѕРІРµСЂСЊС‚Рµ СЂРµРµСЃС‚СЂ.');
  try{
   const next=await change();
   if(localStorage.getItem(KEY)!==snapshot)throw Error('Р”Р°РЅРЅС‹Рµ РёР·РјРµРЅРёР»РёСЃСЊ. РћР±РЅРѕРІРёС‚Рµ СЃС‚СЂР°РЅРёС†Сѓ Рё РїСЂРѕРІРµСЂСЊС‚Рµ СЂРµРµСЃС‚СЂ.');
   save();
   return next;
  }catch(error){
   if(snapshot&&JSON.stringify(db)!==snapshot)db=JSON.parse(snapshot);
   throw error;
  }
 };
 return navigator.locks?navigator.locks.request(KEY,write):write();
}

function notify(t){toast.textContent=t;clearTimeout(timer);timer=setTimeout(()=>toast.textContent='',3600)}
function modal(title,body,ok,onSave){
 dialog.innerHTML='<form><div class="bar"><h2>'+E(title)+'</h2>'+btn('Р—Р°РєСЂС‹С‚СЊ','close')+'</div>'+body+'<footer>'+btn('Р—Р°РєСЂС‹С‚СЊ','close')+(ok?'<button class="primary">'+E(ok)+'</button>':'')+'</footer></form>';
 mountTables(dialog);
 if(!dialog.open)dialog.showModal();
 dialog.querySelector('form').onsubmit=async e=>{e.preventDefault();if(!onSave)return;
 const f=new FormData(e.target);
 const before=localStorage.getItem(KEY);
 try{
  const next=await commitChange(()=>onSave(Object.fromEntries(f),f));
  dialog.close();
  if(next)next();
 }catch(err){
  if(err.name==='QuotaExceededError'){
   db=JSON.parse(before);
   err=new Error('РќРµРґРѕСЃС‚Р°С‚РѕС‡РЅРѕ РјРµСЃС‚Р° РІ Р±СЂР°СѓР·РµСЂРµ. РЈРјРµРЅСЊС€РёС‚Рµ СЂР°Р·РјРµСЂ РІР»РѕР¶РµРЅРёР№.');
  }
 const n=document.createElement('p');n.className='note';n.textContent=err.message;dialog.querySelector('.error')?.remove();n.classList.add('error');e.target.querySelector('footer').before(n)}};
}
function go(hash){if(route()===hash)render();else location.hash=hash}
function audit(r,text){if(r)r.history.unshift(new Date().toLocaleString('ru-RU')+' В· '+text)}
const requestStates=['Р§РµСЂРЅРѕРІРёРє','РќР° СЃРѕРіР»Р°СЃРѕРІР°РЅРёРё','Р—Р°С„РёРєСЃРёСЂРѕРІР°РЅРѕ','РР· СЃРґРµР»РєРё','РќР° РґРѕСЂР°Р±РѕС‚РєРµ','РћС‚РєР»РѕРЅРµРЅР°'];
const approved=r=>r?.status==='Р—Р°С„РёРєСЃРёСЂРѕРІР°РЅРѕ'||r?.status==='РР· СЃРґРµР»РєРё'&&r.readiness==='Р¤Р°РєС‚';
function state(l){return l.reg?'РџРµСЂРµРґР°РЅРѕ':canTransfer(l)?'Рљ РѕРїР»Р°С‚Рµ':'Р—Р°Р±Р»РѕРєРёСЂРѕРІР°РЅРѕ'}
function actFile(r){return r?.actFile||r?.documents?.find(d=>d.origin==='РђРєС‚'||d.name.startsWith('РђРєС‚ РїРѕ СЃС‡С‘С‚Сѓ '))}
function actLabel(r){return actFile(r)?'Р•СЃС‚СЊ':'РќРµС‚'}
const ltRate=l=>operation(l)==='Р›РўРўРљ'?Number(l.ltRate??0.5):null;
const ltCommission=l=>ltRate(l)==null?null:rnd(base(l)*ltRate(l)/100);
const ltDebt=l=>ltRate(l)==null?null:rnd(base(l)+ltCommission(l));
function bankFee(l){
 const g=reg(l.reg),x=g&&g.rows.find(x=>x.lid===(l.lid||l.id));
 return !x?Number(l.fee||0):g.rows.find(y=>y.exportId===x.exportId)===x?Number(x.fee||0):0;
}
function requestNumber(id){return 'LT'+String(id).padStart(6,'0')+'PR'}
const bankSent=g=>g.rows.some(x=>x.bankSent);
// РЎС‚Р°С‚СѓСЃ РѕРїР»Р°С‚С‹ Р·Р°СЏРІРєРё СѓС‡РёС‚С‹РІР°РµС‚ РІСЃРµ РµС‘ РїР»Р°С‚РµР¶Рё, РІРєР»СЋС‡Р°СЏ РґСЂСѓРіРёРµ СЂРµРµСЃС‚СЂС‹.
function registryStatus(g){
 const requests=[...new Set(g.rows.map(x=>x.rid).filter(Boolean))].map(id=>paymentState(by(id)));
 if(requests.length&&requests.every(s=>s==='РћРїР»Р°С‡РµРЅРѕ'))return 'Р—Р°РєСЂС‹С‚';
 if(requests.some(s=>s==='Р§Р°СЃС‚РёС‡РЅРѕ РѕРїР»Р°С‡РµРЅРѕ'||s==='РћРїР»Р°С‡РµРЅРѕ')||g.sent||g.received||bankSent(g)||g.rows.some(x=>x.paid||x.final))return 'Р’ РѕР±СЂР°Р±РѕС‚РєРµ';
 return g.pending?'РћС‚РїСЂР°РІР»РµРЅ РІ 1РЎ':'РџРµСЂРµРґР°РЅ Р±СѓС…РіР°Р»С‚РµСЂРёРё';
}
function warningsFor(g,item){
 return (g.warnings||[]).filter(w=>w.orderId===item.exportId);
}
function reportWarning(g,item,kind,message,details){
 const orderId=item.exportId;
 g.warnings=(g.warnings||[]).filter(w=>w.orderId!==orderId||w.kind!==kind);
 g.warnings.push({orderId,kind,message,details});
 logOrders(g,orderName(g,item)+' В· РўСЂРµР±СѓРµС‚ РїСЂРѕРІРµСЂРєРё',[],[],message);
}
function warningText(g,item){
 const notices=warningsFor(g,item);
 if(!notices.length)return '';
 return '<div class="note" role="note" style="margin:5px 0;padding:7px;line-height:1.45;color:#714410"><strong>РўСЂРµР±СѓРµС‚ РїСЂРѕРІРµСЂРєРё</strong>'+
   notices.map(w=>'<div>'+E(orderName(g,item))+' В· '+E(w.message)+'</div>').join('')+'</div>';
}
function warningEvent(a,id){
 const g=reg(line(id)?.reg),item=g?.rows.find(x=>x.lid===id);
 if(!item||g.withdrawn)throw Error('РћР±РЅРѕРІРёС‚Рµ СЂРµРµСЃС‚СЂ.');
 if(a==='review'){
  reportWarning(g,item,'exchange',g.pending?'1РЎ РЅРµ РїРѕРґС‚РІРµСЂРґРёР»Р° СЃРѕР·РґР°РЅРёРµ РџРџ.':'РќРµ РїРѕР»СѓС‡РµРЅ РѕС‚РІРµС‚ 1РЎ Рѕ СЃС‚Р°С‚СѓСЃРµ РџРџ.');
 }else{
  g.warnings=(g.warnings||[]).filter(w=>w.orderId!==item.exportId);
  logOrders(g,orderName(g,item)+' В· РЎРІРµСЂРєР° Р·Р°РІРµСЂС€РµРЅР°',[],[]);
 }
 return ()=>openReg(g);
}
function migrate(){
 if(db.labelsVersion===8)return;
 for(const g of db.regs){
  if(g.review){
   g.pending=true;
   const groups=orders(g);
   if(groups.length===1)reportWarning(g,groups[0][1][0],'exchange','1РЎ РЅРµ РїРѕРґС‚РІРµСЂРґРёР»Р° СЃРѕР·РґР°РЅРёРµ РџРџ.');
   delete g.review;
  }
 }
 if(db.labelsVersion===7){db.labelsVersion=8;return}
 const ids=new Map();
 for(const r of db.requests){
  if(/^Р—Рџ-\d+$/.test(r.id)){
   const old=r.id;let n=Number(old.slice(3));
   while(by(requestNumber(n)))n++;
   ids.set(old,requestNumber(n));r.id=ids.get(old);
  }
  r.status=({'РћРґРѕР±СЂРµРЅР°':'Р—Р°С„РёРєСЃРёСЂРѕРІР°РЅРѕ','Р’РѕР·РІСЂР°С‰РµРЅР°':'РќР° РґРѕСЂР°Р±РѕС‚РєРµ','РћС‚Р»РѕР¶РµРЅРѕ':'РќР° РґРѕСЂР°Р±РѕС‚РєРµ'})[r.status]||r.status;
  if(r.deal&&r.status==='Р—Р°С„РёРєСЃРёСЂРѕРІР°РЅРѕ')r.status='РР· СЃРґРµР»РєРё';
  if(/^LT00900[0-3]PR$/.test(r.id))r.readiness='Р¤Р°РєС‚';
 }
 for(const x of [...db.lines,...db.regs.flatMap(g=>g.rows)])if(ids.has(x.rid))x.rid=ids.get(x.rid);
 for(const g of db.regs){
  for(const h of g.history||[])for(const o of [...h.before,...h.after])for(const x of o.parts)if(ids.has(x.rid))x.rid=ids.get(x.rid);
  if(['Р Рџ-81','Р Рџ-83'].includes(g.id)&&g.sent)g.rows.forEach(x=>x.bankSent=true);
 }
 db.labelsVersion=8;
}
function check(id,disabled=false){return '<input aria-label="Р’С‹Р±СЂР°С‚СЊ '+E(id)+'" data-select="'+E(id)+'" type="checkbox" '+(sel.has(id)?'checked ':'')+(disabled?'disabled':'')+'>'}
function reqMatch(r,l){return (!q||[r.id,r.company,r.invoice,r.internal,r.deal].some(v=>String(v||'').toLowerCase().includes(q.toLowerCase())))&&(!who||(l?.owner||r.owner)===who)&&(!currency||r.cur===currency)&&(!status||(l?state(l):r.status)===status)&&(!urgent||urgencyOf(r)===urgent)&&(!due||(r.due&&r.due<=due))&&(!onlyOpen||(l?canTransfer(l):available(r)>0))}
function filterBar(plan){return '<div class="filters"><input aria-label="РџРѕРёСЃРє" id="search" type="search" placeholder="РџРѕРёСЃРє" value="'+E(q)+'"><select aria-label="РћС‚РІРµС‚СЃС‚РІРµРЅРЅС‹Р№" id="who">'+opts([...new Set([...db.requests.map(r=>r.owner),...db.lines.map(l=>l.owner)])],who,'Р’СЃРµ РѕС‚РІРµС‚СЃС‚РІРµРЅРЅС‹Рµ')+'</select><select id="cur" aria-label="Р’Р°Р»СЋС‚Р°">'+opts(currencies,currency,'Р’СЃРµ РІР°Р»СЋС‚С‹')+'</select><select aria-label="РЎС‚Р°С‚СѓСЃ" id="status">'+opts(plan?['Рљ РѕРїР»Р°С‚Рµ','Р—Р°Р±Р»РѕРєРёСЂРѕРІР°РЅРѕ','РџРµСЂРµРґР°РЅРѕ']:requestStates,status,plan?'РЎС‚Р°С‚СѓСЃ РїР»Р°РЅР°':'РЎС‚Р°С‚СѓСЃ Р·Р°СЏРІРєРё')+'</select><label>РћРїР»Р°С‚Р° РґРѕ <input type="date" id="due" value="'+E(due)+'"></label><select id="urg" aria-label="РЎСЂРѕС‡РЅРѕСЃС‚СЊ">'+opts(urgencyLabels,urgent,'Р›СЋР±Р°СЏ СЃСЂРѕС‡РЅРѕСЃС‚СЊ')+'</select><label><input id="openOnly" type="checkbox" '+(onlyOpen?'checked':'')+'> Р•СЃС‚СЊ РѕСЃС‚Р°С‚РѕРє</label></div>'}
// Р”РµРЅРµР¶РЅС‹Рµ РґРѕР»Рё РѕРєСЂСѓРіР»СЏСЋС‚СЃСЏ РґРѕ СЃСѓРјРјРёСЂРѕРІР°РЅРёСЏ. РљСѓСЂСЃС‹ Р·Р°РґР°СЋС‚СЃСЏ Р·Р° РЅРѕРјРёРЅР°Р».
function scaled(value){
 const [mantissa,exp=0]=String(value).split(/e/i);
 const [whole,fraction='']=mantissa.split('.');
 const places=fraction.length-Number(exp);
 return [BigInt(whole+fraction)*10n**BigInt(Math.max(-places,0)),10n**BigInt(Math.max(places,0))];
}
function rub(amount,rate,nominal=1){
 if(!Number.isFinite(+amount)||!Number.isFinite(+rate)||!(nominal>0))return NaN;
 const [a,b]=scaled(Math.abs(amount)),[r,s]=scaled(rate);
 const den=b*s*BigInt(nominal),num=a*r*100n;
 return Math.sign(amount)*Number((num*2n+den)/(den*2n))/100;
}
const oldDay='2026-12-02',demoEnd='2026-12-16';
const rates={RUB:1,CNY:12.4,USD:86,GEL:32,EUR:93};
const holdings=[['РђР»СЊС„Р°-Р‘Р°РЅРє В· 0112','RUB',1793000],['Р’РўР‘ В· 0374','RUB',250000],['Р’РўР‘ В· 1120','CNY',10000],['Р’РўР‘ В· 1121','USD',4000],['Р’РўР‘ В· 1122','GEL',3000],['Р’РўР‘ В· 1123','EUR',1000]];
const showSum=n=>Number.isFinite(n)?cash(n):'РќРµ СЂР°СЃСЃС‡РёС‚Р°РЅРѕ';
const bound=x=>x.reg&&reg(x.reg)?.rows.find(y=>y.lid===x.id);
function remainingLine(l){
 const x=bound(l);
 return x?(x.final?0:Math.max(0,rnd(x.amount-x.paid))):l.amount;
}
function planned(d){
 const ls=db.lines.filter(l=>l.date===d),pay=ls.filter(l=>operation(l)==='РћРїР»Р°С‚Р°');
 const reserve=total(ls.filter(l=>operation(l)==='Р РµР·РµСЂРІ'),cost);
 const fees=total(pay,l=>bankFee(l));
 const unpaid=total(pay,l=>rub(remainingLine(l),l.rate,l.nominal));
 const byCur={RUB:rnd(reserve+fees)};
 for(const l of pay){
  const cur=l.debitCurrency||model(l).cur;
  byCur[cur]=rnd((byCur[cur]||0)+(cur==='RUB'?rub(remainingLine(l),l.rate,l.nominal):remainingLine(l)));
 }
 return {reserve,fees,unpaid,expense:rnd(unpaid+fees),byCur};
}
function dayData(d=date){
 const plan=planned(d),unknown={...plan,missing:true,accounts:[],state:'РћР¶РёРґР°РµС‚ РґР°РЅРЅС‹С…'};
 if(d<oldDay||d>demoEnd)return unknown;
 const future=d>DAY,past=d<DAY,first=d===oldDay;
 // Р’С‹РїРёСЃРєР° СѓС‡РµР±РЅРѕРіРѕ РґРЅСЏ. РћРїР»Р°С‚Р° СЃ РЅРµСЃРєРѕР»СЊРєРёРјРё РґРѕР»СЏРјРё РїРѕРїР°РґР°РµС‚ РІ РѕР±РѕСЂРѕС‚ РѕРґРЅР°Р¶РґС‹.
 const ops=new Map();
 for(const x of flat())for(const p of x.payments||[]){
  if(!p.date||p.date>DAY)continue;
  const key=p.externalId||p.paymentId||[p.date,p.no,x.payer,x.cur].join('/');
  if(!ops.has(key))ops.set(key,{...p,cur:x.cur,payer:x.payer});
 }
 const payments=[...ops.values()];
 const accounts=holdings.map(([name,cur,value],i)=>{
  const accepts=p=>p.cur===cur&&(cur!=='RUB'||(p.payer?.includes('0374')?1:0)===i);
  const spent=pred=>total(payments.filter(p=>accepts(p)&&pred(p)),p=>p.actual);
  const before=spent(p=>p.date<d),out=rnd(spent(p=>p.date===d)+(first&&!i?350000:0));
  const opening=rnd(value+(first&&!i?350000:0)+(future&&!i?480000:0)-before);
  const income=d===DAY&&!i?480000:0;
  return {name,cur,opening,income,out,balance:rnd(opening+income-out)};
 });
 const sum=field=>total(accounts,a=>rub(a[field],rates[a.cur]));
 const opening=sum('opening'),income=sum('income'),out=sum('out'),balance=sum('balance');
 let basis=balance,expected=d===DAY?20000:0;
 if(future){
  basis=rnd(balance+20000);
  for(const prev of new Set(db.lines.map(l=>l.date).filter(k=>k>=DAY&&k<d)))basis=rnd(basis-planned(prev).expense);
 }
 const free=rnd(basis-plan.reserve),after=rnd(free-plan.expense);
 return {...plan,accounts,opening:future?basis:opening,income:future?null:income,out:future?null:out,
  balance:future?null:balance,expected,plannedIn:d===DAY?500000:0,free,after,forecast:rnd(after+expected),
  future,past,state:future?'РџСЂРѕРіРЅРѕР·':past?'РЎРєРѕСЂСЂРµРєС‚РёСЂРѕРІР°РЅ':'РћС‚РєСЂС‹С‚'};
}
function currencyBreakdown(b){
 if(b.missing||b.future)return [];
 return [...new Set([...b.accounts.map(a=>a.cur),...Object.keys(b.byCur)])].map(c=>{
  const rows=b.accounts.filter(a=>a.cur===c),balance=rows.length?total(rows,a=>a.balance):null,need=b.byCur[c]||0;
  return {c,balance,need,rest:balance==null?null:rnd(balance-need)};
 });
}
const actionsDay=()=>'<div class="actions">'+btn('РСЃС‚РѕСЂРёСЏ РєРѕСЂСЂРµРєС‚РёСЂРѕРІРѕРє','versions')+btn('РЎРІРµСЂРёС‚СЊ СЃ 1РЎ','reconcile','','primary')+'</div>';
function metrics(){
 const b=dayData();
 const cards=[[b.future?'РќР°С‡Р°Р»Рѕ РїРѕ РїСЂРѕРіРЅРѕР·Сѓ':'Р”РѕСЃС‚СѓРїРЅРѕ СЃРµР№С‡Р°СЃ',b.free,'Р—Р° РІС‹С‡РµС‚РѕРј СЂРµР·РµСЂРІР°'],['РћСЃС‚Р°Р»РѕСЃСЊ РѕРїР»Р°С‚РёС‚СЊ',b.expense,'РЎ РєРѕРјРёСЃСЃРёСЏРјРё'],['РџРѕСЃР»Рµ РѕРїР»Р°С‚',b.after,'Р‘РµР· РЅРѕРІС‹С… РїРѕСЃС‚СѓРїР»РµРЅРёР№'],['РџСЂРѕРіРЅРѕР· РЅР° РєРѕРЅРµС†',b.forecast,'РЎ РѕР¶РёРґР°РµРјС‹РјРё РїРѕСЃС‚СѓРїР»РµРЅРёСЏРјРё']];
 const alerts=currencyBreakdown(b).filter(x=>x.rest==null||x.rest<0).map(x=>x.c+' В· '+(x.rest==null?'РЅРµС‚ РѕСЃС‚Р°С‚РєР° РїРѕ СЃС‡С‘С‚Сѓ':'РЅРµ С…РІР°С‚Р°РµС‚ '+cash(-x.rest,x.c)));
 if(b.after<0)alerts.push('Р”РµС„РёС†РёС‚ РїРѕСЃР»Рµ РѕРїР»Р°С‚ '+cash(-b.after));
 return '<div class="metrics">'+cards.map(([label,n,sub])=>'<div class="metric">'+label+'<b>'+showSum(n)+'</b><small>'+sub+'</small></div>').join('')+'</div>'+
 '<div class="dayTools"><div>'+tag(b.state,b.missing)+' <span>Р›РўР“Р¤ В· Р”РµРјРѕ В· '+(b.missing?'РќРµС‚ РґР°РЅРЅС‹С… Р·Р° '+fmt(date):b.future?'Р Р°СЃС‡С‘С‚ РѕС‚ 09.12':b.past?'РћР±РЅРѕРІР»РµРЅРѕ 09.12 РІ 14:32':'1РЎ В· 09.12 РІ 14:35')+'</span></div>'+actionsDay()+'</div>'+
 (alerts.length?'<div class="dayAlert">'+btn(alerts.join(' / ')+' В· РџРѕ РІР°Р»СЋС‚Р°Рј','balance','','link')+'</div>':'');
}
const facts=rows=>'<dl class="facts dayFacts">'+rows.map(([t,v])=>'<div><dt>'+E(t)+'</dt><dd>'+E(typeof v==='number'?showSum(v):v??'РќРµС‚ РґР°РЅРЅС‹С…')+'</dd></div>').join('')+'</dl>';
const finRows=(heads,rows)=>'<div class="finRows" style="--cells:'+heads.length+'">'+[heads,...rows].map((row,i)=>'<div>'+row.map((v,j)=>'<span data-col="'+E(heads[j])+'" class="'+(String(v).startsWith('-')?'negative':'')+'">'+E(v)+'</span>').join('')+'</div>').join('')+'</div>';
function financeModal(title,body){
 modal(title,body);
 dialog.scrollTop=0;
}
function showDay(){
 const b=dayData();
 const details=b.missing?'<p class="note">РќРµС‚ РґР°РЅРЅС‹С… Р·Р° РІС‹Р±СЂР°РЅРЅСѓСЋ РґР°С‚Сѓ. Р—Р°РІРёСЃРёРјС‹Рµ РёС‚РѕРіРё РЅРµ СЂР°СЃСЃС‡РёС‚Р°РЅС‹. РЈС‡РµР±РЅС‹Р№ РїРµСЂРёРѕРґ 02вЂ“16.12.2026.</p>':
 '<p class="dataCaption">Р›РўР“Р¤ В· '+b.state+' В· '+(b.future?'РџСЂРѕРіРЅРѕР· РЅР° РѕСЃРЅРѕРІРµ РґР°РЅРЅС‹С… 09.12':'Р”РµРјРѕ В· РјРѕРЅРёС‚РѕСЂ С„РёРЅР°РЅСЃРёСЃС‚Р° Рё РІС‹РїРёСЃРєРё В· 09.12, 14:35 РњРЎРљ')+'</p>'+
 facts([[b.future?'РџСЂРѕРіРЅРѕР· РЅР° РЅР°С‡Р°Р»Рѕ':'РќР° РЅР°С‡Р°Р»Рѕ РґРЅСЏ',b.opening],['РџР»Р°РЅ РїСЂРёС…РѕРґР°',b.plannedIn],['РћСЃС‚Р°Р»РѕСЃСЊ РїРѕР»СѓС‡РёС‚СЊ',b.expected],...b.future?[]:[['Р¤Р°РєС‚ РїСЂРёС…РѕРґР°',b.income],['Р¤Р°РєС‚ СЂР°СЃС…РѕРґР°',b.out],['Р‘Р°Р»Р°РЅСЃ 1РЎ',b.balance]]]);
 financeModal('РџР°СЂР°РјРµС‚СЂС‹ РґРЅСЏ В· '+fmt(date),details+facts([['РћСЃС‚Р°Р»РѕСЃСЊ РѕРїР»Р°С‚РёС‚СЊ Р±РµР· РєРѕРјРёСЃСЃРёРё',b.unpaid],['РћР¶РёРґР°РµРјС‹Рµ РєРѕРјРёСЃСЃРёРё',b.fees],['Р РµР·РµСЂРІ',b.reserve],['Р”РѕСЃС‚СѓРїРЅРѕ СЃ СѓС‡С‘С‚РѕРј СЂРµР·РµСЂРІР°',showSum(b.free)],['РџРѕСЃР»Рµ РѕРїР»Р°С‚',showSum(b.after)],['РџСЂРѕРіРЅРѕР· РЅР° РєРѕРЅРµС†',showSum(b.forecast)]])+
 (!b.missing&&!b.future?'<h3>Р’Р°Р»СЋС‚Р° СЃРїРёСЃР°РЅРёСЏ</h3>'+finRows(['Р’Р°Р»СЋС‚Р°','Р‘Р°Р»Р°РЅСЃ','РџРѕС‚СЂРµР±РЅРѕСЃС‚СЊ','РџРѕСЃР»Рµ РѕРїР»Р°С‚'],currencyBreakdown(b).map(x=>[x.c,x.balance==null?'РќРµС‚ РґР°РЅРЅС‹С…':cash(x.balance,x.c),cash(x.need,x.c),x.rest==null?'РќРµ СЂР°СЃСЃС‡РёС‚Р°РЅРѕ':cash(x.rest,x.c)]))+
 '<small>РЎСѓРјРјС‹ РїРѕ РІР°Р»СЋС‚Р°Рј РІРєР»СЋС‡Р°СЋС‚ СЂРµР·РµСЂРІ Рё РєРѕРјРёСЃСЃРёРё. РћР±С‰РёР№ РїСЂРѕРіРЅРѕР· РІ RUB РёСЃРїРѕР»СЊР·СѓРµС‚ РєСѓСЂСЃС‹ РїР»Р°РЅР°.</small><h3>Р Р°СЃС‡С‘С‚РЅС‹Рµ СЃС‡РµС‚Р° В· 1РЎ</h3>'+finRows(['Р‘Р°РЅРє Рё СЃС‡С‘С‚','Р’Р°Р»СЋС‚Р°','РћСЃС‚Р°С‚РѕРє','Р­РєРІРёРІР°Р»РµРЅС‚'],b.accounts.map(a=>[a.name,a.cur,cash(a.balance,a.cur),cash(rub(a.balance,rates[a.cur]))])):'')+
 '<p class="dataCaption">РџР»Р°РЅ РїСЂРёС…РѕРґР° вЂ” РїР»Р°С‚С‘Р¶РЅС‹Р№ РєР°Р»РµРЅРґР°СЂСЊ. Р¤Р°РєС‚ СѓР¶Рµ СѓС‡С‚С‘РЅ РІ Р±Р°Р»Р°РЅСЃРµ. Р¤РёР»СЊС‚СЂС‹ СЃРїРёСЃРєР° РЅРµ РІР»РёСЏСЋС‚ РЅР° РёС‚РѕРіРё.</p>'+actionsDay());
}
function showVersions(key=''){
 const focus=key||(date>=oldDay&&date<DAY?date:oldDay);
 const history=Array.from({length:7},(_,i)=>'2026-12-0'+(2+i));
 const v=dayData(focus),changed=focus===oldDay;
 const diff=350000-300000;
 const oldOpen=v.opening+(changed?0:diff),oldOut=v.out-(changed?diff:0);
 financeModal('РСЃС‚РѕСЂРёСЏ РєРѕСЂСЂРµРєС‚РёСЂРѕРІРѕРє','<p class="dataCaption">Р›РўР“Р¤ В· СѓС‡РµР±РЅР°СЏ РёСЃС‚РѕСЂРёСЏ Р·Р° 02вЂ“08.12.2026 В· Р°РєС‚СѓР°Р»СЊРЅР°СЏ РІРµСЂСЃРёСЏ РѕС‚ 09.12, 14:32 РњРЎРљ</p>'+
 '<div class="actions dates">'+history.map(k=>btn(fmt(k).slice(0,5),'versions',k,k===focus?'primary':'')).join('')+'</div>'+
 '<h3>'+fmt(focus)+' В· '+(changed?'РР·РјРµРЅРµРЅРѕ СЃРїРёСЃР°РЅРёРµ':'РР·РјРµРЅРёР»СЃСЏ РІС…РѕРґСЏС‰РёР№ РѕСЃС‚Р°С‚РѕРє')+'</h3>'+
 finRows(['РџРѕРєР°Р·Р°С‚РµР»СЊ','РџСЂРё Р·Р°РєСЂС‹С‚РёРё','РђРєС‚СѓР°Р»СЊРЅРѕ','Р Р°Р·РЅРёС†Р°'],[['РќР°С‡Р°Р»Рѕ РґРЅСЏ',oldOpen,v.opening],['РџСЂРёС…РѕРґ',v.income,v.income],['РЎРїРёСЃР°РЅРёСЏ',oldOut,v.out],['РљРѕРЅРµС† РґРЅСЏ',v.balance+diff,v.balance]].map(([label,a,b])=>[label,cash(a),cash(b),cash(rnd(b-a))]))+
 '<h3>РџСЂРёС‡РёРЅР° РёР·РјРµРЅРµРЅРёСЏ</h3><p>1РЎ В· Р±СѓС…РіР°Р»С‚РµСЂРёСЏ В· РџРџ в„– 4521 РѕС‚ 02.12.2026 В· РђР»СЊС„Р°-Р‘Р°РЅРє, 0112</p><p>РСЃРїСЂР°РІР»РµРЅРѕ СЃРїРёСЃР°РЅРёРµ СЃ 300 000 в‚Ѕ РґРѕ 350 000 в‚Ѕ. РћСЃС‚Р°С‚РєРё РјРµРЅСЊС€Рµ РЅР° 50 000 в‚Ѕ СЃ 02.12. РСЃС…РѕРґРЅС‹Р№ РїР»Р°РЅ Рё РїСЂРѕРіРЅРѕР· СЃРѕС…СЂР°РЅРµРЅС‹.</p>'+
 '<small>РџРѕ СЃС‡С‘С‚Сѓ в„– 884-Рљ РёР·РјРµРЅС‘РЅ С‚РѕР»СЊРєРѕ РєСѓСЂСЃ СЃРґРµР»РєРё СЃ 90 РґРѕ 92 в‚Ѕ Р·Р° USD. РЎРїРёСЃР°РЅРёРµ РѕСЃС‚Р°Р»РѕСЃСЊ РїСЂРµР¶РЅРёРј. РР·РјРµРЅРµРЅРёРµ РґРµРЅРµРі вЂ” 0 в‚Ѕ.</small>'+
 '<div class="actions dayFoot">'+btn('РћС‚РєСЂС‹С‚СЊ '+fmt(focus),'jumpDay',focus)+btn('Рљ РїР»Р°РЅСѓ 09.12','jumpDay',DAY)+btn('РЎРІРµСЂРёС‚СЊ СЃ 1РЎ','reconcile',focus)+'</div>');
}
function showReconcile(d=date){
 const b=dayData(d);
 const checks=b.missing||b.future?'<p class="note">РЎРІРµСЂРєР° РЅРµРґРѕСЃС‚СѓРїРЅР°. РќРµС‚ РїРѕРґС‚РІРµСЂР¶РґС‘РЅРЅС‹С… РґР°РЅРЅС‹С… Р·Р° '+fmt(d)+'.</p>':
 '<h3>РЎРІРµСЂРєР° РѕСЃС‚Р°С‚РєРѕРІ В· '+fmt(d)+'</h3>'+finRows(['Р‘Р°РЅРє Рё СЃС‡С‘С‚','РџРѕ РґРІРёР¶РµРЅРёСЏРј','Р‘Р°Р»Р°РЅСЃ 1РЎ','Р Р°Р·РЅРёС†Р°'],b.accounts.map(a=>{
   const calc=rnd(a.opening+a.income-a.out);
   return [a.name,cash(calc,a.cur),cash(a.balance,a.cur),cash(rnd(a.balance-calc),a.cur)];
 }))+'<p class="dataCaption">РќР°С‡Р°Р»Рѕ + Р·Р°С‡РёСЃР»РµРЅРёСЏ в€’ СЃРїРёСЃР°РЅРёСЏ. РљР°Р¶РґСѓСЋ РѕРїРµСЂР°С†РёСЋ СѓС‡РёС‚С‹РІР°РµРј РѕРґРёРЅ СЂР°Р·.</p>';
 const fixed=!!db.checkedCents;
 const part=rub(75,91.0482),sum=rnd(2*part),external=fixed?sum:rub(150,91.0482);
 const current=db.lines.filter(l=>l.date===d&&model(l).cur!=='RUB'&&remainingLine(l)>0);
 financeModal('РЎРІРµСЂРєР° СЃ 1РЎ В· '+fmt(d),'<p class="dataCaption">РЈС‡РµР±РЅС‹Рµ РґР°РЅРЅС‹Рµ В· Р±РµР· РѕС‚РїСЂР°РІРєРё РґРѕРєСѓРјРµРЅС‚РѕРІ РІ 1РЎ</p>'+
 (d===DAY?'<section class="recon">'+tag(fixed?'РЎРІРµСЂРµРЅРѕ':'РўСЂРµР±СѓРµС‚ РїСЂРѕРІРµСЂРєРё',!fixed)+'<h3>РџРџ в„– 76 В· РґРІРµ РґРѕР»Рё РїРѕ 75 EUR</h3>'+
 facts([['РЎРЈРџ В· СЃСѓРјРјР° РґРѕР»РµР№',sum],['Р”РѕРєСѓРјРµРЅС‚ 1РЎ',external],['Р Р°Р·РЅРёС†Р° 1РЎ в€’ РЎРЈРџ',rnd(external-sum)]])+
 '<p>РџРѕ РєСѓСЂСЃСѓ 91,0482 в‚Ѕ Р·Р° EUR РѕС‚ 08.12 РєР°Р¶РґР°СЏ РґРѕР»СЏ РґР°С‘С‚ 6 828,615 в‚Ѕ в†’ 6 828,62 в‚Ѕ. '+(fixed?'Р’ 1РЎ РёСЃРїСЂР°РІРёР»Рё РѕРєСЂСѓРіР»РµРЅРёРµ. РСЃС…РѕРґРЅРѕРµ РѕС‚РєР»РѕРЅРµРЅРёРµ в€’0,01 в‚Ѕ СЃРѕС…СЂР°РЅРµРЅРѕ РІ РёСЃС‚РѕСЂРёРё СЃРІРµСЂРєРё.':'Р’ 1РЎ РѕРєСЂСѓРіР»РёР»Рё РѕР±С‰СѓСЋ СЃСѓРјРјСѓ. РџСЂРѕРІРµСЂСЊС‚Рµ РґРѕР»Рё. РљРѕРїРµР№РєР° РЅРµ СЃРїРёСЃР°РЅР°.')+'</p>'+
 '<details><summary>РЎСЂР°РІРЅРёС‚СЊ РєСѓСЂСЃС‹ Рё РґР°С‚С‹</summary>'+finRows(['Р­С‚Р°Рї','Р”Р°С‚Р° РєСѓСЂСЃР°','РќРѕРјРёРЅР°Р»','РљСѓСЂСЃ, в‚Ѕ'],[['РЎС‡С‘С‚','04.12.2026','1 EUR','90,9800'],['РџР»Р°РЅ','07.12.2026','1 EUR','91,0200'],['РџРџ','08.12.2026','1 EUR','91,0482'],['1РЎ','08.12.2026','10 EUR','910,4820']])+'<p>РџРѕСЃР»Рµ РїСЂРёРІРµРґРµРЅРёСЏ Рє 1 EUR РєСѓСЂСЃС‹ РџРџ Рё 1РЎ СЃРѕРІРїР°РґР°СЋС‚. РћС‚РєР»РѕРЅРµРЅРёРµ РѕС‚ РїР»Р°РЅР° '+cash(sum-2*rub(75,91.02))+'. Р¤Р°РєС‚РёС‡РµСЃРєРѕР№ РѕРїР»Р°С‚С‹ РµС‰С‘ РЅРµС‚.</p></details><small>РћС‚РґРµР»СЊРЅС‹Р№ РїСЂРёРјРµСЂ РґРѕ СЃРїРёСЃР°РЅРёСЏ. Р‘Р°Р»Р°РЅСЃ Рё РїР»Р°РЅ РЅРµ РјРµРЅСЏСЋС‚СЃСЏ.</small><div class="actions dayFoot">'+btn(fixed?'РџРѕРІС‚РѕСЂРёС‚СЊ РїСЂРёРјРµСЂ':'РџРѕР»СѓС‡РёС‚СЊ РёСЃРїСЂР°РІР»РµРЅРёРµ РёР· 1РЎ','demoCents','',fixed?'':'primary')+'</div></section>':'')+checks+
 (current.length?'<h3>РљСѓСЂСЃС‹ РѕС‚РєСЂС‹С‚С‹С… СЃС‡РµС‚РѕРІ</h3>'+finRows(['РЎС‡С‘С‚','РљСѓСЂСЃ СЃС‡С‘С‚Р°','РљСѓСЂСЃ РїР»Р°РЅР° Р·Р° 1','Р”Р°С‚Р° РєСѓСЂСЃР°','Р’ RUB'],current.map(l=>{const r=model(l);return [r.invoice||r.id,r.rate+' '+r.cur,String(l.rate/(l.nominal||1)).replace('.',','),fmt(l.rateDate||r.rateDate||r.docDate),cash(base(l))]}))+'<small>РљСѓСЂСЃ РѕРїР»Р°С‚С‹ РїРѕСЏРІРёС‚СЃСЏ РїРѕСЃР»Рµ РёСЃРїРѕР»РЅРµРЅРёСЏ. Р”Р°РЅРЅС‹Рµ РїР»Р°РЅР° РЅРµ Р·Р°РјРµРЅСЏСЋС‚ С„Р°РєС‚.</small>':'')+
 '<div class="actions dayFoot">'+btn('РСЃС‚РѕСЂРёСЏ РєРѕСЂСЂРµРєС‚РёСЂРѕРІРѕРє','versions',d<DAY&&d>=oldDay?d:'')+btn('РџРѕРІС‚РѕСЂРёС‚СЊ СЃРІРµСЂРєСѓ','reconcile',d)+'</div>');
}
function moneyCells(r,l){return '<td class="num"><b>'+cash(l.amount,r.cur)+'</b>'+(l.planAmount>l.amount?'<small>РџРѕ РїР»Р°РЅСѓ '+cash(l.planAmount,r.cur)+'</small>':'')+'<small>'+cash(base(l))+' В· РєСѓСЂСЃ '+E(l.rate)+'</small>'+(l.fee?'<small>РљРѕРјРёСЃСЃРёСЏ '+cash(l.fee)+'</small>':'')+'</td>'}
// РЈС‡РµР±РЅС‹Р№ СЃРїСЂР°РІРѕС‡РЅРёРє РїРѕРІС‚РѕСЂСЏРµС‚ СЃС‚СЂСѓРєС‚СѓСЂСѓ bankDetails РєРѕРЅС‚СЂР°РіРµРЅС‚Р° AMTDL.
const demoBanks = {
  'РђР»СЊС„Р°-Р‘Р°РЅРє': ['044525593', '30101810200000000593', 'ALFARUMM'],
  'Р’РўР‘': ['044525187', '30101810700000000187', 'VTBRRUMM'],
  'РЎР±РµСЂР±Р°РЅРє': ['044525225', '30101810400000000225', 'SABRRUMM']
};
const contractors = demo.map(([name, currency], index) => {
  const details = [];
  function add(bankName, cur, suffix) {
    const [bic, correspondent, swift] = demoBanks[bankName];
    const code = {RUB:'810', CNY:'156', USD:'840', EUR:'978', GEL:'981'}[cur];
    const settlementAccount = '40702' + code + '00000000' + suffix;
    details.push({bankName, settlementAccount, cur, bic, correspondent, swift});
  }
  add(index === 1 ? 'РђР»СЊС„Р°-Р‘Р°РЅРє' : 'Р’РўР‘', 'RUB', index === 1 ? '0421' : String(1784 + index));
  add('РЎР±РµСЂР±Р°РЅРє', 'RUB', String(6100 + index));
  if (currency !== 'RUB') {
    add('РђР»СЊС„Р°-Р‘Р°РЅРє', currency, String(3520 + index));
    add('Р’РўР‘', currency, String(4110 + index));
  }
  return {name, bankDetails: details};
});
function accounts(r) {
  const company = contractors.find(item => item.name === r.company);
  return company?.bankDetails.filter(bank => bank.cur === r.cur) || [];
}
function bankOf(r, number = r.bankNumber) {
  return accounts(r).find(bank => bank.settlementAccount === number);
}
function bankInfo(bank) {
  if (!bank) return '<small>РЎС‡С‘С‚ РїРѕР»СѓС‡Р°С‚РµР»СЏ РЅРµ РІС‹Р±СЂР°РЅ</small>';
  const routing = bank.cur === 'RUB'
    ? 'Р‘РРљ '+bank.bic+' В· РљРѕСЂСЂРµСЃРїРѕРЅРґРµРЅС‚СЃРєРёР№ СЃС‡С‘С‚ '+bank.correspondent
    : 'SWIFT '+bank.swift;
  return '<div class="bankInfo"><b>'+E(bank.bankName)+'</b> В· '+E(bank.cur)+
    '<br>Р Р°СЃС‡С‘С‚РЅС‹Р№ СЃС‡С‘С‚ '+E(bank.settlementAccount)+'<small>'+E(routing)+'</small></div>';
}
function bankSelect(r, name) {
  const choices = accounts(r);
  const placeholder = choices.length ? 'Р’С‹Р±РµСЂРёС‚Рµ Р±Р°РЅРє Рё СЃС‡С‘С‚' : 'РќРµС‚ СЂРµРєРІРёР·РёС‚РѕРІ РІ '+r.cur;
  if (!choices.length) return '<small class="note">РЈ РєРѕРЅС‚СЂР°РіРµРЅС‚Р° РЅРµС‚ СЃС‡С‘С‚Р° РІ '+E(r.cur)+'. Р”Р»СЏ РїРµСЂРµРґР°С‡Рё РЅСѓР¶РЅС‹ СЂРµРєРІРёР·РёС‚С‹ РёР· СЃРїСЂР°РІРѕС‡РЅРёРєР°.</small>';
  return '<label class="bankPick">Р‘Р°РЅРє РїРѕР»СѓС‡Р°С‚РµР»СЏ В· '+E(r.cur)+
    '<select data-bank="'+E(r.id)+'" name="'+name+'"><option value="">'+E(placeholder)+'</option>'+
    choices.map(b=>'<option value="'+b.settlementAccount+'" '+(r.bankNumber===b.settlementAccount?'selected':'')+'>'+
      E(b.bankName)+' В· '+b.settlementAccount+'</option>').join('')+
    '</select><span class="bankPreview">'+bankInfo(bankOf(r))+'</span></label>';
}
function setBank(r, bank) {
  if (bank && r.bankNumber !== bank.settlementAccount) {
    r.bankNumber = bank.settlementAccount;
    audit(r,'Р’С‹Р±СЂР°РЅ СЃС‡С‘С‚ РїРѕР»СѓС‡Р°С‚РµР»СЏ В· '+bank.bankName+' В· '+r.bankNumber);
  }
}
function selectBank(r) {
  modal('Р РµРєРІРёР·РёС‚С‹ В· '+r.company,
    '<p>'+E(r.id)+' В· '+E(r.invoice)+' В· '+cash(r.amount,r.cur)+'</p>'+
    bankSelect(r,'bank')+'<small>РЈС‡РµР±РЅС‹Рµ СЂРµРєРІРёР·РёС‚С‹ РєРѕРЅС‚СЂР°РіРµРЅС‚Р°. Р’С‹Р±РѕСЂ РґРµР№СЃС‚РІСѓРµС‚ РґР»СЏ СЃР»РµРґСѓСЋС‰РёС… РїР»Р°С‚РµР¶РµР№.</small>',
    accounts(r).length?'РЎРѕС…СЂР°РЅРёС‚СЊ':null,v=>{
      const bank=bankOf(r,v.bank);
      if(!bank)throw Error('Р”Р»СЏ РѕРїР»Р°С‚С‹ РЅСѓР¶РµРЅ СЃС‡С‘С‚ РєРѕРЅС‚СЂР°РіРµРЅС‚Р° РІ РІР°Р»СЋС‚Рµ РїР»Р°С‚РµР¶Р°.');
      setBank(r,bank);
    });
}
function requestDocs(r) {
  return [...(r.actFile?[r.actFile]:[]),...(r.documents||[]), ...(r.file?[r.file]:[])];
}
function sampleDoc(r,title,origin) {
  const content = [title,'РЈС‡РµР±РЅС‹Р№ РґРѕРєСѓРјРµРЅС‚',r.company,r.deal && 'РЎРґРµР»РєР° '+r.deal,
    r.internal && 'РќРѕРјРµСЂ СЃС‡С‘С‚Р° '+r.internal,'РЎС‡С‘С‚ РЅР° РѕРїР»Р°С‚Сѓ '+r.invoice+' РѕС‚ '+fmt(r.docDate),
    r.comment,'РЎСѓРјРјР° '+cash(r.amount,r.cur)].filter(Boolean).join('\n');
  return {name:title+'.txt',origin,content,data:'data:text/plain;charset=utf-8,'+encodeURIComponent(content)};
}
function enrichExamples() {
  if (db.sourceExamples) return;
  for (const r of db.requests) {
    if (!demo.some(([name],i)=>r.id===requestNumber(1264+i)&&name===r.company) && !/^LT00900[0-3]PR$/.test(r.id)) continue;
    if (r.deal) {
      r.dealId=r.deal.slice(2);
      r.sourceAccountId=r.internal;
      if(r.id==='LT001264PR'||r.id==='LT001265PR')r.status='РР· СЃРґРµР»РєРё';
    }
    const example=db.regs.flatMap(g=>g.rows).find(x=>x.rid===r.id&&/^РџРџ 8[12]-1$/.test(x.order));
    r.contract=example?.contract || (r.deal?'Р”РѕРіРѕРІРѕСЂ в„– '+r.dealId.slice(-3):'');
    const bank=accounts(r)[0];
    if(bank && r.id!=='LT001265PR')r.bankNumber=bank.settlementAccount;
    r.documents??=[];
    if(!r.file&&!r.documents.length){
      r.documents.push(sampleDoc(r,'РЎС‡С‘С‚ '+r.invoice,r.internal?'Р Р°СЃС…РѕРґРЅС‹Р№ СЃС‡С‘С‚':'Р—Р°СЏРІРєР°'));
      if(r.deal)r.documents.push(sampleDoc(r,'Р—Р°СЏРІРєР° РЅР° РїРµСЂРµРІРѕР·РєСѓ '+r.deal,'РЎРґРµР»РєР°'));
      if(r.act==='РџРѕР»СѓС‡РµРЅ')r.documents.push(sampleDoc(r,'РђРєС‚ РїРѕ СЃС‡С‘С‚Сѓ '+r.invoice,r.internal?'Р Р°СЃС…РѕРґРЅС‹Р№ СЃС‡С‘С‚':'Р—Р°СЏРІРєР°'));
    }
    if(example&&bank&&example.account===bank.bankName+' В· '+bank.settlementAccount.slice(-4)){
      example.bank=clone(bank);
      example.documentNames=requestDocs(r).map(f=>f.name);
      example.account=bank.settlementAccount;
    }
  }
  db.sourceExamples=true;
}
function dealLink(r) {
  if(!r?.deal)return 'вЂ”';
  return '<a class="sourceLink" href="#deal/'+encodeURIComponent(r.dealId||r.deal)+'" target="_blank" rel="noopener">'+E(r.deal)+' в†—</a>';
}
function docLinks(r) {
  const docs=requestDocs(r);
  return docs.length?docs.map((f,i)=>'<div class="attachment"><span>'+
    (f.content?btn(f.name,'preview',r.id+'|'+i,'link'):fileLink(f))+
    '<small>'+E(f.origin||'Р—Р°СЏРІРєР°')+'</small></span>'+(f.content?'<a download="'+E(f.name)+'" href="'+E(f.data)+'">РЎРєР°С‡Р°С‚СЊ</a>':'')+'</div>').join(''):'<small>РќРµС‚ РІР»РѕР¶РµРЅРёР№</small>';
}
function docButton(r) {
  if(!r?.id)return 'вЂ”';
  const n=requestDocs(r).length;
  return n?btn('Р”РѕРєСѓРјРµРЅС‚С‹ В· '+n,'docs',r.id,'link'):'<small>РќРµС‚ РІР»РѕР¶РµРЅРёР№</small>';
}
function showEvidence(r, index) {
  const f=requestDocs(r)[index];
  evidence.innerHTML='<div class="bar"><h2>'+E(f?.name||'Р”РѕРєСѓРјРµРЅС‚С‹ В· '+r.id)+'</h2>'+btn('Р—Р°РєСЂС‹С‚СЊ','hideEvidence')+'</div>'+
    (f?'<pre>'+E(f.content)+'</pre>'+fileLink(f):docLinks(r));
  if(!evidence.open)evidence.showModal();
}
function dealPage(){
  const id=location.hash.slice('#deal/'.length);
  const rows=db.requests.filter(r=>r.deal&&encodeURIComponent(r.dealId||r.deal)===id);
  if(!rows.length)return '<h1>РЎРґРµР»РєР° РЅРµ РЅР°Р№РґРµРЅР°</h1>';
  return '<div class="top"><h1>РЎРґРµР»РєР° '+E(rows[0].deal)+'</h1></div><section class="panel"><div class="bar"><h2>Р Р°СЃС…РѕРґРЅС‹Рµ СЃС‡РµС‚Р°</h2></div>'+
    table(['РќРѕРјРµСЂ СЃС‡С‘С‚Р°','Р“РѕС‚РѕРІРЅРѕСЃС‚СЊ СЃС‡С‘С‚Р°','РљРѕРЅС‚СЂР°РіРµРЅС‚','РЎС‡С‘С‚ РЅР° РѕРїР»Р°С‚Сѓ','РЎСѓРјРјР°','Р—Р°СЏРІРєР° РЅР° РѕРїР»Р°С‚Сѓ','Р”РѕРєСѓРјРµРЅС‚С‹'],
      rows.map(r=>'<tr><td>'+E(r.internal)+'</td><td>'+E(r.readiness)+'</td><td>'+E(r.company)+'</td><td>'+E(r.invoice)+' В· '+fmt(r.docDate)+'</td><td>'+cash(r.amount,r.cur)+'</td><td>'+btn(r.id,'detail',r.id,'link')+'</td><td>'+docButton(r)+'</td></tr>').join(''))+'</section>';
}
let showCurrencies=false;
const selections=new Map();

function invoiceTable(plan){
 const headers=['','Р—Р°СЏРІРєР°','РљРѕРЅС‚СЂР°РіРµРЅС‚','РЎРґРµР»РєР°','РЎС‡С‘С‚ РЅР° РѕРїР»Р°С‚Сѓ','Р”РѕРєСѓРјРµРЅС‚С‹','Рљ РѕРїР»Р°С‚Рµ','РћРїР»Р°С‚Р° РґРѕ',plan?'РЎС‚Р°С‚СѓСЃ РїР»Р°РЅР°':'РЎС‚Р°С‚СѓСЃ Р·Р°СЏРІРєРё','РЎС‚Р°С‚СѓСЃ РѕРїР»Р°С‚С‹',''];
 const codes=plan&&showCurrencies?currencies:[];
 headers.splice(8,0,...codes.map(c=>'Р Р°СЃС…РѕРґ, '+c));
 if(!plan)headers[6]='РЎСѓРјРјР°';
 const data=plan?lines().filter(l=>reqMatch(model(l),l)).map(l=>[model(l),l]):db.requests.filter(r=>reqMatch(r)).map(r=>[r,null]);
 const rows=data.map(([r,l])=>{
  const id=l?.id||r.id,disable=plan?!canTransfer(l):available(r)<=0&&r.status!=='РќР° СЃРѕРіР»Р°СЃРѕРІР°РЅРёРё';
  const submitted=l&&currentRow(l),bank=submitted?submitted.bank:bankOf(r);
  const bankLabel=bank?bank.bankName+' В· '+bank.settlementAccount.slice(-4):'Р’С‹Р±СЂР°С‚СЊ Р±Р°РЅРє';
  const who=l?.owner||r.owner,st=plan?state(l):r.status;
  const amount=l?.amount??r.amount;
  const more=(a,b)=>'<small><span class="caption">'+a+'</span> '+E(b||'вЂ”')+'</small>';
  const subrow=(field,val)=>'<small data-field="'+E(field)+'">'+E(val||'вЂ”')+'</small>';
  const notes=[r.comment,l?.note].filter(Boolean).join(' / ');
  const cells=[
   check(id,disable),
   (r.id?btn(r.id,'detail',r.id,'link'):'вЂ”')+(r.urgent?'<small class="urgent">РЎСЂРѕС‡РЅС‹Р№ РїР»Р°С‚С‘Р¶</small>':'')+(l?.reg?'<small>'+btn(l.reg,'reg',l.reg,'link')+'</small>':orderNotice(r)),
   '<b>'+E(r.company)+'</b>'+subrow('РћС‚РІРµС‚СЃС‚РІРµРЅРЅС‹Р№',who)+(notes?subrow('РљРѕРјРјРµРЅС‚Р°СЂРёР№',notes):''),
   dealLink(r)+subrow('РќРѕРјРµСЂ СЃС‡С‘С‚Р°',r.internal)+subrow('Р“РѕС‚РѕРІРЅРѕСЃС‚СЊ СЃС‡С‘С‚Р°',r.readiness),
   E(r.invoice||'вЂ”')+subrow('Р”Р°С‚Р° СЃС‡С‘С‚Р°',fmt(r.docDate))+(submitted?'<small>'+E(bankLabel)+'</small>':r.id?'<small>'+btn(bankLabel,'bank',r.id,'link')+'</small>':''),
   docButton(r)+more('РђРєС‚',actLabel(r)),
   '<b>'+cash(amount,r.cur)+'</b>'+(l?(r.cur!=='RUB'?'<small>'+cash(base(l))+'</small>':'')+(bankFee(l)?more('Р‘Р°РЅРєРѕРІСЃРєР°СЏ РєРѕРјРёСЃСЃРёСЏ',cash(bankFee(l))):'')+(ltRate(l)!=null?more('РЎС‚Р°РІРєР° Р›РўРўРљ',ltRate(l)+' %')+more('РљРѕРјРёСЃСЃРёСЏ Р›РўРўРљ',cash(ltCommission(l)))+more('Р”РѕР»Рі Р›РўР“Р¤',cash(ltDebt(l))):''):more('Р”РѕСЃС‚СѓРїРЅРѕ',cash(available(r),r.cur))),
   deadline(r),
   ...codes.map(c=>c==='RUB'?cash(base(l)):r.cur===c?cash(amount,c):'вЂ”'),
   tag(st,st==='Р—Р°Р±Р»РѕРєРёСЂРѕРІР°РЅРѕ'||st==='РќР° СЃРѕРіР»Р°СЃРѕРІР°РЅРёРё')+(l?subrow('РўРёРї РѕРїРµСЂР°С†РёРё',operation(l)):''),
   E(paymentState(r)),btn(l?.reg?'РћС‚РєСЂС‹С‚СЊ':'РР·РјРµРЅРёС‚СЊ',l?.reg?'reg':plan?'editLine':'edit',l?.reg||id,'link')
  ];
  const fields={'РћС‚РІРµС‚СЃС‚РІРµРЅРЅС‹Р№':who,'РЎРѕР·РґР°С‚РµР»СЊ':r.author,'РќРѕРјРµСЂ СЃС‡С‘С‚Р°':r.internal,'Р“РѕС‚РѕРІРЅРѕСЃС‚СЊ СЃС‡С‘С‚Р°':r.readiness,
   'Р”Р°С‚Р° СЃС‡С‘С‚Р°':fmt(r.docDate),'Р‘Р°РЅРє РїРѕР»СѓС‡Р°С‚РµР»СЏ':bank?.bankName,'РђРєС‚':actLabel(r),'РљРѕРјРјРµРЅС‚Р°СЂРёР№':notes,'РЎСЂРѕС‡РЅРѕСЃС‚СЊ':urgencyOf(r),
   'Р’Р°Р»СЋС‚Р°':r.cur,'РџСЂРѕСЃСЂРѕС‡РєР°':deadline(r).includes('РџСЂРѕСЃСЂРѕС‡РµРЅРѕ')?'Р”Р°':'РќРµС‚','РљРѕРЅС‚СЂР°РіРµРЅС‚':r.company,'РЎРґРµР»РєР°':r.deal,
   'Р—Р°СЏРІРєР°':r.id,'РЎС‡С‘С‚ РЅР° РѕРїР»Р°С‚Сѓ':r.invoice,'РЎС‚Р°С‚СѓСЃ Р·Р°СЏРІРєРё':r.status,'РћРїР»Р°С‚Р° РґРѕ':fmt(r.due),'Р”РѕРєСѓРјРµРЅС‚С‹':requestDocs(r).map(f=>f.name).join(' '),
   ...(l?{'РўРёРї РѕРїРµСЂР°С†РёРё':operation(l),'РЎС‚Р°С‚СѓСЃ РїР»Р°РЅР°':st,'Р РµРµСЃС‚СЂ':l.reg,'Рљ РѕРїР»Р°С‚Рµ':amount,'Р‘Р°РЅРєРѕРІСЃРєР°СЏ РєРѕРјРёСЃСЃРёСЏ':bankFee(l),'РЎС‚Р°РІРєР° Р›РўРўРљ':ltRate(l),'РљРѕРјРёСЃСЃРёСЏ Р›РўРўРљ':ltCommission(l),'Р”РѕР»Рі Р›РўР“Р¤':ltDebt(l)}:{'РЎСѓРјРјР°':amount,'Р”РѕСЃС‚СѓРїРЅРѕ':available(r)})};
  return '<tr data-fields="'+E(JSON.stringify(fields))+'">'+cells.map(v=>'<td>'+v+'</td>').join('')+'</tr>';
 }).join('');
 const extra=['РћС‚РІРµС‚СЃС‚РІРµРЅРЅС‹Р№','РЎРѕР·РґР°С‚РµР»СЊ','РќРѕРјРµСЂ СЃС‡С‘С‚Р°','Р“РѕС‚РѕРІРЅРѕСЃС‚СЊ СЃС‡С‘С‚Р°','Р”Р°С‚Р° СЃС‡С‘С‚Р°','Р‘Р°РЅРє РїРѕР»СѓС‡Р°С‚РµР»СЏ','РђРєС‚','РљРѕРјРјРµРЅС‚Р°СЂРёР№','РЎСЂРѕС‡РЅРѕСЃС‚СЊ','Р’Р°Р»СЋС‚Р°','РџСЂРѕСЃСЂРѕС‡РєР°',...(plan?['РўРёРї РѕРїРµСЂР°С†РёРё','РЎС‚Р°С‚СѓСЃ Р·Р°СЏРІРєРё','Р РµРµСЃС‚СЂ','Р‘Р°РЅРєРѕРІСЃРєР°СЏ РєРѕРјРёСЃСЃРёСЏ','РЎС‚Р°РІРєР° Р›РўРўРљ','РљРѕРјРёСЃСЃРёСЏ Р›РўРўРљ','Р”РѕР»Рі Р›РўР“Р¤']:['Р”РѕСЃС‚СѓРїРЅРѕ'])];
 return table(headers,rows,extra);
}
function planTable(){return invoiceTable(true)}
function incoming(){return invoiceTable(false)}
const icon='<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M1 3h14M4 8h8M6 13h4"/></svg>';
function filterBtn(label){
 return '<button type="button" class="filterBtn" data-filter="'+E(label)+'" aria-label="Р¤РёР»СЊС‚СЂ В· '+E(label)+'">'+E(label)+' '+icon+'</button>';
}
function table(h,rows,extra=[]){
 const box=document.createElement('div');
 box.innerHTML='<div class="scroll gridArea '+(h.length>11?'wide':'')+'"><div class="columnBar"><button type="button" class="link allCols">'+icon+' Р¤РёР»СЊС‚СЂС‹</button><span class="chips"></span><small class="count"></small><button type="button" class="link clearAll">РЎР±СЂРѕСЃРёС‚СЊ РІСЃРµ</button></div><table><thead><tr>'+h.map(x=>'<th>'+(x?filterBtn(x):'')+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table><div class="empty" hidden>РќРµС‚ СЃС‚СЂРѕРє РїРѕ РІС‹Р±СЂР°РЅРЅС‹Рј СѓСЃР»РѕРІРёСЏРј</div></div>';
 const area=box.firstChild;
 if(h.includes('РџСЂРµРґСѓРїСЂРµР¶РґРµРЅРёРµ')){
  const widths=[7,8,12,9,10,10,11,10,17,6];
  area.querySelectorAll('th').forEach((el,i)=>el.style.width=widths[i]+'%');
 }
 area.dataset.extra=JSON.stringify(extra);
 for(const row of area.querySelectorAll('tbody tr')){
  const data=JSON.parse(row.dataset.fields||'{}');
  [...row.cells].forEach((cell,i)=>{
   const key=h[i];
   if(!key){cell.classList.add('ctl');return}
   cell.dataset.label=key;
   if(!(key in data))data[key]=cell.textContent.trim();
  });
  row.dataset.fields=JSON.stringify(data);
 }
 return box.innerHTML;
}
function mountTables(root){
 root.querySelectorAll('.gridArea').forEach((area,i)=>{
  const scope=root===view?route():null;
  const f=scope?(selections.get(scope)||new Map()):new Map();
  if(scope)selections.set(scope,f);
  const entries=[...area.querySelectorAll('tbody tr')].map(tr=>[tr,JSON.parse(tr.dataset.fields)]);
  const keys=[...area.querySelectorAll('th [data-filter]')].map(el=>el.dataset.filter).concat(JSON.parse(area.dataset.extra));
  const norm=t=>String(t??'').toLowerCase().replaceAll('С‘','Рµ').trim();
  const val=(obj,name)=>String(obj[name]??'').trim()||'вЂ”';
  const kind=name=>/^Р”Р°С‚Р°|^РћРїР»Р°С‚Р° РґРѕ$/.test(name)?'date':/^(РЎСѓРјРјР°|Рљ РѕРїР»Р°С‚Рµ|Р”РѕСЃС‚СѓРїРЅРѕ|РћРїР»Р°С‡РµРЅРѕ|Р Р°СЃС…РѕРґ,|Р‘Р°РЅРєРѕРІСЃРєР°СЏ РєРѕРјРёСЃСЃРёСЏ|РЎС‚Р°РІРєР° Р›РўРўРљ|РљРѕРјРёСЃСЃРёСЏ Р›РўРўРљ|Р”РѕР»Рі Р›РўР“Р¤)/.test(name)?'number':/^(РЎС‚Р°С‚СѓСЃ|Р“РѕС‚РѕРІРЅРѕСЃС‚СЊ|Р’Р°Р»СЋС‚Р°|РЎСЂРѕС‡РЅРѕСЃС‚СЊ|РђРєС‚$|РћС‚РІРµС‚СЃС‚РІРµРЅРЅС‹Р№|РЎРѕР·РґР°С‚РµР»СЊ|РўРёРї РѕРїРµСЂР°С†РёРё|Р‘Р°РЅРє РїРѕР»СѓС‡Р°С‚РµР»СЏ|РћС‚РјРµС‚РєР° Р±Р°РЅРєР°|РџСЂРѕСЃСЂРѕС‡РєР°|РљРѕРЅС‚СЂР°РіРµРЅС‚)/.test(name)?'list':'text';
  function match(obj,name,test){
   const value=val(obj,name);
   if(test.values)return test.values.includes(value);
   if(test.text)return norm(value).includes(norm(test.text));
   const num=kind(name)==='date'?value.slice(0,10).split('.').reverse().join('-'):parseFloat(value.replace(/\s/g,'').replace(',','.'));
   return value!=='вЂ”'&&(!test.min||num>=test.min)&&(!test.max||num<=test.max);
  }
  function apply(clear=false){
   let n=0;
   for(const [tr,obj] of entries){
    tr.hidden=![...f].every(([key,t])=>match(obj,key,t));
    if(!tr.hidden)n++;
    const chk=tr.querySelector('[data-select]');
    if(clear&&chk)chk.checked=false;
   }
   if(clear&&scope&&sel.size){sel.clear();render();return}
   area.querySelector('.empty').hidden=!!n;
   area.querySelector('.count').textContent='РЎС‚СЂРѕРєРё В· '+n+' РёР· '+entries.length;
   area.querySelector('.chips').innerHTML=[...f].map(([k,t])=>'<button type="button" data-clear="'+E(k)+'">'+E(k)+' В· '+E(t.text||t.values?.join(', ')||[t.min||'вЂ¦',t.max||'вЂ¦'].join(' вЂ“ '))+' Г—</button>').join('');
   for(const b of area.querySelectorAll('th button'))b.classList.toggle('activeFilter',f.has(b.dataset.filter));
   area.querySelector('.clearAll').hidden=!f.size&&!(scope&&(q||who||currency||status||due||urgent||onlyOpen));
  }
  function open(name){
   const pop=document.createElement('dialog');
   pop.className='filterBox';
   document.body.append(pop);
   pop.onclose=()=>pop.remove();
   pop.innerHTML='<form><div class="bar"><h2>Р¤РёР»СЊС‚СЂС‹</h2><button type="button" class="cancel">Р—Р°РєСЂС‹С‚СЊ</button></div><label>РЎС‚РѕР»Р±РµС†<select name="column">'+opts(keys,name||keys[0])+'</select></label><div class="values"></div><footer><button type="button" class="reset">РЎР±СЂРѕСЃРёС‚СЊ</button><button class="primary">РџСЂРёРјРµРЅРёС‚СЊ</button></footer></form>';
   const form=pop.querySelector('form'),column=form.elements.column;
   function show(){
    const k=column.value,t=f.get(k)||{},type=kind(k);
    const list=[...new Set(entries.map(([,o])=>val(o,k)).concat(t.values||[]))].sort((a,b)=>a.localeCompare(b,'ru'));
    form.querySelector('.values').innerHTML=type==='list'?list.map(v=>'<label class="choice"><input type="checkbox" name="values" value="'+E(v)+'" '+(t.values?.includes(v)?'checked':'')+'> '+E(v)+'</label>').join(''):type==='text'?field('РЎРѕРґРµСЂР¶РёС‚','text',t.text||'','search'):'<div class="fields">'+field('РћС‚','min',t.min||'',type,'step="any"')+field('Р”Рѕ','max',t.max||'',type,'step="any"')+'</div>';
   }
   column.onchange=show;show();
   form.querySelector('.cancel').onclick=()=>pop.close();
   form.querySelector('.reset').onclick=()=>{f.delete(column.value);pop.close();apply(true)};
   form.onsubmit=event=>{
    event.preventDefault();
    const data=new FormData(form),values=data.getAll('values'),text=data.get('text')?.trim(),min=data.get('min'),max=data.get('max');
    if(min&&max&&(kind(column.value)==='number'?+min>+max:min>max)){form.elements.min.setCustomValidity('РќР°С‡Р°Р»Рѕ РґРёР°РїР°Р·РѕРЅР° Р±РѕР»СЊС€Рµ РєРѕРЅС†Р°');form.reportValidity();return}
    const t=values.length?{values}:text?{text}:min||max?{min,max}:null;
    if(t)f.set(column.value,t);else f.delete(column.value);
    pop.close();apply(true);
   };
   form.oninput=()=>form.elements.min?.setCustomValidity('');
   pop.showModal();
  }
  area.addEventListener('click',ev=>{
   const b=ev.target.closest('button');
   if(!b)return;
   if(b.dataset.filter||b.matches('.allCols'))open(b.dataset.filter);
   if(b.dataset.clear){f.delete(b.dataset.clear);apply(true)}
   if(b.matches('.clearAll')){
    f.clear();
    if(scope){q=who=currency=status=due=urgent='';onlyOpen=false;sel.clear();render()}else apply();
   }
  });
  apply();
 });
}
function totals(rows){return currencies.map(c=>{const n=total(rows.filter(x=>x.cur===c),x=>x.amount);return n?cash(n,c):''}).filter(Boolean).join(' В· ')}
function render(){
 draw();mountTables(view);
 if(route().startsWith('request/')){
  const r=by(decodeURIComponent(route().slice(8)));
  if(r){detail(r);const f=actFile(r);if(f)showEvidence(r,requestDocs(r).indexOf(f))}
 }
}
function draw(){
 const p=route()==='plan',regs=route()==='registers';
 nav.innerHTML='<a href="#requests" class="'+(!regs?'active':'')+'">Р—Р°СЏРІРєРё РЅР° РѕРїР»Р°С‚Сѓ</a><a href="#registers" class="'+(regs?'active':'')+'">Р РµРµСЃС‚СЂС‹ РЅР° РѕРїР»Р°С‚Сѓ</a>';
 if(route().startsWith('deal/')){view.innerHTML=dealPage();return}
 view.innerHTML='<div class="top"><h1>'+(regs?'Р РµРµСЃС‚СЂС‹ РЅР° РѕРїР»Р°С‚Сѓ':'Р—Р°СЏРІРєРё РЅР° РѕРїР»Р°С‚Сѓ')+'</h1><div class="actions">'+(regs?btn('Р РµРµСЃС‚СЂ СЃС‡РµС‚РѕРІ','plan'):p?btn('РЎРєР°С‡Р°С‚СЊ СЂРµРµСЃС‚СЂ СЃС‡РµС‚РѕРІ','export')+btn('РџР°СЂР°РјРµС‚СЂС‹ РґРЅСЏ','balance'):btn('РЎРѕР·РґР°С‚СЊ Р·Р°СЏРІРєСѓ','create','','primary'))+'</div></div>'+(regs?'<section class="panel">'+registers()+'</section>':'<div class="bar"><div class="switch">'+btn('Р’С…РѕРґСЏС‰РёРµ','requests','',p?'':'on')+btn('Р РµРµСЃС‚СЂ СЃС‡РµС‚РѕРІ','plan','',p?'on':'')+'</div>'+(p?'<label>Р”Р°С‚Р° РїР»Р°РЅР° <input id="day" type="date" value="'+date+'"></label>':'')+'</div>'+(p?metrics():'')+'<section class="panel"><div class="bar"><h2>'+(p?'РЎС‡РµС‚Р° РЅР° '+fmt(date):'Р’С…РѕРґСЏС‰РёРµ Р·Р°СЏРІРєРё')+'</h2><div class="actions">'+(p?btn(showCurrencies?'РЎРІРµСЂРЅСѓС‚СЊ РІР°Р»СЋС‚С‹':'Р’Р°Р»СЋС‚РЅС‹Рµ РєРѕР»РѕРЅРєРё','columns')+btn('Р”РѕР±Р°РІРёС‚СЊ СЂР°СЃС…РѕРґ','extra')+btn('РџРѕРґРіРѕС‚РѕРІРёС‚СЊ СЂРµРµСЃС‚СЂ'+(sel.size?' ('+sel.size+')':''),'prepare','','primary'):btn('РЎРѕРіР»Р°СЃРѕРІР°С‚СЊ РІС‹Р±СЂР°РЅРЅС‹Рµ','approve')+btn('Р”РѕР±Р°РІРёС‚СЊ РІ РїР»Р°РЅ','add','','primary'))+'</div></div>'+(p?appendExample():'')+filterBar(p)+(p?planTable():incoming())+'</section>');
}
const num=(t,k,n,max)=>field(t,k,n,'number','required min="0.01" step="0.01" '+(max!==undefined?'max="'+max+'"':''));
const zero=(t,k,n)=>field(t,k,n,'number','required min="0" step="0.01"');
function editRequest(r){
 const fresh=!r;r=r||{author:'Рђ. РљРѕС‚РѕРІР°',createdAt:new Date().toLocaleDateString('sv-SE'),plannedPayment:false,id:requestNumber(Math.max(1263,...db.requests.filter(x=>/^LT\d+PR$/.test(x.id)).map(x=>+x.id.slice(2,-2)))+1),source:'Р СѓС‡РЅР°СЏ',owner:'Рђ. РљРѕС‚РѕРІР°',cur:'RUB',amount:1,rate:1,status:'РќР° СЃРѕРіР»Р°СЃРѕРІР°РЅРёРё',docDate:date,due:date,history:[],act:'РћР¶РёРґР°РµС‚СЃСЏ'};
 const can=fresh||(r.source==='Р СѓС‡РЅР°СЏ'&&r.status!=='Р—Р°С„РёРєСЃРёСЂРѕРІР°РЅРѕ'&&!spent(r.id));
 modal(fresh?'РЎРѕР·РґР°С‚СЊ Р·Р°СЏРІРєСѓ':'Р РµРґР°РєС‚РёСЂРѕРІР°С‚СЊ В· '+r.id,'<h3>Р”Р°РЅРЅС‹Рµ Р·Р°СЏРІРєРё</h3><fieldset class="fields" '+(can?'':'disabled')+'>'+field('РљРѕРЅС‚СЂР°РіРµРЅС‚','company',r.company,'text','required list="companies"')+'<datalist id="companies">'+opts(contractors.map(c=>c.name))+'</datalist>'+field('РЎС‡С‘С‚ РЅР° РѕРїР»Р°С‚Сѓ','invoice',r.invoice)+field('Р”РѕРіРѕРІРѕСЂ','contract',r.contract)+field('Р”Р°С‚Р° СЃС‡С‘С‚Р°','docDate',r.docDate,'date')+field('РћРїР»Р°С‚Р° РґРѕ','due',r.due,'date','required')+num('РЎСѓРјРјР°','amount',r.amount)+pick('Р’Р°Р»СЋС‚Р°','cur',currencies,r.cur)+field('РљРѕРјРјРµРЅС‚Р°СЂРёР№','comment',r.comment)+field('Р”РѕРєСѓРјРµРЅС‚С‹ Р·Р°СЏРІРєРё','attachment','','file','multiple')+'</fieldset>'+(!fresh?docLinks(r):'')+'<div id="requestBank"></div><h3>РћР±СЂР°Р±РѕС‚РєР° С„РёРЅР°РЅСЃРёСЃС‚РѕРј</h3><div class="fields">'+field('РћС‚РІРµС‚СЃС‚РІРµРЅРЅС‹Р№','owner',r.owner,'text','required')+field('Р¤Р°Р№Р» Р°РєС‚Р°','actFile','','file')+ '<label>РђРєС‚ В· '+actLabel(r)+(actFile(r)?'<span><input type="checkbox" name="removeAct"> РЈР±СЂР°С‚СЊ Р°РєС‚</span>':'')+'</label>'+pick('РЎС‚Р°С‚СѓСЃ Р·Р°СЏРІРєРё','status',fresh?['РќР° СЃРѕРіР»Р°СЃРѕРІР°РЅРёРё']:r.source==='РР· СЃРґРµР»РєРё'||spent(r.id)>0&&r.status==='Р—Р°С„РёРєСЃРёСЂРѕРІР°РЅРѕ'?[r.status]:requestStates.filter(s=>s!=='РР· СЃРґРµР»РєРё'),r.status)+field('РџСЂРёС‡РёРЅР°','note',r.note)+pick('РЎСЂРѕС‡РЅРѕСЃС‚СЊ','urgent',urgencyLabels,urgencyOf(r))+'</div>','РЎРѕС…СЂР°РЅРёС‚СЊ',async (v,data)=>{
 if(['РќР° РґРѕСЂР°Р±РѕС‚РєРµ','РћС‚РєР»РѕРЅРµРЅР°'].includes(v.status)&&!v.note.trim())throw Error('РЈРєР°Р¶РёС‚Рµ РїСЂРёС‡РёРЅСѓ СЂРµС€РµРЅРёСЏ.');
 const before=clone(r);
 if(v.removeAct||v.actFile?.size){
  r.documents=r.documents?.filter(d=>d!==actFile(r));
  r.actFile=v.actFile?.size?{...await fileData(v.actFile),origin:'РђРєС‚'}:null;
  r.act=actLabel(r);
 }
 if(can){
  if(spent(r.id)>0&&(+v.amount!==r.amount||r.cur!==v.cur||r.invoice!==v.invoice||r.docDate!==v.docDate||r.company!==v.company.trim()))throw Error('РЎРЅР°С‡Р°Р»Р° РёСЃРєР»СЋС‡РёС‚Рµ СЃС‡С‘С‚ РёР· РїР»Р°РЅР° РґРѕ РїРµСЂРµРґР°С‡Рё.');
  const files=await Promise.all(data.getAll('attachment').filter(f=>f.size).map(fileData));
  if(r.company!==v.company.trim()||r.cur!==v.cur)delete r.bankNumber;
  Object.assign(r,{company:v.company.trim(),contract:v.contract.trim(),invoice:v.invoice,docDate:v.docDate,due:v.due,amount:+v.amount,cur:v.cur,comment:v.comment,documents:[...(r.documents||[]),...files]});
 }
 setBank(r,bankOf(r,v.requestBank));
 Object.assign(r,{owner:v.owner,status:v.status,note:v.note,urgencyLabel:v.urgent,urgent:v.urgent===urgencyLabels[3]});if(fresh)db.requests.unshift(r);audit(r,fresh?'Р—Р°СЏРІРєР° РїРµСЂРµРґР°РЅР° С„РёРЅР°РЅСЃРёСЃС‚Сѓ':changes(before,r));notify('Р—Р°СЏРІРєР° СЃРѕС…СЂР°РЅРµРЅР°')});
 const form=dialog.querySelector('form');
 function updateOptions(){
  const company=form.elements.company.value.trim();
  const cur=form.elements.cur.value;
  form.querySelector('#requestBank').innerHTML=company?bankSelect({...r,company,cur},'requestBank'):'';
 }
 form.elements.company.oninput=updateOptions;
 form.elements.cur.onchange=updateOptions;
 updateOptions();
}
function changes(a,b){const names={owner:'РћС‚РІРµС‚СЃС‚РІРµРЅРЅС‹Р№',amount:'РЎСѓРјРјР°',rate:'РљСѓСЂСЃ',operation:'РўРёРї РѕРїРµСЂР°С†РёРё',note:'РљРѕРјРјРµРЅС‚Р°СЂРёР№ С„РёРЅР°РЅСЃРёСЃС‚Р°',date:'Р”Р°С‚Р° РїР»Р°РЅР°',act:'РђРєС‚',status:'РЎС‚Р°С‚СѓСЃ Р·Р°СЏРІРєРё',invoice:'РЎС‡С‘С‚ РЅР° РѕРїР»Р°С‚Сѓ',company:'РљРѕРЅС‚СЂР°РіРµРЅС‚',due:'РћРїР»Р°С‚Р° РґРѕ',comment:'РљРѕРјРјРµРЅС‚Р°СЂРёР№',cur:'Р’Р°Р»СЋС‚Р°',docDate:'Р”Р°С‚Р° СЃС‡С‘С‚Р°',fee:'Р‘Р°РЅРєРѕРІСЃРєР°СЏ РєРѕРјРёСЃСЃРёСЏ',ltRate:'РЎС‚Р°РІРєР° Р›РўРўРљ',urgent:'РЎСЂРѕС‡РЅРѕСЃС‚СЊ'};return Object.keys(names).filter(k=>String(a[k]??'')!==String(b[k]??'')).map(k=>names[k]+' В· '+(a[k]||'вЂ”')+' в†’ '+(b[k]||'вЂ”')).join(', ')||'Р”Р°РЅРЅС‹Рµ СЃРѕС…СЂР°РЅРµРЅС‹'}
function fileData(file){if(file.size>500000)throw Error('Р’ РјРѕРєР°РїРµ РїРѕРґРґРµСЂР¶РёРІР°СЋС‚СЃСЏ С„Р°Р№Р»С‹ РґРѕ 500 РљР‘.');return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve({name:file.name,data:reader.result});reader.onerror=()=>reject(Error('РќРµ СѓРґР°Р»РѕСЃСЊ РѕС‚РєСЂС‹С‚СЊ С„Р°Р№Р»'));reader.readAsDataURL(file)})}
function deadline(r){
 const late=r.overdue??(r.due&&r.due<DAY&&['Р—Р°С„РёРєСЃРёСЂРѕРІР°РЅРѕ','РР· СЃРґРµР»РєРё'].includes(r.status)&&paid(r.id)<r.amount);
 return fmt(r.due)+(late?' В· РџСЂРѕСЃСЂРѕС‡РµРЅРѕ':'');
}
function paymentState(r){
 if(!r?.id)return 'вЂ”';
 if(!['Р—Р°С„РёРєСЃРёСЂРѕРІР°РЅРѕ','РР· СЃРґРµР»РєРё'].includes(r.status))return 'РџРѕСЃР»Рµ РѕРґРѕР±СЂРµРЅРёСЏ';
 const n=paid(r.id);
 if(n>=r.amount)return 'РћРїР»Р°С‡РµРЅРѕ';
 if(n>0)return 'Р§Р°СЃС‚РёС‡РЅРѕ РѕРїР»Р°С‡РµРЅРѕ';
 const planned=r.source==='Р СѓС‡РЅР°СЏ'&&flat().some(x=>x.rid===r.id&&x.payments?.some(p=>!p.date&&p.amount>0));
 return planned?'Р—Р°РїР»Р°РЅРёСЂРѕРІР°РЅ':'РќРµ РѕРїР»Р°С‡РµРЅРѕ';
}
function sourceDetails(r){
 const fields=[
  ['РЎСЂРѕС‡РЅРѕСЃС‚СЊ',urgencyOf(r)],['РЎРѕР·РґР°С‚РµР»СЊ',r.author],['РћС‚РІРµС‚СЃС‚РІРµРЅРЅС‹Р№',r.owner],['РЎРѕР·РґР°РЅ',fmt(r.createdAt)],
  ['РћРїР»Р°С‚Р° РґРѕ',deadline(r)],['РљСѓСЂСЃ',r.rate],['Р’Р°Р»СЋС‚Р° Р·Р°СЏРІРєРё',r.cur],
  ['РџР»Р°РЅРѕРІС‹Р№ РїР»Р°С‚С‘Р¶',r.plannedPayment==null?'вЂ”':r.plannedPayment?'Р”Р°':'РќРµС‚'],
  ['РђРєС‚',actLabel(r)],['Р“РѕС‚РѕРІРЅРѕСЃС‚СЊ СЃС‡С‘С‚Р°',r.readiness],['РЎС‚Р°С‚СѓСЃ Р·Р°СЏРІРєРё',r.status],['РЎС‚Р°С‚СѓСЃ РѕРїР»Р°С‚С‹',paymentState(r)],
  ['Р’РёРґ РїР»Р°С‚РµР¶Р°',r.kind],['РўРёРї РїР»Р°С‚РµР¶Р°',r.paymentType],['РљРѕРґ РїР»Р°С‚РµР¶Р°',r.paymentCode]
 ];

 return '<h3>Р РµРєРІРёР·РёС‚С‹ Р·Р°СЏРІРєРё</h3><dl class="facts">'+fields.map(([k,v])=>'<div><dt>'+E(k)+'</dt><dd>'+E(v??'вЂ”' )+'</dd></div>').join('').replaceAll('<dd></dd>','<dd>вЂ”</dd>')+'</dl><h3>Р”РѕРєСѓРјРµРЅС‚С‹</h3>'+docLinks(r);
}
function detail(r){
 const allocations=db.regs.filter(g=>g.rows.some(x=>x.rid===r.id));const onPlan=db.lines.filter(x=>x.rid===r.id&&!x.reg);
 modal(r.id+' В· '+r.company,'<p>'+E(r.source)+' В· '+dealLink(r)+' В· '+E(r.contract||'Р‘РµР· РґРѕРіРѕРІРѕСЂР°')+'</p><p>РќРѕРјРµСЂ СЃС‡С‘С‚Р° '+E(r.internal||'вЂ”')+' В· РЎС‡С‘С‚ РЅР° РѕРїР»Р°С‚Сѓ '+E(r.invoice||'вЂ”')+' В· '+fmt(r.docDate)+'</p><p>РЎСѓРјРјР° <b>'+cash(r.amount,r.cur)+'</b> В· РћРїР»Р°С‡РµРЅРѕ <b>'+cash(paid(r.id),r.cur)+'</b> В· РћСЃС‚Р°С‚РѕРє <b>'+cash(r.amount-paid(r.id),r.cur)+'</b></p><p>'+E(r.comment)+' '+E(r.note||'')+'</p>'+paymentSummary(r)+'<div class="bankBlock"><div class="bar"><b>Р‘Р°РЅРє РїРѕР»СѓС‡Р°С‚РµР»СЏ</b>'+btn('Р’С‹Р±СЂР°С‚СЊ Р±Р°РЅРє','bank',r.id,'link')+'</div>'+bankInfo(bankOf(r))+'</div>'+sourceDetails(r)+'<div class="actions">'+btn('Р РµРґР°РєС‚РёСЂРѕРІР°С‚СЊ Р·Р°СЏРІРєСѓ','edit',r.id)+(available(r)>0?btn('Р”РѕР±Р°РІРёС‚СЊ РІ РїР»Р°РЅ','addOne',r.id):'')+'</div><h3>РџР»Р°РЅ Рё СЂРµРµСЃС‚СЂС‹</h3>'+onPlan.map(l=>'<p>'+fmt(l.date)+' В· '+cash(l.amount,r.cur)+' В· '+btn('Р РµРґР°РєС‚РёСЂРѕРІР°С‚СЊ СЃС‚СЂРѕРєСѓ','editLine',l.id,'link')+'</p>').join('')+allocations.map(g=>'<p>'+btn(g.id,'reg',g.id,'link')+' В· '+fmt(g.date)+' В· '+g.rows.filter(x=>x.rid===r.id).map(x=>E(orderName(g,x))+' В· '+cash(x.amount,x.cur)).join(', ')+'</p>'+paymentList(g.rows.filter(x=>x.rid===r.id))).join('')+(!onPlan.length&&!allocations.length?'<p>РџРѕРєР° РЅРµС‚ СЃС‚СЂРѕРє РїР»Р°РЅР°</p>':'')+'<h3>РСЃС‚РѕСЂРёСЏ Р·Р°СЏРІРєРё</h3><div class="history">'+(r.history.map(h=>'<p>'+E(h)+'</p>').join('')||'Р—Р°СЏРІРєР° СЃРѕР·РґР°РЅР°')+'</div>');
}
function fileLink(f){return f?'<a download="'+E(f.name)+'" href="'+E(f.data)+'">'+E(f.name)+'</a>':''}
function paymentList(rows){return rows.flatMap(x=>(x.payments||[]).map(p=>'<p>РћРїР»Р°С‚Р° РёР· 1РЎ в„– '+E(p.no)+' В· '+fmt(p.date)+' В· '+cash(p.amount,x.cur)+' '+fileLink(p.file)+'</p>')).join('')}
function editLine(l,r){
 const fresh=!l,extra=!r&&!l?.rid;r=r||model(l||{title:'',amount:0});const max=extra?undefined:debt(r);
 if(!extra&&blockReason(r))return notify(blockReason(r));
 l=l||{id:uid(),rid:r.id,date,amount:max||1,rate:r.rate||1,owner:r.owner,operation:extra?'Р РµР·РµСЂРІ':'РћРїР»Р°С‚Р°',act:r.act||'РќРµ С‚СЂРµР±СѓРµС‚СЃСЏ',actDate:r.actDate||'',note:'',fee:0};
 if(l.reg)return openReg(reg(l.reg));
 modal(fresh?(extra?'Р”РѕР±Р°РІРёС‚СЊ СЂР°СЃС…РѕРґ':'Р”РѕР±Р°РІРёС‚СЊ РІ РїР»Р°РЅ В· '+r.id):'РЎС‚СЂРѕРєР° РїР»Р°РЅР° В· '+r.company,'<h3>'+E(r.company||'РћРїРµСЂР°С†РёСЏ Р±РµР· Р·Р°СЏРІРєРё')+'</h3><div class="fields">'+(extra?field('РќР°РёРјРµРЅРѕРІР°РЅРёРµ РѕРїРµСЂР°С†РёРё','title',l.title,'text','required'):'')+field('Р”Р°С‚Р° РїР»Р°РЅР°','date',l.date,'date','required')+pick('РўРёРї РѕРїРµСЂР°С†РёРё','operation',extra?operations:['РћРїР»Р°С‚Р°','Р›РўРўРљ'],operation(l))+(extra?num('РЎСѓРјРјР° СЂР°СЃС…РѕРґР°, RUB','amount',l.amount):'<label>Р’РµСЃСЊ РЅРµРѕРїР»Р°С‡РµРЅРЅС‹Р№ РѕСЃС‚Р°С‚РѕРє<input readonly value="'+cash(max,r.cur)+'"></label>')+field('РљСѓСЂСЃ Р·Р° РЅРѕРјРёРЅР°Р»','rate',l.rate,'number','required min="0.00000001" step="any"')+field('РќРѕРјРёРЅР°Р»','nominal',l.nominal||1,'number','required min="1" step="1"')+field('Р”Р°С‚Р° РєСѓСЂСЃР°','rateDate',l.rateDate||r.rateDate||r.docDate||l.date,'date','required')+zero('Р‘Р°РЅРєРѕРІСЃРєР°СЏ РєРѕРјРёСЃСЃРёСЏ, RUB','fee',l.fee)+field('РћС‚РІРµС‚СЃС‚РІРµРЅРЅС‹Р№','owner',l.owner,'text','required')+zero('РЎС‚Р°РІРєР° Р›РўРўРљ, %','ltRate',l.ltRate??0.5)+field('РљРѕРјРјРµРЅС‚Р°СЂРёР№ С„РёРЅР°РЅСЃРёСЃС‚Р°','note',l.note)+'</div>'+(!fresh?'<p>'+btn('РСЃРєР»СЋС‡РёС‚СЊ РёР· РїР»Р°РЅР°','remove',l.id)+' '+(l.rid?btn('РћС‚РєСЂС‹С‚СЊ Р·Р°СЏРІРєСѓ','detail',l.rid):'')+'</p>':''),'РЎРѕС…СЂР°РЅРёС‚СЊ',v=>{
 if(r.cur==='RUB'&&(+v.rate!==1||+v.nominal!==1))throw Error('Р”Р»СЏ RUB РєСѓСЂСЃ Рё РЅРѕРјРёРЅР°Р» СЂР°РІРЅС‹ 1.');
 const before=clone(l);Object.assign(l,v,{amount:extra?+v.amount:max,rate:+v.rate,nominal:+v.nominal,fee:+v.fee});if(fresh)db.lines.push(l);audit(by(l.rid),fresh?'Р’РєР»СЋС‡РµРЅР° РІ РїР»Р°РЅ РЅР° '+fmt(l.date):changes(before,l));date=l.date;sel.clear();go('plan');notify('РџР»Р°РЅ СЃРѕС…СЂР°РЅС‘РЅ')});
}
function add(ids){
 const rs=ids.map(by).filter(Boolean);if(!rs.length)return notify('Р’С‹Р±РµСЂРёС‚Рµ Р·Р°СЏРІРєРё РґР»СЏ РїР»Р°РЅР°');
 try{verifyInvoices(rs)}catch(err){return notify(err.message)}
 const blocked=rs.find(r=>blockReason(r));
 if(blocked)return notify(blockReason(blocked));
 if(rs.some(r=>available(r)<=0))return notify('РЈ РѕРґРЅРѕР№ РёР· Р·Р°СЏРІРѕРє РЅРµС‚ РґРѕСЃС‚СѓРїРЅРѕРіРѕ РѕСЃС‚Р°С‚РєР°');
 if(rs.length===1)return editLine(null,rs[0]);
 modal('Р”РѕР±Р°РІРёС‚СЊ Р·Р°СЏРІРєРё РІ РїР»Р°РЅ','<p>'+rs.map(r=>E(r.id)+' В· '+cash(available(r),r.cur)).join('<br>')+'</p>'+field('Р”Р°С‚Р° РїР»Р°РЅР°','date',date,'date','required'),'Р”РѕР±Р°РІРёС‚СЊ',v=>{date=v.date;for(const r of rs){db.lines.push({id:uid(),rid:r.id,date,amount:available(r),rate:r.rate,owner:r.owner,act:r.act,actDate:r.actDate,note:r.note||'',fee:0});audit(r,'Р’РєР»СЋС‡РµРЅР° РІ РїР»Р°РЅ РЅР° '+fmt(date))}sel.clear();go('plan')});
}
function preparedRow({r,l,bank,amount},payer){
 return {...clone(l),rateDate:l.rateDate||r.rateDate||r.docDate||l.date,nominal:l.nominal||1,lid:l.id,planAmount:l.amount,amount,bank:bank&&clone(bank),account:bank?.settlementAccount,payer,
  contract:r.contract,company:r.company,cur:r.cur,invoice:r.invoice,internal:r.internal,deal:r.deal,dealId:r.dealId,
  docDate:r.docDate,due:r.due,comment:r.comment,urgencyLabel:l.rid?urgencyOf(r):'',
  actName:actFile(r)?.name||'',documentNames:requestDocs(r).map(f=>f.name),paid:0,payments:[]};
}
function reserveRow(item,g,name,id){
 const {l,r,bank,amount,row}=item;
 l.planAmount=l.amount;
 l.amount=amount;
 l.reg=g.id;
 setBank(r,bank);
 Object.assign(row,{reg:g.id,order:name,exportId:id});
 g.rows.push(row);
 audit(by(l.rid),'РџРµСЂРµРґР°РЅР° РІ '+g.id+' В· '+name+' В· '+cash(amount,r.cur));
}
function freshRegister(){
 let id='Р Рџ-'+String(db.regs.length+1).padStart(3,'0');
 db.nextRegister??=100;
 while(reg(id))id='Р Рџ-'+String(++db.nextRegister);
 return {id,date,rows:[]};
}
function nextOrderName(g,offset=0){
 const names=new Set(orders(g).map(([name])=>name));
 for(const h of g.history||[])for(const o of [...h.before,...h.after])names.add(o.name);
 for(let i=1;;i++){
  const name='РџРџ '+g.id+'-'+i;
  if(!names.has(name)&&offset--===0)return name;
 }
}
function targetOrders(){
 const result=[];
 for(const g of db.regs){
  if(g.date!==date||registerLock(g))continue;
  for(const [name,items] of orders(g)){
   const id=items[0].exportId;
   if(id&&items.every(x=>x.exportId===id))result.push({g,name,items,id});
  }
 }
 return result;
}
function appendToOrder(target,items){
 const {g,name,items:old}=target;
 const before=orderSnapshot([[name,old]]);
 const replacement=nextOrderName(g),id=uid();
 for(const x of old){
  x.exportId=id;
  x.order=replacement;
  audit(by(x.rid),g.id+' В· '+name+' в†’ '+replacement+' В· РґРѕР±Р°РІР»РµРЅС‹ СЃС‡РµС‚Р° '+items.map(a=>a.r.invoice).join(', '));
 }
 for(const a of items)reserveRow(a,g,replacement,id);
 const after=orderSnapshot([[replacement,[...old,...items.map(a=>a.row)]]]);
 logOrders(g,'Р”РѕР±Р°РІР»РµРЅРёРµ Рє СЃСѓС‰РµСЃС‚РІСѓСЋС‰РµРјСѓ РџРџ',before,after,'РР· РїР»Р°РЅР° В· '+items.map(a=>a.r.invoice).join(', '));
}
function prepare(){
 const rows=lines().filter(l=>sel.has(l.id)&&canTransfer(l));
 if(!rows.length)return notify('Р’С‹Р±РµСЂРёС‚Рµ СЃС‚СЂРѕРєРё РїР»Р°РЅР° РґР»СЏ РїРµСЂРµРґР°С‡Рё');
 const fields=rows.map((l,i)=>{
  const r=model(l);
  return '<section class="paymentLine"><div class="fields"><label><span><input type="checkbox" name="use'+i+'" checked> '+E(r.company)+'</span><small>'+E(l.rid||l.title)+' В· '+E(r.invoice)+' В· '+dealLink(r)+'</small><small>Р’ РїР»Р°РЅРµ '+cash(l.amount,r.cur)+'</small></label>'+
    num('Рљ РѕРїР»Р°С‚Рµ, '+r.cur,'a'+i,l.amount,l.amount)+'</div>'+
    (r.id?'<p>'+docButton(r)+' В· '+E(r.contract||'Р‘РµР· РґРѕРіРѕРІРѕСЂР°')+'</p>'+bankSelect(r,'bank'+i):'')+'<div id="target'+i+'"></div></section>';
 }).join('');
 const payer=pick('РџР»Р°С‚РµР»СЊС‰РёРє Рё СЃС‡С‘С‚','payer',['Р›РўР“Р¤ В· 0112','Р›РўР“Р¤ В· 0374'],'Р›РўР“Р¤ В· 0112');
 const combine=rows.length>1?'<p><label><input type="checkbox" name="combine"> РћР±СЉРµРґРёРЅРёС‚СЊ РІС‹Р±СЂР°РЅРЅС‹Рµ СЃС‡РµС‚Р° РІ РѕРґРЅРѕ РџРџ РґР»СЏ 1РЎ</label></p><small id="combineReason"></small>':'';
 function selected(v){
  const targets=targetOrders();
  return rows.flatMap((l,i)=>{
   if(!v['use'+i])return [];
   const r=model(l),a={i,l,r,amount:+v['a'+i],bank:bankOf(r,v['bank'+i]),cur:r.cur};
   a.row=preparedRow(a,v.payer);
   a.options=targets.filter(t=>!mergeIssue([...t.items,a.row]));
   a.choice=v['dest'+i];
   a.target=a.options.find(t=>t.id===a.choice);
   return [a];
  });
 }
 function destinations(chosen){
  const additions=new Map(),fresh=[];
  for(const a of chosen){
   if(!a.target){fresh.push(a);continue}
   if(!additions.has(a.target))additions.set(a.target,[]);
   additions.get(a.target).push(a);
  }
  return {additions,fresh};
 }
 modal('РџРѕРґРіРѕС‚РѕРІРёС‚СЊ СЂРµРµСЃС‚СЂ РЅР° РѕРїР»Р°С‚Сѓ','<p>Р”Р°С‚Р° РѕРїР»Р°С‚С‹ В· '+fmt(date)+'</p>'+payer+fields+combine+'<div id="previewTotal" aria-live="polite"></div>','РџРµСЂРµРґР°С‚СЊ Р±СѓС…РіР°Р»С‚РµСЂРёРё',v=>{
  const chosen=selected(v);
  if(!chosen.length)throw Error('Р’С‹Р±РµСЂРёС‚Рµ С…РѕС‚СЏ Р±С‹ РѕРґРЅСѓ СЃС‚СЂРѕРєСѓ.');
  verifyInvoices(chosen.filter(x=>x.r.id).map(x=>x.r));
  for(const {r,l,bank,amount,choice,options,target} of chosen){
   if(line(l.id)!==l||!canTransfer(l)||l.date!==date)throw Error('РЎС‚СЂРѕРєР° РЅРµРґРѕСЃС‚СѓРїРЅР° РґР»СЏ РїРµСЂРµРґР°С‡Рё. РџСЂРѕРІРµСЂСЊС‚Рµ РїР»Р°РЅ.');
   if(r.id&&!approved(r))throw Error('РџСЂРѕРІРµСЂСЊС‚Рµ СЃС‚Р°С‚СѓСЃ Р·Р°СЏРІРєРё Рё РіРѕС‚РѕРІРЅРѕСЃС‚СЊ СЃС‡С‘С‚Р°.');
   if(r.id&&amount>debt(r))throw Error('РР·РјРµРЅРёР»СЃСЏ РѕСЃС‚Р°С‚РѕРє РїРѕ '+r.id);
   if(!(amount>0&&amount<=l.amount))throw Error('РџСЂРѕРІРµСЂСЊС‚Рµ РґРѕСЃС‚СѓРїРЅСѓСЋ СЃСѓРјРјСѓ.');
   if(!r.id)continue;
   if(!r.contract)throw Error('РќРµ СѓРєР°Р·Р°РЅ РґРѕРіРѕРІРѕСЂ РґР»СЏ '+r.id);
   if(!['Р—Р°С„РёРєСЃРёСЂРѕРІР°РЅРѕ','РР· СЃРґРµР»РєРё'].includes(r.status)||!r.invoice?.trim()||!r.company.trim())
    throw Error('РџСЂРѕРІРµСЂСЊС‚Рµ СЃРѕРіР»Р°СЃРѕРІР°РЅРёРµ Рё СЂРµРєРІРёР·РёС‚С‹ '+r.id);
   if(!bank)throw Error('Р’С‹Р±РµСЂРёС‚Рµ СЃС‡С‘С‚ РїРѕР»СѓС‡Р°С‚РµР»СЏ РґР»СЏ '+r.id+' РІ '+r.cur+'.');
   if(!target&&((options.length&&!choice)||(choice&&choice!=='new')))throw Error('РџСЂРѕРІРµСЂСЊС‚Рµ РІС‹Р±РѕСЂ РџРџ РґР»СЏ '+r.invoice+'.');
  }
  const {additions,fresh}=destinations(chosen);
  if(v.combine&&(fresh.some(a=>a.choice==='new')||mergeIssue(fresh.map(a=>a.row))))throw Error('РџСЂРѕРІРµСЂСЊС‚Рµ СЃРѕСЃС‚Р°РІ РЅРѕРІРѕРіРѕ РџРџ.');
  const changed=new Set();
  for(const [t,items] of additions){
   appendToOrder(t,items);
   changed.add(t.g);
  }
  let created;
  if(fresh.length){
   created=freshRegister();
   const commonId=v.combine?uid():null;
   fresh.forEach((a,i)=>reserveRow(a,created,'РџРџ '+created.id+'-'+(v.combine?1:i+1),commonId||uid()));
   const choices=fresh.filter(a=>a.options.length).map(a=>a.r.invoice);
   logOrders(created,'РџРµСЂРµРґР°РЅ Р±СѓС…РіР°Р»С‚РµСЂРёРё',[],orderSnapshot(orders(created)),
    choices.length?'Р’С‹Р±СЂР°РЅРѕ РѕС‚РґРµР»СЊРЅРѕРµ РџРџ РґР»СЏ '+choices.join(', '):'');
   db.regs.unshift(created);
   changed.add(created);
  }
  for(const g of changed){
   const conflict=exportConflict(g);
   if(conflict)throw Error(conflict);
  }
  const focus=created||[...changed][0];
  const result=additions.size?'РР·РјРµРЅРµРЅРёСЏ СЃРѕС…СЂР°РЅРµРЅС‹ РІ '+[...new Set([...additions.keys()].map(t=>t.g.id))].join(', ')+
   (created?'. РЎРѕР·РґР°РЅ '+created.id+'.':'. РќРѕРІС‹Р№ СЂРµРµСЃС‚СЂ РЅРµ СЃРѕР·РґР°РІР°Р»СЃСЏ.')+' РЎРєР°С‡Р°Р№С‚Рµ Р°РєС‚СѓР°Р»СЊРЅС‹Р№ XLSX.':'';
  sel.clear();
  go('registers');
  return ()=>openReg(focus,result);
 });
 const form=dialog.querySelector('form');
 function update(){
  rows.forEach((l,i)=>{
   const disabled=!form.elements['use'+i].checked;
   form.elements['a'+i].disabled=disabled;
   if(form.elements['bank'+i])form.elements['bank'+i].disabled=disabled;
  });
  const chosen=selected(Object.fromEntries(new FormData(form)));
  rows.forEach((l,i)=>{
   const a=chosen.find(x=>x.i===i),place=form.querySelector('#target'+i);
   const key=a?.options.map(t=>t.id).join('|')||'';
   if(place.dataset.key===key)return;
   if(a){a.choice=undefined;a.target=undefined}
   place.dataset.key=key;
   place.innerHTML=key?'<fieldset class="ppChoice"><legend>РќР°Р№РґРµРЅРѕ РїРѕРґС…РѕРґСЏС‰РµРµ РџРџ, РµС‰С‘ РЅРµ РѕС‚РїСЂР°РІР»РµРЅРЅРѕРµ РІ 1РЎ</legend>'+
    a.options.map(t=>'<label><input type="radio" required name="dest'+i+'" value="'+E(t.id)+'"><span>Р”РѕР±Р°РІРёС‚СЊ Рє СЃСѓС‰РµСЃС‚РІСѓСЋС‰РµРјСѓ РџРџ'+
     '<small>'+E(t.g.id)+' В· '+E(t.name)+' В· '+totals(t.items)+' В· '+E(t.items.map(x=>x.invoice).join(', '))+'</small></span></label>').join('')+
    '<label><input type="radio" required name="dest'+i+'" value="new">РЎРѕР·РґР°С‚СЊ РѕС‚РґРµР»СЊРЅРѕРµ РџРџ</label></fieldset>':'';
  });
  const {additions,fresh}=destinations(chosen);
  const pending=chosen.some(a=>a.options.length&&!a.target&&a.choice!=='new');
  const box=form.elements.combine;
  const summary=form.querySelector('#previewTotal');
  if(box){
   const reason=fresh.some(a=>a.choice==='new')?'Р”Р»СЏ РІС‹Р±СЂР°РЅРЅРѕРіРѕ СЃС‡С‘С‚Р° Р±СѓРґРµС‚ СЃРѕР·РґР°РЅРѕ РѕС‚РґРµР»СЊРЅРѕРµ РџРџ.':mergeIssue(fresh.map(a=>a.row));
   box.disabled=!!reason||pending;
   if(box.disabled)box.checked=false;
   box.closest('p').hidden=fresh.length<2||pending;
   form.querySelector('#combineReason').textContent=fresh.length>=2&&!pending?reason:'';
  }
  const remainder=chosen.filter(x=>x.amount<x.l.amount).map(x=>({...x,amount:rnd(x.l.amount-x.amount)}));
  summary.textContent='Рљ РїРµСЂРµРґР°С‡Рµ В· '+(totals(chosen)||'вЂ”');
  if(remainder.length)summary.innerHTML+='<small>РћСЃС‚Р°С‚РѕРє '+totals(remainder)+' СЃС‚Р°РЅРµС‚ РґРѕСЃС‚СѓРїРµРЅ РїРѕСЃР»Рµ Р·Р°РІРµСЂС€РµРЅРёСЏ РџРџ.</small>';
  for(const [t,items] of additions){
   summary.innerHTML+='<div class="appendPreview">'+E(t.g.id)+' В· '+E(t.name)+'<br>'+totals(t.items)+' + '+totals(items)+' в†’ '+totals([...t.items,...items])+
    '<small>РЎС‡РµС‚Р° '+E([...t.items,...items.map(a=>a.row)].map(x=>x.invoice).join(', '))+' В· РѕРґРЅРѕ РџРџ. РџСЂРµР¶РЅРµРµ РџРџ РѕСЃС‚Р°РЅРµС‚СЃСЏ РІ РёСЃС‚РѕСЂРёРё.</small></div>';
  }
  if(pending)summary.innerHTML+='<small>Р’С‹Р±РµСЂРёС‚Рµ, РєСѓРґР° РІРєР»СЋС‡РёС‚СЊ РєР°Р¶РґС‹Р№ СЃС‡С‘С‚.</small>';
  else if(fresh.length)summary.innerHTML+='<small>РќРѕРІС‹Р№ СЂРµРµСЃС‚СЂ В· '+totals(fresh)+' В· РџРџ '+(box?.checked?1:fresh.length)+'</small>';
  else if(additions.size)summary.innerHTML+='<small>РќРѕРІС‹Р№ СЂРµРµСЃС‚СЂ РЅРµ РїРѕС‚СЂРµР±СѓРµС‚СЃСЏ.</small>';
  form.querySelector('button.primary').disabled=pending||!chosen.length;
 }
 form.oninput=update;
 update();
}
function exportRegister(g){
 if(reg(g.id)!==g||localStorage.getItem(KEY)!==savedState)return notify('РЎРѕСЃС‚Р°РІ РёР·РјРµРЅРёР»СЃСЏ. РћС‚РєСЂРѕР№С‚Рµ СЂРµРµСЃС‚СЂ Р·Р°РЅРѕРІРѕ.');
 if(g.withdrawn)return notify('Р РµРµСЃС‚СЂ РЅРµРґРѕСЃС‚СѓРїРµРЅ');
 if(!g.sent&&!g.rows.some(x=>x.paid||x.final)){
  const conflict=exportConflict(g);
  if(conflict)return notify(conflict);
 }
 const headers=['Р РµРµСЃС‚СЂ','Р”Р°С‚Р° РѕРїР»Р°С‚С‹','Р—Р°СЏРІРєР°','РћС‚РІРµС‚СЃС‚РІРµРЅРЅС‹Р№','РЎРґРµР»РєР°','РќРѕРјРµСЂ СЃС‡С‘С‚Р°','РЎС‡С‘С‚ РЅР° РѕРїР»Р°С‚Сѓ','РљРѕРЅС‚СЂР°РіРµРЅС‚','Р”Р°С‚Р° СЃС‡С‘С‚Р°','РћРїР»Р°С‚Р° РґРѕ','РђРєС‚','Р¤Р°Р№Р» Р°РєС‚Р°','РЎСЂРѕС‡РЅРѕСЃС‚СЊ','Рљ РѕРїР»Р°С‚Рµ','Р’Р°Р»СЋС‚Р°','РљСѓСЂСЃ',...currencies.map(c=>'Р Р°СЃС…РѕРґ, '+c),'Р‘Р°РЅРєРѕРІСЃРєР°СЏ РєРѕРјРёСЃСЃРёСЏ, RUB','РўРёРї РѕРїРµСЂР°С†РёРё','Р”РѕР»Рі Р›РўР“Р¤, RUB','РљРѕРјРјРµРЅС‚Р°СЂРёР№','РљРѕРјРјРµРЅС‚Р°СЂРёР№ С„РёРЅР°РЅСЃРёСЃС‚Р°','РќРѕРјРµСЂ РџРџ','РџР»Р°С‚РµР»СЊС‰РёРє Рё СЃС‡С‘С‚','РЎС‡С‘С‚ РїРѕР»СѓС‡Р°С‚РµР»СЏ','Р”РѕРіРѕРІРѕСЂ','Р‘Р°РЅРє РїРѕР»СѓС‡Р°С‚РµР»СЏ','Р‘РРљ','РљРѕСЂСЂРµСЃРїРѕРЅРґРµРЅС‚СЃРєРёР№ СЃС‡С‘С‚','SWIFT','Р”РѕРєСѓРјРµРЅС‚С‹','ID РџРџ','РЎС‚Р°РІРєР° Р›РўРўРљ, %','РљРѕРјРёСЃСЃРёСЏ Р›РўРўРљ, RUB'];
 const excelDate=value=>value?new Date(value+'T00:00:00'):null;
 const fileName=x=>x.actName??x.documentNames?.find(n=>n.startsWith("РђРєС‚ РїРѕ СЃС‡С‘С‚Сѓ "))??"";
 const rows=g.rows.map(x=>[
  g.id,excelDate(g.date),x.rid,x.owner,x.deal,x.internal,x.invoice,x.company,
  excelDate(x.docDate),excelDate(x.due),fileName(x)?'Р•СЃС‚СЊ':'РќРµС‚',fileName(x),x.urgencyLabel,
  x.amount,x.cur,x.rate/(x.nominal||1),...currencies.map(c=>c==='RUB'?base(x):c===x.cur?x.amount:null),
  bankFee(x),operation(x),ltDebt(x),x.comment,x.note,orderName(g,x),x.payer,x.account,x.contract,x.bank?.bankName,x.bank?.bic,x.bank?.correspondent,x.bank?.swift,x.documentNames?.join(', '),x.exportId,ltRate(x),ltCommission(x)
 ]);
 const sheet=XLSX.utils.aoa_to_sheet([headers,...rows],{dateNF:'dd"."mm"."yyyy'});
 rows.forEach((row,i)=>{
  if(row[11]&&row[2]&&location.protocol.startsWith('http')){
   const link=new URL(location.href);link.hash='request/'+encodeURIComponent(row[2]);
   sheet['L'+(i+2)].l={Target:link.href,Tooltip:'РћС‚РєСЂС‹С‚СЊ С„Р°Р№Р» Р°РєС‚Р° РІ РЎРЈРџ'};
  }
 });
 sheet['!autofilter']={ref:sheet['!ref']};
 sheet['!cols']=headers.map(h=>({wch:Math.max(18,h.length+6)}));
 const book=XLSX.utils.book_new();
 XLSX.utils.book_append_sheet(book,sheet,'Р РµРµСЃС‚СЂ РЅР° РѕРїР»Р°С‚Сѓ');
 XLSX.writeFile(book,'Р РµРµСЃС‚СЂ РЅР° РѕРїР»Р°С‚Сѓ '+g.id.replaceAll(' / ','-')+' вЂ” '+fmt(g.date)+'.xlsx');
}
function seedPaymentExamples(){
 if(db.invoiceRules)return;
 for(const old of db.regs){
  for(const [,items] of orders(old)){
   const key=items[0].exportId||uid();
   items.forEach(item=>item.exportId=key);
  }
 }
 const company='Р’РµРєС‚РѕСЂ РўСЂР°РЅСЃ';
 const bank=accounts({company,cur:'RUB'})[0];
 const g={id:'Р Рџ-83',date:DAY,sent:true,rows:[]};
 if(!reg(g.id)&&![4,5,6,7].some(i=>by('LT00900'+i+'PR'))){
  const exportId=uid();
  for(const [i,amount] of [60000,40000,15000,25000].entries()){
   const n=i+4,dealId=String(119000+n),deal='LT'+dealId;
   const r={...initial().requests[0],id:'LT00900'+n+'PR',company,amount,invoice:'в„– '+(880+n),
    internal:deal+'R1',sourceAccountId:deal+'R1',deal,dealId,contract:'Р”РѕРіРѕРІРѕСЂ в„– 24',
    readiness:'Р¤Р°РєС‚',act:'РџРѕР»СѓС‡РµРЅ',actDate:'',bankNumber:bank.settlementAccount,status:'РР· СЃРґРµР»РєРё'};
   r.documents=[sampleDoc(r,'РЎС‡С‘С‚ '+r.invoice,'Р Р°СЃС…РѕРґРЅС‹Р№ СЃС‡С‘С‚'),sampleDoc(r,'РђРєС‚ РїРѕ СЃС‡С‘С‚Сѓ '+r.invoice,'РЎРґРµР»РєР°')];
   const l={id:uid(),rid:r.id,date:DAY,amount,owner:r.owner,rate:1,fee:0,act:r.act};
   db.requests.push(r);
   db.lines.push(l);
   if(i>=2)continue;
   l.reg=g.id;
   const first={no:'501',externalId:'1РЎ-501',paymentId:'1РЎ-501',date:DAY,actual:70000,amount:i===0?30000:40000};
   const payments=[first];
   if(i===0)payments.push({no:'502',externalId:'1РЎ-502',paymentId:'1РЎ-502',date:DAY,actual:30000,amount:30000});
   g.rows.push({...l,lid:l.id,company,cur:'RUB',invoice:r.invoice,internal:r.internal,deal,dealId,docDate:r.docDate,
    due:r.due,comment:r.comment,order:'РџРџ 83-1',account:r.bankNumber,bank:clone(bank),payer:'Р›РўР“Р¤ В· 0112',
    contract:r.contract,documentNames:r.documents.map(f=>f.name),urgencyLabel:urgencyOf(r),paid:amount,final:true,exportId,payments});
   r.history=payments.map(p=>'РћРїР»Р°С‚Р° РёР· 1РЎ в„– '+p.no+' В· '+cash(p.amount));
  }
  db.regs.push(g);
 }
 normalizePlans();
 db.invoiceRules=true;
}
function seedAppendExample(){
 if(db.appendExample)return;
 db.appendExample=true;
 const company='Р’РµРєС‚РѕСЂ РўСЂР°РЅСЃ',bank=accounts({company,cur:'RUB'})[0];
 const g={id:'Р Рџ-101',date:DAY,rows:[]};
 const requests=[123,125].map((n,i)=>{
  const dealId=String(119008+i),deal='LT'+dealId;
  return {...initial().requests[0],id:'LT00900'+(8+i)+'PR',company,amount:i?70000:50000,invoice:'в„– '+n,
   internal:deal+'R1',sourceAccountId:deal+'R1',deal,dealId,contract:'Р”РѕРіРѕРІРѕСЂ в„– 101',
   readiness:'Р¤Р°РєС‚',act:'РџРѕР»СѓС‡РµРЅ',actDate:'',bankNumber:bank.settlementAccount,status:'РР· СЃРґРµР»РєРё'};
 });
 if(reg(g.id)||requests.some(r=>db.requests.some(old=>sameInvoice(r,old))))return;
 for(const [i,r] of requests.entries()){
  r.documents=[sampleDoc(r,'РЎС‡С‘С‚ '+r.invoice,'Р Р°СЃС…РѕРґРЅС‹Р№ СЃС‡С‘С‚'),sampleDoc(r,'РђРєС‚ РїРѕ СЃС‡С‘С‚Сѓ '+r.invoice,'РЎРґРµР»РєР°')];
  const l={id:uid(),rid:r.id,date:DAY,amount:r.amount,owner:r.owner,rate:1,fee:0,act:r.act};
  db.requests.push(r);
  db.lines.push(l);
  if(i)continue;
  const item={l,r,bank,amount:r.amount};
  item.row=preparedRow(item,'Р›РўР“Р¤ В· 0112');
  reserveRow(item,g,'РџРџ 101-1',uid());
 }
 db.regs.push(g);
}
function appendExample(){
 const g=reg('Р Рџ-101'),l=db.lines.find(x=>x.rid==='LT009009PR'&&!x.reg&&x.date===date);
 if(!l||!g||g.date!==date||sel.size||registerLock(g)||!canTransfer(l))return '';
 const r=by(l.rid),item={l,r,bank:bankOf(r),amount:l.amount};
 const row=preparedRow(item,'Р›РўР“Р¤ В· 0112');
 if(!orders(g).some(([,xs])=>!mergeIssue([...xs,row])))return '';
 return '<div class="exampleHint">Р’РµРєС‚РѕСЂ РўСЂР°РЅСЃ В· '+E(r.invoice)+' В· '+cash(l.amount,r.cur)+' В· Р•СЃС‚СЊ РџРџ РІ Р Рџ-101 '+btn('РћС‚РєСЂС‹С‚СЊ РїСЂРёРјРµСЂ','appendExample',l.id,'link')+'</div>';
}
function seedOrders(){
 if(db.ordersSeeded)return;
 const examples=[
  ['Р’РµРєС‚РѕСЂ РўСЂР°РЅСЃ',60000,40000,'81','РђР»СЊС„Р°-Р‘Р°РЅРє В· 0421'],
  ['РЎРµРІРµСЂРЅР°СЏ Р»РѕРіРёСЃС‚РёРєР°',35000,25000,'82','Р’РўР‘ В· 1784']
 ];
 for(const [company,first,second,no,account] of examples){
  const id='Р Рџ-'+no;
  if(db.regs.some(g=>g.id===id))continue;
  const rows=[];
  for(const [index,amount] of [first,second].entries()){
   const n=(Number(no)-81)*2+index;
   const rid='LT00'+(9000+n)+'PR';
   const request={...initial().requests[0],id:rid,company,amount,invoice:'в„– '+(880+n),internal:'LT'+(119000+n)+'R1',deal:'LT'+(119000+n),act:'РџРѕР»СѓС‡РµРЅ',actDate:'',history:['РџРµСЂРµРґР°РЅР° РІ '+id+' В· РџРџ '+no+'-1']};
   const l={id:uid(),rid,date:DAY,amount,owner:request.owner,rate:1,fee:0,reg:id,act:request.act};
   db.requests.push(request);
   db.lines.push(l);
   rows.push({...l,lid:l.id,company,cur:'RUB',invoice:request.invoice,internal:request.internal,deal:request.deal,docDate:request.docDate,due:request.due,comment:request.comment,urgencyLabel:urgencyOf(request),order:'РџРџ '+no+'-1',account,payer:'Р›РўР“Р¤ В· 0112',contract:'Р”РѕРіРѕРІРѕСЂ в„– '+(24+n-index),paid:0,payments:[]});
  }
  db.regs.push({id,date:DAY,rows,sent:no==='81'});
 }
 db.ordersSeeded=true;
}
function orderName(g,x){
 return x.order || 'РџРџ '+g.id+'-'+(g.rows.indexOf(x)+1);
}
function orders(g){
 const result=new Map();
 for(const x of g.rows){
  const name=orderName(g,x);
  if(!result.has(name))result.set(name,[]);
  result.get(name).push(x);
 }
 return [...result.entries()];
}
function registers(){
 return table(['Р РµРµСЃС‚СЂ','Р”Р°С‚Р° РѕРїР»Р°С‚С‹','РљРѕРЅС‚СЂР°РіРµРЅС‚','РќРѕРјРµСЂ РџРџ','РЎС‡С‘С‚ РЅР° РѕРїР»Р°С‚Сѓ','Рљ РѕРїР»Р°С‚Рµ','РЎС‚Р°С‚СѓСЃ СЂРµРµСЃС‚СЂР°','РћС‚РјРµС‚РєР° Р±Р°РЅРєР°','РџСЂРµРґСѓРїСЂРµР¶РґРµРЅРёРµ',''],db.regs.filter(g=>!g.withdrawn).flatMap(g=>orders(g).map(([name,items])=>{
  const st=registryStatus(g);
  return '<tr><td>'+btn(g.id,'reg',g.id,'link')+'</td><td>'+fmt(g.date)+'</td><td>'+E(items[0].company)+'</td><td>'+btn(name,'reg',g.id,'link')+'</td><td>'+items.map(x=>'<div>'+E(x.invoice||x.title)+' В· '+cash(x.amount,x.cur)+'</div>').join('')+'</td><td class="num"><b>'+totals(items)+'</b></td><td>'+tag(st)+'</td><td>'+(items.some(x=>x.bankSent)?'РћС‚РїСЂР°РІР»РµРЅРѕ РІ Р±Р°РЅРє':'вЂ”')+'</td><td>'+(warningText(g,items[0])||'вЂ”')+'</td><td>'+btn('РћС‚РєСЂС‹С‚СЊ','reg',g.id,'link')+'</td></tr>';
 })).join(''));
}
function mergeIssue(rows){
 if(rows.length<2)return 'Р’С‹Р±РµСЂРёС‚Рµ С…РѕС‚СЏ Р±С‹ РґРІР° РџРџ РѕРґРЅРѕРіРѕ РєРѕРЅС‚СЂР°РіРµРЅС‚Р°.';
 if(rows.some(x=>!x.rid||x.cur!=='RUB'||!x.account||!x.company))return 'РќСѓР¶РЅС‹ СЂСѓР±Р»С‘РІС‹Рµ СЃС‡РµС‚Р° СЃ СЂРµРєРІРёР·РёС‚Р°РјРё РїРѕР»СѓС‡Р°С‚РµР»СЏ.';
 const first=rows[0];
 for(const [label,key] of [
  ['РїРѕР»СѓС‡Р°С‚РµР»СЊ',x=>x.company],['РїР»Р°С‚РµР»СЊС‰РёРє РёР»Рё СЃС‡С‘С‚ СЃРїРёСЃР°РЅРёСЏ',x=>x.payer],
  ['СЃС‡С‘С‚ РїРѕР»СѓС‡Р°С‚РµР»СЏ',x=>x.account],['Р‘РРљ',x=>x.bank?.bic],['РґРѕРіРѕРІРѕСЂ',x=>x.contract||''],
  ['СЃСЂРѕС‡РЅРѕСЃС‚СЊ',x=>x.urgencyLabel],['С‚РёРї РѕРїРµСЂР°С†РёРё',operation],['РґР°С‚Р° РѕРїР»Р°С‚С‹',x=>x.date]
 ]){
  if(rows.some(x=>key(x)!==key(first)))return 'РќРµ СЃРѕРІРїР°РґР°РµС‚ '+label+'.';
 }
 return '';
}
function orderSnapshot(groups){
 return groups.map(([name,items])=>({name,id:items[0].exportId,company:items[0].company,
  parts:items.map(x=>({rid:x.rid,invoice:x.invoice||x.title,amount:x.amount,cur:x.cur}))}));
}
function logOrders(g,action,before,after,reason=''){
 (g.history??=[]).unshift({at:new Date().toISOString(),actor:'РђРЅРЅР° РљРѕС‚РѕРІР°',action,before,after,reason});
}
function describeOrders(list,showId=false){
 return list.map(o=>'<div class="orderSummary"><b>'+E(o.name)+'</b> В· '+E(o.company)+' В· '+totals(o.parts)+
  o.parts.map(x=>'<small>'+E(x.rid)+' В· '+E(x.invoice)+' В· '+cash(x.amount,x.cur)+'</small>').join('')+
  (showId&&o.id?'<small>ID '+E(o.id)+'</small>':'')+'</div>').join('');
}
function registerHistory(g){
 return '<details class="orderHistory"><summary>РСЃС‚РѕСЂРёСЏ РёР·РјРµРЅРµРЅРёР№ В· '+(g.history?.length||0)+'</summary>'+
  (g.history?.map(h=>'<details><summary>'+E(h.action)+
   '<small>'+E(h.actor)+' В· '+new Date(h.at).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})+' РњРЎРљ</small></summary>'+
   (h.reason?'<p>'+E(h.reason)+'</p>':'')+(h.before.length?'<b>Р‘С‹Р»Рѕ</b>'+describeOrders(h.before,true):'')+
   (h.after.length?'<b>'+(h.before.length?'РЎС‚Р°Р»Рѕ':'РЎРѕСЃС‚Р°РІ РџРџ')+'</b>'+describeOrders(h.after,true):'')+'</details>').join('')||
   '<p>РР·РјРµРЅРµРЅРёР№ РїРѕРєР° РЅРµС‚.</p>')+'</details>';
}
function registerLock(g){
 if(g.withdrawn)return 'РђСЂС…РёРІРЅС‹Р№ СЂРµРµСЃС‚СЂ.';
 if(bankSent(g))return 'РћС‚РїСЂР°РІР»РµРЅРѕ РІ Р±Р°РЅРє. РЎРѕСЃС‚Р°РІ РІСЃРµРіРѕ СЂРµРµСЃС‚СЂР° РґРѕСЃС‚СѓРїРµРЅ С‚РѕР»СЊРєРѕ РґР»СЏ С‡С‚РµРЅРёСЏ.';
 if(g.pending)return 'Р РµРµСЃС‚СЂ РѕС‚РїСЂР°РІР»РµРЅ. РћР¶РёРґР°РµС‚СЃСЏ РѕС‚РІРµС‚ 1РЎ.';
 if(g.received)return 'XLSX РїРѕР»СѓС‡РµРЅ Р±СѓС…РіР°Р»С‚РµСЂРёРµР№.';
 if(g.sent)return 'РџРџ СЃРѕР·РґР°РЅС‹ РІ 1РЎ. РЎРѕСЃС‚Р°РІ РџРџ РІ 1РЎ РЅРµ РїРµСЂРµР·Р°РїРёСЃС‹РІР°РµС‚СЃСЏ.';
 if(g.rows.some(x=>x.paid||x.final||x.payments?.length))return 'РџРѕ СЂРµРµСЃС‚СЂСѓ РµСЃС‚СЊ РѕРїР»Р°С‚С‹. РЎРѕСЃС‚Р°РІ Р·Р°С„РёРєСЃРёСЂРѕРІР°РЅ.';
 return exportConflict(g);
}
function selectedOrders(g){
 const keys=new Set([...dialog.querySelectorAll('[data-order]:checked')].map(el=>el.value));
 return orders(g).filter(([name])=>keys.has(name));
}
function changeOrders(g,splitLine){
 const split=!!splitLine,original=JSON.stringify(orderSnapshot(orders(g)));
 const chosen=split?orders(g).filter(([,xs])=>xs.includes(splitLine)):selectedOrders(g);
 const rows=chosen.flatMap(([,xs])=>xs);
 const validate=()=>{
  if(reg(g.id)!==g||JSON.stringify(orderSnapshot(orders(g)))!==original)return 'РЎРѕСЃС‚Р°РІ РёР·РјРµРЅРёР»СЃСЏ. РћС‚РєСЂРѕР№С‚Рµ СЂРµРµСЃС‚СЂ Р·Р°РЅРѕРІРѕ.';
  const lock=registerLock(g);
  if(lock)return lock;
  if(split)return chosen.length===1&&rows.length>1?'':'Р’С‹Р±РµСЂРёС‚Рµ РѕР±СЉРµРґРёРЅС‘РЅРЅРѕРµ РџРџ.';
  return chosen.length<2?'Р’С‹Р±РµСЂРёС‚Рµ РґРІР° РџРџ РёР»Рё Р±РѕР»СЊС€Рµ.':mergeIssue(rows);
 };
 const issue=validate();
 if(issue)return openReg(g,issue);
 const before=orderSnapshot(chosen);
 const next=(split?rows.map(x=>[x]):[rows]).map((items,i)=>({
  name:nextOrderName(g,i),id:uid(),items
 }));
 const after=orderSnapshot(next.map(o=>[o.name,o.items])).map((o,i)=>({...o,id:next[i].id}));
 const action=split?'Р Р°Р·СЉРµРґРёРЅРёС‚СЊ СЃС‡РµС‚Р°':'РћР±СЉРµРґРёРЅРёС‚СЊ РІ РѕРґРЅРѕ РџРџ';
 modal(action+' В· '+g.id,btn('РќР°Р·Р°Рґ Рє СЂРµРµСЃС‚СЂСѓ','reg',g.id,'link')+
  '<p>Рљ РѕРїР»Р°С‚Рµ В· '+totals(rows)+'. РЎСѓРјРјС‹ РїРѕ СЃС‡РµС‚Р°Рј СЃРѕС…СЂР°РЅСЏС‚СЃСЏ.</p>'+
  '<div class="orderCompare"><section><b>Р‘С‹Р»Рѕ В· '+chosen.length+' РџРџ</b>'+describeOrders(before)+'</section>'+
  '<section><b>РЎС‚Р°Р»Рѕ В· '+next.length+' РџРџ</b>'+describeOrders(after)+'</section></div>'+
  '<p>РџСЂРµР¶РЅРёРµ РџРџ РѕСЃС‚Р°РЅСѓС‚СЃСЏ РІ РёСЃС‚РѕСЂРёРё. Р”Р»СЏ Р±СѓС…РіР°Р»С‚РµСЂРёРё СЃРєР°С‡Р°Р№С‚Рµ РѕР±РЅРѕРІР»С‘РЅРЅС‹Р№ XLSX.</p>'+
  '<div class="fields">'+field('РџСЂРёС‡РёРЅР° РёР·РјРµРЅРµРЅРёСЏ (РЅРµРѕР±СЏР·Р°С‚РµР»СЊРЅРѕ)','reason','','text','maxlength="300"')+'</div>',
  action,v=>{
   const error=validate();
   if(error)throw Error(error);
   const event=split?'РЎС‡РµС‚Р° СЂР°Р·СЉРµРґРёРЅРµРЅС‹':'РЎС‡РµС‚Р° РѕР±СЉРµРґРёРЅРµРЅС‹';
   for(const o of next)for(const x of o.items){
    audit(by(x.rid),g.id+' В· '+event+' В· '+orderName(g,x)+' в†’ '+o.name);
    x.order=o.name;
    x.exportId=o.id;
   }
   logOrders(g,event,before,after,v.reason.trim());
   return ()=>openReg(g,event+'. Р”Р»СЏ Р±СѓС…РіР°Р»С‚РµСЂРёРё РёСЃРїРѕР»СЊР·СѓР№С‚Рµ РЅРѕРІС‹Р№ XLSX.');
  });
 dialog.scrollTop=0;
}
function openReg(g,message=''){
 const lock=registerLock(g),groups=orders(g);
 const st=registryStatus(g);
 const rub=g.rows.every(x=>x.cur==='RUB');
 const send=!lock?(rub?btn('РћС‚РїСЂР°РІРёС‚СЊ РІ 1РЎ','sendOrder',g.id,'primary'):btn('РџРµСЂРµРґР°С‚СЊ XLSX','receiveFile',g.id,'primary')):'';
 const events=g.pending?btn('РџРџ СЃРѕР·РґР°РЅС‹','ack',g.id):'';
 const actions=btn('РЎРєР°С‡Р°С‚СЊ XLSX','exportRegister',g.id)+send+events;
 const selectable=!lock&&groups.length>1;
 const toolbar=selectable?'<div class="orderTools"><span role="status"></span>'+btn('РћР±СЉРµРґРёРЅРёС‚СЊ РІ РѕРґРЅРѕ РџРџ','mergeOrders',g.id)+'</div>':'';
 const body=groups.map(([name,items])=>{
  const first=items[0];
  const left=total(items.filter(unfinished),x=>x.amount-x.paid);
  const pending=items.filter(x=>x.rid&&x.planAmount>x.amount);
  const notice=left&&!g.withdrawn&&pending.length?'<p class="note">'+pending.map(x=>
   E(x.invoice)+' В· Р’РЅРµ РџРџ '+cash(rnd(x.planAmount-x.amount),x.cur)).join('<br>')+
   '<br>РџРѕРІС‚РѕСЂРЅР°СЏ РїРµСЂРµРґР°С‡Р° СЃС‡С‘С‚Р° Р·Р°Р±Р»РѕРєРёСЂРѕРІР°РЅР° РґРѕ Р·Р°РІРµСЂС€РµРЅРёСЏ РџРџ.</p>':'';
  const title=E(name)+' В· '+E(first.company)+' В· '+totals(items);
  return '<div class="orderTitle"><h3>'+(selectable?'<label><input type="checkbox" data-order value="'+E(name)+'"> '+title+'</label>':title)+'</h3>'+
   (!lock&&items.length>1?btn('Р Р°Р·СЉРµРґРёРЅРёС‚СЊ СЃС‡РµС‚Р°','splitOrder',first.lid):'')+'</div>'+
   warningText(g,first)+
   (first.account?'<p>РџР»Р°С‚РµР»СЊС‰РёРє Рё СЃС‡С‘С‚ В· '+E(first.payer)+' В· '+E(first.contract||'Р‘РµР· РґРѕРіРѕРІРѕСЂР°')+'</p>'+(first.bank?bankInfo(first.bank):E(first.account)):'')+
   table(['Р—Р°СЏРІРєР°','РЎРґРµР»РєР°','РЎС‡С‘С‚ РЅР° РѕРїР»Р°С‚Сѓ','Рљ РѕРїР»Р°С‚Рµ','РћРїР»Р°С‡РµРЅРѕ','РЎС‚Р°С‚СѓСЃ РѕРїР»Р°С‚С‹'],items.map(x=>'<tr><td>'+(x.rid?btn(x.rid,'detail',x.rid,'link'):E(x.title))+'</td><td>'+dealLink(x)+'<small>'+E(x.internal)+'</small></td><td>'+E(x.invoice||'вЂ”')+'<small>'+docButton(by(x.rid))+'</small></td><td>'+cash(x.amount,x.cur)+'</td><td>'+cash(x.paid,x.cur)+'</td><td>'+E(paymentState(by(x.rid)))+'</td></tr>').join(''))+
   (items.some(x=>x.bankSent)?tag('РћС‚РїСЂР°РІР»РµРЅРѕ РІ Р±Р°РЅРє'):g.sent&&left?btn('РћС‚РїСЂР°РІР»РµРЅРѕ РІ Р±Р°РЅРє','bankSent',first.lid):'')+
   notice+(g.withdrawn?'':left?'<p>'+btn('РџСЂРёРєСЂРµРїРёС‚СЊ РѕРїР»Р°С‚Сѓ','pay',first.lid)+' В· Р’ СЂР°Р±РѕС‚Рµ '+cash(left,first.cur)+'</p>':tag(items.every(x=>x.paid===x.amount)?'РћРїР»Р°С‡РµРЅРѕ':'Р’С‹РїРѕР»РЅРµРЅРѕ'))+paymentHistory(items)+
   '<div class="bar"><small>РЈС‡РµР±РЅР°СЏ РїСЂРѕРІРµСЂРєР° В· '+E(name)+'</small>'+
   (warningsFor(g,first).length?btn('Р—Р°РІРµСЂС€РёС‚СЊ СЃРІРµСЂРєСѓ','recheck',first.lid,'link'):btn('РћС€РёР±РєР° РѕР±РјРµРЅР°','review',first.lid,'link'))+'</div>';
 }).join('');
 modal(g.id+' В· Р РµРµСЃС‚СЂ РЅР° РѕРїР»Р°С‚Сѓ','<div class="bar">'+tag(st)+'<span>'+fmt(g.date)+' В· '+totals(g.rows)+'</span><div class="actions">'+actions+'</div></div>'+
  '<small>РЈС‡РµР±РЅС‹Р№ РѕР±РјРµРЅ В· РґРµР№СЃС‚РІРёСЏ СЃ 1РЎ Рё Р±Р°РЅРєРѕРј РјРѕРґРµР»РёСЂСѓСЋС‚СЃСЏ РІ Р±СЂР°СѓР·РµСЂРµ.</small>'+
  (lock||message?'<p class="note">'+E(lock||message)+'</p>':'')+registerHistory(g)+toolbar+body);
 dialog.scrollTop=0;
 if(selectable){
  const tools=dialog.querySelector('.orderTools');
  function update(){
   const selected=selectedOrders(g),rows=selected.flatMap(([,xs])=>xs);
   const issue=selected.length<2?'РћС‚РјРµС‚СЊС‚Рµ РґРІР° РёР»Рё Р±РѕР»СЊС€Рµ РџРџ РѕРґРЅРѕРіРѕ РєРѕРЅС‚СЂР°РіРµРЅС‚Р°.':mergeIssue(rows);
   tools.querySelector('span').textContent=issue||'Р’С‹Р±СЂР°РЅРѕ РџРџ В· '+selected.length+' РЅР° '+totals(rows);
   tools.querySelector('button').disabled=!!issue;
   for(const action of dialog.querySelectorAll('[data-action=sendOrder],[data-action=receiveFile],[data-action=exportRegister]')){
    action.disabled=selected.length>0;
    action.title=action.disabled?'РџРѕРґС‚РІРµСЂРґРёС‚Рµ РѕР±СЉРµРґРёРЅРµРЅРёРµ РёР»Рё СЃРЅРёРјРёС‚Рµ РІС‹Р±РѕСЂ РџРџ.':'';
   }
  }
  dialog.querySelector('form').onchange=update;
  update();
 }
}
function payment(l){
 const g=reg(l.reg);
 const group=orders(g).find(([,rows])=>rows.some(x=>x.lid===l.id));
 const items=group[1];
 const open=items.filter(unfinished);
 const cur=items[0].cur;
 if(g.withdrawn||!open.length)return notify('РџРџ Р·Р°РєСЂС‹С‚Рѕ');
 const fields=open.map((x,i)=>field((x.rid||x.title)+' В· '+(x.invoice||'')+' В· '+cur,'part'+i,rnd(x.amount-x.paid),'number','required min="0" step="0.01"')).join('');
 const remaining=total(open,x=>x.amount-x.paid);
 modal('РџСЂРёРєСЂРµРїРёС‚СЊ РѕРїР»Р°С‚Сѓ В· '+items[0].company,
  '<p>'+E(g.id)+' В· '+E(orderName(g,items[0]))+' В· РћСЃС‚Р°Р»РѕСЃСЊ РїРѕ РџРџ '+cash(remaining,cur)+'</p>'+
  '<div class="fields">'+field('РќРѕРјРµСЂ РѕРїР»Р°С‚С‹ РёР· 1РЎ','no','','text','required')+field('Р”Р°С‚Р° РїР»Р°С‚РµР¶Р°','date',g.date,'date','required')+
  field('ID РѕРїР»Р°С‚С‹ РІ 1РЎ, РµСЃР»Рё РёР·РІРµСЃС‚РµРЅ','externalId')+num('РЎСѓРјРјР° РѕРїР»Р°С‚С‹, '+cur,'actual',remaining)+'</div>'+
  '<h3>Р Р°СЃРїСЂРµРґРµР»РµРЅРёРµ РїРѕ СЃС‡РµС‚Р°Рј</h3><div class="fields">'+fields+field('Р¤Р°Р№Р» РџРџ','file','','file')+'</div>'+
  '<p id="distributed"></p>'+pick('Р РµР·СѓР»СЊС‚Р°С‚ РџРџ','result',['РћР¶РёРґР°РµС‚СЃСЏ РґРѕРїР»Р°С‚Р°','Р‘РµР· РґРѕРїР»Р°С‚С‹'],'РћР¶РёРґР°РµС‚СЃСЏ РґРѕРїР»Р°С‚Р°')+
  '<small>РџСЂРё РїРѕР»РЅРѕР№ РѕРїР»Р°С‚Рµ РџРџ Р·Р°РєСЂС‹РІР°РµС‚СЃСЏ. РџСЂРё Р·Р°РІРµСЂС€РµРЅРёРё Р±РµР· РґРѕРїР»Р°С‚С‹ РѕСЃС‚Р°С‚РѕРє РґРѕСЃС‚СѓРїРµРЅ РґР»СЏ РЅРѕРІРѕРіРѕ РїР»Р°РЅР°.</small>',
  'РџСЂРёРєСЂРµРїРёС‚СЊ',async v=>{
   const no=v.no.trim(),externalId=v.externalId.trim();
   const amounts=open.map((x,i)=>+v['part'+i]);
   const actual=+v.actual;
   if(!no||!actual)throw Error('РЈРєР°Р¶РёС‚Рµ РЅРѕРјРµСЂ Рё СЃСѓРјРјСѓ РѕРїР»Р°С‚С‹.');
   const allocated=total(amounts,n=>n);
   const discrepancy=()=>{
    if(allocated!==actual)return 'РџР»Р°С‚С‘Р¶ в„– '+no+' В· СЃСѓРјРјР° РґРѕР»РµР№ '+(allocated>actual?'РІС‹С€Рµ':'РЅРёР¶Рµ')+' СЃСѓРјРјС‹ РїР»Р°С‚РµР¶Р° РЅР° '+cash(Math.abs(rnd(actual-allocated)),cur)+'.';
    for(const [i,x] of open.entries()){
     const limit=Math.min(rnd(x.amount-x.paid),x.rid?debt(by(x.rid)):Infinity);
     if(amounts[i]>limit)return 'РџРѕ СЃС‡С‘С‚Сѓ '+(x.invoice||x.title)+' СѓРєР°Р·Р°РЅРѕ '+cash(amounts[i],cur)+', РѕСЃС‚Р°С‚РѕРє '+cash(limit,cur)+'.';
    }
   };
   const duplicate=flat().some(x=>x.payments.some(p=>{
    if(externalId&&p.externalId)return externalId===p.externalId;
    return p.no===no&&p.date===v.date&&x.cur===cur&&x.payer===items[0].payer;
   }));
   if(duplicate)throw Error('РћРїР»Р°С‚Р° СѓР¶Рµ СѓС‡С‚РµРЅР°. РџСЂРѕРІРµСЂСЊС‚Рµ ID Рё СЂР°СЃРїСЂРµРґРµР»РµРЅРёРµ РІ РёСЃС‚РѕСЂРёРё.');
   const file=v.file?.size?await fileData(v.file):null;
   const issue=discrepancy();
   if(issue){
    // РСЃС…РѕРґРЅС‹Рµ РґР°РЅРЅС‹Рµ СЃРѕС…СЂР°РЅСЏРµРј РѕС‚РґРµР»СЊРЅРѕ РѕС‚ РїРѕРґС‚РІРµСЂР¶РґС‘РЅРЅС‹С… СЂР°СЃРїСЂРµРґРµР»РµРЅРёР№.
    reportWarning(g,items[0],'amount:'+no,issue,{no,externalId,date:v.date,actual,amounts,file});
    return ()=>openReg(g);
   }
   g.warnings=(g.warnings||[]).filter(w=>w.orderId!==items[0].exportId||w.kind!=='amount:'+no);
   const paymentId=externalId||uid();
   const final=actual===remaining||v.result==='Р‘РµР· РґРѕРїР»Р°С‚С‹';
   open.forEach((x,i)=>{
    const amount=amounts[i];
    if(amount){
     x.payments.push({paymentId,externalId,no,date:v.date,amount,actual,file});
     x.paid=rnd(x.paid+amount);
     audit(by(x.rid),'РћРїР»Р°С‚Р° РёР· 1РЎ в„– '+no+' В· '+cash(amount,x.cur));
    }
    if(final){
     x.final=true;
     audit(by(x.rid),orderName(g,x)+' В· Р’С‹РїРѕР»РЅРµРЅРѕ');
    }
   });
   logOrders(g,'РџСЂРёРєСЂРµРїР»РµРЅР° РѕРїР»Р°С‚Р° в„– '+no,[],orderSnapshot([group]),cash(actual,cur));
   normalizePlans();
   return ()=>openReg(g);
  });
 const form=dialog.querySelector('form');
 form.oninput=()=>{
  const sum=total([...form.querySelectorAll('[name^=part]')],el=>Number(el.value));
  const delta=rnd(Number(form.elements.actual.value)-sum);
  const over=open.some((x,i)=>Number(form.elements['part'+i].value)>rnd(x.amount-x.paid));
  form.querySelector('#distributed').textContent=(delta||over?
   'РўСЂРµР±СѓРµС‚ РїСЂРѕРІРµСЂРєРё В· '+orderName(g,items[0])+' В· '+(delta?'Р Р°Р·РЅРёС†Р° '+cash(Math.abs(delta),cur):'РЎСѓРјРјР° РїСЂРµРІС‹С€Р°РµС‚ РѕСЃС‚Р°С‚РѕРє')+'. Р”Р°РЅРЅС‹Рµ СЃРѕС…СЂР°РЅСЏС‚СЃСЏ СЃ РїСЂРµРґСѓРїСЂРµР¶РґРµРЅРёРµРј РґРѕ СѓС‚РѕС‡РЅРµРЅРёСЏ РґРѕР»РµР№.':
   (sum?'Р Р°СЃРїСЂРµРґРµР»РµРЅ':'РќРµ СЂР°СЃРїСЂРµРґРµР»РµРЅ')+' В· '+cash(sum,cur));
 };
 form.oninput();
}
function paymentHistory(items){
 const payments=new Map();
 for(const x of items){
  for(const p of x.payments){
   const key=p.paymentId||p.date+'|'+p.no;
   if(!payments.has(key))payments.set(key,{...p,parts:[]});
   payments.get(key).parts.push({invoice:x.invoice||x.title,rid:x.rid,amount:p.amount});
  }
 }
 if(!payments.size)return '';
 return '<h3>РћРїР»Р°С‚С‹ РёР· 1РЎ</h3>'+table(['Р”РѕРєСѓРјРµРЅС‚','РЎСѓРјРјР° РѕРїР»Р°С‚С‹','Р Р°СЃРїСЂРµРґРµР»РµРЅРёРµ','РЎС‚Р°С‚СѓСЃ РїР»Р°С‚РµР¶Р°'],[...payments.values()].map(p=>
  '<tr><td>в„– '+E(p.no)+' В· '+fmt(p.date)+'<small>'+E(p.externalId||'')+' '+fileLink(p.file)+'</small></td><td>'+cash(total(p.parts,x=>x.amount),items[0].cur)+'</td><td>'+
  p.parts.map(x=>'<div>'+E(x.invoice)+' В· '+cash(x.amount,items[0].cur)+'</div>').join('')+'</td><td>'+tag(total(p.parts,x=>x.amount)>=p.actual?'Р Р°СЃРїСЂРµРґРµР»РµРЅ':'Р§Р°СЃС‚РёС‡РЅРѕ СЂР°СЃРїСЂРµРґРµР»РµРЅ')+'</td></tr>').join(''));
}
function exportPlan(){
 const b=dayData(),ls=lines(),val=n=>Number.isFinite(n)?n:'РќРµС‚ РґР°РЅРЅС‹С…',calc=n=>Number.isFinite(n)?n:'РќРµ СЂР°СЃСЃС‡РёС‚Р°РЅРѕ';
 const data=[['Р РµРµСЃС‚СЂ СЃС‡РµС‚РѕРІ',fmt(date),b.state,'Р”РµРјРѕ'],['РќР°С‡Р°Р»Рѕ РґРЅСЏ',val(b.opening),'РўРµРєСѓС‰РёР№ Р±Р°Р»Р°РЅСЃ',val(b.balance)],['РџР»Р°РЅ РїСЂРёС…РѕРґР°',val(b.plannedIn),'Р¤Р°РєС‚ РїСЂРёС…РѕРґР°',val(b.income),'Р¤Р°РєС‚ СЂР°СЃС…РѕРґР°',val(b.out)],['Р”РѕСЃС‚СѓРїРЅРѕ СЃ СѓС‡С‘С‚РѕРј СЂРµР·РµСЂРІР°',calc(b.free),'РћСЃС‚Р°Р»РѕСЃСЊ РїРѕР»СѓС‡РёС‚СЊ',val(b.expected)]];
 data.push([],['РћС‚РІРµС‚СЃС‚РІРµРЅРЅС‹Р№','РЎРґРµР»РєР°','РќРѕРјРµСЂ СЃС‡С‘С‚Р°','РЎС‡С‘С‚ РЅР° РѕРїР»Р°С‚Сѓ','РљРѕРЅС‚СЂР°РіРµРЅС‚','Р”Р°С‚Р° СЃС‡С‘С‚Р°','РђРєС‚',...currencies.map(c=>'Р Р°СЃС…РѕРґ, '+c),'РљРѕРјРјРµРЅС‚Р°СЂРёР№','РЎС‚Р°С‚СѓСЃ РѕРїР»Р°С‚С‹','РўРёРї РѕРїРµСЂР°С†РёРё','Р‘Р°РЅРєРѕРІСЃРєР°СЏ РєРѕРјРёСЃСЃРёСЏ, RUB','РЎС‚Р°РІРєР° Р›РўРўРљ, %','РљРѕРјРёСЃСЃРёСЏ Р›РўРўРљ, RUB','Р”РѕР»Рі Р›РўР“Р¤, RUB']);
 for(const l of ls){
   const r=model(l),op=operation(l);
   data.push([l.owner,r.deal||'',r.internal||'',r.invoice||'',r.company,fmt(r.docDate),actLabel(r),...currencies.map(c=>c==='RUB'?base(l):c===r.cur?l.amount:null),[r.comment,l.note].filter(Boolean).join(' / '),paymentState(r),op,bankFee(l),ltRate(l),ltCommission(l),ltDebt(l)]);
 }
 data.push(['Р Р°СЃС…РѕРґ РїРѕ РІР°Р»СЋС‚Р°Рј Р±РµР· РєРѕРјРёСЃСЃРёР№',null,null,null,null,null,null,...currencies.map(c=>total(ls.filter(l=>operation(l)==='РћРїР»Р°С‚Р°'&&(c==='RUB'||model(l).cur===c)),c==='RUB'?base:l=>l.amount))]);
 data.push(['Р”РѕР»Рі Р›РўР“Р¤ РїРѕ Р›РўРўРљ',total(ls.filter(l=>operation(l)==='Р›РўРўРљ'),ltDebt)]);
 data.push([],['РћСЃС‚Р°Р»РѕСЃСЊ РѕРїР»Р°С‚РёС‚СЊ Р±РµР· РєРѕРјРёСЃСЃРёРё',b.unpaid],['РћР¶РёРґР°РµРјС‹Рµ РєРѕРјРёСЃСЃРёРё',b.fees],['РС‚РѕРіРѕ Рє РѕРїР»Р°С‚Рµ, RUB',b.expense],['Р РµР·РµСЂРІ',b.reserve],['РџРѕСЃР»Рµ РѕРїР»Р°С‚',calc(b.after)],['РџСЂРѕРіРЅРѕР·РёСЂСѓРµРјС‹Р№ РѕСЃС‚Р°С‚РѕРє',calc(b.forecast)]);
 for(const x of currencyBreakdown(b))data.push([x.c,val(x.balance),'РџРѕС‚СЂРµР±РЅРѕСЃС‚СЊ',x.need,'РџРѕСЃР»Рµ РѕРїР»Р°С‚',calc(x.rest)]);
 const wb=XLSX.utils.book_new(),ws=XLSX.utils.aoa_to_sheet(data);ws['!cols']=data[5].map((h,i)=>({wch:Math.max([36,19,24,24,30,18,14][i]||20,h.length+6)}));ws['!autofilter']={ref:'A6:U'+(6+ls.length)};XLSX.utils.book_append_sheet(wb,ws,'РџР»Р°РЅ РЅР° '+fmt(date));XLSX.writeFile(wb,'Р РµРµСЃС‚СЂ СЃС‡РµС‚РѕРІ вЂ” '+fmt(date)+'.xlsx');
}
document.addEventListener('click',e=>{const el=e.target.closest('[data-action]');if(!el)return;const a=el.dataset.action,id=el.dataset.id,r=by(id),l=line(id);
 switch(a){
 case 'docs':showEvidence(r);break;
 case 'preview':{const [rid,index]=id.split('|');showEvidence(by(rid),index);break}
 case 'hideEvidence':evidence.close();break;
 case 'bank':selectBank(r);break;
 case 'appendExample':sel.clear();sel.add(id);prepare();break;
 case 'mergeOrders':changeOrders(reg(id));break;
 case 'splitOrder':{const g=reg(l.reg);changeOrders(g,g.rows.find(x=>x.lid===id));break}
 case 'review':case 'recheck':
  commitChange(()=>warningEvent(a,id)).then(next=>next()).catch(err=>{dialog.close();notify(err.message)});break;
 case 'ack':case 'receiveFile':case 'bankSent':
  commitChange(()=>exchange(a,id)).then(next=>next()).catch(err=>{dialog.close();notify(err.message)});break;
 case 'sendOrder':{
  commitChange(()=>sendOrder(reg(id))).then(next=>next()).catch(err=>{dialog.close();notify(err.message)});
  break;
 }case 'columns':showCurrencies=!showCurrencies;if(!showCurrencies)for(const c of currencies)selections.get('plan')?.delete('Р Р°СЃС…РѕРґ, '+c);render();break;case 'close':dialog.close();break;case 'plan':case 'requests':go(a);break;case 'detail':detail(r);break;case 'edit':editRequest(r);break;case 'create':editRequest();break;case 'editLine':editLine(l);break;case 'extra':editLine();break;case 'reg':openReg(reg(id));break;case 'pay':payment(l);break;case 'add':add([...sel]);break;case 'addOne':add([id]);break;case 'prepare':prepare();break;case 'exportRegister':exportRegister(reg(id));break;case 'export':exportPlan();break;
 case 'approve':{const rs=db.requests.filter(r=>sel.has(r.id)&&r.status==='РќР° СЃРѕРіР»Р°СЃРѕРІР°РЅРёРё');if(!rs.length)return notify('Р’С‹Р±РµСЂРёС‚Рµ Р·Р°СЏРІРєРё РЅР° СЃРѕРіР»Р°СЃРѕРІР°РЅРёРё');modal('РЎРѕРіР»Р°СЃРѕРІР°С‚СЊ Р·Р°СЏРІРєРё','<p>'+rs.map(r=>E(r.id)).join(', ')+'</p>','РЎРѕРіР»Р°СЃРѕРІР°С‚СЊ',()=>{rs.forEach(r=>{r.status='Р—Р°С„РёРєСЃРёСЂРѕРІР°РЅРѕ';audit(r,'Р—Р°СЏРІРєР° СЃРѕРіР»Р°СЃРѕРІР°РЅР°')});sel.clear()});break}
 case 'remove':modal('РСЃРєР»СЋС‡РёС‚СЊ РёР· РїР»Р°РЅР°','<div class="fields">'+field('РџСЂРёС‡РёРЅР°','reason','','text','required')+'</div>','РСЃРєР»СЋС‡РёС‚СЊ',v=>{const r=by(l.rid);if(r){r.note=v.reason;audit(r,'РСЃРєР»СЋС‡РµРЅР° РёР· РїР»Р°РЅР° В· '+v.reason)}db.lines=db.lines.filter(x=>x.id!==id);sel.delete(id)});break;

 case 'balance':showDay();break;
 case 'jumpDay':dialog.close();date=id;sel.clear();render();break;
 case 'versions':showVersions(id);break;
 case 'reconcile':showReconcile(id||date);break;
 case 'demoCents':commitChange(()=>{db.checkedCents=!db.checkedCents}).then(()=>showReconcile(DAY)).catch(err=>notify(err.message));break;

 }
});
document.addEventListener('change',e=>{const el=e.target;if(el.dataset.select){el.checked?sel.add(el.dataset.select):sel.delete(el.dataset.select);render();return}
 switch(el.id){case 'day':if(!el.value)return;date=el.value;break;case 'cur':currency=el.value;break;case 'who':who=el.value;break;case 'status':status=el.value;break;case 'urg':urgent=el.value;break;case 'openOnly':onlyOpen=el.checked;break;case 'due':due=el.value;break;default:return}sel.clear();render()});
document.addEventListener('input',e=>{if(e.target.id==='search'){q=e.target.value;sel.clear();render();document.querySelector('#search').focus()}});
window.addEventListener('hashchange',()=>{sel.clear();q=who=currency=status=due='';urgent='';onlyOpen=false;render()});
window.addEventListener('storage',e=>{if(e.key===KEY&&e.newValue){savedState=e.newValue;db=JSON.parse(e.newValue);if(dialog.open)dialog.close();sel.clear();render();notify('Р”Р°РЅРЅС‹Рµ РѕР±РЅРѕРІР»РµРЅС‹ РІ РґСЂСѓРіРѕР№ РІРєР»Р°РґРєРµ')}});
document.addEventListener('change',e=>{
 const el=e.target;
 if(!el.dataset.bank)return;
 const r=el.name==='requestBank'
  ? {company:el.form.elements.company.value.trim(),cur:el.form.elements.cur.value}
  : by(el.dataset.bank);
 el.nextElementSibling.innerHTML=bankInfo(bankOf(r,el.value));
});
if (!db.invoiceRules||!db.appendExample) {
 seedOrders();
 enrichExamples();
 seedPaymentExamples();
 seedAppendExample();
 migrate();save();
} else if(db.labelsVersion!==8){migrate();save()} else {
 render();
}
