'use strict';
const DAY='2026-12-09', KEY='sup-planner-v1', currencies=['RUB','CNY','USD','EUR','TRY','INR','GEL'];
const urgencyLabels = ['Обычный платёж','Запрос срочности в черновике','Срочность на согласовании','Срочный платёж'];
const urgencyOf = r => r.urgencyLabel || urgencyLabels[r.urgent ? 3 : 0];
const operations=['Оплата','Резерв','ЛТТК'];
const demo=[['Северная логистика','RUB',184500,1],['Вектор Транс','CNY',12400,12.4],['Балтик Карго','USD',3800,86],['Терминал Восточный','RUB',96000,1],['Кавказ Транзит','GEL',2100,32],['Линия Сервис','EUR',760,93],['Автопарк № 7','RUB',42000,1],['Волга Экспресс','RUB',78000,1]];
const clone=o=>JSON.parse(JSON.stringify(o)), uid=()=>crypto.randomUUID(), rnd=n=>Math.round((n+Number.EPSILON)*100)/100;
function initial(){
 const requests=demo.map(([company,cur,amount,rate],i)=>({id:'ЗП-'+(1264+i),company,cur,amount,rate,owner:['А. Васин','Д. Назарова','Т. Корнилова'][i%3],deal:i===6?'':'LT'+(113312+i),internal:i===6?'':'LT'+(113312+i)+'R1',invoice:'СЧ-'+(418+i),docDate:'2026-12-07',due:i===2?'2026-12-08':DAY,source:i===6?'Ручная':'Из сделки',status:i>=6?'На согласовании':'Одобрена',urgent:i===2,comment:['Доставка груза','По договору перевозки','Оплата фрахта'][i%3],act:i%3?'Получен':'Ожидается',actDate:i%3?'':'2026-12-14',author:['А. Васин','Д. Назарова','Т. Корнилова'][i%3],createdAt:'2026-12-06',plannedPayment:i%2===0,readiness:i===6?'':i%3?'Факт':'План',kind:'Расход',paymentType:'Оплата поставщику',paymentCode:'',history:[]}));
 const lines=requests.slice(0,5).map((r,i)=>({id:uid(),rid:r.id,date:DAY,amount:r.amount,rate:r.rate,owner:r.owner,note:'',act:r.act,actDate:r.actDate,fee:0}));
 return {requests,lines,regs:[],balances:{[DAY]:{bank:2450000,vtb:250000,plan:600000,fact:480000,mode:'Факт'}}};
}
let db=JSON.parse(localStorage.getItem(KEY)||'null')||initial(),date=DAY,sel=new Set(),q='',who='',currency='',status='',urgent='',onlyOpen=false,due='',timer;
// Older local plans stored display sections. Keep only the accounting treatment.
function operation(l){return l.operation || (['Резерв','ЛТТК'].includes(l.group)?l.group:'Оплата')}
const by=id=>db.requests.find(r=>r.id===id), line=id=>db.lines.find(l=>l.id===id), reg=id=>db.regs.find(g=>g.id===id);
const cash=(n,c='RUB')=>new Intl.NumberFormat('ru-RU',{style:'currency',currency:c,maximumFractionDigits:2}).format(n);
const fmt=d=>d?d.split('-').reverse().join('.'):'—', E=v=>String(v??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
const flat=()=>db.regs.filter(g=>!g.withdrawn).flatMap(g=>g.rows), paid=id=>rnd(flat().filter(x=>x.rid===id).reduce((s,x)=>s+(x.paid||0),0));
const spent=id=>rnd(db.lines.filter(l=>l.rid===id).reduce((s,l)=>s+l.amount,0));
// Один и тот же счёт может встретиться в разных реестрах и в разных заявках.
function invoiceKeys(r) {
 const keys=['request:'+r.id];
 if(r.sourceAccountId||r.internal)keys.push('account:'+(r.sourceAccountId||r.internal));
 if(r.company&&r.invoice&&r.docDate){
  const number=r.invoice.toUpperCase().replace(/[№\s]/g,'');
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
 if(active)return 'Счёт уже включён в '+active.g.id+' · '+active.name+'. Повторная передача заблокирована.';
 const other=flat().find(x=>x.rid&&x.rid!==r.id&&x.paid&&sameInvoice(r,by(x.rid)));
 if(other)return 'Оплата по этому счёту уже учтена в '+other.rid+'. Проверьте исходную заявку.';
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
   if(keys.has(key))throw Error('Счёт '+r.invoice+' выбран дважды. Оставьте одну строку.');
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
    return 'Поручение заменено или ID повторяется. Проверьте состав реестра.';
   ids.add(id);
  }
  verifyInvoices(g.rows.filter(x=>x.rid).map(x=>by(x.rid)));
  for(const x of g.rows){
   if(!x.rid)continue;
   const r=by(x.rid);
   const reason=blockReason(r,x);
   if(reason)return reason;
   if(x.amount>debt(r))return 'Сумма превышает остаток по '+r.id+'. Обновите реестр.';
  }
 }catch(err){return err.message}
 return '';
}
function orderNotice(r){
 const active=activeOrder(r);
 if(!active)return '';
 return '<small>'+btn(active.g.id+' · '+active.name,'reg',active.g.id,'link')+'</small>';
}
function paymentSummary(r){
 const active=activeOrder(r);
 const blocked=blockReason(r);
 return '<div class="bankBlock"><b>Долг '+cash(debt(r),r.cur)+'</b> · Доступно для нового плана '+cash(available(r),r.cur)+
  (active?'<p>'+btn(active.g.id+' · '+active.name,'reg',active.g.id,'link')+' · Повторная передача заблокирована до завершения или отзыва.</p>':blocked?'<p>'+E(blocked)+'</p>':'')+'</div>';
}
function currentRow(l){
 return l.reg?reg(l.reg)?.rows.find(x=>x.lid===l.id):null;
}
function canTransfer(l){
 return !l.reg&&operation(l)!=='Резерв'&&(!l.rid||!blockReason(by(l.rid)));
}
function sendOrder(g){
 if(reg(g.id)!==g||g.withdrawn||g.sent||g.rows.some(x=>x.paid||x.final||x.cur!=='RUB'||!x.account))throw Error('Реестр недоступен для отправки.');
 const conflict=exportConflict(g);
 if(conflict)throw Error(conflict);
 for(const [name,items] of orders(g)){
  const exportId=items[0].exportId;
  for(const x of items){
   x.exportId=exportId;
   audit(by(x.rid),g.id+' · '+name+' создано в 1С · демо');
  }
 }
 g.sent=true;
 logOrders(g,'ПП созданы в 1С · демо',[],orderSnapshot(orders(g)));
 return ()=>openReg(g);
}
// Восстанавливаем целый остаток в старых черновиках. Проведённые суммы остаются в истории.
function normalizePlans(){
 const kept=new Map();
 db.lines=db.lines.filter(l=>{
  if(l.reg||!l.rid)return true;
  const r=by(l.rid);
  if(!r)return true;
  if(kept.has(r.id)){
   const first=kept.get(r.id);
   first.fee=rnd((first.fee||0)+(l.fee||0));
   audit(r,'Ранее запланированная часть от '+fmt(l.date)+' включена в единый остаток. '+(l.note||''));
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
const balance=()=>db.balances[date]||{bank:0,vtb:0,plan:0,fact:0,mode:'Факт'};
const lines=()=>db.lines.filter(l=>l.date===date), route=()=>location.hash.slice(1)||'requests';
const model=l=>by(l.rid)||{id:'',company:l.title,cur:'RUB',amount:l.amount,comment:'',owner:'Финансы'};
const base=l=>rnd(l.amount*l.rate), cost=l=>rnd(base(l)+(l.fee||0)), total=(ls,fn)=>rnd(ls.reduce((a,l)=>a+fn(l),0));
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
  if(snapshot!==savedState||localStorage.getItem(KEY)!==snapshot)throw Error('Данные изменились. Обновите страницу и проверьте реестр.');
  try{
   const next=await change();
   if(localStorage.getItem(KEY)!==snapshot)throw Error('Данные изменились. Обновите страницу и проверьте реестр.');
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
 dialog.innerHTML='<form><div class="bar"><h2>'+E(title)+'</h2>'+btn('Закрыть','close')+'</div>'+body+'<footer>'+btn('Закрыть','close')+(ok?'<button class="primary">'+E(ok)+'</button>':'')+'</footer></form>';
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
   err=new Error('Недостаточно места в браузере. Уменьшите размер вложений.');
  }
 const n=document.createElement('p');n.className='note';n.textContent=err.message;dialog.querySelector('.error')?.remove();n.classList.add('error');e.target.querySelector('footer').before(n)}};
}
function go(hash){if(route()===hash)render();else location.hash=hash}
function audit(r,text){if(r)r.history.unshift(new Date().toLocaleString('ru-RU')+' · '+text)}
function reqState(r){const p=paid(r.id);return p>=r.amount?'Оплачено':p>0?'Частично оплачено':flat().some(x=>x.rid===r.id)?'Передано':r.status}
function state(l){if(!l.reg)return l.rid&&blockReason(by(l.rid))?'Заблокировано':'К оплате';const x=currentRow(l);return x?.paid>=x?.amount?'Оплачено':x?.final||x?.paid?'Частично оплачено':'Передано'}
function check(id,disabled=false){return '<input aria-label="Выбрать '+E(id)+'" data-select="'+E(id)+'" type="checkbox" '+(sel.has(id)?'checked ':'')+(disabled?'disabled':'')+'>'}
function reqMatch(r,l){return (!q||[r.id,r.company,r.invoice,r.internal,r.deal].some(v=>String(v||'').toLowerCase().includes(q.toLowerCase())))&&(!who||(l?.owner||r.owner)===who)&&(!currency||r.cur===currency)&&(!status||(l?state(l)===status:[r.status,paymentState(r),reqState(r)].includes(status)))&&(!urgent||urgencyOf(r)===urgent)&&(!due||(r.due&&r.due<=due))&&(!onlyOpen||(l?canTransfer(l):available(r)>0))}
function filterBar(plan){return '<div class="filters"><input aria-label="Поиск" id="search" type="search" placeholder="Поиск по счёту, сделке или контрагенту" value="'+E(q)+'"><select aria-label="Ответственный" id="who">'+opts([...new Set([...db.requests.map(r=>r.owner),...db.lines.map(l=>l.owner)])],who,'Все ответственные')+'</select><select id="cur" aria-label="Валюта">'+opts(currencies,currency,'Все валюты')+'</select><select aria-label="Статус" id="status">'+opts(plan?['К оплате','Заблокировано','Передано','Частично оплачено','Оплачено']:['На согласовании','Из сделки','Одобрена','Возвращена','Отложено','Передано','Не оплачено','Частично оплачено','Оплачено'],status,'Все статусы')+'</select><label>Срок до <input type="date" id="due" value="'+E(due)+'"></label><select id="urg" aria-label="Срочность">'+opts(urgencyLabels,urgent,'Любая срочность')+'</select><label><input id="openOnly" type="checkbox" '+(onlyOpen?'checked':'')+'> Есть остаток</label></div>'}
function metrics(){const b=balance(),ls=lines(),available=b.bank+b.vtb+(b.mode==='Факт'?b.fact:b.plan),expense=total(ls.filter(x=>!['ЛТТК','Резерв'].includes(operation(x))),cost),reserve=total(ls.filter(x=>operation(x)==='Резерв'),cost);return '<div class="metrics">'+[['Доступные средства',available,'С учётом поступлений'],['План к оплате',expense,'С комиссиями'],['Резерв',reserve,'Неснижаемый остаток'],['Остаток после оплаты',available-expense-reserve,'Прогноз на '+fmt(date)]].map(([t,n,d])=>'<div class="metric">'+t+'<b>'+cash(n)+'</b><small>'+d+'</small></div>').join('')+'</div>'}
function moneyCells(r,l){return '<td class="num"><b>'+cash(l.amount,r.cur)+'</b>'+(l.planAmount>l.amount?'<small>По плану '+cash(l.planAmount,r.cur)+'</small>':'')+'<small>'+cash(base(l))+' · курс '+E(l.rate)+'</small>'+(l.fee?'<small>Комиссия '+cash(l.fee)+'</small>':'')+'</td>'}
// Учебный справочник повторяет структуру bankDetails контрагента AMTDL.
const demoBanks = {
  'Альфа-Банк': ['044525593', '30101810200000000593', 'ALFARUMM'],
  'ВТБ': ['044525187', '30101810700000000187', 'VTBRRUMM'],
  'Сбербанк': ['044525225', '30101810400000000225', 'SABRRUMM']
};
const contractors = demo.map(([name, currency], index) => {
  const details = [];
  function add(bankName, cur, suffix) {
    const [bic, correspondent, swift] = demoBanks[bankName];
    const code = {RUB:'810', CNY:'156', USD:'840', EUR:'978', GEL:'981'}[cur];
    const settlementAccount = '40702' + code + '00000000' + suffix;
    details.push({bankName, settlementAccount, cur, bic, correspondent, swift});
  }
  add(index === 1 ? 'Альфа-Банк' : 'ВТБ', 'RUB', index === 1 ? '0421' : String(1784 + index));
  add('Сбербанк', 'RUB', String(6100 + index));
  if (currency !== 'RUB') {
    add('Альфа-Банк', currency, String(3520 + index));
    add('ВТБ', currency, String(4110 + index));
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
  if (!bank) return '<small>Счёт получателя не выбран</small>';
  const routing = bank.cur === 'RUB'
    ? 'БИК '+bank.bic+' · К/с '+bank.correspondent
    : 'SWIFT '+bank.swift;
  return '<div class="bankInfo"><b>'+E(bank.bankName)+'</b> · '+E(bank.cur)+
    '<br>Р/с '+E(bank.settlementAccount)+'<small>'+E(routing)+'</small></div>';
}
function bankSelect(r, name) {
  const choices = accounts(r);
  const placeholder = choices.length ? 'Выберите банк и счёт' : 'Нет реквизитов в '+r.cur;
  if (!choices.length) return '<small class="note">У контрагента нет счёта в '+E(r.cur)+'. Для передачи нужны реквизиты из справочника.</small>';
  return '<label class="bankPick">Банк получателя · '+E(r.cur)+
    '<select data-bank="'+E(r.id)+'" name="'+name+'"><option value="">'+E(placeholder)+'</option>'+
    choices.map(b=>'<option value="'+b.settlementAccount+'" '+(r.bankNumber===b.settlementAccount?'selected':'')+'>'+
      E(b.bankName)+' · '+b.settlementAccount+'</option>').join('')+
    '</select><span class="bankPreview">'+bankInfo(bankOf(r))+'</span></label>';
}
function setBank(r, bank) {
  if (bank && r.bankNumber !== bank.settlementAccount) {
    r.bankNumber = bank.settlementAccount;
    audit(r,'Выбран счёт получателя · '+bank.bankName+' · '+r.bankNumber);
  }
}
function selectBank(r) {
  modal('Реквизиты · '+r.company,
    '<p>'+E(r.id)+' · '+E(r.invoice)+' · '+cash(r.amount,r.cur)+'</p>'+
    bankSelect(r,'bank')+'<small>Учебные реквизиты контрагента. Выбор действует для следующих платежей.</small>',
    accounts(r).length?'Сохранить':null,v=>{
      const bank=bankOf(r,v.bank);
      if(!bank)throw Error('Для оплаты нужен счёт контрагента в валюте платежа.');
      setBank(r,bank);
    });
}
function requestDocs(r) {
  return [...(r.documents||[]), ...(r.file?[r.file]:[])];
}
function sampleDoc(r,title,origin) {
  const content = [title,'Учебный документ',r.company,r.deal && 'Сделка '+r.deal,
    r.internal && 'Расходный счёт '+r.internal,'Счёт поставщика '+r.invoice+' от '+fmt(r.docDate),
    r.comment,'Сумма '+cash(r.amount,r.cur)].filter(Boolean).join('\n');
  return {name:title+'.txt',origin,content,data:'data:text/plain;charset=utf-8,'+encodeURIComponent(content)};
}
function enrichExamples() {
  if (db.sourceExamples) return;
  for (const r of db.requests) {
    if (!demo.some(([name],i)=>r.id==='ЗП-'+(1264+i)&&name===r.company) && !/^LT00900[0-3]PR$/.test(r.id)) continue;
    if (r.deal) {
      r.dealId=r.deal.slice(2);
      r.sourceAccountId=r.internal;
      if(r.id==='ЗП-1264'||r.id==='ЗП-1265')r.status='Из сделки';
    }
    const example=db.regs.flatMap(g=>g.rows).find(x=>x.rid===r.id&&/^ПП 8[12]-1$/.test(x.order));
    r.contract=example?.contract || (r.deal?'Договор № '+r.dealId.slice(-3):'');
    const bank=accounts(r)[0];
    if(bank && r.id!=='ЗП-1265')r.bankNumber=bank.settlementAccount;
    r.documents??=[];
    if(!r.file&&!r.documents.length){
      r.documents.push(sampleDoc(r,'Счёт '+r.invoice,r.internal?'Расходный счёт':'Заявка'));
      if(r.deal)r.documents.push(sampleDoc(r,'Заявка на перевозку '+r.deal,'Сделка'));
      if(r.act==='Получен')r.documents.push(sampleDoc(r,'Акт по счёту '+r.invoice,r.internal?'Расходный счёт':'Заявка'));
    }
    if(example&&bank&&example.account===bank.bankName+' · '+bank.settlementAccount.slice(-4)){
      example.bank=clone(bank);
      example.documentNames=requestDocs(r).map(f=>f.name);
      example.account=bank.settlementAccount;
    }
  }
  db.sourceExamples=true;
}
function dealLink(r) {
  if(!r?.deal)return '—';
  return '<a class="sourceLink" href="#deal/'+encodeURIComponent(r.dealId||r.deal)+'" target="_blank" rel="noopener">'+E(r.deal)+' ↗</a>';
}
function docLinks(r) {
  const docs=requestDocs(r);
  return docs.length?docs.map((f,i)=>'<div class="attachment"><span>'+
    (f.content?btn(f.name,'preview',r.id+'|'+i,'link'):fileLink(f))+
    '<small>'+E(f.origin||'Заявка')+'</small></span>'+(f.content?'<a download="'+E(f.name)+'" href="'+E(f.data)+'">Скачать</a>':'')+'</div>').join(''):'<small>Нет вложений</small>';
}
function docButton(r) {
  if(!r?.id)return '—';
  const n=requestDocs(r).length;
  return n?btn('Документы · '+n,'docs',r.id,'link'):'<small>Нет вложений</small>';
}
function showEvidence(r, index) {
  const f=requestDocs(r)[index];
  evidence.innerHTML='<div class="bar"><h2>'+E(f?.name||'Документы · '+r.id)+'</h2>'+btn('Закрыть','hideEvidence')+'</div>'+
    (f?'<pre>'+E(f.content)+'</pre>'+fileLink(f):docLinks(r));
  if(!evidence.open)evidence.showModal();
}
function dealPage(){
  const id=location.hash.slice('#deal/'.length);
  const rows=db.requests.filter(r=>r.deal&&encodeURIComponent(r.dealId||r.deal)===id);
  if(!rows.length)return '<h1>Сделка не найдена</h1>';
  return '<div class="top"><h1>Сделка '+E(rows[0].deal)+'</h1></div><section class="panel"><div class="bar"><h2>Расходные счета</h2></div>'+
    table(['Расходный счёт','Готовность','Контрагент','Счёт поставщика','Сумма','Заявка на оплату','Документы'],
      rows.map(r=>'<tr><td>'+E(r.internal)+'</td><td>'+E(r.readiness)+'</td><td>'+E(r.company)+'</td><td>'+E(r.invoice)+' · '+fmt(r.docDate)+'</td><td>'+cash(r.amount,r.cur)+'</td><td>'+btn(r.id,'detail',r.id,'link')+'</td><td>'+docButton(r)+'</td></tr>').join(''))+'</section>';
}
function details(r,l){
  const submitted=l?.reg?reg(l.reg)?.rows.find(x=>x.lid===l.id):null;
  const bank=submitted?submitted.bank:bankOf(r);
  const bankLabel=bank?bank.bankName+' · '+bank.settlementAccount.slice(-4):'Выбрать банк';
  const bankCell=submitted?E(bank?bankLabel:submitted.account||'—'):r.id?btn(bankLabel,'bank',r.id,'link'):'—';
  return '<td><b>'+E(r.company)+'</b><small>'+E(l?.owner||r.owner)+'</small></td>'+
    '<td>'+(r.deal?dealLink(r):E(r.source||'—'))+'<small>'+E(r.internal||'')+' '+E(r.readiness||'')+'</small></td>'+
    '<td>'+E(r.invoice||'—')+'<small>'+fmt(r.docDate)+'</small></td>'+
    '<td>'+docButton(r)+'<small>'+E(l?.act||r.act||'—')+((l?.actDate||r.actDate)?' '+fmt(l?.actDate||r.actDate):'')+'</small></td>'+
    '<td>'+bankCell+'</td>';
}
let showCurrencies=false;
function planTable(){
 const ls=lines().filter(l=>reqMatch(model(l),l)),head=['','Заявка','Контрагент / ответственный','Сделка / расходный счёт','Счёт поставщика','Документы / акт','Банк получателя','К оплате','Срок / статус','Комментарий',''];
 const codes=showCurrencies?currencies.filter(c=>c==='RUB'||ls.some(l=>model(l).cur===c)):[];head.splice(8,0,...codes.map(c=>'Расход, '+c));
 return table(head,ls.map(l=>{const r=model(l);return '<tr><td>'+check(l.id,!canTransfer(l))+'</td><td>'+(r.id?btn(r.id,'detail',r.id,'link'):'—')+'</td>'+details(r,l)+moneyCells(r,l)+codes.map(c=>'<td class="num">'+(c==='RUB'?cash(base(l)):r.cur===c?cash(l.amount,c):'—')+'</td>').join('')+'<td>'+tag(operation(l)==='Резерв'?'Резерв':state(l))+(!l.reg&&l.rid?orderNotice(r):'')+(operation(l)==='ЛТТК'?'<small>ЛТТК</small>':'')+'<small>'+deadline(r)+'</small></td><td>'+E(r.comment||'—')+(l.note?'<small>'+E(l.note)+'</small>':'')+'</td><td>'+btn(l.reg?'Открыть реестр':'Редактировать',l.reg?'reg':'editLine',l.reg||l.id,'link')+'</td></tr>'}).join(''))}

function table(h,rows){return '<div class="scroll"><table><thead><tr>'+h.map(x=>'<th>'+E(x)+'</th>').join('')+'</tr></thead><tbody>'+(rows||'<tr><td class="empty" colspan="'+h.length+'">Нет строк по выбранным условиям</td></tr>')+'</tbody></table></div>'}
function incoming(){return table(['','Заявка','Контрагент / ответственный','Сделка / расходный счёт','Счёт поставщика','Документы / акт','Банк получателя','Сумма / доступно','Срок / статус','Комментарий',''],db.requests.filter(r=>reqMatch(r)).map(r=>'<tr><td>'+check(r.id,available(r)<=0&&r.status!=='На согласовании')+'</td><td>'+btn(r.id,'detail',r.id,'link')+(urgencyOf(r)!==urgencyLabels[0]?'<small>'+E(urgencyOf(r))+'</small>':'')+'</td>'+details(r)+'<td class="num">'+cash(r.amount,r.cur)+'<small>'+cash(available(r),r.cur)+'</small>'+orderNotice(r)+'</td><td>'+tag(r.status,r.status==='На согласовании')+'<small>'+E(paymentState(r))+'</small><small>'+deadline(r)+'</small></td><td>'+E(r.comment)+'</td><td>'+btn('Редактировать','edit',r.id,'link')+'</td></tr>').join(''))}
function totals(rows){return currencies.map(c=>{const n=total(rows.filter(x=>x.cur===c),x=>x.amount);return n?cash(n,c):''}).filter(Boolean).join(' · ')}
function render(){
 const p=route()==='plan',regs=route()==='registers';
 nav.innerHTML='<a href="#requests" class="'+(!regs?'active':'')+'">Заявки на оплату</a><a href="#registers" class="'+(regs?'active':'')+'">Реестры на оплату</a>';
 if(route().startsWith('deal/')){view.innerHTML=dealPage();return}
 view.innerHTML='<div class="top"><h1>'+(regs?'Реестры на оплату':'Заявки на оплату')+'</h1><div class="actions">'+(regs?btn('Реестр счетов','plan'):p?btn('Скачать реестр счетов','export')+btn('Параметры дня','balance'):btn('Создать заявку','create','','primary'))+'</div></div>'+(regs?'<section class="panel">'+registers()+'</section>':'<div class="bar"><div class="switch">'+btn('Входящие','requests','',p?'':'on')+btn('Реестр счетов','plan','',p?'on':'')+'</div>'+(p?'<label>Дата плана <input id="day" type="date" value="'+date+'"></label>':'')+'</div>'+(p?metrics():'')+'<section class="panel"><div class="bar"><h2>'+(p?'Счета на '+fmt(date):'Входящие заявки')+'</h2><div class="actions">'+(p?btn(showCurrencies?'Свернуть валюты':'Валютные колонки','columns')+btn('Добавить расход','extra')+btn('Подготовить реестр'+(sel.size?' ('+sel.size+')':''),'prepare','','primary'):btn('Согласовать выбранные','approve')+btn('Добавить в план','add','','primary'))+'</div></div>'+(p?appendExample():'')+filterBar(p)+(p?planTable():incoming())+'</section>');
}
const num=(t,k,n,max)=>field(t,k,n,'number','required min="0.01" step="0.01" '+(max!==undefined?'max="'+max+'"':''));
const zero=(t,k,n)=>field(t,k,n,'number','required min="0" step="0.01"');
function editRequest(r){
 const fresh=!r;r=r||{author:'А. Котова',createdAt:new Date().toLocaleDateString('sv-SE'),plannedPayment:false,id:'ЗП-'+(Math.max(1263,...db.requests.filter(x=>/^ЗП-\d+$/.test(x.id)).map(x=>+x.id.slice(3)))+1),source:'Ручная',owner:'А. Котова',cur:'RUB',amount:1,rate:1,status:'На согласовании',docDate:date,due:date,history:[],act:'Ожидается'};
 const can=fresh||(r.source==='Ручная'&&r.status!=='Одобрена'&&!spent(r.id));
 modal(fresh?'Создать заявку':'Редактировать · '+r.id,'<h3>Данные заявки</h3><fieldset class="fields" '+(can?'':'disabled')+'>'+field('Контрагент','company',r.company,'text','required list="companies"')+'<datalist id="companies">'+opts(contractors.map(c=>c.name))+'</datalist>'+field('Счёт на оплату','invoice',r.invoice)+field('Дата документа','docDate',r.docDate,'date')+field('Оплата до','due',r.due,'date','required')+num('Сумма счёта','amount',r.amount)+pick('Валюта','cur',currencies,r.cur)+field('Комментарий пользователя','comment',r.comment)+field('Документы заявки','attachment','','file','multiple')+'</fieldset>'+(!fresh?docLinks(r):'')+'<div id="requestBank"></div><h3>Обработка финансистом</h3><div class="fields">'+field('Ответственный','owner',r.owner,'text','required')+pick('Состояние акта','act',['Ожидается','Получен','Не требуется'],r.act)+field('Ожидаемая дата акта','actDate',r.actDate,'date')+pick('Решение','status',fresh?['На согласовании']:spent(r.id)>0?[r.status]:['На согласовании','Одобрена','Отложено','Возвращена'],r.status)+field('Заметка / причина решения','note',r.note)+pick('Срочность','urgent',urgencyLabels,urgencyOf(r))+'</div>','Сохранить',async (v,data)=>{
 if(['Возвращена','Отложено'].includes(v.status)&&!v.note.trim())throw Error('Укажите причину решения.');
 const before=clone(r);
 if(can){
  if(spent(r.id)>0&&(+v.amount!==r.amount||r.cur!==v.cur||r.invoice!==v.invoice||r.docDate!==v.docDate||r.company!==v.company.trim()))throw Error('Сначала исключите счёт из плана или отзовите реестр.');
  const files=await Promise.all(data.getAll('attachment').filter(f=>f.size).map(fileData));
  if(r.company!==v.company.trim()||r.cur!==v.cur)delete r.bankNumber;
  Object.assign(r,{company:v.company.trim(),invoice:v.invoice,docDate:v.docDate,due:v.due,amount:+v.amount,cur:v.cur,comment:v.comment,documents:[...(r.documents||[]),...files]});
 }
 setBank(r,bankOf(r,v.requestBank));
 Object.assign(r,{owner:v.owner,act:v.act,actDate:v.actDate,status:v.status,note:v.note,urgencyLabel:v.urgent,urgent:v.urgent===urgencyLabels[3]});if(fresh)db.requests.unshift(r);audit(r,fresh?'Заявка передана финансисту':changes(before,r));notify('Заявка сохранена')});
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
function changes(a,b){const names={owner:'Ответственный',amount:'Сумма',rate:'Курс',operation:'Учёт суммы',note:'Заметка',date:'Дата плана',act:'Акт',actDate:'Срок акта',status:'Решение',invoice:'Номер счёта',company:'Контрагент',due:'Оплата до',comment:'Комментарий',cur:'Валюта',docDate:'Дата документа',fee:'Комиссия',urgent:'Срочность'};return Object.keys(names).filter(k=>String(a[k]??'')!==String(b[k]??'')).map(k=>names[k]+' · '+(a[k]||'—')+' → '+(b[k]||'—')).join(', ')||'Данные сохранены'}
function fileData(file){if(file.size>500000)throw Error('В мокапе поддерживаются файлы до 500 КБ.');return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve({name:file.name,data:reader.result});reader.onerror=()=>reject(Error('Не удалось открыть файл'));reader.readAsDataURL(file)})}
function deadline(r){
 const late=r.overdue??(r.due&&r.due<DAY&&['Одобрена','Из сделки'].includes(r.status)&&paid(r.id)<r.amount);
 return fmt(r.due)+(late?' · Просрочено':'');
}
function paymentState(r){
 if(paid(r.id)>=r.amount)return 'Оплачено';
 if(paid(r.id)>0)return 'Частично оплачено';
 return ['Одобрена','Из сделки'].includes(r.status)?'Не оплачено':'После согласования';
}
function sourceDetails(r){
 const fields=[
  ['Срочность',urgencyOf(r)],['Инициатор',r.author],['Ответственный',r.owner],['Создан',fmt(r.createdAt)],
  ['Оплата до',deadline(r)],['Курс заявки',r.rate],['Валюта заявки',r.cur],
  ['Плановый платёж',r.plannedPayment==null?'—':r.plannedPayment?'Да':'Нет'],
  ['Готовность счёта',r.readiness],['Статус заявки',r.status],['Статус оплаты',paymentState(r)],
  ['Вид платежа',r.kind],['Тип платежа',r.paymentType],['Код платежа',r.paymentCode]
 ];

 return '<h3>Реквизиты заявки</h3><dl class="facts">'+fields.map(([k,v])=>'<div><dt>'+E(k)+'</dt><dd>'+E(v??'—' )+'</dd></div>').join('').replaceAll('<dd></dd>','<dd>—</dd>')+'</dl><h3>Документы</h3>'+docLinks(r);
}
function detail(r){
 const allocations=db.regs.filter(g=>g.rows.some(x=>x.rid===r.id));const onPlan=db.lines.filter(x=>x.rid===r.id&&!x.reg);
 modal(r.id+' · '+r.company,'<p>'+E(r.source)+' · '+dealLink(r)+' · '+E(r.contract||'Без договора')+'</p><p>Расходный счёт '+E(r.internal||'—')+' · Счёт на оплату '+E(r.invoice||'—')+' · '+fmt(r.docDate)+'</p><p>Сумма <b>'+cash(r.amount,r.cur)+'</b> · Оплачено <b>'+cash(paid(r.id),r.cur)+'</b> · Остаток <b>'+cash(r.amount-paid(r.id),r.cur)+'</b></p><p>'+E(r.comment)+' '+E(r.note||'')+'</p>'+paymentSummary(r)+'<div class="bankBlock"><div class="bar"><b>Банк получателя</b>'+btn('Выбрать банк','bank',r.id,'link')+'</div>'+bankInfo(bankOf(r))+'</div>'+sourceDetails(r)+'<div class="actions">'+btn('Редактировать заявку','edit',r.id)+(available(r)>0?btn('Добавить в план','addOne',r.id):'')+'</div><h3>План и реестры</h3>'+onPlan.map(l=>'<p>'+fmt(l.date)+' · '+cash(l.amount,r.cur)+' · '+btn('Редактировать строку','editLine',l.id,'link')+'</p>').join('')+allocations.map(g=>'<p>'+btn(g.id,'reg',g.id,'link')+' · '+fmt(g.date)+' · '+g.rows.filter(x=>x.rid===r.id).map(x=>E(orderName(g,x))+' · '+cash(x.amount,x.cur)).join(', ')+'</p>'+paymentList(g.rows.filter(x=>x.rid===r.id))).join('')+(!onPlan.length&&!allocations.length?'<p>Пока нет строк плана</p>':'')+'<h3>История заявки</h3><div class="history">'+(r.history.map(h=>'<p>'+E(h)+'</p>').join('')||'Заявка создана')+'</div>');
}
function fileLink(f){return f?'<a download="'+E(f.name)+'" href="'+E(f.data)+'">'+E(f.name)+'</a>':''}
function paymentList(rows){return rows.flatMap(x=>(x.payments||[]).map(p=>'<p>Оплата из 1С № '+E(p.no)+' · '+fmt(p.date)+' · '+cash(p.amount,x.cur)+' '+fileLink(p.file)+'</p>')).join('')}
function editLine(l,r){
 const fresh=!l,extra=!r&&!l?.rid;r=r||model(l||{title:'',amount:0});const max=extra?undefined:debt(r);
 if(!extra&&blockReason(r))return notify(blockReason(r));
 l=l||{id:uid(),rid:r.id,date,amount:max||1,rate:r.rate||1,owner:r.owner,operation:extra?'Резерв':'Оплата',act:r.act||'Не требуется',actDate:r.actDate||'',note:'',fee:0};
 if(l.reg)return openReg(reg(l.reg));
 modal(fresh?(extra?'Добавить расход':'Добавить в план · '+r.id):'Строка плана · '+r.company,'<h3>'+E(r.company||'Операция без заявки')+'</h3><div class="fields">'+(extra?field('Наименование операции','title',l.title,'text','required'):'')+field('Дата плана','date',l.date,'date','required')+pick('Учёт суммы','operation',extra?operations:['Оплата','ЛТТК'],operation(l))+(extra?num('Сумма расхода, RUB','amount',l.amount):'<label>Весь неоплаченный остаток<input readonly value="'+cash(max,r.cur)+'"></label>')+num('Плановый курс к RUB','rate',l.rate)+zero('Комиссия, RUB','fee',l.fee)+field('Ответственный','owner',l.owner,'text','required')+pick('Акт','act',['Ожидается','Получен','Не требуется'],l.act)+field('Срок получения акта','actDate',l.actDate,'date')+field('Заметка финансиста','note',l.note)+'</div>'+(!fresh?'<p>'+btn('Исключить из плана','remove',l.id)+' '+(l.rid?btn('Открыть заявку','detail',l.rid):'')+'</p>':''),'Сохранить',v=>{
 if(r.cur==='RUB'&&+v.rate!==1)throw Error('Для RUB курс равен 1.');
 const before=clone(l);Object.assign(l,v,{amount:extra?+v.amount:max,rate:+v.rate,fee:+v.fee});if(fresh)db.lines.push(l);audit(by(l.rid),fresh?'Включена в план на '+fmt(l.date):changes(before,l));date=l.date;sel.clear();go('plan');notify('План сохранён')});
}
function add(ids){
 const rs=ids.map(by).filter(Boolean);if(!rs.length)return notify('Выберите заявки для плана');
 try{verifyInvoices(rs)}catch(err){return notify(err.message)}
 const blocked=rs.find(r=>blockReason(r));
 if(blocked)return notify(blockReason(blocked));
 if(rs.some(r=>available(r)<=0))return notify('У одной из заявок нет доступного остатка');
 if(rs.length===1)return editLine(null,rs[0]);
 modal('Добавить заявки в план','<p>'+rs.map(r=>E(r.id)+' · '+cash(available(r),r.cur)).join('<br>')+'</p>'+field('Дата плана','date',date,'date','required'),'Добавить',v=>{date=v.date;for(const r of rs){db.lines.push({id:uid(),rid:r.id,date,amount:available(r),rate:r.rate,owner:r.owner,act:r.act,actDate:r.actDate,note:r.note||'',fee:0});audit(r,'Включена в план на '+fmt(date))}sel.clear();go('plan')});
}
function preparedRow({r,l,bank,amount},payer){
 return {...clone(l),lid:l.id,planAmount:l.amount,amount,bank:bank&&clone(bank),account:bank?.settlementAccount,payer,
  contract:r.contract,company:r.company,cur:r.cur,invoice:r.invoice,internal:r.internal,deal:r.deal,dealId:r.dealId,
  docDate:r.docDate,due:r.due,comment:r.comment,urgencyLabel:l.rid?urgencyOf(r):'',
  documentNames:requestDocs(r).map(f=>f.name),paid:0,payments:[]};
}
function reserveRow(item,g,name,id){
 const {l,r,bank,amount,row}=item;
 l.planAmount=l.amount;
 l.amount=amount;
 l.reg=g.id;
 setBank(r,bank);
 Object.assign(row,{reg:g.id,order:name,exportId:id});
 g.rows.push(row);
 audit(by(l.rid),'Передана в '+g.id+' · '+name+' · '+cash(amount,r.cur));
}
function freshRegister(){
 let id='РП-'+String(db.regs.length+1).padStart(3,'0');
 db.nextRegister??=100;
 while(reg(id))id='РП-'+String(++db.nextRegister);
 return {id,date,rows:[]};
}
function nextOrderName(g,offset=0){
 const names=new Set(orders(g).map(([name])=>name));
 for(const h of g.history||[])for(const o of [...h.before,...h.after])names.add(o.name);
 for(let i=1;;i++){
  const name='ПП '+g.id+'-'+i;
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
  audit(by(x.rid),g.id+' · '+name+' → '+replacement+' · добавлены счета '+items.map(a=>a.r.invoice).join(', '));
 }
 for(const a of items)reserveRow(a,g,replacement,id);
 const after=orderSnapshot([[replacement,[...old,...items.map(a=>a.row)]]]);
 logOrders(g,'Добавление к существующему ПП',before,after,'Из плана · '+items.map(a=>a.r.invoice).join(', '));
}
function prepare(){
 const rows=lines().filter(l=>sel.has(l.id)&&canTransfer(l));
 if(!rows.length)return notify('Выберите строки плана для передачи');
 const fields=rows.map((l,i)=>{
  const r=model(l);
  return '<section class="paymentLine"><div class="fields"><label><span><input type="checkbox" name="use'+i+'" checked> '+E(r.company)+'</span><small>'+E(l.rid||l.title)+' · '+E(r.invoice)+' · '+dealLink(r)+'</small><small>В плане '+cash(l.amount,r.cur)+'</small></label>'+
    num('К оплате, '+r.cur,'a'+i,l.amount,l.amount)+'</div>'+
    (r.id?'<p>'+docButton(r)+' · '+E(r.contract||'Без договора')+'</p>'+bankSelect(r,'bank'+i):'')+'<div id="target'+i+'"></div></section>';
 }).join('');
 const payer=pick('Плательщик и счёт списания','payer',['ЛТГФ · 0112','ЛТГФ · 0374'],'ЛТГФ · 0112');
 const combine=rows.length>1?'<p><label><input type="checkbox" name="combine"> Объединить выбранные счета в одно ПП для 1С</label></p><small id="combineReason"></small>':'';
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
 modal('Подготовить реестр на оплату','<p>Дата оплаты · '+fmt(date)+'</p>'+payer+fields+combine+'<div id="previewTotal" aria-live="polite"></div>','Передать бухгалтерии',v=>{
  const chosen=selected(v);
  if(!chosen.length)throw Error('Выберите хотя бы одну строку.');
  verifyInvoices(chosen.filter(x=>x.r.id).map(x=>x.r));
  for(const {r,l,bank,amount,choice,options,target} of chosen){
   if(line(l.id)!==l||!canTransfer(l)||l.date!==date)throw Error('Строка недоступна для передачи. Проверьте план.');
   if(r.id&&amount>debt(r))throw Error('Изменился остаток по '+r.id);
   if(!(amount>0&&amount<=l.amount))throw Error('Проверьте доступную сумму.');
   if(!r.id)continue;
   if(!['Одобрена','Из сделки'].includes(r.status)||!r.invoice?.trim()||!r.company.trim())
    throw Error('Проверьте согласование и реквизиты '+r.id);
   if(!bank)throw Error('Выберите счёт получателя для '+r.id+' в '+r.cur+'.');
   if(!target&&((options.length&&!choice)||(choice&&choice!=='new')))throw Error('Проверьте выбор ПП для '+r.invoice+'.');
  }
  const {additions,fresh}=destinations(chosen);
  if(v.combine&&(fresh.some(a=>a.choice==='new')||mergeIssue(fresh.map(a=>a.row))))throw Error('Проверьте состав нового ПП.');
  const changed=new Set();
  for(const [t,items] of additions){
   appendToOrder(t,items);
   changed.add(t.g);
  }
  let created;
  if(fresh.length){
   created=freshRegister();
   const commonId=v.combine?uid():null;
   fresh.forEach((a,i)=>reserveRow(a,created,'ПП '+created.id+'-'+(v.combine?1:i+1),commonId||uid()));
   const choices=fresh.filter(a=>a.options.length).map(a=>a.r.invoice);
   logOrders(created,'Передан бухгалтерии',[],orderSnapshot(orders(created)),
    choices.length?'Выбрано отдельное ПП для '+choices.join(', '):'');
   db.regs.unshift(created);
   changed.add(created);
  }
  for(const g of changed){
   const conflict=exportConflict(g);
   if(conflict)throw Error(conflict);
  }
  const focus=created||[...changed][0];
  const result=additions.size?'Изменения сохранены в '+[...new Set([...additions.keys()].map(t=>t.g.id))].join(', ')+
   (created?'. Создан '+created.id+'.':'. Новый реестр не создавался.')+' Скачайте актуальный XLSX.':'';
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
   place.innerHTML=key?'<fieldset class="ppChoice"><legend>Найдено подходящее ПП, ещё не отправленное в 1С</legend>'+
    a.options.map(t=>'<label><input type="radio" required name="dest'+i+'" value="'+E(t.id)+'"><span>Добавить к существующему ПП'+
     '<small>'+E(t.g.id)+' · '+E(t.name)+' · '+totals(t.items)+' · '+E(t.items.map(x=>x.invoice).join(', '))+'</small></span></label>').join('')+
    '<label><input type="radio" required name="dest'+i+'" value="new">Создать отдельное ПП</label></fieldset>':'';
  });
  const {additions,fresh}=destinations(chosen);
  const pending=chosen.some(a=>a.options.length&&!a.target&&a.choice!=='new');
  const box=form.elements.combine;
  const summary=form.querySelector('#previewTotal');
  if(box){
   const reason=fresh.some(a=>a.choice==='new')?'Для выбранного счёта будет создано отдельное ПП.':mergeIssue(fresh.map(a=>a.row));
   box.disabled=!!reason||pending;
   if(box.disabled)box.checked=false;
   box.closest('p').hidden=fresh.length<2||pending;
   form.querySelector('#combineReason').textContent=fresh.length>=2&&!pending?reason:'';
  }
  const remainder=chosen.filter(x=>x.amount<x.l.amount).map(x=>({...x,amount:rnd(x.l.amount-x.amount)}));
  summary.textContent='К передаче · '+(totals(chosen)||'—');
  if(remainder.length)summary.innerHTML+='<small>Остаток '+totals(remainder)+' станет доступен после завершения ПП.</small>';
  for(const [t,items] of additions){
   summary.innerHTML+='<div class="appendPreview">'+E(t.g.id)+' · '+E(t.name)+'<br>'+totals(t.items)+' + '+totals(items)+' → '+totals([...t.items,...items])+
    '<small>Счета '+E([...t.items,...items.map(a=>a.row)].map(x=>x.invoice).join(', '))+' · одно ПП. Прежнее ПП останется в истории.</small></div>';
  }
  if(pending)summary.innerHTML+='<small>Выберите, куда включить каждый счёт.</small>';
  else if(fresh.length)summary.innerHTML+='<small>Новый реестр · '+totals(fresh)+' · ПП '+(box?.checked?1:fresh.length)+'</small>';
  else if(additions.size)summary.innerHTML+='<small>Новый реестр не потребуется.</small>';
  form.querySelector('button.primary').disabled=pending||!chosen.length;
 }
 form.oninput=update;
 update();
}
function exportRegister(g){
 if(reg(g.id)!==g||localStorage.getItem(KEY)!==savedState)return notify('Состав изменился. Откройте реестр заново.');
 if(g.withdrawn)return notify('Реестр отозван');
 if(!g.sent&&!g.rows.some(x=>x.paid||x.final)){
  const conflict=exportConflict(g);
  if(conflict)return notify(conflict);
 }
 const headers=['Реестр','Дата оплаты','Заявка','Ответственный','Сделка №','Счёт СУП','Счёт на оплату','Контрагент','Дата документа','Оплата до','Акт','Срок получения акта','Срочность','К оплате','Валюта','Курс к RUB',...currencies.map(c=>'Расход, '+c),'Комиссия, RUB','Тип операции','Долг ЛТГФ, RUB','Комментарий логиста','Заметка финансиста','Поручение','Плательщик и счёт','Счёт получателя','Договор','Банк получателя','БИК','Корреспондентский счёт','SWIFT','Документы','ID поручения'];
 const excelDate=value=>value?new Date(value+'T00:00:00'):null;
 const rows=g.rows.map(x=>[
  g.id,excelDate(g.date),x.rid,x.owner,x.deal,x.internal,x.invoice,x.company,
  excelDate(x.docDate),excelDate(x.due),x.act,excelDate(x.actDate),x.urgencyLabel,
  x.amount,x.cur,x.rate,...currencies.map(c=>c==='RUB'?base(x):c===x.cur?x.amount:null),
  x.fee||0,operation(x),operation(x)==='ЛТТК'?cost(x):null,x.comment,x.note,orderName(g,x),x.payer,x.account,x.contract,x.bank?.bankName,x.bank?.bic,x.bank?.correspondent,x.bank?.swift,x.documentNames?.join(', '),x.exportId
 ]);
 const sheet=XLSX.utils.aoa_to_sheet([headers,...rows],{dateNF:'dd"."mm"."yyyy'});
 sheet['!autofilter']={ref:sheet['!ref']};
 sheet['!cols']=headers.map(h=>({wch:Math.max(14,h.length+3)}));
 const book=XLSX.utils.book_new();
 XLSX.utils.book_append_sheet(book,sheet,'Реестр на оплату');
 XLSX.writeFile(book,'Реестр на оплату '+g.id.replaceAll(' / ','-')+' — '+fmt(g.date)+'.xlsx');
}
function seedPaymentExamples(){
 if(db.invoiceRules)return;
 for(const old of db.regs){
  for(const [,items] of orders(old)){
   const key=items[0].exportId||uid();
   items.forEach(item=>item.exportId=key);
  }
 }
 const company='Вектор Транс';
 const bank=accounts({company,cur:'RUB'})[0];
 const g={id:'РП-83',date:DAY,sent:true,rows:[]};
 if(!reg(g.id)&&![4,5,6,7].some(i=>by('LT00900'+i+'PR'))){
  const exportId=uid();
  for(const [i,amount] of [60000,40000,15000,25000].entries()){
   const n=i+4,dealId=String(119000+n),deal='LT'+dealId;
   const r={...initial().requests[0],id:'LT00900'+n+'PR',company,amount,invoice:'№ '+(880+n),
    internal:deal+'R1',sourceAccountId:deal+'R1',deal,dealId,contract:'Договор № 24',
    readiness:'Факт',act:'Получен',actDate:'',bankNumber:bank.settlementAccount,status:'Из сделки'};
   r.documents=[sampleDoc(r,'Счёт '+r.invoice,'Расходный счёт'),sampleDoc(r,'Акт по счёту '+r.invoice,'Сделка')];
   const l={id:uid(),rid:r.id,date:DAY,amount,owner:r.owner,rate:1,fee:0,act:r.act};
   db.requests.push(r);
   db.lines.push(l);
   if(i>=2)continue;
   l.reg=g.id;
   const first={no:'501',externalId:'1С-501',paymentId:'1С-501',date:DAY,actual:70000,amount:i===0?30000:40000};
   const payments=[first];
   if(i===0)payments.push({no:'502',externalId:'1С-502',paymentId:'1С-502',date:DAY,actual:30000,amount:30000});
   g.rows.push({...l,lid:l.id,company,cur:'RUB',invoice:r.invoice,internal:r.internal,deal,dealId,docDate:r.docDate,
    due:r.due,comment:r.comment,order:'ПП 83-1',account:r.bankNumber,bank:clone(bank),payer:'ЛТГФ · 0112',
    contract:r.contract,documentNames:r.documents.map(f=>f.name),urgencyLabel:urgencyOf(r),paid:amount,final:true,exportId,payments});
   r.history=payments.map(p=>'Оплата из 1С № '+p.no+' · '+cash(p.amount));
  }
  db.regs.push(g);
 }
 normalizePlans();
 db.invoiceRules=true;
}
function seedAppendExample(){
 if(db.appendExample)return;
 db.appendExample=true;
 const company='Вектор Транс',bank=accounts({company,cur:'RUB'})[0];
 const g={id:'РП-101',date:DAY,rows:[]};
 const requests=[123,125].map((n,i)=>{
  const dealId=String(119008+i),deal='LT'+dealId;
  return {...initial().requests[0],id:'LT00900'+(8+i)+'PR',company,amount:i?70000:50000,invoice:'№ '+n,
   internal:deal+'R1',sourceAccountId:deal+'R1',deal,dealId,contract:'Договор № 101',
   readiness:'Факт',act:'Получен',actDate:'',bankNumber:bank.settlementAccount,status:'Из сделки'};
 });
 if(reg(g.id)||requests.some(r=>db.requests.some(old=>sameInvoice(r,old))))return;
 for(const [i,r] of requests.entries()){
  r.documents=[sampleDoc(r,'Счёт '+r.invoice,'Расходный счёт'),sampleDoc(r,'Акт по счёту '+r.invoice,'Сделка')];
  const l={id:uid(),rid:r.id,date:DAY,amount:r.amount,owner:r.owner,rate:1,fee:0,act:r.act};
  db.requests.push(r);
  db.lines.push(l);
  if(i)continue;
  const item={l,r,bank,amount:r.amount};
  item.row=preparedRow(item,'ЛТГФ · 0112');
  reserveRow(item,g,'ПП 101-1',uid());
 }
 db.regs.push(g);
}
function appendExample(){
 const g=reg('РП-101'),l=db.lines.find(x=>x.rid==='LT009009PR'&&!x.reg&&x.date===date);
 if(!l||!g||g.date!==date||sel.size||registerLock(g)||!canTransfer(l))return '';
 const r=by(l.rid),item={l,r,bank:bankOf(r),amount:l.amount};
 const row=preparedRow(item,'ЛТГФ · 0112');
 if(!orders(g).some(([,xs])=>!mergeIssue([...xs,row])))return '';
 return '<div class="exampleHint">Вектор Транс · '+E(r.invoice)+' · '+cash(l.amount,r.cur)+' · Есть ПП в РП-101 '+btn('Открыть пример','appendExample',l.id,'link')+'</div>';
}
function seedOrders(){
 if(db.ordersSeeded)return;
 const examples=[
  ['Вектор Транс',60000,40000,'81','Альфа-Банк · 0421'],
  ['Северная логистика',35000,25000,'82','ВТБ · 1784']
 ];
 for(const [company,first,second,no,account] of examples){
  const id='РП-'+no;
  if(db.regs.some(g=>g.id===id))continue;
  const rows=[];
  for(const [index,amount] of [first,second].entries()){
   const n=(Number(no)-81)*2+index;
   const rid='LT00'+(9000+n)+'PR';
   const request={...initial().requests[0],id:rid,company,amount,invoice:'№ '+(880+n),internal:'LT'+(119000+n)+'R1',deal:'LT'+(119000+n),act:'Получен',actDate:'',history:['Передана в '+id+' · ПП '+no+'-1']};
   const l={id:uid(),rid,date:DAY,amount,owner:request.owner,rate:1,fee:0,reg:id,act:request.act};
   db.requests.push(request);
   db.lines.push(l);
   rows.push({...l,lid:l.id,company,cur:'RUB',invoice:request.invoice,internal:request.internal,deal:request.deal,docDate:request.docDate,due:request.due,comment:request.comment,urgencyLabel:urgencyOf(request),order:'ПП '+no+'-1',account,payer:'ЛТГФ · 0112',contract:'Договор № '+(24+n-index),paid:0,payments:[]});
  }
  db.regs.push({id,date:DAY,rows,sent:no==='81'});
 }
 db.ordersSeeded=true;
}
function orderName(g,x){
 return x.order || 'ПП '+g.id+'-'+(g.rows.indexOf(x)+1);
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
 return table(['Реестр','Дата оплаты','Получатель','Поручение для 1С','Счета и доли','К оплате','Статус',''],db.regs.flatMap(g=>orders(g).map(([name,items])=>{
  const first=items[0];
  const statusText=g.withdrawn?'Отозван':items.every(x=>x.paid>=x.amount)?'Оплачено':items.every(x=>!unfinished(x))?'Завершено · частично':items.some(x=>x.paid)?'Частично оплачено':g.sent?'ПП создано в 1С':'Передано бухгалтерии';
  return '<tr><td>'+btn(g.id,'reg',g.id,'link')+'</td><td>'+fmt(g.date)+'</td><td>'+E(first.company)+'</td><td>'+btn(name,'reg',g.id,'link')+(items.length>1?'<small>Объединено счетов · '+items.length+'</small>':'')+'</td><td>'+items.map(x=>'<div class="nowrap">'+E(x.invoice||x.title)+' · '+cash(x.amount,x.cur)+'</div>').join('')+'</td><td class="num"><b>'+totals(items)+'</b></td><td>'+tag(statusText)+'</td><td>'+btn('Открыть','reg',g.id,'link')+'</td></tr>';
 })).join(''));
}
function mergeIssue(rows){
 if(rows.length<2)return 'Выберите хотя бы два ПП одного контрагента.';
 if(rows.some(x=>!x.rid||x.cur!=='RUB'||!x.account||!x.company))return 'Нужны рублёвые счета с реквизитами получателя.';
 const first=rows[0];
 for(const [label,key] of [
  ['получатель',x=>x.company],['плательщик или счёт списания',x=>x.payer],
  ['счёт получателя',x=>x.account],['БИК',x=>x.bank?.bic],['договор',x=>x.contract||''],
  ['срочность',x=>x.urgencyLabel],['тип операции',operation],['дата оплаты',x=>x.date]
 ]){
  if(rows.some(x=>key(x)!==key(first)))return 'Не совпадает '+label+'.';
 }
 return '';
}
function orderSnapshot(groups){
 return groups.map(([name,items])=>({name,id:items[0].exportId,company:items[0].company,
  parts:items.map(x=>({rid:x.rid,invoice:x.invoice||x.title,amount:x.amount,cur:x.cur}))}));
}
function logOrders(g,action,before,after,reason=''){
 (g.history??=[]).unshift({at:new Date().toISOString(),actor:'Анна Котова',action,before,after,reason});
}
function describeOrders(list,showId=false){
 return list.map(o=>'<div class="orderSummary"><b>'+E(o.name)+'</b> · '+E(o.company)+' · '+totals(o.parts)+
  o.parts.map(x=>'<small>'+E(x.rid)+' · '+E(x.invoice)+' · '+cash(x.amount,x.cur)+'</small>').join('')+
  (showId&&o.id?'<small>ID '+E(o.id)+'</small>':'')+'</div>').join('');
}
function registerHistory(g){
 return '<details class="orderHistory"><summary>История изменений · '+(g.history?.length||0)+'</summary>'+
  (g.history?.map(h=>'<details><summary>'+E(h.action)+
   '<small>'+E(h.actor)+' · '+new Date(h.at).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})+' МСК</small></summary>'+
   (h.reason?'<p>'+E(h.reason)+'</p>':'')+(h.before.length?'<b>Было</b>'+describeOrders(h.before,true):'')+
   (h.after.length?'<b>'+(h.before.length?'Стало':'Состав ПП')+'</b>'+describeOrders(h.after,true):'')+'</details>').join('')||
   '<p>Изменений пока нет.</p>')+'</details>';
}
function registerLock(g){
 if(g.withdrawn)return 'Реестр отозван.';
 if(g.sent)return 'ПП созданы в 1С · учебный обмен. Состав зафиксирован.';
 if(g.rows.some(x=>x.paid||x.final||x.payments?.length))return 'По реестру есть исполнение. Состав зафиксирован.';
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
  if(reg(g.id)!==g||JSON.stringify(orderSnapshot(orders(g)))!==original)return 'Состав изменился. Откройте реестр заново.';
  const lock=registerLock(g);
  if(lock)return lock;
  if(split)return chosen.length===1&&rows.length>1?'':'Выберите объединённое ПП.';
  return chosen.length<2?'Выберите два ПП или больше.':mergeIssue(rows);
 };
 const issue=validate();
 if(issue)return openReg(g,issue);
 const before=orderSnapshot(chosen);
 const next=(split?rows.map(x=>[x]):[rows]).map((items,i)=>({
  name:nextOrderName(g,i),id:uid(),items
 }));
 const after=orderSnapshot(next.map(o=>[o.name,o.items])).map((o,i)=>({...o,id:next[i].id}));
 const action=split?'Разъединить счета':'Объединить в одно ПП';
 modal(action+' · '+g.id,btn('Назад к реестру','reg',g.id,'link')+
  '<p>К оплате · '+totals(rows)+'. Суммы по счетам сохранятся.</p>'+
  '<div class="orderCompare"><section><b>Было · '+chosen.length+' ПП</b>'+describeOrders(before)+'</section>'+
  '<section><b>Стало · '+next.length+' ПП</b>'+describeOrders(after)+'</section></div>'+
  '<p>Прежние ПП останутся в истории. Для бухгалтерии скачайте обновлённый XLSX.</p>'+
  '<div class="fields">'+field('Причина изменения (необязательно)','reason','','text','maxlength="300"')+'</div>',
  action,v=>{
   const error=validate();
   if(error)throw Error(error);
   const event=split?'Счета разъединены':'Счета объединены';
   for(const o of next)for(const x of o.items){
    audit(by(x.rid),g.id+' · '+event+' · '+orderName(g,x)+' → '+o.name);
    x.order=o.name;
    x.exportId=o.id;
   }
   logOrders(g,event,before,after,v.reason.trim());
   return ()=>openReg(g,event+'. Для бухгалтерии используйте новый XLSX.');
  });
 dialog.scrollTop=0;
}
function openReg(g,message=''){
 const lock=registerLock(g),groups=orders(g);
 const conflict=!g.withdrawn&&!g.sent&&!g.rows.some(x=>x.paid||x.final)&&lock;
 const actions=g.withdrawn?tag('Отозван'):conflict?tag('Требуется сверка',true):btn('Скачать XLSX','exportRegister',g.id)+(!lock&&g.rows.every(x=>x.cur==='RUB'&&x.account)?btn('Создать ПП в 1С · демо','sendOrder',g.id,'primary'):'');
 const selectable=!lock&&groups.length>1;
 const toolbar=selectable?'<div class="orderTools"><span role="status"></span>'+btn('Объединить в одно ПП','mergeOrders',g.id)+'</div>':'';
 const body=groups.map(([name,items])=>{
  const first=items[0];
  const left=total(items.filter(unfinished),x=>x.amount-x.paid);
  const pending=items.filter(x=>x.rid&&x.planAmount>x.amount);
  const notice=left&&!g.withdrawn&&pending.length?'<p class="note">'+pending.map(x=>
   E(x.invoice)+' · Вне ПП '+cash(rnd(x.planAmount-x.amount),x.cur)).join('<br>')+
   '<br>Повторная передача счёта заблокирована до завершения или отзыва ПП.</p>':'';
  const title=E(name)+' · '+E(first.company)+' · '+totals(items);
  return '<div class="orderTitle"><h3>'+(selectable?'<label><input type="checkbox" data-order value="'+E(name)+'"> '+title+'</label>':title)+'</h3>'+
   (!lock&&items.length>1?btn('Разъединить счета','splitOrder',first.lid):'')+'</div>'+
   (first.account?'<p>Списание · '+E(first.payer)+' · '+E(first.contract||'Без договора')+'</p>'+(first.bank?bankInfo(first.bank):E(first.account)):'')+
   table(['Заявка / сделка','Счёт поставщика','Доля в ПП','Оплачено'],items.map(x=>'<tr><td>'+(x.rid?btn(x.rid,'detail',x.rid,'link'):E(x.title))+'<small>'+dealLink(x)+' '+E(x.internal)+'</small></td><td>'+E(x.invoice||'—')+'<small>'+docButton(by(x.rid))+'</small></td><td>'+cash(x.amount,x.cur)+'</td><td>'+cash(x.paid,x.cur)+'</td></tr>').join(''))+
   notice+(g.withdrawn||conflict?'':left?'<p>'+btn('Прикрепить оплату','pay',first.lid)+' · В работе '+cash(left,first.cur)+'</p>':tag(items.every(x=>x.paid===x.amount)?'Оплачено':'ПП завершено · частичная оплата'))+paymentHistory(items);
 }).join('');
 modal(g.id+' · Реестр на оплату','<div class="bar"><span>'+fmt(g.date)+' · '+totals(g.rows)+'</span><div class="actions">'+actions+'</div></div>'+
  (lock||message?'<p class="note">'+E(lock||message)+'</p>':'')+registerHistory(g)+toolbar+body+
  (!g.withdrawn&&!g.sent&&!g.rows.some(x=>x.paid||x.final)?btn('Отозвать для исправления','recall',g.id):''));
 dialog.scrollTop=0;
 if(selectable){
  const tools=dialog.querySelector('.orderTools');
  function update(){
   const selected=selectedOrders(g),rows=selected.flatMap(([,xs])=>xs);
   const issue=selected.length<2?'Отметьте два или больше ПП одного контрагента.':mergeIssue(rows);
   tools.querySelector('span').textContent=issue||'Выбрано ПП · '+selected.length+' на '+totals(rows);
   tools.querySelector('button').disabled=!!issue;
   for(const action of dialog.querySelectorAll('[data-action=sendOrder],[data-action=exportRegister]')){
    action.disabled=selected.length>0;
    action.title=action.disabled?'Подтвердите объединение или снимите выбор ПП.':'';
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
 if(g.withdrawn||!open.length)return notify('Поручение завершено или отозвано');
 const fields=open.map((x,i)=>field((x.rid||x.title)+' · '+(x.invoice||'')+' · '+cur,'part'+i,rnd(x.amount-x.paid),'number','required min="0" step="0.01" max="'+rnd(x.amount-x.paid)+'"')).join('');
 const remaining=total(open,x=>x.amount-x.paid);
 modal('Прикрепить оплату · '+items[0].company,
  '<p>'+E(g.id)+' · '+E(orderName(g,items[0]))+' · Осталось по ПП '+cash(remaining,cur)+'</p>'+
  '<div class="fields">'+field('Номер оплаты из 1С','no','','text','required')+field('Дата платежа','date',g.date,'date','required')+
  field('ID оплаты в 1С, если известен','externalId')+num('Сумма оплаты, '+cur,'actual',remaining,remaining)+'</div>'+
  '<h3>Распределение по счетам</h3><div class="fields">'+fields+field('Файл ПП','file','','file')+'</div>'+
  '<p id="distributed"></p>'+pick('Состояние ПП в 1С','result',['Ожидаются ещё оплаты','Исполнение окончательное'],'Ожидаются ещё оплаты')+
  '<small>Полное исполнение завершает ПП автоматически. При окончательном исполнении остаток можно включить в новый план.</small>',
  'Прикрепить',async v=>{
   const no=v.no.trim(),externalId=v.externalId.trim();
   const amounts=open.map((x,i)=>+v['part'+i]);
   const actual=+v.actual;
   if(!no||!actual||total(amounts,n=>n)!==actual)throw Error('Сумма распределения должна совпадать с суммой оплаты.');
   const duplicate=flat().some(x=>x.payments.some(p=>{
    if(externalId&&p.externalId)return externalId===p.externalId;
    return p.no===no&&p.date===v.date&&x.cur===cur&&x.payer===items[0].payer;
   }));
   if(duplicate)throw Error('Оплата уже учтена. Проверьте ID и распределение в истории.');
   for(const [i,x] of open.entries()){
    if(amounts[i]<0||amounts[i]>rnd(x.amount-x.paid)||(x.rid&&amounts[i]>debt(by(x.rid))))throw Error('Превышен остаток по счёту '+x.invoice);
   }
   const file=v.file?.size?await fileData(v.file):null;
   const paymentId=externalId||uid();
   const final=actual===remaining||v.result==='Исполнение окончательное';
   open.forEach((x,i)=>{
    const amount=amounts[i];
    if(amount){
     x.payments.push({paymentId,externalId,no,date:v.date,amount,actual,file});
     x.paid=rnd(x.paid+amount);
     audit(by(x.rid),'Оплата из 1С № '+no+' · '+cash(amount,x.cur));
    }
    if(final){
     x.final=true;
     audit(by(x.rid),orderName(g,x)+' · исполнение завершено');
    }
   });
   logOrders(g,'Прикреплена оплата № '+no,[],orderSnapshot([group]),cash(actual,cur));
   normalizePlans();
   return ()=>openReg(g);
  });
 const form=dialog.querySelector('form');
 form.oninput=()=>{
  const sum=total([...form.querySelectorAll('[name^=part]')],el=>Number(el.value));
  form.querySelector('#distributed').textContent='Распределено '+cash(sum,cur)+' · Разница '+cash(rnd(Number(form.elements.actual.value)-sum),cur);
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
 return '<h3>Оплаты из 1С</h3>'+table(['Документ','Сумма оплаты','Распределение'],[...payments.values()].map(p=>
  '<tr><td>№ '+E(p.no)+' · '+fmt(p.date)+'<small>'+E(p.externalId||'')+' '+fileLink(p.file)+'</small></td><td>'+cash(total(p.parts,x=>x.amount),items[0].cur)+'</td><td>'+
  p.parts.map(x=>'<div>'+E(x.invoice)+' · '+cash(x.amount,items[0].cur)+'</div>').join('')+'</td></tr>').join(''));
}
function exportPlan(){
 const b=balance(),ls=lines(),funds=b.bank+b.vtb+(b.mode==='Факт'?b.fact:b.plan),expense=total(ls.filter(x=>!['ЛТТК','Резерв'].includes(operation(x))),cost),reserve=total(ls.filter(x=>operation(x)==='Резерв'),cost);
 const data=[['План оплаты',fmt(date)],['Текущий баланс',b.bank,'На балансе ВТБ',b.vtb],['План приход на день',b.plan,'Факт приход',b.fact],['Доступные средства',funds,'Сценарий',b.mode]];
 data.push([],['Логист / Ответственный','Сделка №','Счет поставщика','Счет на оплату','Наименование контрагента','Дата','Акт вып. работ, сроки получения',...currencies.map(c=>'Расход, '+c),'Комментарий','Статус','Тип операции','Комиссия, RUB','% ЛТТК','Долг ЛТГФ']);
 for(const l of ls){
   const r=model(l),op=operation(l);
   data.push([l.owner,r.deal||'',r.internal||'',r.invoice||'',r.company,fmt(r.docDate),[l.act,l.actDate&&fmt(l.actDate)].filter(Boolean).join(' · '),...currencies.map(c=>c==='RUB'?base(l):c===r.cur?l.amount:null),[r.comment,l.note].filter(Boolean).join(' / '),op==='Резерв'?'Резерв':state(l),op,op==='ЛТТК'?null:l.fee,op==='ЛТТК'?l.fee:null,op==='ЛТТК'?cost(l):null]);
 }
 data.push(['Расход по валютам без комиссий',null,null,null,null,null,null,...currencies.map(c=>total(ls.filter(l=>operation(l)==='Оплата'&&(c==='RUB'||model(l).cur===c)),c==='RUB'?base:l=>l.amount))]);
 data.push(['Долг ЛТГФ по ЛТТК',total(ls.filter(l=>operation(l)==='ЛТТК'),cost)]);
 data.push([],['Итого к оплате, RUB',expense],['Резерв',reserve],['Прогнозируемый остаток',rnd(funds-expense-reserve)]);
 const wb=XLSX.utils.book_new(),ws=XLSX.utils.aoa_to_sheet(data);ws['!cols']=Array.from({length:data[5].length},(_,i)=>({wch:[24,18,22,18,28,18,32][i]||18}));XLSX.utils.book_append_sheet(wb,ws,'План на '+fmt(date));XLSX.writeFile(wb,'Реестр счетов — '+fmt(date)+'.xlsx');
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
 case 'sendOrder':{
  commitChange(()=>sendOrder(reg(id))).then(next=>next()).catch(err=>{dialog.close();notify(err.message)});
  break;
 }case 'columns':showCurrencies=!showCurrencies;render();break;case 'close':dialog.close();break;case 'plan':case 'requests':go(a);break;case 'detail':detail(r);break;case 'edit':editRequest(r);break;case 'create':editRequest();break;case 'editLine':editLine(l);break;case 'extra':editLine();break;case 'reg':openReg(reg(id));break;case 'pay':payment(l);break;case 'add':add([...sel]);break;case 'addOne':add([id]);break;case 'prepare':prepare();break;case 'exportRegister':exportRegister(reg(id));break;case 'export':exportPlan();break;
 case 'approve':{const rs=db.requests.filter(r=>sel.has(r.id)&&r.status==='На согласовании');if(!rs.length)return notify('Выберите заявки на согласовании');modal('Согласовать заявки','<p>'+rs.map(r=>E(r.id)).join(', ')+'</p>','Согласовать',()=>{rs.forEach(r=>{r.status='Одобрена';audit(r,'Заявка согласована')});sel.clear()});break}
 case 'remove':modal('Исключить из плана','<div class="fields">'+field('Причина','reason','','text','required')+'</div>','Исключить',v=>{const r=by(l.rid);if(r){r.note=v.reason;audit(r,'Исключена из плана · '+v.reason)}db.lines=db.lines.filter(x=>x.id!==id);sel.delete(id)});break;
 case 'recall':{const g=reg(id);modal('Отозвать '+g.id,'<p>Строки вернутся в план на '+fmt(g.date)+'. Бухгалтер увидит статус «Отозван».</p>'+field('Причина','reason','','text','required'),'Отозвать',v=>{if(g.withdrawn||g.sent||g.rows.some(x=>x.paid||x.final))throw Error('Отзыв этого реестра недоступен.');g.withdrawn=v.reason;logOrders(g,'Реестр отозван',orderSnapshot(orders(g)),[],v.reason);for(const x of g.rows){const l=line(x.lid);delete l.reg;l.amount=l.planAmount??l.amount;delete l.planAmount;audit(by(x.rid),g.id+' отозван · '+v.reason)}normalizePlans();date=g.date;go('plan')});break}
 case 'balance':{const b=balance();modal('Параметры дня · '+fmt(date),'<div class="fields">'+zero('Текущий баланс, RUB','bank',b.bank)+zero('На балансе ВТБ, RUB','vtb',b.vtb)+zero('План поступлений, RUB','plan',b.plan)+zero('Факт поступлений, RUB','fact',b.fact)+pick('Поступления для прогноза','mode',['Факт','План'],b.mode)+'</div>','Сохранить',v=>{db.balances[date]={bank:+v.bank,vtb:+v.vtb,plan:+v.plan,fact:+v.fact,mode:v.mode}});break}}
});
document.addEventListener('change',e=>{const el=e.target;if(el.dataset.select){el.checked?sel.add(el.dataset.select):sel.delete(el.dataset.select);render();return}
 switch(el.id){case 'day':if(!el.value)return;date=el.value;break;case 'cur':currency=el.value;break;case 'who':who=el.value;break;case 'status':status=el.value;break;case 'urg':urgent=el.value;break;case 'openOnly':onlyOpen=el.checked;break;case 'due':due=el.value;break;default:return}sel.clear();render()});
document.addEventListener('input',e=>{if(e.target.id==='search'){q=e.target.value;sel.clear();render();document.querySelector('#search').focus()}});
window.addEventListener('hashchange',()=>{sel.clear();q=who=currency=status=due='';urgent='';onlyOpen=false;render()});
window.addEventListener('storage',e=>{if(e.key===KEY&&e.newValue){savedState=e.newValue;db=JSON.parse(e.newValue);if(dialog.open)dialog.close();sel.clear();render();notify('Данные обновлены в другой вкладке')}});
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
 save();
} else {
 render();
}
