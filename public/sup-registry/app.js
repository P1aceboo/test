'use strict';
const DAY='2026-12-09', KEY='sup-planner-v1', currencies=['RUB','CNY','USD','EUR','TRY','INR','GEL'];
const urgencyLabels = ['Обычный платёж','Запрос срочности в черновике','Срочность на согласовании','Срочный платёж'];
const urgencyOf = r => r.urgencyLabel || urgencyLabels[r.urgent ? 3 : 0];
const operations=['Оплата','Резерв','ЛТТК'];
const demo=[['Северная логистика','RUB',184500,1],['Вектор Транс','CNY',12400,12.4],['Балтик Карго','USD',3800,86],['Терминал Восточный','RUB',96000,1],['Кавказ Транзит','GEL',2100,32],['Линия Сервис','EUR',760,93],['Автопарк № 7','RUB',42000,1],['Волга Экспресс','RUB',78000,1]];
const clone=o=>JSON.parse(JSON.stringify(o)), uid=()=>crypto.randomUUID(), rnd=n=>Math.round((n+Number.EPSILON)*100)/100;
function initial(){
 const requests=demo.map(([company,cur,amount,rate],i)=>({id:requestNumber(1264+i),company,cur,amount,rate,owner:['А. Васин','Д. Назарова','Т. Корнилова'][i%3],deal:i===6?'':'LT'+(113312+i),internal:i===6?'':'LT'+(113312+i)+'R1',invoice:'СЧ-'+(418+i),docDate:'2026-12-07',due:i===2?'2026-12-08':DAY,source:i===6?'Ручная':'Из сделки',status:i===6?'На согласовании':'Из сделки',urgent:i===2,comment:['Доставка груза','По договору перевозки','Оплата фрахта'][i%3],act:i%3?'Получен':'Ожидается',actDate:i%3?'':'2026-12-14',author:['А. Васин','Д. Назарова','Т. Корнилова'][i%3],createdAt:'2026-12-06',plannedPayment:i%2===0,readiness:i===6?'':i%3?'Факт':'План',kind:'Расход',paymentType:'Оплата поставщику',paymentCode:'',history:[]}));
 const lines=requests.slice(0,5).map((r,i)=>({id:uid(),rid:r.id,date:DAY,amount:r.amount,rate:r.rate,owner:r.owner,note:'',act:r.act,actDate:r.actDate,fee:0}));
 return {requests,lines,regs:[],balances:{}};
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
function eligible(r){return !!r&&['На согласовании','Зафиксировано','Из сделки'].includes(r.status)}
function available(r){
 if(!eligible(r))return 0;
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
  (active?'<p>'+btn(active.g.id+' · '+active.name,'reg',active.g.id,'link')+' · Повторная передача заблокирована до завершения.</p>':blocked?'<p>'+E(blocked)+'</p>':'')+'</div>';
}
function currentRow(l){
 return l.reg?reg(l.reg)?.rows.find(x=>x.lid===l.id):null;
}
function canTransfer(l){
 return (!db.calendar||l.date>=db.calendar.today)&&!l.pending&&!!l.rid&&!l.reg&&operation(l)!=='Резерв'&&approved(by(l.rid))&&!blockReason(by(l.rid));
}
// Условия платежа фиксируются в строке РП при сборке.
function residence(r){
 return r?.residence||(['Кавказ Транзит','Линия Сервис'].includes(r?.company)?'Нерезидент':'Резидент');
}
function urgentOrder(x){return urgencyOf(x)===urgencyLabels[3]}
function payCur(x){return x.debitCurrency||(residence(x)==='Резидент'?'RUB':x.cur)}
function payValue(x,amount=x.amount){return payCur(x)==='RUB'?rub(amount,x.rate||1,x.nominal):amount}
function registerTotal(rows){return totals(rows.map(x=>({cur:payCur(x),amount:payValue(x)})))}
function orderTotal(xs){return cash(total(xs,x=>payValue(x)),payCur(xs[0]))}
function routeKey(x){return residence(x)+(urgentOrder(x)?' · срочный':' · обычный')}
function direct(x){return residence(x)==='Резидент'||urgentOrder(x)}
function isDraft(g){return !!g&&!g.withdrawn&&!g.pending&&!g.received&&!g.sent&&!bankSent(g)&&!g.rows.some(x=>x.paid||x.final)}
let demoTime='11:30';
function clock(){return demoTime}
function deadlineFor(g){return urgentOrder(g.rows[0])?'':direct(g.rows[0])?'15:00':'12:00'}
function sendIssue(g){
 if(!isDraft(g))return 'Реестр уже отправлен.';
 const stop=deadlineFor(g);
 if(stop&&clock()>=stop)return 'Срок истёк. Доступно на завтра. Черновик сохранён.';
 for(const x of g.rows){
  const r=by(x.rid);
  if(!r||!approved(r))return (x.invoice||x.title)+' · проверьте готовность счёта.';
  if(residence(r)!==residence(x)||urgentOrder(r)!==urgentOrder(x))return r.id+' · изменились срочность или резидентство.';
  if(!x.company||!x.contract||!x.account||!x.payer||!payCur(x)||!x.bank||x.bank.cur!==payCur(x))return r.id+' · проверьте реквизиты ПП.';
  if(x.cur!=='RUB'&&(!(x.rate>0)||!(x.nominal>0)||!x.rateDate))return r.id+' · проверьте курс, номинал и дату.';
  if(x.amount>debt(r))return r.id+' · изменился остаток.';
 }
 return registerLock(g)||'';
}
function clockUI(g){
 const stop=deadlineFor(g),x=g.rows[0];
 return '<div class="schedule"><div><b>'+routeKey(x)+'</b><small>'+(direct(x)?'1С':'XLSX')+(stop?' · до '+stop+' МСК':' · без ограничения времени')+'</small></div>'+
 '<label>Время в демо, МСК <input aria-label="Время в демо, МСК" type="time" value="'+E(clock())+'" data-clock="'+E(g.id)+'"></label></div>';
}
function payBank(r){return {...r,cur:payCur(r)}}
function payerOptions(c){
 const suffix={CNY:'1120',USD:'1121',GEL:'1122',EUR:'1123',TRY:'1124',INR:'1125'};
 return c==='RUB'?['ЛТГФ · 0112','ЛТГФ · 0374','ЛТГФ · 0941']:['ЛТГФ · '+suffix[c]];
}
function payerFull(x){
 const code={RUB:'810',USD:'840',CNY:'156',EUR:'978',GEL:'981',INR:'356',TRY:'949'};
 return 'ЛТГФ · 40702'+code[payCur(x)]+'00000000'+x.payer.slice(-4);
}
function vatRate(x){return x.vat??by(x.rid)?.vat??(residence(x)==='Нерезидент'?'Без НДС':'20')}
function vatText(xs){
 const grouped=new Map(),cur=payCur(xs[0]);
 for(const x of xs){
  const rate=vatRate(x),sum=payValue(x);
  const tax=rate==='Без НДС'?sum:rub(sum,+rate,100+Number(rate));
  grouped.set(rate,rnd((grouped.get(rate)||0)+tax));
 }
 return [...grouped].map(([rate,sum])=>(rate==='Без НДС'?'Без НДС':('НДС '+rate+' %'))+' — '+cash(sum,cur)).join(', ');
}
function purpose(xs){
 const h=xs[0],source=(h.basis||h.comment||'Оплата услуг').replace(/ по договору перевозки$/i,'').replace(/^По договору перевозки$/i,'Оплата перевозки');
 return source+' по договору '+String(h.contract||'').replace(/^Договор\s*/i,'')+' от '+fmt(h.contractDate||'2026-12-01')+', '+(xs.length>1?'счета ':'счёт ')+xs.map(x=>(x.invoice||x.title)+' от '+fmt(x.docDate)).join(', ')+'. Сумма '+orderTotal(xs)+', '+vatText(xs)+'.';
}
function orderFields(xs,i,fee,manual){
 return '<section class="bill"><div class="bar"><b>'+E(xs[0].company)+' · '+orderTotal(xs)+'</b>'+tag(routeKey(xs[0]))+'</div>'+
 '<small>'+E(xs.map(x=>x.invoice||x.title).join(', '))+' · '+E(vatText(xs))+'</small>'+
 zero('Банковская комиссия за ПП, RUB','charge'+i,fee)+
 '<label>Назначение платежа<textarea required name="purpose'+i+'" rows="3">'+E(manual||purpose(xs))+'</textarea></label></section>';
}
function setTerms(xs,v,i){
 const fee=Number(v['charge'+i]),text=v['purpose'+i]?.trim();
 if(!Number.isFinite(fee)||fee<0||!text)throw Error('Проверьте комиссию и назначение каждого ПП.');
 xs.forEach((x,j)=>{x.fee=j?0:fee;x.purpose=text});
}
function watchFees(form,old){
 const show=()=>{const sum=total([...form.querySelectorAll('[name^=charge]')],el=>Number(el.value));
 form.querySelector('.fees').textContent='Комиссии до и после · '+cash(old)+' → '+cash(sum)};
 form.addEventListener('input',show);show();
}
function editTerms(l){
 const g=reg(l.reg),xs=orders(g).find(([,a])=>a.some(x=>x.lid===l.id))[1];
 if(registerLock(g))return;
 modal('Параметры ПП · '+g.id,orderFields(xs,0,xs[0].fee||0,xs[0].purpose)+'<p class="fees"></p>','Сохранить',v=>{
  if(registerLock(g))throw Error('Реестр уже отправлен.');
  const prev=xs[0].fee||0;
  setTerms(xs,v,0);
  logOrders(g,'Параметры ПП изменены',[],orderSnapshot([[orderName(g,xs[0]),xs]]),cash(prev)+' → '+cash(xs[0].fee));
  return ()=>openReg(g);
 });watchFees(dialog.querySelector('form'),xs[0].fee||0);
}
function deletedOrder(l){
 const g=reg(l.reg),[name,xs]=orders(g).find(([,a])=>a.some(x=>x.lid===l.id));
 modal('Удаление в 1С · '+name,'<p>Учебная роль бухгалтера. Подтвердите получение сведений об удалении ПП в 1С. Сохранятся оплаты и отметка банка. Неоплаченные остатки станут доступны для нового реестра.</p>'+field('Причина','reason','','text','required'),'Подтвердить удаление в 1С',v=>{
  if(!g.sent||xs.some(x=>x.deleted)||!xs.some(unfinished))throw Error('Проверьте статус ПП.');
  for(const x of xs){x.deleted=x.final=true;audit(by(x.rid),name+' · Удалено в 1С')}
  if(xs.some(x=>x.bankSent))reportWarning(g,xs[0],'delete','ПП удалено после отправки в банк. Проверьте выписку.');
  logOrders(g,name+' · Удалено в 1С',[],orderSnapshot([[name,xs]]),v.reason);
  return ()=>openReg(g);
 });
}

function validateFile(g){
 modal('Сверить XLSX · '+g.id,'<p>Проверка всех строк по актуальному составу СУП. Файл остаётся в браузере. Отправки в 1С нет.</p>'+field('Реестр на оплату','source','','file','accept=".xlsx" required'),'Проверить',async v=>{
  if(!v.source?.size||v.source.size>5000000)throw Error('Выберите XLSX до 5 МБ.');
  const book=XLSX.read(await v.source.arrayBuffer(),{type:'array',sheetRows:g.rows.length+3});
  const readRows=ws=>XLSX.utils.sheet_to_json(ws,{header:1,defval:null,raw:true});
  const expected=exportRegister(g,true),actual=readRows(book.Sheets[book.SheetNames[0]]);
  if(!expected||book.SheetNames.length!==1||JSON.stringify(actual)!==JSON.stringify(readRows(expected)))throw Error('Файл устарел или изменён. Весь файл отклонён. Скачайте актуальный XLSX.');
  return ()=>openReg(g,'Файл совпадает. Повторная проверка не создаёт ПП.');
 });
}
function nextDemoDay(g){
 const next=new Date(g.date+'T12:00:00Z');next.setUTCDate(next.getUTCDate()+1);
 modal('Следующий день · '+g.id,'<p>Учебная дата оплаты изменится на '+fmt(next.toISOString().slice(0,10))+'. Срок заявки сохраняется. Время в демо станет 09:00 МСК. Отправить реестр нужно вручную.</p>','Перенести черновик',()=>{
  if(!isDraft(g))throw Error('Уже отправлено.');
  const old=g.date;
  g.date=next.toISOString().slice(0,10);
  for(const x of g.rows){x.date=g.date;line(x.lid).date=g.date;Planner.log(line(x.lid),'Перенос черновика ПП',fmt(old),fmt(g.date),g.id)}
  logOrders(g,'Изменена дата оплаты',[],orderSnapshot(orders(g)),fmt(old)+' → '+fmt(g.date));
  demoTime='09:00';date=g.date;
  return ()=>openReg(g);
 });
}
function accountView(b){
 const opts=b.accounts.map((a,i)=>'<option value="'+i+'">'+E(a.name)+' · '+a.cur+'</option>').join('');
 return '<h3>Расчётные счета · 1С</h3><label>Счета для расчёта<select id="accountView"><option value="">Все счета ЛТГФ</option>'+opts+'</select></label><div id="accountTotals"></div>';
}
function updateAccounts(b,selector){
 const rows=selector.value===''?b.accounts:[b.accounts[+selector.value]];
 const payments=lines().filter(debitLine);
 const totals=assigned(b,date);
 const needed=a=>totals.find(x=>x.name===a.name).needed;
 const chosen=selector.value===''?b:accountSlice(b,totals[+selector.value]);
 dialog.querySelector('#daySummary').innerHTML=summaryFor(chosen);
 dialog.querySelector('#accountNote').textContent=selector.value===''?'Общий прогноз включает резерв и строки без назначенного банка.':'Только назначения выбранного счёта. Ниже отдельно указаны суммы без банка по компании.';
 const other=total(payments.filter(l=>!bound(l)&&!l.payer),cost);
 dialog.querySelector('#accountTotals').innerHTML=finRows(['Банк и счёт','Остаток','Назначено','После выплат'],rows.map(a=>[a.name,cash(a.balance,a.cur),cash(needed(a),a.cur),cash(rnd(a.balance-needed(a)),a.cur)]))+
 facts([['Баланс выбранных счетов',total(rows,a=>rub(a.balance,rates[a.cur]))],['После всех выплат',total(rows,a=>rub(a.balance-needed(a),rates[a.cur]))],['Без счёта списания по компании',other],['Резерв без банка по компании',b.reserve]])+
 '<small>Для валютных ПП в демо банковские комиссии в RUB относятся на Альфа-Банк · 0112.</small>';
}

function deleteDraft(g){
 if(!isDraft(g))return notify('Удалить можно только черновик до передачи.');
 modal('Удалить черновик '+g.id+'?', '<p>Поручения и выгруженный XLSX станут недействительными. Счета вернутся в план на '+fmt(g.date)+' на весь неоплаченный остаток. История сохранится.</p>'+
  finRows(['Счёт','В черновике','В плане после удаления'],g.rows.map(x=>[x.invoice,cash(x.amount,x.cur),cash(line(x.lid)?.part?line(x.lid).planAmount:debt(by(x.rid)),x.cur)])),
  'Удалить черновик',()=>{
   if(!isDraft(g)||g.rows.some(x=>x.payments?.length||x.doc1c||line(x.lid)?.reg!==g.id))throw Error('Состав изменился. Проверьте реестр.');
   logOrders(g,'Удалён черновик '+g.id,orderSnapshot(orders(g)),[],'ПП аннулированы. Счета освобождены.');
   g.withdrawn=true;g.draftRemoved=true;
   for(const x of g.rows){
    const l=line(x.lid),r=by(x.rid);
    delete l.reg;l.amount=l.part?l.planAmount:debt(r);delete l.planAmount;
    if(l.amount<=0)db.lines=db.lines.filter(z=>z!==l);
    audit(r,'Анна Котова · Удалён черновик '+g.id+' · '+orderName(g,x)+' · Остаток '+cash(l.amount,r.cur));
   }
   sel.clear();date=g.date;
   return ()=>{go('plan');notify('Черновик '+g.id+' удалён. План и комиссии пересчитаны.')};
  });
 cancelToDraft(g);
 dialog.querySelector('footer .primary').className='primary deleteConfirm';
}
function cancelToDraft(g){
 for(const el of dialog.querySelectorAll('[data-action=close]')){
  el.dataset.action='reg';el.dataset.id=g.id;
  if(el.closest('footer'))el.textContent='Отмена';
 }
 dialog.scrollTop=0;
}
function draftArchive(){
 const removed=db.regs.filter(g=>g.draftRemoved);
 return removed.length?'<details class="orderHistory draftArchive"><summary>Удалённые черновики · '+removed.length+'</summary>'+
 removed.map(g=>'<div class="bill"><b>'+E(g.id)+' · '+fmt(g.date)+'</b> · '+registerTotal(g.rows)+registerHistory(g)+'</div>').join('')+'</details>':'';
}
function assigned(b,d){
 const rows=db.lines.filter(l=>l.date===d&&debitLine(l));
 return b.accounts.map(a=>{
  const charges=rows.filter(l=>{return Planner.account(l)===a.name.slice(-4)});
  const payments=total(charges,l=>Planner.value(l));
  const fees=a.cur==='RUB'?total(rows.filter(l=>{
   const x=bound(l);
   return !x?.feePosted&&!x?.feeCancelled&&!x?.deleted&&a.name.endsWith(payCur(x||model(l))==='RUB'?Planner.account(l):'0112');
  }),bankFee):0;
  const needed=rnd(payments+fees);
  return {...a,needed,payments,fees,rest:rnd(a.balance-needed)};
 });
}
function deficits(b,d,g){
 if(b.missing)return [];
 const relevant=x=>!g||g.rows.some(y=>payCur(y)===x.cur&&y.payer?.endsWith(x.name.slice(-4))||payCur(y)!=='RUB'&&bankFee(y)>0&&x.name.endsWith('0112'));
 const banks=assigned(b,d).filter(x=>relevant(x)&&x.rest<0);
 const warnings=banks.map(x=>x.name+' · '+x.cur+' · после выплат '+cash(x.rest,x.cur)+' · не хватает '+cash(-x.rest,x.cur));
 for(const x of currencyBreakdown(b)){
  if(g&&!g.rows.some(y=>payCur(y)===x.c||x.c==='RUB'&&bankFee(y)>0))continue;
  if(x.rest==null)warnings.push(x.c+' · нет остатка по счёту');
  else if(x.rest<0&&!banks.some(a=>a.cur===x.c&&a.rest===x.rest))warnings.push('План дня · '+x.c+' · после оплат '+cash(x.rest,x.c)+' · не хватает '+cash(-x.rest,x.c));
 }
 return warnings;
}
function deficitBox(g){
 const b=dayData(g.date),items=deficits(b,g.date,g);
 if(b.missing)return '<p class="note">Нет данных об остатках за '+fmt(g.date)+'.</p>';
 if(!items.length)return '';
 return '<div class="shortfall" role="alert"><b>Проверка остатков · '+fmt(g.date)+'</b>'+items.map(x=>'<div>'+E(x)+'</div>').join('')+'<small>Реестр уже учтён в расчёте. Передача доступна.</small></div>';
}
function confirmTransfer(g,a){
 const issue=sendIssue(g);
 if(issue)return openReg(g,issue);
 const warning=deficitBox(g),send=()=>{
  const result=a==='sendOrder'?sendOrder(g):exchange(a,g.id);
  if(warning)logOrders(g,'Подтверждена передача с предупреждением',[],[],dayData(g.date).missing?'Нет данных за '+fmt(g.date):deficits(dayData(g.date),g.date,g).join(' / '));
  return result;
 };
 if(!warning)return commitChange(send).then(next=>next()).catch(err=>{dialog.close();notify(err.message)});
 modal('Передать '+g.id+' '+(a==='sendOrder'?'в 1С':'по XLSX')+'?',warning+'<p>Продолжить передачу реестра на '+registerTotal(g.rows)+'?</p>','Отправить',send);
 cancelToDraft(g);
}
function sendOrder(g){
 const issue=sendIssue(g);
 if(issue||!direct(g.rows[0]))throw Error(issue||'Требуется передача XLSX.');
 g.pending=true;
 logOrders(g,'Отправлен в 1С',[],orderSnapshot(orders(g)));
 return ()=>openReg(g);
}
function exchange(a,id){
 const g=a==='bankSent'?reg(line(id)?.reg):reg(id);
 if(!g||g.withdrawn)throw Error('Обновите реестр');
 let label;
 if(a==='ack'&&g.pending){
  g.pending=false;g.sent=true;for(const x of g.rows){x.doc1c='1С-'+orderName(g,x);x.doc1cDate=g.date}label='ПП созданы';
  g.warnings=(g.warnings||[]).filter(w=>w.kind!=='exchange');
 }
 else if(a==='receiveFile'&&!registerLock(g)){const issue=sendIssue(g);if(issue||direct(g.rows[0]))throw Error(issue||'Требуется отправка в 1С.');exportRegister(g);g.received=true;label='Передан XLSX'}
 else if(a==='bankSent'&&(g.sent||g.received)){
  const item=g.rows.find(x=>x.lid===id);
  for(const x of g.rows)if(x.exportId===item.exportId)x.bankSent=true;
  label=orderName(g,item)+' · Отправлено в банк';
 }else throw Error('Обновите реестр.');
 logOrders(g,label,[],orderSnapshot(orders(g)));
 return ()=>openReg(g);
}
// Восстанавливаем целый остаток в старых черновиках. Проведённые суммы остаются в истории.
function normalizePlans(){
 const kept=new Map();
 db.lines=db.lines.filter(l=>{
  if(l.reg||!l.rid||l.part)return true;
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

const lines=()=>db.lines.filter(l=>!l.pending&&l.date===date), route=()=>location.hash.slice(1)||'requests';
const model=l=>by(l.rid)||{id:'',company:l.title,cur:'RUB',amount:l.amount,comment:'',owner:'Финансы'};
const base=l=>rub(l.amount,l.rate,l.nominal), cost=l=>rnd(base(l)+bankFee(l)), total=(ls,fn)=>rnd(ls.reduce((a,l)=>a+fn(l),0));
const tag=(s,w=false)=>'<span class="tag '+(w?'warn':'')+'">'+E(s)+'</span>';
function btn(t,action,id='',cls=''){return '<button type="button" class="'+cls+'" data-action="'+action+'" data-id="'+E(id)+'">'+E(t)+'</button>'}
function opts(xs,v,all=''){return (all?'<option value="">'+all+'</option>':'')+xs.map(x=>'<option '+(x===v?'selected':'')+' value="'+E(x)+'">'+E(x)+'</option>').join('')}
function field(t,k,v='',type='text',extra=''){return '<label>'+E(t)+'<input name="'+k+'" type="'+type+'" value="'+E(v)+'" '+extra+'></label>'}
function pick(t,k,xs,v){return '<label>'+E(t)+'<select name="'+k+'">'+opts(xs,v)+'</select></label>'}
let savedState=localStorage.getItem(KEY);
function save(){
 Planner.sync();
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
   err=new Error('Недостаточно места в браузере. Уменьшите размер вложений.');
  }
 const n=document.createElement('p');n.className='note';n.textContent=err.message;dialog.querySelector('.error')?.remove();n.classList.add('error');e.target.querySelector('footer').before(n)}};
}
function go(hash){if(route()===hash)render();else location.hash=hash}
function audit(r,text){if(r)r.history.unshift(new Date().toLocaleString('ru-RU')+' · '+text)}
const requestStates=['Черновик','На согласовании','Зафиксировано','Из сделки','На доработке','Отклонена'];
const approved=r=>r?.status==='Зафиксировано'||r?.status==='Из сделки'&&r.readiness==='Факт'&&(!r.review||r.review==='approved');
function state(l){return l.reg?(isDraft(reg(l.reg))?'В черновике':'Передано'):canTransfer(l)?'К оплате':'Заблокировано'}
function actFile(r){return r?.actFile||r?.documents?.find(d=>d.origin==='Акт'||d.name.startsWith('Акт по счёту '))}
function actLabel(r){return actFile(r)?'Есть':'Нет'}
const ltRate=l=>operation(l)==='ЛТТК'?Number(l.ltRate??0.5):null;
const ltCommission=l=>ltRate(l)==null?null:rnd(base(l)*ltRate(l)/100);
const ltDebt=l=>ltRate(l)==null?null:rnd(base(l)+ltCommission(l));
function bankFee(l){
 const g=reg(l.reg),x=g&&g.rows.find(x=>x.lid===(l.lid||l.id));
 return !x?Number(l.fee||0):g.rows.find(y=>y.exportId===x.exportId)===x?Number(x.fee||0):0;
}
function requestNumber(id){return 'LT'+String(id).padStart(6,'0')+'PR'}
const bankSent=g=>g.rows.some(x=>x.bankSent);
// Статус оплаты заявки учитывает все её платежи, включая другие реестры.
function registryStatus(g){
 if(isDraft(g))return 'Черновик';
 if(g.pending)return 'Отправлен в 1С';
 const requests=[...new Set(g.rows.map(x=>x.rid).filter(Boolean))].map(id=>paymentState(by(id)));
 if(requests.length&&requests.every(s=>s==='Оплачено'))return 'Закрыт';
 if(requests.some(s=>s==='Частично оплачено'||s==='Оплачено')||g.sent||g.received||bankSent(g)||g.rows.some(x=>x.paid||x.final))return 'В обработке';
 return 'В обработке';
}
function warningsFor(g,item){
 return (g.warnings||[]).filter(w=>w.orderId===item.exportId);
}
function reportWarning(g,item,kind,message,details){
 const orderId=item.exportId;
 g.warnings=(g.warnings||[]).filter(w=>w.orderId!==orderId||w.kind!==kind);
 g.warnings.push({orderId,kind,message,details});
 logOrders(g,orderName(g,item)+' · Требует проверки',[],[],message);
}
function warningText(g,item){
 const notices=warningsFor(g,item);
 if(!notices.length)return '';
 return '<div class="note" role="note" style="margin:5px 0;padding:7px;line-height:1.45;color:#714410"><strong>Требует проверки</strong>'+
   notices.map(w=>'<div>'+E(orderName(g,item))+' · '+E(w.message)+'</div>').join('')+'</div>';
}
function warningEvent(a,id){
 const g=reg(line(id)?.reg),item=g?.rows.find(x=>x.lid===id);
 if(!item||g.withdrawn)throw Error('Обновите реестр.');
 if(a==='review'){
  reportWarning(g,item,'exchange',g.pending?'1С не подтвердила создание ПП.':'Не получен ответ 1С о статусе ПП.');
 }else{
  g.warnings=(g.warnings||[]).filter(w=>w.orderId!==item.exportId||w.kind.startsWith('amount:'));
  logOrders(g,orderName(g,item)+' · Сверка завершена',[],[]);
 }
 return ()=>openReg(g);
}
function migrate(){
 if(db.labelsVersion===8)return;
 for(const g of db.regs){
  if(g.review){
   g.pending=true;
   const groups=orders(g);
   if(groups.length===1)reportWarning(g,groups[0][1][0],'exchange','1С не подтвердила создание ПП.');
   delete g.review;
  }
 }
 if(db.labelsVersion===7){db.labelsVersion=8;return}
 const ids=new Map();
 for(const r of db.requests){
  if(/^ЗП-\d+$/.test(r.id)){
   const old=r.id;let n=Number(old.slice(3));
   while(by(requestNumber(n)))n++;
   ids.set(old,requestNumber(n));r.id=ids.get(old);
  }
  r.status=({'Одобрена':'Зафиксировано','Возвращена':'На доработке','Отложено':'На доработке'})[r.status]||r.status;
  if(r.deal&&r.status==='Зафиксировано')r.status='Из сделки';
  if(/^LT00900[0-3]PR$/.test(r.id))r.readiness='Факт';
 }
 for(const x of [...db.lines,...db.regs.flatMap(g=>g.rows)])if(ids.has(x.rid))x.rid=ids.get(x.rid);
 for(const g of db.regs){
  for(const h of g.history||[])for(const o of [...h.before,...h.after])for(const x of o.parts)if(ids.has(x.rid))x.rid=ids.get(x.rid);
  if(['РП-81','РП-83'].includes(g.id)&&g.sent)g.rows.forEach(x=>x.bankSent=true);
 }
 db.labelsVersion=8;
}
function check(id,disabled=false){return '<input aria-label="Выбрать '+E(id)+'" data-select="'+E(id)+'" type="checkbox" '+(sel.has(id)?'checked ':'')+(disabled?'disabled':'')+'>'}
function reqMatch(r,l){return (!q||[r.id,r.company,r.invoice,r.internal,r.deal,l?.planNo].some(v=>String(v||'').toLowerCase().includes(q.toLowerCase())))&&(!who||(l?.owner||r.owner)===who)&&(!currency||r.cur===currency)&&(!status||(l?state(l):r.status)===status)&&(!urgent||urgencyOf(r)===urgent)&&(!due||(r.due&&r.due<=due))&&(!onlyOpen||(l?canTransfer(l):available(r)>0))}
function filterBar(plan){return '<div class="filters"><input aria-label="Поиск" id="search" type="search" placeholder="Поиск" value="'+E(q)+'"><select aria-label="Ответственный" id="who">'+opts([...new Set([...db.requests.map(r=>r.owner),...db.lines.map(l=>l.owner)])],who,'Все ответственные')+'</select><select id="cur" aria-label="Валюта">'+opts(currencies,currency,'Все валюты')+'</select><select aria-label="Статус" id="status">'+opts(plan?['К оплате','Заблокировано','В черновике','Передано']:requestStates,status,plan?'Статус плана':'Статус заявки')+'</select><label>Оплата до <input type="date" id="due" value="'+E(due)+'"></label><select id="urg" aria-label="Срочность">'+opts(urgencyLabels,urgent,'Любая срочность')+'</select><label><input id="openOnly" type="checkbox" '+(onlyOpen?'checked':'')+'> Есть остаток</label></div>'}
// Денежные доли округляются до суммирования. Курсы задаются за номинал.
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
const oldDay='2026-12-02',demoEnd='2027-03-31';
const rates={RUB:1,CNY:12.4,USD:86,GEL:32,EUR:93,TRY:2,INR:1.05};
// Учебные котировки. У каждой записи есть своя дата и номинал.
const quotes=[{date:DAY,values:rates},{date:'2026-12-02',values:{...rates,USD:85,EUR:92}}];
function manualQuote(cur,asOf){
 if(cur==='RUB')return {rate:1,nominal:1,rateDate:asOf};
 const row=quotes.find(x=>x.date<=asOf&&x.values[cur]>0);
 return row?{rate:row.values[cur],nominal:1,rateDate:row.date}:null;
}
function planSource(r){
 const known=r.cur==='RUB'||(r.rate>0&&(r.source!=='Ручная'||r.rateDate||r.rate!==1));
 if(!known)return r.source==='Ручная'?manualQuote(r.cur,r.createdAt||DAY):null;
 return {rate:r.cur==='RUB'?1:r.rate,nominal:r.nominal||1,rateDate:r.rateDate||r.docDate||r.createdAt||DAY};
}
function dailyLines(){
 const unique=new Map();
 for(const l of lines()){
  const key=l.part||l.planNo?l.id:l.rid||l.id,old=unique.get(key);
  if(!old||bound(old)?.final)unique.set(key,l);
 }
 return [...unique.values()];
}
function previousPlans(l){
 if(!l.rid)return '';
 return lines().filter(a=>a!==l&&a.rid===l.rid&&bound(a)?.final).map(a=>'<small>Ранее '+btn(a.reg,'reg',a.reg,'link')+' · оплачено '+cash(bound(a).paid,model(a).cur)+'</small>').join('');
}
function planAllowed(l){return !l.rid||eligible(by(l.rid))||l.reg&&!isDraft(reg(l.reg))}
function debitLine(l){return operation(l)!=='Резерв'&&planAllowed(l)}

const holdings=[['Альфа-Банк · 0112','RUB',1828200],['ВТБ · 0374','RUB',250000],['ВТБ · 1120','CNY',10000],['ВТБ · 1121','USD',4000],['ВТБ · 1122','GEL',1900],['ВТБ · 1123','EUR',1000],['Альфа-Банк · 0941','RUB',200000],['ВТБ · 1124','TRY',0],['ВТБ · 1125','INR',0]];
const showSum=n=>Number.isFinite(n)?cash(n):'Не рассчитано';
const bound=x=>x.reg&&reg(x.reg)?.rows.find(y=>y.lid===x.id);
function remainingLine(l){
 const x=bound(l);
 return x?(x.final?0:Math.max(0,rnd(x.amount-x.paid))):l.amount;
}
function planned(d){
 const ls=db.lines.filter(l=>l.date===d),pay=ls.filter(debitLine);
 const reserve=total(ls.filter(l=>operation(l)==='Резерв'),cost);
 const fees=total(pay,l=>bound(l)?.feePosted||bound(l)?.feeCancelled||bound(l)?.deleted?0:bankFee(l));
 const unpaid=total(pay,l=>bound(l)&&payCur(bound(l))==='RUB'&&!bound(l).final?outstanding(bound(l)):rub(remainingLine(l),l.rate,l.nominal));
 const byCur={RUB:rnd(reserve+fees)};
 for(const l of pay){
  const cur=payCur(bound(l)||model(l));
  byCur[cur]=rnd((byCur[cur]||0)+(cur==='RUB'?rub(remainingLine(l),l.rate,l.nominal):remainingLine(l)));
 }
 return {reserve,fees,unpaid,expense:rnd(unpaid+fees),byCur};
}
function dayData(d=date){
 const plan=planned(d),unknown={...plan,missing:true,accounts:[],state:'Ожидает данных'};
 if(d<oldDay||d>demoEnd)return unknown;
 const future=d>DAY,past=d<DAY,first=d===oldDay;
 // Выписка учебного дня. Оплата с несколькими долями попадает в оборот однажды.
 const ops=new Map();
 for(const x of flat())for(const p of x.payments||[]){
  if(!p.date||p.date>DAY)continue;
  const key=p.externalId||p.paymentId||[p.date,p.no,x.payer,x.cur].join('/');
  if(!ops.has(key))ops.set(key,{...p,cur:payCur(x),payer:x.payer});
 }
 const payments=[...ops.values()];
 for(const x of flat())if(x.feePosted&&x.fee&&x.feePosted<=DAY)payments.push({cur:'RUB',date:x.feePosted,actual:x.fee,payer:x.payer});
 const accounts=holdings.map(([name,cur,value],i)=>{
  const accepts=p=>p.cur===cur&&(cur!=='RUB'||(p.payer?.endsWith('0374')?'0374':p.payer?.endsWith('0941')?'0941':'0112')===name.slice(-4));
  const spent=pred=>total(payments.filter(p=>accepts(p)&&pred(p)),p=>p.actual);
  const before=spent(p=>p.date<d),out=rnd(spent(p=>p.date===d)+(first&&!i?350000:0));
  const opening=rnd(value+(first&&!i?350000:0)+(future&&!i?480000:0)-before);
  const income=d===DAY&&!i?480000:0;
  return {name,cur,opening,income,out,balance:rnd(opening+income-out)};
 });
 const sum=field=>total(accounts,a=>rub(a[field],rates[a.cur]));
 const opening=sum('opening'),income=sum('income'),out=sum('out'),balance=sum('balance');
 let basis=balance,expected=Planner.income(d);
 if(future){
  basis=balance;
  for(const a of accounts){const add=Planner.priorIncome(a.name.slice(-4),d);a.balance=rnd(a.balance+add);basis=rnd(basis+rub(add,rates[a.cur]))}
  for(const prev of new Set(db.lines.map(l=>l.date).filter(k=>k>=DAY&&k<d))){
   basis=rnd(basis-planned(prev).expense);
   const prior=assigned({accounts},prev);
   for(const [i,a] of accounts.entries())a.balance=prior[i].rest;
  }
 }
 const free=rnd(basis-plan.reserve),after=rnd(free-plan.expense);
 return {...plan,accounts,opening:future?basis:opening,income:future?null:income,out:future?null:out,
  balance:future?null:balance,expected,plannedIn:expected+(future?0:income),free,after,forecast:rnd(after+expected),
  future,past,state:future?'Прогноз':past?'Скорректирован':'Открыт'};
}
function currencyBreakdown(b){
 if(b.missing)return [];
 return [...new Set([...b.accounts.map(a=>a.cur),...Object.keys(b.byCur)])].map(c=>{
  const rows=b.accounts.filter(a=>a.cur===c),balance=rows.length?total(rows,a=>a.balance):null,need=b.byCur[c]||0;
  return {c,balance,need,rest:balance==null?null:rnd(balance-need)};
 });
}
const actionsDay=()=>'<div class="actions">'+btn('История корректировок','versions')+btn('Сверить с 1С','reconcile','','primary')+'</div>';
function metrics(){
 const b=dayData();
 const cards=[[b.future?'Начало по прогнозу':'Доступно сейчас',b.free,'За вычетом резерва'],['Осталось оплатить',b.expense,'С комиссиями'],['После оплат',b.after,'Без новых поступлений'],['Прогноз на конец',b.forecast,'С ожидаемыми поступлениями']];
 const alerts=deficits(b,date);
 if(b.after<0)alerts.push('Дефицит после оплат '+cash(-b.after));
 return '<div class="metrics">'+cards.map(([label,n,sub])=>'<div class="metric">'+label+'<b class="'+(n<0?'negative':'')+'">'+showSum(n)+'</b><small>'+sub+'</small></div>').join('')+'</div>'+
 '<div class="dayTools"><div>'+tag(b.state,b.missing)+' <span>ЛТГФ · Демо · '+(b.missing?'Нет данных за '+fmt(date):b.future?'Расчёт от 09.12':b.past?'Обновлено 09.12 в 14:32':'1С · 09.12 в 14:35')+'</span></div>'+actionsDay()+'</div>'+
 (alerts.length?'<div class="dayAlert">'+btn(alerts.join(' / ')+' · По валютам','balance','','link')+'</div>':'');
}
const facts=rows=>'<dl class="facts dayFacts">'+rows.map(([t,v])=>'<div><dt>'+E(t)+'</dt><dd class="'+(String(v).startsWith('-')?'negative':'')+'">'+E(typeof v==='number'?showSum(v):v??'Нет данных')+'</dd></div>').join('')+'</dl>';
const finRows=(heads,rows)=>'<div class="finRows" style="--cells:'+heads.length+'">'+[heads,...rows].map((row,i)=>'<div>'+row.map((v,j)=>'<span data-col="'+E(heads[j])+'" class="'+(String(v).startsWith('-')?'negative':'')+'">'+E(v)+'</span>').join('')+'</div>').join('')+'</div>';
function financeModal(title,body){
 modal(title,body);
 dialog.scrollTop=0;
}
function accountSlice(b,a){
 const value=n=>rub(n,rates[a.cur]);
 const incoming=a.name.endsWith('0112'),after=value(a.rest);
 const expected=Planner.income(date,a.name.slice(-4));
 return {...b,accounts:[a],byCur:{[a.cur]:a.needed},opening:value(b.future?a.balance:a.opening),
  balance:b.future?null:value(a.balance),income:b.future?null:value(a.income),out:b.future?null:value(a.out),
  expected,plannedIn:expected+(b.future?0:a.income),reserve:0,free:value(a.balance),unpaid:value(a.payments),fees:a.fees,
  after,forecast:rnd(after+expected)};
}
function summaryFor(b){
 return facts([[b.future?'Прогноз на начало':'На начало дня',b.opening],['План прихода',b.plannedIn],['Осталось получить',b.expected],
  ...b.future?[]:[['Факт прихода',b.income],['Факт расхода',b.out],['Баланс 1С',b.balance]],
  ['Осталось оплатить без комиссии',b.unpaid],['Ожидаемые комиссии',b.fees],['Резерв',b.reserve],
  ['Доступно с учётом резерва',showSum(b.free)],['После оплат',showSum(b.after)],['Прогноз на конец',showSum(b.forecast)]])+
  (b.missing?'':'<h3>Валюта списания</h3>'+finRows(['Валюта','Баланс','Потребность','После оплат'],currencyBreakdown(b).map(x=>[x.c,x.balance==null?'Нет данных':cash(x.balance,x.c),cash(x.need,x.c),x.rest==null?'Не рассчитано':cash(x.rest,x.c)])));
}
function showDay(){
 const b=dayData();
 const details=b.missing?'<p class="note">Нет данных за выбранную дату. Зависимые итоги не рассчитаны. Учебный период 02.12.2026–31.03.2027.</p>':
 '<p class="dataCaption">ЛТГФ · '+b.state+' · '+(b.future?'Прогноз на основе данных 09.12':'Демо · монитор финансиста и выписки · 09.12, 14:35 МСК')+'</p>';
 financeModal('Параметры дня · '+fmt(date),details+(b.missing?'':accountView(b).replace('<div id="accountTotals"></div>',''))+
  '<p id="accountNote"></p><div id="daySummary">'+summaryFor(b)+'</div><div id="accountTotals"></div>'+
  '<p class="dataCaption">План прихода — платёжный календарь. Факт уже учтён в балансе. Фильтры списка не влияют на итоги.</p>'+actionsDay());
 const selector=dialog.querySelector('#accountView');
 if(selector){selector.onchange=()=>updateAccounts(b,selector);updateAccounts(b,selector)}
}
function showVersions(key=''){
 const focus=key||(date>=oldDay&&date<DAY?date:oldDay);
 const history=Array.from({length:7},(_,i)=>'2026-12-0'+(2+i));
 const v=dayData(focus),changed=focus===oldDay;
 const versions=[['При закрытии',300000],['09.12 · 10:15',320000],['Актуально · 14:32',350000]];
 const values=i=>{
  const diff=versions[2][1]-versions[i][1];
  return [v.opening+(changed?0:diff),v.income,v.out-(changed?diff:0),v.balance+diff];
 };
 function compare(){
  const from=+dialog.querySelector('[name=versionA]').value,to=+dialog.querySelector('[name=versionB]').value;
  const left=values(from),right=values(to);
  dialog.querySelector('#comparison').innerHTML=finRows(['Показатель',versions[from][0],versions[to][0],'Разница'],
   ['Начало дня','Приход','Списания','Конец дня'].map((label,i)=>[label,cash(left[i]),cash(right[i]),cash(rnd(right[i]-left[i]))]))+
   '<p>ПП № 4521 · '+cash(versions[from][1])+' → '+cash(versions[to][1])+' · изменение списания '+cash(versions[to][1]-versions[from][1])+'</p>';
 }
 const choice=(name,title,i)=>'<label>'+title+'<select name="'+name+'">'+versions.map(([text],n)=>'<option value="'+n+'" '+(n===i?'selected':'')+'>'+text+'</option>').join('')+'</select></label>';
 financeModal('История корректировок','<p class="dataCaption">ЛТГФ · учебная история за 02–08.12.2026 · актуальная версия от 09.12, 14:32 МСК</p>'+
 '<div class="actions dates">'+history.map(k=>btn(fmt(k).slice(0,5),'versions',k,k===focus?'primary':'')).join('')+'</div>'+
 '<h3>'+fmt(focus)+' · '+(changed?'Изменено списание':'Изменился входящий остаток')+'</h3>'+
 '<div class="fields">'+choice('versionA','Сравнить',0)+choice('versionB','С версией',2)+'</div><div id="comparison" aria-live="polite"></div>'+
 '<h3>Причина изменения</h3><p>1С · бухгалтерия · ПП № 4521 от 02.12.2026 · Альфа-Банк, 0112</p><p>Исправлено списание с 300 000 ₽ до 350 000 ₽. Остатки меньше на 50 000 ₽ с 02.12. Исходный план и прогноз сохранены.</p>'+
 '<small>По счёту № 884-К изменён только курс сделки с 90 до 92 ₽ за USD. Списание осталось прежним. Изменение денег — 0 ₽.</small>'+
 '<div class="actions dayFoot">'+btn('Открыть '+fmt(focus),'jumpDay',focus)+btn('К плану 09.12','jumpDay',DAY)+btn('Сверить с 1С','reconcile',focus)+'</div>');
 dialog.querySelector('form').onchange=compare;compare();
}
function showReconcile(d=date){
 const b=dayData(d);
 const results=flat().flatMap(x=>(x.payments||[]).filter(p=>p.date===d).map(p=>[x.invoice||x.title,p.no+' · '+fmt(p.date),cash(p.bankPart??p.amount,payCur(x)),cash(p.amount,x.cur),String(p.factRate||1)+' · '+fmt(p.rateDate||p.date)]));
 const checks=b.missing||b.future?'<p class="note">Сверка недоступна. Нет подтверждённых данных за '+fmt(d)+'.</p>':
 '<h3>Сверка остатков · '+fmt(d)+'</h3>'+finRows(['Банк и счёт','По движениям','Баланс 1С','Разница'],b.accounts.map(a=>{
   const calc=rnd(a.opening+a.income-a.out);
   return [a.name,cash(calc,a.cur),cash(a.balance,a.cur),cash(rnd(a.balance-calc),a.cur)];
 }))+'<p class="dataCaption">Начало + зачисления − списания. Каждую операцию учитываем один раз.</p>';
 const fixed=!!db.checkedCents;
 const part=rub(75,91.0482),sum=rnd(2*part),external=fixed?sum:rub(150,91.0482);
 const current=db.lines.filter(l=>l.date===d&&model(l).cur!=='RUB'&&remainingLine(l)>0);
 financeModal('Сверка с 1С · '+fmt(d),'<p class="dataCaption">Учебные данные · без отправки документов в 1С</p>'+
 (d===DAY?'<section class="recon">'+tag(fixed?'Сверено':'Требует проверки',!fixed)+'<h3>ПП № 76 · две доли по 75 EUR</h3>'+
 facts([['СУП · сумма долей',sum],['Документ 1С',external],['Разница 1С − СУП',rnd(external-sum)]])+
 '<p>По курсу 91,0482 ₽ за EUR от 08.12 каждая доля даёт 6 828,615 ₽ → 6 828,62 ₽. '+(fixed?'В 1С исправили округление. Исходное отклонение −0,01 ₽ сохранено в истории сверки.':'В 1С округлили общую сумму. Проверьте доли. Копейка не списана.')+'</p>'+
 '<details><summary>Сравнить курсы и даты</summary>'+finRows(['Этап','Дата курса','Номинал','Курс, ₽'],[['Счёт','04.12.2026','1 EUR','90,9800'],['План','07.12.2026','1 EUR','91,0200'],['ПП','08.12.2026','1 EUR','91,0482'],['1С','08.12.2026','10 EUR','910,4820']])+'<p>После приведения к 1 EUR курсы ПП и 1С совпадают. Отклонение от плана '+cash(sum-2*rub(75,91.02))+'. Фактической оплаты ещё нет.</p></details><small>Отдельный пример до списания. Баланс и план не меняются.</small><div class="actions dayFoot">'+btn(fixed?'Повторить пример':'Получить исправление из 1С','demoCents','',fixed?'':'primary')+'</div></section>':'')+checks+
 (results.length?'<h3>Фактические распределения</h3>'+finRows(['Счёт','Оплата','Списано','Погашено','Курс и дата'],results):'')+
 (current.length?'<h3>Курсы открытых счетов</h3>'+finRows(['Счёт','Курс счёта','Курс плана за 1','Дата курса','В RUB'],current.map(l=>{const r=model(l);return [r.invoice||r.id,r.rate+' '+r.cur,String(l.rate/(l.nominal||1)).replace('.',','),fmt(l.rateDate||r.rateDate||r.docDate),cash(base(l))]}))+'<small>Оплаты показаны по дате документа. У частичной оплаты сохраняется собственный курс.</small>':'')+
 '<div class="actions dayFoot">'+btn('История корректировок','versions',d<DAY&&d>=oldDay?d:'')+btn('Повторить сверку','reconcile',d)+'</div>');
}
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
  r=payBank(r);
  return accounts(r).find(bank => bank.settlementAccount === number);
}
function bankInfo(bank) {
  if (!bank) return '<small>Счёт получателя не выбран</small>';
  const routing = bank.cur === 'RUB'
    ? 'БИК '+bank.bic+' · Корреспондентский счёт '+bank.correspondent
    : 'SWIFT '+bank.swift;
  return '<div class="bankInfo"><b>'+E(bank.bankName)+'</b> · '+E(bank.cur)+
    '<br>Расчётный счёт '+E(bank.settlementAccount)+'<small>'+E(routing)+'</small></div>';
}
function bankSelect(r, name) {
  r=payBank(r);
  const choices = accounts(r);
  const placeholder = choices.length ? 'Выберите банк и счёт' : 'Нет реквизитов в '+r.cur;
  if (!choices.length) return '<small class="note">У контрагента нет счёта в '+E(r.cur)+'. Для передачи нужны реквизиты из справочника.</small>';
  return '<label class="bankPick">Банк получателя · '+E(r.cur)+
    '<select data-bank="'+E(r.id)+'" name="'+name+'"><option value="">'+E(placeholder)+'</option>'+
    choices.map(b=>'<option value="'+b.settlementAccount+'" '+(choices.length===1||r.bankNumber===b.settlementAccount?'selected':'')+'>'+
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
    accounts(payBank(r)).length?'Сохранить':null,v=>{
      const bank=bankOf(r,v.bank);
      if(!bank)throw Error('Для оплаты нужен счёт контрагента в валюте платежа.');
      setBank(r,bank);
    });
}
function requestDocs(r) {
  return [...(r.actFile?[r.actFile]:[]),...(r.documents||[]), ...(r.file?[r.file]:[])].filter((f,i,ls)=>!f.id||ls.findIndex(a=>a.id===f.id)===i);
}
function sampleDoc(r,title,origin) {
  const content = [title,'Учебный документ',r.company,r.deal && 'Сделка '+r.deal,
    r.internal && 'Номер счёта '+r.internal,'Счёт на оплату '+r.invoice+' от '+fmt(r.docDate),
    r.comment,'Сумма '+cash(r.amount,r.cur)].filter(Boolean).join('\n');
  return {name:title+'.txt',origin,content,data:'data:text/plain;charset=utf-8,'+encodeURIComponent(content)};
}
function enrichExamples() {
  if (db.sourceExamples) return;
  for (const r of db.requests) {
    if (!demo.some(([name],i)=>r.id===requestNumber(1264+i)&&name===r.company) && !/^LT00900[0-3]PR$/.test(r.id)) continue;
    if (r.deal) {
      r.dealId=r.deal.slice(2);
      r.sourceAccountId=r.internal;
      if(r.id==='LT001264PR'||r.id==='LT001265PR')r.status='Из сделки';
    }
    const example=db.regs.flatMap(g=>g.rows).find(x=>x.rid===r.id&&/^ПП 8[12]-1$/.test(x.order));
    r.contract=example?.contract || (r.deal?'Договор № '+r.dealId.slice(-3):'');
    const bank=accounts(payBank(r))[0];
    if(bank && r.id!=='LT001265PR')r.bankNumber=bank.settlementAccount;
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
    table(['Номер счёта','Готовность счёта','Контрагент','Счёт на оплату','Сумма','Заявка на оплату','Документы'],
      rows.map(r=>'<tr><td>'+E(r.internal)+'</td><td>'+E(r.readiness)+'</td><td>'+E(r.company)+'</td><td>'+E(r.invoice)+' · '+fmt(r.docDate)+'</td><td>'+cash(r.amount,r.cur)+(r.cur!=='RUB'?'<small>Курс '+E(r.rate)+' от '+fmt(r.rateDate||r.docDate)+'</small>':'')+'</td><td>'+btn(r.id,'detail',r.id,'link')+'</td><td>'+docButton(r)+'</td></tr>').join(''))+'</section>';
}
let showCurrencies=false;
const selections=new Map();

function invoiceTable(plan){
 const headers=['',plan?'№ заявки':'Заявка','Контрагент','Сделка','Счёт на оплату','Документы','К оплате','Оплата до',plan?'Статус плана':'Статус заявки','Статус оплаты',''];
 const codes=plan&&showCurrencies?currencies:[];
 headers.splice(8,0,...codes.map(c=>'Расход, '+c));
 if(!plan)headers[6]='Сумма';
 const data=plan?dailyLines().filter(l=>reqMatch(model(l),l)).map(l=>[model(l),l]):db.requests.filter(r=>reqMatch(r)).map(r=>[r,null]);
 const rows=data.map(([r,l])=>{
  const id=l?.id||r.id,disable=plan?!canTransfer(l):available(r)<=0&&r.status!=='На согласовании';
  const submitted=l&&currentRow(l),bank=submitted?submitted.bank:bankOf(r);
  const bankLabel=bank?bank.bankName+' · '+bank.settlementAccount.slice(-4):'Выбрать банк';
  const who=l?.owner||r.owner,st=plan?state(l):r.status;
  const amount=l?.amount??r.amount;
  const more=(a,b)=>'<small><span class="caption">'+a+'</span> '+E(b||'—')+'</small>';
  const subrow=(field,val)=>'<small data-field="'+E(field)+'">'+E(val||'—')+'</small>';
  const notes=[r.comment,l?.note].filter(Boolean).join(' / ');
  const cells=[
   check(id,disable),
   (l?.planNo?Planner.link(l)+'<small>'+fmt(l.date)+'</small>':'')+(r.id?btn(r.id,'detail',r.id,'link'):'—')+(r.urgent?'<small class="urgent">Срочный платёж</small>':'')+(l?.reg?'<small>'+btn(l.reg,'reg',l.reg,'link')+'</small>':orderNotice(r))+(l?previousPlans(l):Planner.references(r)),
   '<b>'+E(r.company)+'</b><small>'+residence(r)+(payCur(r)!==r.cur?' · ПП в RUB':'')+'</small>'+subrow('Ответственный',who)+(notes?subrow('Комментарий',notes):''),
   dealLink(r)+subrow('Номер счёта',r.internal)+subrow('Готовность счёта',r.readiness),
   E(r.invoice||'—')+subrow('Дата счёта',fmt(r.docDate))+(submitted?'<small>'+E(bankLabel)+'</small>':r.id?'<small>'+btn(bankLabel,'bank',r.id,'link')+'</small>':''),
   docButton(r)+more('Акт',actLabel(r)),
   '<b>'+cash(amount,r.cur)+'</b>'+(l?(r.cur!=='RUB'?'<small>'+cash(base(l))+'</small>':'')+(bankFee(l)?more('Банковская комиссия',cash(bankFee(l))):'')+(ltRate(l)!=null?more('Ставка ЛТТК',ltRate(l)+' %')+more('Комиссия ЛТТК',cash(ltCommission(l)))+more('Долг ЛТГФ',cash(ltDebt(l))):''):more('Доступно',cash(available(r),r.cur))),
   deadline(r),
   ...codes.map(c=>c==='RUB'?cash(base(l)):r.cur===c?cash(amount,c):'—'),
   tag(st,st==='Заблокировано'||st==='На согласовании')+(!l&&r.review?'<small>'+Planner.reviewLabel(r)+'</small>':'')+(l?subrow('Тип операции',operation(l)):''),
   E(paymentState(r)),btn(l?.reg?'Открыть':'Изменить',l?.reg?'reg':plan?'editLine':'edit',l?.reg||id,'link')
  ];
  const fields={'Ответственный':who,'Создатель':r.author,'Номер счёта':r.internal,'Готовность счёта':r.readiness,
   'Дата счёта':fmt(r.docDate),'Банк получателя':bank?.bankName,'Акт':actLabel(r),'Комментарий':notes,'Срочность':urgencyOf(r),
   'Валюта':r.cur,'Просрочка':deadline(r).includes('Просрочено')?'Да':'Нет','Контрагент':r.company,'Сделка':r.deal,
   'Заявка':r.id,'Счёт на оплату':r.invoice,'Статус заявки':r.status,'Оплата до':fmt(r.due),'Документы':requestDocs(r).map(f=>f.name).join(' '),
   ...(l?{'Тип операции':operation(l),'Статус плана':st,'Реестр':l.reg,'К оплате':amount,'Банковская комиссия':bankFee(l),'Ставка ЛТТК':ltRate(l),'Комиссия ЛТТК':ltCommission(l),'Долг ЛТГФ':ltDebt(l)}:{'Сумма':amount,'Доступно':available(r)})};
  return '<tr data-fields="'+E(JSON.stringify(fields))+'">'+cells.map(v=>'<td>'+v+'</td>').join('')+'</tr>';
 }).join('');
 const extra=['Ответственный','Создатель','Номер счёта','Готовность счёта','Дата счёта','Банк получателя','Акт','Комментарий','Срочность','Валюта','Просрочка',...(plan?['Тип операции','Статус заявки','Реестр','Банковская комиссия','Ставка ЛТТК','Комиссия ЛТТК','Долг ЛТГФ']:['Доступно'])];
 return table(headers,rows,extra);
}
function planTable(){return invoiceTable(true)}
function incoming(){return invoiceTable(false)}
const icon='<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M1 3h14M4 8h8M6 13h4"/></svg>';
function filterBtn(label){
 return '<button type="button" class="filterBtn" data-filter="'+E(label)+'" aria-label="Фильтр · '+E(label)+'">'+E(label)+' '+icon+'</button>';
}
function table(h,rows,extra=[]){
 const box=document.createElement('div');
 box.innerHTML='<div class="scroll gridArea '+(h.length>11?'wide':'')+'"><div class="columnBar"><button type="button" class="link allCols">'+icon+' Фильтры</button><span class="chips"></span><small class="count"></small><button type="button" class="link clearAll">Сбросить все</button></div><table><thead><tr>'+h.map(x=>'<th>'+(x?filterBtn(x):'')+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table><div class="empty" hidden>Нет строк по выбранным условиям</div></div>';
 const area=box.firstChild;
 if(h.includes('Предупреждение')){
  const widths=[7,8,12,9,10,10,11,10,17,6];
  area.querySelectorAll('th').forEach((el,i)=>el.style.width=widths[i]+'%');
 }
 if(h[0]===''&&h.includes('Статус заявки'))area.querySelector('.columnBar').insertAdjacentHTML('beforeend',btn('Выбрать видимые','pickVisible','','link'));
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
  const norm=t=>String(t??'').toLowerCase().replaceAll('ё','е').trim();
  const val=(obj,name)=>String(obj[name]??'').trim()||'—';
  const kind=name=>/^Дата|^Оплата до$/.test(name)?'date':/^(Сумма|К оплате|Доступно|Оплачено|Расход,|Банковская комиссия|Ставка ЛТТК|Комиссия ЛТТК|Долг ЛТГФ)/.test(name)?'number':/^(Статус|Готовность|Валюта|Срочность|Акт$|Ответственный|Создатель|Тип операции|Банк получателя|Отметка банка|Просрочка|Контрагент)/.test(name)?'list':'text';
  function match(obj,name,test){
   const value=val(obj,name);
   if(test.values)return test.values.includes(value);
   if(test.text)return norm(value).includes(norm(test.text));
   const num=kind(name)==='date'?value.slice(0,10).split('.').reverse().join('-'):parseFloat(value.replace(/\s/g,'').replace(',','.'));
   return value!=='—'&&(!test.min||num>=test.min)&&(!test.max||num<=test.max);
  }
  function apply(clear=false){
   let n=0;
   for(const [tr,obj] of entries){
    tr.hidden=![...f].every(([key,t])=>match(obj,key,t));
    if(!tr.hidden)n++;
    const chk=tr.querySelector('[data-select]');
    if(clear&&chk&&scope!=='requests')chk.checked=false;
   }
   const pickAll=area.querySelector('[data-action=pickVisible]');
   if(pickAll){
    const visible=entries.filter(([tr])=>!tr.hidden).map(([tr])=>tr.querySelector('[data-select]:enabled')).filter(Boolean);
    pickAll.disabled=!visible.length;
    pickAll.textContent=visible.length&&visible.every(el=>sel.has(el.dataset.select))?'Снять видимые':'Выбрать видимые';
   }
   if(clear&&scope&&scope!=='requests'&&sel.size){sel.clear();render();return}
   area.querySelector('.empty').hidden=!!n;
   area.querySelector('.count').textContent='Строки · '+n+' из '+entries.length;
   area.querySelector('.chips').innerHTML=[...f].map(([k,t])=>'<button type="button" data-clear="'+E(k)+'">'+E(k)+' · '+E(t.text||t.values?.join(', ')||[t.min||'…',t.max||'…'].join(' – '))+' ×</button>').join('');
   for(const b of area.querySelectorAll('th button'))b.classList.toggle('activeFilter',f.has(b.dataset.filter));
   area.querySelector('.clearAll').hidden=!f.size&&!(scope&&(q||who||currency||status||due||urgent||onlyOpen));
  }
  function open(name){
   const pop=document.createElement('dialog');
   pop.className='filterBox';
   document.body.append(pop);
   pop.onclose=()=>pop.remove();
   pop.innerHTML='<form><div class="bar"><h2>Фильтры</h2><button type="button" class="cancel">Закрыть</button></div><label>Столбец<select name="column">'+opts(keys,name||keys[0])+'</select></label><div class="values"></div><footer><button type="button" class="reset">Сбросить</button><button class="primary">Применить</button></footer></form>';
   const form=pop.querySelector('form'),column=form.elements.column;
   function show(){
    const k=column.value,t=f.get(k)||{},type=kind(k);
    const list=[...new Set(entries.map(([,o])=>val(o,k)).concat(t.values||[]))].sort((a,b)=>a.localeCompare(b,'ru'));
    form.querySelector('.values').innerHTML=type==='list'?list.map(v=>'<label class="choice"><input type="checkbox" name="values" value="'+E(v)+'" '+(t.values?.includes(v)?'checked':'')+'> '+E(v)+'</label>').join(''):type==='text'?field('Содержит','text',t.text||'','search'):'<div class="fields">'+field('От','min',t.min||'',type,'step="any"')+field('До','max',t.max||'',type,'step="any"')+'</div>';
   }
   column.onchange=show;show();
   form.querySelector('.cancel').onclick=()=>pop.close();
   form.querySelector('.reset').onclick=()=>{f.delete(column.value);pop.close();apply(true)};
   form.onsubmit=event=>{
    event.preventDefault();
    const data=new FormData(form),values=data.getAll('values'),text=data.get('text')?.trim(),min=data.get('min'),max=data.get('max');
    if(min&&max&&(kind(column.value)==='number'?+min>+max:min>max)){form.elements.min.setCustomValidity('Начало диапазона больше конца');form.reportValidity();return}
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
    if(scope){q=who=currency=status=due=urgent='';onlyOpen=false;if(scope!=='requests')sel.clear();render()}else apply();
   }
  });
  apply();
 });
}
function totals(rows){return currencies.map(c=>{const n=total(rows.filter(x=>x.cur===c),x=>x.amount);return n?cash(n,c):''}).filter(Boolean).join(' · ')}
function render(){
 draw();mountTables(view);
 if(route().startsWith('request/')){
  const r=by(decodeURIComponent(route().slice(8)));
  if(r){detail(r);const f=actFile(r);if(f)showEvidence(r,requestDocs(r).indexOf(f))}
 }
}
function draw(){
 const p=route()==='plan',regs=route()==='registers';
 const cal=route()==='calendar',title='Запланированные заявки на оплату';
 nav.innerHTML=[['requests','Входящие',!p&&!regs&&!cal],['calendar','Платёжный календарь',cal],['plan',title+' и реестр ПП',p||regs]].map(([key,name,on])=>'<a href="#'+key+'" class="'+(on?'active':'')+'">'+name+'</a>').join('');
 if(cal){Planner.draw();return}
 if(route().startsWith('deal/')){view.innerHTML=dealPage();return}
 const tabs='<div class="bar planTabs"><div class="switch">'+btn('Запланированные заявки','plan','',p?'on':'')+btn('Реестр ПП','registers','',regs?'on':'')+'</div>'+(p?'<label>Дата плана <input id="day" type="date" value="'+date+'"></label>':'')+'</div>';
 view.innerHTML='<div class="top"><h1>'+(regs?'Реестр ПП':p?title:'Входящие заявки на оплату')+'</h1><div class="actions">'+(regs?'':p?btn('Скачать план','export')+btn('Параметры дня','balance'):btn('Создать заявку','create','','primary'))+'</div></div>'+((p||regs)?tabs:'')+(regs?'<section class="panel">'+registers()+'</section>'+draftArchive():(p?metrics()+Planner.summary(date):'')+'<section class="panel"><div class="bar"><h2>'+(p?'Заявки на '+fmt(date):'Входящие заявки')+'</h2><div class="actions">'+(p?btn(showCurrencies?'Свернуть валюты':'Валютные колонки','columns')+btn('Добавить расход','extra')+btn('Подготовить реестр'+(sel.size?' ('+sel.size+')':''),'prepare','','primary'):btn('Согласовать выбранные','approve')+btn('Добавить в план'+(sel.size?' ('+sel.size+')':''),'add','','primary')+(sel.size?btn('Снять выбор','resetPicked','','link'):''))+'</div></div>'+(p?appendExample():'')+filterBar(p)+(p?planTable():incoming())+'</section>');
}
const num=(t,k,n,max)=>field(t,k,n,'number','required min="0.01" step="0.01" '+(max!==undefined?'max="'+max+'"':''));
const zero=(t,k,n)=>field(t,k,n,'number','required min="0" step="0.01"');
function editRequest(r){
 const fresh=!r;r=r||{author:'А. Котова',createdAt:DAY,plannedPayment:false,id:requestNumber(Math.max(1263,...db.requests.filter(x=>/^LT\d+PR$/.test(x.id)).map(x=>+x.id.slice(2,-2)))+1),source:'Ручная',owner:'А. Котова',cur:'RUB',amount:1,rate:1,status:'На согласовании',docDate:date,due:date,history:[],act:'Ожидается'};
 const can=fresh||(r.source==='Ручная'&&r.status!=='Зафиксировано'&&!spent(r.id));
 modal(fresh?'Создать заявку':'Редактировать · '+r.id,'<h3>Данные заявки</h3><fieldset class="fields" '+(can?'':'disabled')+'>'+field('Контрагент','company',r.company,'text','required list="companies"')+'<datalist id="companies">'+opts(contractors.map(c=>c.name))+'</datalist>'+field('Счёт на оплату','invoice',r.invoice)+field('Договор','contract',r.contract)+field('Дата счёта','docDate',r.docDate,'date')+field('Оплата до','due',r.due,'date','required')+num('Сумма','amount',r.amount)+pick('Валюта','cur',currencies,r.cur)+field('Комментарий','comment',r.comment)+field('Документы заявки','attachment','','file','multiple')+'</fieldset>'+(!fresh?docLinks(r):'')+'<div id="requestBank"></div><h3>Обработка финансистом</h3><div class="fields">'+field('Ответственный','owner',r.owner,'text','required')+'<fieldset class="fields" '+(activeOrder(r)?'disabled':'')+'>'+pick('Резидентство','residence',['Резидент','Нерезидент'],residence(r))+pick('НДС по документу','vat',['Без НДС','0','5','7','10','20','22'],String(vatRate(r)))+field('Дата договора','contractDate',r.contractDate||'2026-12-01','date','required')+field('Основание платежа','basis',r.basis||r.comment||'Оплата услуг')+(r.deal?pick('Готовность счёта','readiness',['План','Факт'],r.readiness):'')+'</fieldset>'+field('Файл акта','actFile','','file')+ '<label>Акт · '+actLabel(r)+(actFile(r)?'<span><input type="checkbox" name="removeAct"> Убрать акт</span>':'')+'</label>'+pick('Статус заявки','status',fresh?['На согласовании']:r.source==='Из сделки'||spent(r.id)>0&&r.status==='Зафиксировано'?[r.status]:requestStates.filter(s=>s!=='Из сделки'),r.status)+field('Причина','note',r.note)+pick('Срочность','urgent',urgencyLabels,urgencyOf(r))+'</div>','Сохранить',async (v,data)=>{
 if(['На доработке','Отклонена'].includes(v.status)&&!v.note.trim())throw Error('Укажите причину решения.');
 const before=clone(r);
 if(v.removeAct||v.actFile?.size){
  r.documents=r.documents?.filter(d=>d!==actFile(r));
  r.actFile=v.actFile?.size?{...await fileData(v.actFile),origin:'Акт'}:null;
  r.act=actLabel(r);
 }
 if(can){
  if(spent(r.id)>0&&(+v.amount!==r.amount||r.cur!==v.cur||r.invoice!==v.invoice||r.docDate!==v.docDate||r.company!==v.company.trim()))throw Error('Сначала исключите счёт из плана до передачи.');
  if(fresh||r.cur!==v.cur||!planSource(r)){
   const quote=manualQuote(v.cur,r.createdAt||DAY);
   if(!quote)throw Error('Нет курса на дату заявки. Проверьте валюту и дату.');
   Object.assign(r,quote);
  }
  const files=await Promise.all(data.getAll('attachment').filter(f=>f.size).map(fileData));
  if(r.company!==v.company.trim()||r.cur!==v.cur)delete r.bankNumber;
  Object.assign(r,{company:v.company.trim(),contract:v.contract.trim(),invoice:v.invoice,docDate:v.docDate,due:v.due,amount:+v.amount,cur:v.cur,comment:v.comment,documents:[...(r.documents||[]),...files]});
 }
 if(v.residence){
  if(v.residence!==residence(r))delete r.bankNumber;
  Object.assign(r,{residence:v.residence,vat:v.vat,contractDate:v.contractDate,basis:v.basis,readiness:v.readiness||r.readiness});
 }
 if(activeOrder(r)&&v.urgent!==urgencyOf(r))throw Error('Срочность зафиксирована в действующем ПП.');
 setBank(r,bankOf(r,v.requestBank));
 Object.assign(r,{owner:v.owner,status:v.status,note:v.note,urgencyLabel:v.urgent,urgent:v.urgent===urgencyLabels[3]});if(fresh)db.requests.unshift(r);audit(r,fresh?'Заявка передана финансисту':changes(before,r));notify('Заявка сохранена')});
 const form=dialog.querySelector('form');
 function updateOptions(){
  const company=form.elements.company.value.trim();
  const cur=form.elements.cur.value;
  form.querySelector('#requestBank').innerHTML=company?bankSelect({...r,company,cur,residence:form.elements.residence.value},'requestBank'):'';
 }
 form.elements.company.oninput=updateOptions;
 form.elements.cur.onchange=updateOptions;form.elements.residence.onchange=updateOptions;
 updateOptions();
}
function changes(a,b){const names={owner:'Ответственный',amount:'Сумма',rate:'Курс',operation:'Тип операции',note:'Комментарий финансиста',date:'Дата плана',act:'Акт',status:'Статус заявки',invoice:'Счёт на оплату',company:'Контрагент',due:'Оплата до',comment:'Комментарий',cur:'Валюта',docDate:'Дата счёта',fee:'Банковская комиссия',ltRate:'Ставка ЛТТК',urgent:'Срочность'};return Object.keys(names).filter(k=>String(a[k]??'')!==String(b[k]??'')).map(k=>names[k]+' · '+(a[k]||'—')+' → '+(b[k]||'—')).join(', ')||'Данные сохранены'}
function fileData(file){if(file.size>500000)throw Error('В мокапе поддерживаются файлы до 500 КБ.');return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve({name:file.name,data:reader.result});reader.onerror=()=>reject(Error('Не удалось открыть файл'));reader.readAsDataURL(file)})}
function deadline(r){
 const late=r.overdue??(r.due&&r.due<DAY&&['Зафиксировано','Из сделки'].includes(r.status)&&paid(r.id)<r.amount);
 return fmt(r.due)+(late?' · Просрочено':'');
}
function paymentState(r){
 if(!r?.id)return '—';
 if(!['Зафиксировано','Из сделки'].includes(r.status))return 'После одобрения';
 const n=paid(r.id);
 if(n>=r.amount)return 'Оплачено';
 if(n>0)return 'Частично оплачено';
 const planned=r.source==='Ручная'&&flat().some(x=>x.rid===r.id&&x.payments?.some(p=>!p.date&&p.amount>0));
 return planned?'Запланирован':'Не оплачено';
}
function sourceDetails(r){
 const fields=[
  ['Резидентство',residence(r)],['Валюта ПП',payCur(r)],['Срочность',urgencyOf(r)],['Создатель',r.author],['Ответственный',r.owner],['Создан',fmt(r.createdAt)],
  ['Оплата до',deadline(r)],['Курс',r.rate],...(r.cur!=='RUB'?[['Дата курса',fmt(r.rateDate||r.docDate)],['Источник курса',r.internal?'Расходный счёт '+r.internal:'Ручная заявка']]:[]),['Валюта заявки',r.cur],
  ['Плановый платёж',r.plannedPayment==null?'—':r.plannedPayment?'Да':'Нет'],
  ['Акт',actLabel(r)],['Готовность счёта',r.readiness],['Статус заявки',r.status],['Статус оплаты',paymentState(r)],
  ['Вид платежа',r.kind],['Тип платежа',r.paymentType],['Код платежа',r.paymentCode]
 ];

 return '<h3>Реквизиты заявки</h3><dl class="facts">'+fields.map(([k,v])=>'<div><dt>'+E(k)+'</dt><dd>'+E(v??'—' )+'</dd></div>').join('').replaceAll('<dd></dd>','<dd>—</dd>')+'</dl><h3>Документы</h3>'+docLinks(r);
}
function detail(r){
 const allocations=db.regs.filter(g=>!g.withdrawn&&g.rows.some(x=>x.rid===r.id));const onPlan=db.lines.filter(x=>x.rid===r.id&&!x.reg);
 modal(r.id+' · '+r.company,'<p>'+E(r.source)+' · '+dealLink(r)+' · '+E(r.contract||'Без договора')+'</p><p>Номер счёта '+E(r.internal||'—')+' · Счёт на оплату '+E(r.invoice||'—')+' · '+fmt(r.docDate)+'</p><p>Сумма <b>'+cash(r.amount,r.cur)+'</b> · Оплачено <b>'+cash(paid(r.id),r.cur)+'</b> · Остаток <b>'+cash(r.amount-paid(r.id),r.cur)+'</b></p><p>'+E(r.comment)+' '+E(r.note||'')+'</p>'+paymentSummary(r)+'<div class="bankBlock"><div class="bar"><b>Банк получателя</b>'+btn('Выбрать банк','bank',r.id,'link')+'</div>'+bankInfo(bankOf(r))+'</div>'+sourceDetails(r)+'<div class="actions">'+btn('Редактировать заявку','edit',r.id)+(available(r)>0?btn('Добавить в план','addOne',r.id):'')+'</div>'+Planner.reviewButton(r)+'<h3>План и реестры</h3>'+onPlan.map(l=>'<p>'+fmt(l.date)+' · '+cash(l.amount,r.cur)+' · '+Planner.link(l)+'</p>').join('')+allocations.map(g=>'<p>'+btn(g.id,'reg',g.id,'link')+' · '+fmt(g.date)+' · '+g.rows.filter(x=>x.rid===r.id).map(x=>E(orderName(g,x))+' · '+cash(x.amount,x.cur)+(x.bankSent?' · Отправлено в банк':'')+(x.doc1c?' · '+E(x.doc1c)+' от '+fmt(x.doc1cDate):'')).join(', ')+'</p>'+paymentList(g.rows.filter(x=>x.rid===r.id))).join('')+(!onPlan.length&&!allocations.length?'<p>Пока нет строк плана</p>':'')+'<h3>История заявки</h3><div class="history">'+(r.history.map(h=>'<p>'+E(h)+'</p>').join('')||'Заявка создана')+'</div>');
}
function fileLink(f){return f?'<a download="'+E(f.name)+'" href="'+E(f.data)+'">'+E(f.name)+'</a>':''}
function paymentList(rows){return rows.flatMap(x=>(x.payments||[]).map(p=>'<p>Оплата из 1С № '+E(p.no)+' · '+fmt(p.date)+' · '+cash(p.amount,x.cur)+' '+fileLink(p.file)+'</p>')).join('')}
function editLine(l,r){
 const fresh=!l,extra=!r&&!l?.rid;r=r||model(l||{title:'',amount:0});const max=extra?undefined:l?.part?l.amount:debt(r);
 if(!extra&&blockReason(r))return notify(blockReason(r));
 if(fresh&&!extra&&available(r)<=0)return notify('Счёт уже в работе или нет доступного остатка.');
 if(fresh&&!extra&&!planSource(r))return notify('Нет курса на дату заявки.');
 l=l||{id:uid(),rid:r.id,date:date<db.calendar.today?db.calendar.today:date,amount:max||1,...(extra?{rate:1,nominal:1,rateDate:date}:planSource(r)),owner:r.owner,operation:extra?'Резерв':'Оплата',act:r.act||'Не требуется',actDate:r.actDate||'',note:'',fee:0};
 if(l.reg)return openReg(reg(l.reg));
 if(!fresh&&l.rid&&(l.pending||l.date<db.calendar.today))return Planner.details(l);
 modal(fresh?(extra?'Добавить расход':'Добавить в план · '+r.id):'Строка плана · '+r.company,'<h3>'+E(r.company||'Операция без заявки')+'</h3><div class="fields">'+(extra?field('Наименование операции','title',l.title,'text','required'):'')+field('Дата плана','date',l.date,'date','required min="'+db.calendar.today+'"')+(extra?'':pick('Счёт списания','payer',payerOptions(payCur(r)),l.payer||r.payer||payerOptions(payCur(r))[0]))+pick('Тип операции','operation',extra?operations:['Оплата','ЛТТК'],operation(l))+(extra?num('Сумма расхода, RUB','amount',l.amount):'<label>Сумма заявки<input readonly value="'+cash(max,r.cur)+'"></label>')+field('Курс за номинал','rate',l.rate,'number','required min="0.00000001" step="any"')+field('Номинал','nominal',l.nominal||1,'number','required min="1" step="1"')+field('Дата курса','rateDate',l.rateDate||r.rateDate||r.docDate||l.date,'date','required')+zero('Банковская комиссия, RUB','fee',l.fee)+field('Ответственный','owner',l.owner,'text','required')+zero('Ставка ЛТТК, %','ltRate',l.ltRate??0.5)+field('Комментарий финансиста','note',l.note)+'</div>'+(!fresh?'<p>'+(l.part?'':btn('Исключить из плана','remove',l.id))+' '+(l.rid?btn('Открыть заявку','detail',l.rid):'')+'</p>':''),'Сохранить',v=>{
 if(r.cur==='RUB'&&(+v.rate!==1||+v.nominal!==1))throw Error('Для RUB курс и номинал равны 1.');
 const before=clone(l);Object.assign(l,v,{amount:extra?+v.amount:max,rate:+v.rate,nominal:+v.nominal,fee:+v.fee});if(fresh){if(!extra){Planner.add([l]);sel.clear();return ()=>go('calendar')}db.lines.push(l)}else if(l.rid&&before.date!==l.date){if(!v.note.trim()||v.note===before.note)throw Error('Укажите новую причину переноса в комментарии.');l.date=before.date;Planner.move(l,v.date,v.note);return ()=>go('calendar')}audit(by(l.rid),fresh?'Включена в план на '+fmt(l.date):changes(before,l));date=l.date;sel.clear();if(fresh)selections.delete('plan');return ()=>{if(l.pending){Planner.focus(l.date,Planner.account(l));go('calendar');notify('Данные изменились. Подтвердите план заново.')}else{go('plan');notify('План сохранён')}}});
}
function add(ids){
 const rs=[...new Set(ids)].map(by).filter(Boolean);
 if(!rs.length)return notify('Выберите заявки для плана');
 if(rs.length===1&&available(rs[0])>0)return editLine(null,rs[0]);
 const seen=[];
 const parts=rs.map((r,i)=>{
  const existing=db.lines.find(l=>l.rid&&!l.reg&&sameInvoice(by(l.rid),r));
  const why=blockReason(r)||(existing?'Уже в плане на '+fmt(existing.date):!eligible(r)?r.status:available(r)<=0?'Нет свободного остатка':!planSource(r)?'Нет курса':seen.some(a=>sameInvoice(a,r))?'Повтор счёта в выборе':'');
  if(!why)seen.push(r);
  const source=planSource(r);
  return '<section class="batchBill"><label><input type="checkbox" name="take'+i+'" '+(why?'disabled':'checked')+'><span><b>'+E(r.company)+'</b><small>'+E(r.id)+' · '+E(r.invoice)+' · '+E(r.owner)+'</small></span></label>'+
   (why?'<div class="negative">'+E(why)+'</div>':'<div><b>'+cash(available(r),r.cur)+'</b>'+
   (r.cur==='RUB'?'':'<small>Курс '+source.rate+' за '+source.nominal+' от '+fmt(source.rateDate)+' · '+cash(rub(available(r),source.rate,source.nominal))+'</small>')+
   '<small>'+(approved(r)?'К оплате':'Только прогноз')+'</small></div>')+'</section>';
 });
 const chosen=v=>rs.filter((r,i)=>v['take'+i]);
 modal('Добавить в план · '+rs.length,field('Общая дата плана','date',date<db.calendar.today?db.calendar.today:date,'date','required min="'+db.calendar.today+'"')+
 '<p>Счета попадут в календарь на весь неоплаченный остаток. После подтверждения появятся запланированные заявки. Сроки счетов сохранятся.</p>'+parts.join('')+'<div class="batchSum" role="status"></div>','Добавить в план',v=>{
  const items=chosen(v);
  if(!items.length)throw Error('Выберите доступные счета.');
  verifyInvoices(items);
  const rows=items.map(r=>{
   const amount=available(r),quote=planSource(r);
   if(!amount||!quote)throw Error('Перепроверьте '+r.id+' и его остаток.');
   return {id:uid(),rid:r.id,date:v.date,amount,...quote,owner:r.owner,operation:'Оплата',act:r.act,actDate:r.actDate,note:'',fee:0};
  });
  Planner.add(rows);date=v.date;
  for(const r of items)audit(r,'Включена в план на '+fmt(date));
  sel.clear();selections.delete('plan');
  return ()=>{go('calendar');notify('Добавлено счетов · '+rows.length+' на '+fmt(date))};
 });
 const form=dialog.querySelector('form');
 function refresh(){
  const items=chosen(Object.fromEntries(new FormData(form)));
  form.querySelector('footer .primary').disabled=!items.length;
  form.querySelector('.batchSum').textContent='В план · '+items.length+' из '+rs.length+(items.length?' · '+totals(items.map(r=>({cur:r.cur,amount:available(r)}))):'');
 }
 form.onchange=refresh;refresh();dialog.scrollTop=0;
}
function preparedRow({r,l,bank,amount},payer){
 return {...clone(l),debitCurrency:payCur(r),residence:residence(r),basis:r.basis,vat:vatRate(r),contractDate:r.contractDate||'2026-12-01',rateDate:l.rateDate||r.rateDate||r.docDate||l.date,nominal:l.nominal||1,lid:l.id,planAmount:l.amount,amount,bank:bank&&clone(bank),account:bank?.settlementAccount,payer,
  contract:r.contract,company:r.company,cur:r.cur,invoice:r.invoice,internal:r.internal,deal:r.deal,dealId:r.dealId,
  docDate:r.docDate,due:r.due,comment:r.comment,urgencyLabel:l.rid?urgencyOf(r):'',
  actName:actFile(r)?.name||'',documentNames:requestDocs(r).map(f=>f.name),paid:0,payments:[]};
}
function reserveRow(item,g,name,id){
 const {l,r,bank,amount,row}=item;
 l.planAmount=l.amount;l.payer=row.payer;
 l.amount=amount;
 l.reg=g.id;
 setBank(r,bank);
 Object.assign(row,{reg:g.id,order:name,exportId:id});
 g.rows.push(row);
 audit(by(l.rid),'В черновике '+g.id+' · '+name+' · '+cash(amount,r.cur));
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
    num('К оплате, '+r.cur,'a'+i,l.amount,l.amount)+'</div><p>'+tag(routeKey(r))+' '+(direct(r)?'1С':'XLSX')+' · '+payCur(r)+'</p><div id="convert'+i+'"></div>'+pick('Плательщик и счёт · '+payCur(r),'payer'+i,payerOptions(payCur(r)),l.payer||payerOptions(payCur(r))[0])+
    (r.id?'<p>'+docButton(r)+'</p>'+field('Договор','contract'+i,r.contract||'','text','required')+bankSelect(r,'bank'+i):'<p class="note">Расход без заявки учитывается только в плане. Для ПП нужна заявка с реквизитами.</p>')+'<div id="target'+i+'"></div></section>';
 }).join('');
 const payer='';
 const combine=rows.length>1?'<p><label><input type="checkbox" name="combine"> Объединить выбранные счета в одно ПП для 1С</label></p><small id="combineReason"></small>':'';
 function selected(v){
  const targets=targetOrders();
  return rows.flatMap((l,i)=>{
   if(!v['use'+i])return [];
   const r=model(l),a={i,l,r,amount:+v['a'+i],bank:bankOf(r,v['bank'+i]),cur:r.cur};
   a.row=preparedRow(a,v['payer'+i]);
   a.row.contract=v['contract'+i]?.trim()||'';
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
 modal('Подготовить реестр на оплату','<p>Дата оплаты · '+fmt(date)+'</p>'+payer+fields+combine+'<div id="previewTotal" aria-live="polite"></div>','Собрать реестр',v=>{
  const chosen=selected(v);
  if(!chosen.length)throw Error('Выберите хотя бы одну строку.');
  verifyInvoices(chosen.filter(x=>x.r.id).map(x=>x.r));
  for(const {r,l,bank,amount,choice,options,target,row} of chosen){
   if(line(l.id)!==l||!canTransfer(l)||l.date!==date)throw Error('Строка недоступна для передачи. Проверьте план.');
   if(r.id&&!approved(r))throw Error('Проверьте статус заявки и готовность счёта.');
   if(r.id&&amount>debt(r))throw Error('Изменился остаток по '+r.id);
   if(!(amount>0&&amount<=l.amount))throw Error('Проверьте доступную сумму.');
   if(!r.id)throw Error('Для ПП нужна заявка с реквизитами.');
   if(r.cur!=='RUB'&&(!row.rateDate||!(row.rate>0)||!(row.nominal>0)))throw Error('Проверьте курс, номинал и дату для '+r.id);
   if(!row.contract)throw Error('Не указан договор для '+r.id);
   if(!['Зафиксировано','Из сделки'].includes(r.status)||!r.invoice?.trim()||!r.company.trim())
    throw Error('Проверьте согласование и реквизиты '+r.id);
   if(!bank||bank.cur!==payCur(r))throw Error('Выберите счёт получателя для '+r.id+' в '+payCur(r)+'.');
   r.contract=row.contract;
   if(!target&&((options.length&&!choice)||(choice&&choice!=='new')))throw Error('Проверьте выбор ПП для '+r.invoice+'.');
  }
  const {additions,fresh}=destinations(chosen);
  if(v.combine&&(fresh.some(a=>a.choice==='new')||mergeIssue(fresh.map(a=>a.row))))throw Error('Проверьте состав нового ПП.');
  const changed=new Set();
  const bills=charges(additions,fresh,v.combine);
  bills.forEach((xs,i)=>setTerms(xs,v,i));
  for(const [t,items] of additions){
   appendToOrder(t,items);
   changed.add(t.g);
  }
  const created=[];
  for(const k of new Set(fresh.map(a=>routeKey(a.row)))){
   const group=fresh.filter(a=>routeKey(a.row)===k),g=freshRegister(),common=v.combine?uid():null;
   group.forEach((a,i)=>reserveRow(a,g,'ПП '+g.id+'-'+(v.combine?1:i+1),common||uid()));
   logOrders(g,'Черновик собран',[],orderSnapshot(orders(g)));
   db.regs.unshift(g);created.push(g);changed.add(g);
  }
  for(const g of changed){
   const conflict=exportConflict(g);
   if(conflict)throw Error(conflict);
  }
  const focus=created[0]||[...changed][0];
  const result='Черновики · '+[...changed].map(g=>g.id).join(', ')+'. Проверьте поручения перед отправкой.';
  sel.clear();
  go('registers');
  return ()=>openReg(focus,result);
 });
 function charges(additions,fresh,combined){
  return [...[...additions].map(([t,list])=>[...t.items,...list.map(a=>a.row)]),...(combined&&fresh.length?[fresh.map(a=>a.row)]:fresh.map(a=>[a.row]))];
 }
 const form=dialog.querySelector('form');
 function update(e){
  if(/^(charge|purpose)/.test(e?.target?.name||''))return;
  rows.forEach((l,i)=>{
   const disabled=!form.elements['use'+i].checked;
   form.elements['a'+i].disabled=disabled;
   for(const k of ['bank','contract','payer'])if(form.elements[k+i])form.elements[k+i].disabled=disabled;
   const r=model(l);
   form.querySelector('#convert'+i).textContent=disabled?'':(r.cur!=='RUB'?'Курс '+l.rate+' за '+(l.nominal||1)+' '+r.cur+' от '+fmt(l.rateDate||r.rateDate||r.docDate||l.date)+' · ':'')+'Доля ПП '+cash(payValue({...l,cur:r.cur,residence:residence(r)},+form.elements['a'+i].value),payCur(r));
  });
  const chosen=selected(Object.fromEntries(new FormData(form)));
  rows.forEach((l,i)=>{
   const a=chosen.find(x=>x.i===i),place=form.querySelector('#target'+i);
   const key=a?.options.map(t=>t.id).join('|')||'';
   if(place.dataset.key===key)return;
   if(a){a.choice=undefined;a.target=undefined}
   place.dataset.key=key;
   place.innerHTML=key?'<fieldset class="ppChoice"><legend>У контрагента уже есть платёжное поручение</legend>'+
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
  summary.textContent='Сумма ПП · '+(registerTotal(chosen.map(a=>a.row))||'—');
  if(remainder.length)summary.innerHTML+='<small>Остаток '+totals(remainder)+' станет доступен после завершения ПП.</small>';
  for(const [t,items] of additions){
   summary.innerHTML+='<div class="appendPreview">'+E(t.g.id)+' · '+E(t.name)+'<br>'+totals(t.items)+' + '+totals(items)+' → '+totals([...t.items,...items])+
    '<small>Счета '+E([...t.items,...items.map(a=>a.row)].map(x=>x.invoice).join(', '))+' · одно ПП. Прежнее ПП останется в истории.</small></div>';
  }
  if(pending)summary.innerHTML+='<small>Выберите, куда включить каждый счёт.</small>';
  else if(fresh.length)summary.innerHTML+='<small>Новые ПП · '+registerTotal(fresh.map(a=>a.row))+' · ПП '+(box?.checked?1:fresh.length)+'</small>';
  else if(additions.size)summary.innerHTML+='<small>Новый реестр не потребуется.</small>';
  if(!pending&&chosen.length){
   const bills=charges(additions,fresh,box?.checked);
   const count=new Set(fresh.map(a=>routeKey(a.row))).size;
   summary.innerHTML+='<h3>Проверка ПП · '+bills.length+'</h3><small>Новых реестров · '+count+'. Комиссия не увеличивает перевод. При изменении состава или суммы проверьте назначение заново.</small>'+
    bills.map((xs,i)=>orderFields(xs,i,xs[0].fee||0)).join('')+'<p class="fees"></p>';
   const old=total(bills.flat(),x=>x.fee||0);
   form.querySelector('.fees').textContent='Комиссии до и после · '+cash(old)+' → '+cash(total(bills,xs=>xs[0].fee||0));
   
   summary.oninput=()=>{summary.querySelector('.fees').textContent='Комиссии до и после · '+cash(old)+' → '+cash(total([...summary.querySelectorAll('[name^=charge]')],el=>Number(el.value)))};
  }
  form.querySelector('button.primary').disabled=pending||!chosen.length||chosen.some(a=>!a.r.id);
 }
 form.oninput=update;
 update();
}
function exportLink(cell,kind,id){
 if(!cell||!id)return;
 const url=new URL(location.href);
 url.hash=kind+'/'+encodeURIComponent(id);
 cell.l={Target:url.href,Tooltip:kind==='deal'?'Открыть сделку':'Открыть акт в СУП'};
}
function exportRegister(g,verify=false){
 if(reg(g.id)!==g||localStorage.getItem(KEY)!==savedState)return notify('Состав изменился. Откройте реестр заново.');
 if(g.withdrawn)return notify('Реестр недоступен');
 if(!verify&&!g.sent&&!g.rows.some(x=>x.paid||x.final)){
  const conflict=exportConflict(g);
  if(conflict)return notify(conflict);
 }
 const headers=['Реестр','Дата оплаты','Заявка','Ответственный','Сделка','Номер счёта','Счёт на оплату','Контрагент','Дата счёта','Оплата до','Акт','Файл акта','Срочность','К оплате','Валюта','Курс',...currencies.map(c=>'Расход, '+c),'Банковская комиссия, RUB','Тип операции','Долг ЛТГФ, RUB','Комментарий','Комментарий финансиста','Номер ПП','Плательщик и счёт','Счёт получателя','Договор','Банк получателя','БИК','Корреспондентский счёт','SWIFT','Документы','ID ПП','Ставка ЛТТК, %','Комиссия ЛТТК, RUB'];
 const excelDate=value=>value?new Date(value+'T00:00:00'):null;
 const fileName=x=>x.actName??x.documentNames?.find(n=>n.startsWith("Акт по счёту "))??"";
 const rows=g.rows.map(x=>[
  g.id,excelDate(g.date),x.rid,x.owner,x.deal,x.internal,x.invoice,x.company,
  excelDate(x.docDate),excelDate(x.due),fileName(x)?'Есть':'Нет',fileName(x),x.urgencyLabel,
  x.amount,x.cur,x.rate/(x.nominal||1),...currencies.map(c=>c==='RUB'?base(x):c===x.cur?x.amount:null),
  bankFee(x),operation(x),ltDebt(x),x.comment,x.note,orderName(g,x),payerFull(x),x.account,x.contract,x.bank?.bankName,x.bank?.bic,x.bank?.correspondent,x.bank?.swift,x.documentNames?.join(', '),x.exportId,ltRate(x),ltCommission(x)
 ]);
 const sheet=XLSX.utils.aoa_to_sheet([headers,...rows],{dateNF:'dd"."mm"."yyyy'});
 rows.forEach((row,i)=>{
  const x=g.rows[i];
  if(x.deal)exportLink(sheet['E'+(i+2)],'deal',x.dealId||x.deal);
  if(row[11])exportLink(sheet['L'+(i+2)],'request',row[2]);
 });
 sheet['!autofilter']={ref:sheet['!ref']};
 sheet['!cols']=headers.map(h=>({wch:Math.max(18,h.length+6)}));
 const book=XLSX.utils.book_new();
 XLSX.utils.book_append_sheet(book,sheet,'Реестр на оплату');
 if(verify)return XLSX.read(XLSX.write(book,{type:'array',bookType:'xlsx'}),{type:'array'}).Sheets['Реестр на оплату'];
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
 return table(['Реестр','Дата оплаты','Контрагент','Номер ПП','Счёт на оплату','К оплате','Статус реестра','Отметка банка','Предупреждение',''],db.regs.filter(g=>!g.withdrawn).flatMap(g=>orders(g).map(([name,items])=>{
  const st=registryStatus(g);
  return '<tr><td>'+btn(g.id,'reg',g.id,'link')+'</td><td>'+fmt(g.date)+'</td><td>'+E(items[0].company)+'<small>'+routeKey(items[0])+' · '+(direct(items[0])?'1С':'XLSX')+'</small>'+'</td><td>'+btn(name,'reg',g.id,'link')+'</td><td>'+items.map(x=>'<div>'+(line(x.lid)?.planNo?Planner.link(line(x.lid))+' · ':'')+E(x.invoice||x.title)+' · '+cash(x.amount,x.cur)+'</div>').join('')+'</td><td class="num"><b>'+orderTotal(items)+'</b></td><td>'+tag(st)+'</td><td>'+(items.some(x=>x.bankSent)?'Отправлено в банк':'—')+'</td><td>'+(warningText(g,items[0])||'—')+'</td><td>'+btn('Открыть','reg',g.id,'link')+'</td></tr>';
 })).join(''));
}
function mergeIssue(rows){
 if(rows.length<2)return 'Выберите хотя бы два ПП одного контрагента.';
 if(rows.some(x=>!x.rid||!x.account||!x.company||!x.contract))return 'Проверьте договор и банковские реквизиты.';
 const first=rows[0];
 for(const [label,key] of [
  ['вид реестра',routeKey],['валюта ПП',payCur],['получатель',x=>x.company],['плательщик или счёт списания',x=>x.payer],
  ['дата договора',x=>x.contractDate||'2026-12-01'],['счёт получателя',x=>x.account],['БИК',x=>x.bank?.bic],['договор',x=>x.contract||''],
  ['срочность',urgentOrder],['тип операции',operation],['дата оплаты',x=>x.date]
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
 (g.history??=[]).unshift({at:new Date().toISOString(),actor:action.includes('Удалено в 1С')?'Бухгалтер · 1С':'Анна Котова',action,before,after,reason});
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
 if(g.withdrawn)return 'Архивный реестр.';
 if(g.rows.every(x=>x.deleted))return 'Все ПП удалены в 1С. Повторная отправка недоступна.';
 if(bankSent(g))return 'Отправлено в банк. Состав всего реестра доступен только для чтения.';
 if(g.pending)return 'Реестр отправлен. Ожидается ответ 1С.';
 if(g.received)return 'XLSX получен бухгалтерией.';
 if(g.sent)return 'ПП созданы в 1С. Состав ПП в 1С не перезаписывается.';
 if(g.rows.some(x=>x.paid||x.final||x.payments?.length))return 'По реестру есть оплаты. Состав зафиксирован.';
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
  next.map((o,i)=>orderFields(o.items,i,0)).join('')+'<p class="fees"></p>'+
  '<p>Прежние ПП останутся в истории. Для бухгалтерии скачайте обновлённый XLSX.</p>'+
  '<div class="fields">'+field('Причина изменения (необязательно)','reason','','text','maxlength="300"')+'</div>',
  action,v=>{
   const error=validate();
   if(error)throw Error(error);
   const event=split?'Счета разъединены':'Счета объединены';
   next.forEach((o,i)=>setTerms(o.items,v,i));
   for(const o of next)for(const x of o.items){
    audit(by(x.rid),g.id+' · '+event+' · '+orderName(g,x)+' → '+o.name);
    x.order=o.name;
    x.exportId=o.id;
   }
   logOrders(g,event,before,after,v.reason.trim());
   return ()=>openReg(g,event+'. Для бухгалтерии используйте новый XLSX.');
  });
 watchFees(dialog.querySelector('form'),total(rows,x=>x.fee||0));
 dialog.scrollTop=0;
}
function openReg(g,message=''){
 if(!g||g.withdrawn)return notify('Реестр недоступен. Проверьте историю.');
 const lock=registerLock(g),groups=orders(g);
 const st=registryStatus(g);
 const rub=direct(g.rows[0]);
 const send=!lock?(rub?btn('Отправить в 1С','sendOrder',g.id,'primary'):btn('Передать XLSX','receiveFile',g.id,'primary')):'';
 const events=g.pending?btn('ПП созданы','ack',g.id):'';
 const actions=btn('Скачать XLSX','exportRegister',g.id)+send+events+(isDraft(g)?btn('Удалить черновик','deleteDraft',g.id,'deleteLink'):'');
 const selectable=!lock&&groups.length>1;
 const toolbar=selectable?'<div class="orderTools"><span role="status"></span>'+btn('Объединить в одно ПП','mergeOrders',g.id)+'</div>':'';
 const body=groups.map(([name,items])=>{
  const first=items[0];
  const left=total(items.filter(unfinished),x=>x.amount-x.paid);
  const pending=items.filter(x=>x.rid&&x.planAmount>x.amount);
  const notice=left&&!g.withdrawn&&pending.length?'<p class="note">'+pending.map(x=>
   E(x.invoice)+' · Вне ПП '+cash(rnd(x.planAmount-x.amount),x.cur)).join('<br>')+
   '<br>Повторная передача счёта заблокирована до завершения ПП.</p>':'';
  const title=E(name)+' · '+E(first.company)+' · '+orderTotal(items);
  return '<div class="orderTitle"><h3>'+(selectable?'<label><input type="checkbox" data-order value="'+E(name)+'"> '+title+'</label>':title)+'</h3>'+
   (!lock&&items.length>1?btn('Разъединить счета','splitOrder',first.lid):'')+'</div>'+
   warningText(g,first)+
   '<div class="bill"><small>Банковская комиссия · '+cash(bankFee(first))+'</small><p>'+E(first.purpose||purpose(items))+'</p>'+
   (!lock?btn('Изменить комиссию и назначение','terms',first.lid,'link'):'')+
   (first.doc1c?'<small>'+E(first.doc1c)+' от '+fmt(first.doc1cDate)+'</small>':'')+
   (first.deleted?tag('Удалено в 1С',true):g.sent&&left?btn('Удаление в 1С · бухгалтер','delete1c',first.lid,'link'):'')+'</div>'+
   (first.account?'<p>Плательщик и счёт · '+E(payerFull(first))+' · '+E(first.contract||'Без договора')+'</p>'+(first.bank?bankInfo(first.bank):E(first.account)):'')+
   table(['Заявка','Сделка','Счёт на оплату','К оплате','Оплачено','Статус оплаты'],items.map(x=>'<tr><td>'+(x.rid?(line(x.lid)?.planNo?Planner.link(line(x.lid))+'<br>':'')+btn(x.rid,'detail',x.rid,'link'):E(x.title))+'</td><td>'+dealLink(x)+'<small>'+E(x.internal)+'</small></td><td>'+E(x.invoice||'—')+'<small>'+docButton(by(x.rid))+'</small></td><td>'+cash(x.amount,x.cur)+(x.cur!=='RUB'?'<small>Курс '+x.rate+' за '+(x.nominal||1)+' от '+fmt(x.rateDate)+' · '+cash(base(x))+'</small>':'')+'</td><td>'+cash(x.paid,x.cur)+'</td><td>'+E(paymentState(by(x.rid)))+'</td></tr>').join(''))+
   (items.some(x=>x.bankSent)?tag('Отправлено в банк'):(g.sent||g.received)&&!first.deleted&&left?btn('Отправлено в банк','bankSent',first.lid):'')+
   notice+(g.withdrawn||first.deleted||!(g.sent||g.received)?'':left?'<p>'+btn('Прикрепить оплату','pay',first.lid)+(items.some(x=>x.paid>0)?' '+btn('Завершить без доплаты','finishOrder',first.lid):'')+' · В работе '+cash(total(items.filter(unfinished),outstanding),payCur(first))+'</p>':tag(items.every(x=>x.paid===x.amount)?'Оплачено':'Завершено без доплаты'))+paymentHistory(items)+
   '<div class="bar"><small>Учебная проверка · '+E(name)+'</small>'+
   (warningsFor(g,first).length?btn('Завершить сверку','recheck',first.lid,'link'):btn('Ошибка обмена','review',first.lid,'link'))+'</div>';
 }).join('');
 modal(g.id+' · Реестр на оплату','<div class="bar">'+tag(st)+'<span>'+fmt(g.date)+' · '+registerTotal(g.rows)+'</span><div class="actions">'+actions+'</div></div>'+
  '<div class="bar"><small>Учебный обмен · 1С и банк моделируются в браузере.</small>'+btn('Сверить XLSX','checkFile',g.id,'link')+'</div>'+
  (isDraft(g)?clockUI(g)+deficitBox(g)+'<p class="note" id="sendProblem" hidden></p><div id="tomorrow" hidden>'+btn('Перенести на завтра','tomorrow',g.id)+'</div>':'<p>'+routeKey(g.rows[0])+' · '+(rub?'1С':'XLSX')+'</p>')+
  (lock||message?'<p class="note">'+E([message,lock].filter(Boolean).join(' '))+'</p>':'')+registerHistory(g)+toolbar+body);
 dialog.scrollTop=0;
 function checkWindow(){
  const alert=dialog.querySelector('#sendProblem');
  if(!alert)return;
  const issue=sendIssue(g),sending=dialog.querySelector('[data-action=sendOrder],[data-action=receiveFile]');
  alert.hidden=!issue;alert.textContent=issue;
  dialog.querySelector('#tomorrow').hidden=!issue.startsWith('Срок истёк');
  if(sending)sending.disabled=!!issue||!!dialog.querySelector('[data-order]:checked');
 }
 const control=dialog.querySelector('[data-clock]');
 if(control)control.oninput=()=>{
  if(!control.value)return;
  demoTime=control.value;checkWindow();
 };
 checkWindow();
 if(selectable){
  const tools=dialog.querySelector('.orderTools');
  function update(){
   const selected=selectedOrders(g),rows=selected.flatMap(([,xs])=>xs);
   const issue=selected.length<2?'Отметьте два или больше ПП одного контрагента.':mergeIssue(rows);
   tools.querySelector('span').textContent=issue||'Выбрано ПП · '+selected.length+' на '+totals(rows);
   tools.querySelector('button').disabled=!!issue;
   for(const action of dialog.querySelectorAll('[data-action=sendOrder],[data-action=receiveFile],[data-action=exportRegister]')){
    action.disabled=selected.length>0||(action.dataset.action!=='exportRegister'&&!!sendIssue(g));
    action.title=action.disabled?'Подтвердите объединение или снимите выбор ПП.':'';
   }
  }
  dialog.querySelector('form').onchange=update;
  update();
 }
}
function outstanding(x){
 if(x.payments?.some(p=>p.factRate&&p.factRate!==x.rate))return payValue(x,rnd(x.amount-x.paid));
 return Math.max(0,rnd(payValue(x)-total(x.payments||[],p=>p.bankPart??payValue(x,p.amount))));
}
function finishOrder(l){
 const g=reg(l.reg),[name,items]=orders(g).find(([,xs])=>xs.some(x=>x.lid===l.id));
 const valid=()=>!g.withdrawn&&(g.sent||g.received)&&items.some(x=>x.paid>0)&&items.some(unfinished);
 if(!valid())return notify('Проверьте состояние поручения.');
 modal('Завершить без доплаты · '+name,'<p>Учебное подтверждение завершения ПП бухгалтерией. Уже полученные оплаты сохранятся. Новый платёж не создаётся.</p>'+
  finRows(['Счёт','Оплачено по ПП','Можно запланировать'],items.map(x=>[x.invoice,cash(x.paid,x.cur),cash(Math.max(0,debt(by(x.rid))),x.cur)]))+
  field('Основание','reason','','text','required'),'Завершить без доплаты',v=>{
   if(!valid()||!v.reason.trim())throw Error('Укажите основание и проверьте состояние ПП.');
   for(const x of items){x.final=true;x.feeCancelled=!x.feePosted;audit(by(x.rid),name+' · Завершено без доплаты · '+v.reason)}
   logOrders(g,'Завершено без доплаты · '+name,[],orderSnapshot([[name,items]]),v.reason);
   normalizePlans();return ()=>openReg(g);
  });
 cancelToDraft(g);
}
function payment(l){
 const g=reg(l.reg);
 const group=orders(g).find(([,rows])=>rows.some(x=>x.lid===l.id));
 const items=group[1];
 const open=items.filter(unfinished);
 const cur=payCur(items[0]);
 if(!g.sent&&!g.received)return notify('Сначала отправьте черновик.');
 if(g.withdrawn||!open.length)return notify('ПП закрыто');
 const fields=open.map((x,i)=>field((x.rid||x.title)+' · '+(x.invoice||'')+' · '+cur,'part'+i,outstanding(x),'number','required min="0" step="0.01"')).join('');
 const remaining=total(open,outstanding);
 modal('Прикрепить оплату · '+items[0].company,
  '<p>'+E(g.id)+' · '+E(orderName(g,items[0]))+' · Осталось по ПП '+cash(remaining,cur)+'</p>'+
  '<div class="fields">'+field('Номер оплаты из 1С','no','','text','required')+field('Дата платежа','date',g.date,'date','required')+
  field('ID оплаты в 1С, если известен','externalId')+num('Сумма оплаты, '+cur,'actual',remaining)+'</div>'+
  '<h3>Распределение по счетам</h3><div class="fields">'+fields+open.map((x,i)=>x.cur==='RUB'?'':field('Курс оплаты за '+(x.nominal||1)+' '+x.cur,'factRate'+i,x.rate,'number','step="any" min="0.00000001" required')+field('Дата курса оплаты','factDate'+i,x.rateDate||g.date,'date','required')).join('')+field('Файл ПП','file','','file')+'</div>'+
  '<p id="distributed"></p>'+pick('Результат ПП','result',['Ожидается доплата','Без доплаты'],'Ожидается доплата')+
  '<small>При полной оплате ПП закрывается. При завершении без доплаты остаток доступен для нового плана.</small>',
  'Прикрепить',async v=>{
   const no=v.no.trim(),externalId=v.externalId.trim();
   const amounts=open.map((x,i)=>+v['part'+i]);
   const actual=+v.actual;
   if(!no||!actual)throw Error('Укажите номер и сумму оплаты.');
   const allocated=total(amounts,n=>n);
   const discrepancy=()=>{
    if(allocated!==actual)return 'Платёж № '+no+' · сумма долей '+(allocated>actual?'выше':'ниже')+' суммы платежа на '+cash(Math.abs(rnd(actual-allocated)),cur)+'.';
    for(const [i,x] of open.entries()){
     const limit=outstanding(x);
     const differs=cur!==x.cur&&+v['factRate'+i]!==x.rate;
     if(differs&&amounts[i]>rub(rnd(x.amount-x.paid),+v['factRate'+i],x.nominal))
      return 'Распределение больше долга по фактическому курсу. Проверьте сумму по счёту '+x.invoice;
     if(differs)continue;
     if(amounts[i]>limit)return 'По счёту '+(x.invoice||x.title)+' указано '+cash(amounts[i],cur)+', остаток '+cash(limit,cur)+'.';
    }
   };
   const duplicate=flat().some(x=>x.payments.some(p=>{
    if(externalId&&p.externalId)return externalId===p.externalId;
    return p.no===no&&p.date===v.date&&payCur(x)===cur&&x.payer===items[0].payer;
   }));
   if(duplicate)throw Error('Оплата уже учтена. Проверьте ID и распределение в истории.');
   const file=v.file?.size?await fileData(v.file):null;
   const issue=discrepancy();
   if(issue){
    // Исходные данные сохраняем отдельно от подтверждённых распределений.
    reportWarning(g,items[0],'amount:'+no,issue,{no,externalId,date:v.date,actual,amounts,file});
    return ()=>openReg(g);
   }
   g.warnings=(g.warnings||[]).filter(w=>w.orderId!==items[0].exportId||w.kind!=='amount:'+no);
   const paymentId=externalId||uid();
   const rateChange=open.some((x,i)=>x.cur!==cur&&amounts[i]&&+v['factRate'+i]!==x.rate);
   const final=(!rateChange&&actual===remaining)||v.result==='Без доплаты';
   open.forEach((x,i)=>{
    const bankPart=amounts[i],factRate=Number(v['factRate'+i]||1);
    const leftDebt=rnd(x.amount-x.paid),factLimit=rub(leftDebt,factRate,x.nominal);
    const amount=x.cur===cur?bankPart:(factRate===x.rate&&bankPart===outstanding(x))||bankPart===factLimit?leftDebt:Math.min(leftDebt,rnd(bankPart*(x.nominal||1)/factRate));
    if(bankPart&&x.cur!==cur&&factRate!==x.rate)reportWarning(g,x,'rate:'+no,
      'Платёж № '+no+' · курс ПП '+x.rate+' от '+fmt(x.rateDate)+', курс оплаты '+factRate+' от '+fmt(v['factDate'+i])+'. Разница по погашенной доле '+cash(rnd(bankPart-payValue(x,amount)))+'. Сверьте распределение.');
    if(bankPart){
     x.payments.push({paymentId,externalId,no,date:v.date,amount,actual,bankPart,factRate,rateDate:v['factDate'+i]||v.date,file});
     x.paid=rnd(x.paid+amount);
     audit(by(x.rid),'Оплата из 1С № '+no+' · '+cash(amount,x.cur));
    }
    if(final){
     x.final=true;x.feePosted=v.date;
     audit(by(x.rid),orderName(g,x)+' · Выполнено');
    }
   });
   if(items.every(x=>x.final||x.amount===x.paid))for(const x of items){x.final=true;x.feePosted=v.date}
   logOrders(g,'Прикреплена оплата № '+no,[],orderSnapshot([group]),cash(actual,cur));
   normalizePlans();
   return ()=>openReg(g);
  });
 const form=dialog.querySelector('form');
 form.oninput=()=>{
  const sum=total([...form.querySelectorAll('[name^=part]')],el=>Number(el.value));
  const delta=rnd(Number(form.elements.actual.value)-sum);
  const over=open.some((x,i)=>Number(form.elements['part'+i].value)>outstanding(x));
  form.querySelector('#distributed').textContent=(delta||over?
   'Требует проверки · '+orderName(g,items[0])+' · '+(delta?'Разница '+cash(Math.abs(delta),cur):'Сумма превышает остаток')+'. Данные сохранятся с предупреждением до уточнения долей.':
   (sum?'Распределен':'Не распределен')+' · '+cash(sum,cur));
 };
 form.oninput();
}
function paymentHistory(items){
 const payments=new Map();
 for(const x of items){
  for(const p of x.payments){
   const key=p.paymentId||p.date+'|'+p.no;
   if(!payments.has(key))payments.set(key,{...p,parts:[]});
   payments.get(key).parts.push({invoice:x.invoice||x.title,rid:x.rid,amount:p.bankPart??p.amount});
  }
 }
 if(!payments.size)return '';
 return '<h3>Оплаты из 1С</h3>'+table(['Документ','Сумма оплаты','Распределение','Статус платежа'],[...payments.values()].map(p=>
  '<tr><td>№ '+E(p.no)+' · '+fmt(p.date)+'<small>'+E(p.externalId||'')+' '+fileLink(p.file)+'</small></td><td>'+cash(total(p.parts,x=>x.amount),payCur(items[0]))+'</td><td>'+
  p.parts.map(x=>'<div>'+E(x.invoice)+' · '+cash(x.amount,payCur(items[0]))+'</div>').join('')+'</td><td>'+tag(total(p.parts,x=>x.amount)>=p.actual?'Распределен':'Частично распределен')+'</td></tr>').join(''));
}
function exportPlan(){
 const b=dayData(),ls=dailyLines(),val=n=>Number.isFinite(n)?n:'Нет данных',calc=n=>Number.isFinite(n)?n:'Не рассчитано';
 const data=[['Запланированные заявки на оплату',fmt(date),b.state,'Демо'],['Начало дня',val(b.opening),'Текущий баланс',val(b.balance)],['План прихода',val(b.plannedIn),'Факт прихода',val(b.income),'Факт расхода',val(b.out)],['Доступно с учётом резерва',calc(b.free),'Осталось получить',val(b.expected)]];
 data.push([],['Ответственный','Сделка','Номер счёта','Счёт на оплату','Контрагент','Дата счёта','Акт',...currencies.map(c=>'Расход, '+c),'Комментарий','Статус оплаты','Тип операции','Банковская комиссия, RUB','Ставка ЛТТК, %','Комиссия ЛТТК, RUB','Долг ЛТГФ, RUB','Запланированная заявка','Исходная заявка']);
 for(const l of ls){
   const r=model(l),op=operation(l);
   data.push([l.owner,r.deal||'',r.internal||'',r.invoice||'',r.company,fmt(r.docDate),actLabel(r),...currencies.map(c=>c==='RUB'?base(l):c===r.cur?l.amount:null),[r.comment,l.note].filter(Boolean).join(' / '),paymentState(r),op,bankFee(l),ltRate(l),ltCommission(l),ltDebt(l),l.planNo||'',l.rid||'']);
 }
 data.push(['Расход по валютам без комиссий',null,null,null,null,null,null,...currencies.map(c=>total(ls.filter(l=>debitLine(l)&&(c==='RUB'||model(l).cur===c)),c==='RUB'?base:l=>l.amount))]);
 data.push(['Долг ЛТГФ по ЛТТК',total(ls.filter(l=>operation(l)==='ЛТТК'),ltDebt)]);
 data.push([],['Осталось оплатить без комиссии',b.unpaid],['Ожидаемые комиссии',b.fees],['Итого к оплате, RUB',b.expense],['Резерв',b.reserve],['После оплат',calc(b.after)],['Прогнозируемый остаток',calc(b.forecast)]);
 for(const x of currencyBreakdown(b))data.push([x.c,val(x.balance),'Потребность',x.need,'После оплат',calc(x.rest)]);
 const wb=XLSX.utils.book_new(),ws=XLSX.utils.aoa_to_sheet(data);ls.forEach((l,i)=>{const r=model(l);if(r.deal)exportLink(ws['B'+(7+i)],'deal',r.dealId||r.deal)});
 ws['!cols']=data[5].map((h,i)=>({wch:Math.max([36,19,24,24,30,18,14][i]||20,h.length+6)}));ws['!autofilter']={ref:'A6:W'+(6+ls.length)};XLSX.utils.book_append_sheet(wb,ws,'План на '+fmt(date));XLSX.writeFile(wb,'Запланированные заявки — '+fmt(date)+'.xlsx');
}
document.addEventListener('click',e=>{const el=e.target.closest('[data-action]');if(!el)return;const a=el.dataset.action,id=el.dataset.id,r=by(id),l=line(id);
 switch(a){
 case 'resetPicked':sel.clear();render();break;
 case 'pickVisible':{
  const enabled=[...view.querySelectorAll('tr:not([hidden]) [data-select]:enabled')];
  const all=enabled.every(e=>sel.has(e.dataset.select));
  for(const e of enabled)if(all)sel.delete(e.dataset.select);else sel.add(e.dataset.select);
  render();break;
 }
 case 'checkFile':validateFile(reg(id));break;
 case 'tomorrow':nextDemoDay(reg(id));break;
 case 'terms':editTerms(l);break;
 case 'finishOrder':finishOrder(l);break;
 case 'delete1c':deletedOrder(l);break;
 case 'docs':showEvidence(r);break;
 case 'preview':{const [rid,index]=id.split('|');showEvidence(by(rid),index);break}
 case 'hideEvidence':evidence.close();break;
 case 'bank':selectBank(r);break;
 case 'appendExample':sel.clear();sel.add(id);prepare();break;
 case 'mergeOrders':changeOrders(reg(id));break;
 case 'splitOrder':{const g=reg(l.reg);changeOrders(g,g.rows.find(x=>x.lid===id));break}
 case 'review':case 'recheck':
  commitChange(()=>warningEvent(a,id)).then(next=>next()).catch(err=>{dialog.close();notify(err.message)});break;
 case 'ack':case 'bankSent':
  commitChange(()=>exchange(a,id)).then(next=>next()).catch(err=>{dialog.close();notify(err.message)});break;
 case 'deleteDraft':deleteDraft(reg(id));break;
 case 'receiveFile':case 'sendOrder':confirmTransfer(reg(id),a);break;
 case 'columns':showCurrencies=!showCurrencies;if(!showCurrencies)for(const c of currencies)selections.get('plan')?.delete('Расход, '+c);render();break;case 'close':dialog.close();break;case 'plan':case 'registers':case 'requests':go(a);break;case 'detail':detail(r);break;case 'edit':editRequest(r);break;case 'create':editRequest();break;case 'editLine':editLine(l);break;case 'extra':editLine();break;case 'reg':openReg(reg(id));break;case 'pay':payment(l);break;case 'add':add([...sel]);break;case 'addOne':add([id]);break;case 'prepare':prepare();break;case 'exportRegister':exportRegister(reg(id));break;case 'export':exportPlan();break;
 case 'approve':{const rs=db.requests.filter(r=>sel.has(r.id)&&r.status==='На согласовании');if(!rs.length)return notify('Выберите заявки на согласовании');modal('Согласовать заявки','<p>'+rs.map(r=>E(r.id)).join(', ')+'</p>','Согласовать',()=>{rs.forEach(r=>{r.status='Зафиксировано';audit(r,'Заявка согласована')});sel.clear()});break}
 case 'remove':modal('Исключить из плана','<div class="fields">'+field('Причина','reason','','text','required')+'</div>','Исключить',v=>{const r=by(l.rid);if(r)Planner.log(l,'Исключена из плана',l.planNo,'Без даты',v.reason);db.lines=db.lines.filter(x=>x.id!==id);sel.delete(id)});break;

 case 'balance':showDay();break;
 case 'jumpDay':dialog.close();date=id;sel.clear();render();break;
 case 'versions':showVersions(id);break;
 case 'reconcile':showReconcile(id||date);break;
 case 'demoCents':commitChange(()=>{db.checkedCents=!db.checkedCents}).then(()=>showReconcile(DAY)).catch(err=>notify(err.message));break;

 }
});
document.addEventListener('change',e=>{const el=e.target;if(el.dataset.select){el.checked?sel.add(el.dataset.select):sel.delete(el.dataset.select);render();return}
 switch(el.id){case 'day':if(!el.value)return;date=el.value;break;case 'cur':currency=el.value;break;case 'who':who=el.value;break;case 'status':status=el.value;break;case 'urg':urgent=el.value;break;case 'openOnly':onlyOpen=el.checked;break;case 'due':due=el.value;break;default:return}if(route()!=='requests')sel.clear();render()});
document.addEventListener('input',e=>{if(e.target.id==='search'){q=e.target.value;if(route()!=='requests')sel.clear();render();document.querySelector('#search').focus()}});
window.addEventListener('hashchange',()=>{sel.clear();Planner.restore();q=who=currency=status=due='';urgent='';onlyOpen=false;render()});
window.addEventListener('storage',e=>{if(e.key===KEY&&e.newValue){savedState=e.newValue;db=JSON.parse(e.newValue);if(dialog.open)dialog.close();sel.clear();render();notify('Данные обновлены в другой вкладке')}});
document.addEventListener('change',e=>{
 const el=e.target;
 if(!el.dataset.bank)return;
 const r=el.name==='requestBank'
  ? {company:el.form.elements.company.value.trim(),cur:el.form.elements.cur.value}
  : by(el.dataset.bank);
 el.nextElementSibling.innerHTML=bankInfo(bankOf({...r,residence:el.form.elements.residence?.value||residence(r)},el.value));
});
// Исправляем старую учебную подстановку 1 только для ручной заявки без даты курса.
for(const r of db.requests){
 if(r.source!=='Ручная'||r.cur==='RUB'||r.rateDate||r.rate!==1)continue;
 const quote=manualQuote(r.cur,r.createdAt||DAY);
 if(!quote)continue;
 Object.assign(r,quote);
 for(const l of db.lines.filter(l=>l.rid===r.id&&!l.reg&&l.rate===1&&!l.rateDate))Object.assign(l,quote);
}
for(const g of db.regs)for(const x of g.rows){
 if(!x.residence){
  x.residence=x.cur!=='RUB'?'Нерезидент':'Резидент';
  x.debitCurrency=x.cur;
 }
}
if (!db.invoiceRules||!db.appendExample) {
 seedOrders();
 enrichExamples();
 seedPaymentExamples();
 seedAppendExample();
 migrate();save();
} else if(db.labelsVersion!==8){migrate();save()} else {
 save();
}
