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
const available=r=>rnd(r.amount-spent(r.id)), balance=()=>db.balances[date]||{bank:0,vtb:0,plan:0,fact:0,mode:'Факт'};
const lines=()=>db.lines.filter(l=>l.date===date), route=()=>location.hash.slice(1)||'requests';
const model=l=>by(l.rid)||{id:'',company:l.title,cur:'RUB',amount:l.amount,comment:'',owner:'Финансы'};
const base=l=>rnd(l.amount*l.rate), cost=l=>rnd(base(l)+(l.fee||0)), total=(ls,fn)=>rnd(ls.reduce((a,l)=>a+fn(l),0));
const tag=(s,w=false)=>'<span class="tag '+(w?'warn':'')+'">'+E(s)+'</span>';
function btn(t,action,id='',cls=''){return '<button type="button" class="'+cls+'" data-action="'+action+'" data-id="'+E(id)+'">'+E(t)+'</button>'}
function opts(xs,v,all=''){return (all?'<option value="">'+all+'</option>':'')+xs.map(x=>'<option '+(x===v?'selected':'')+' value="'+E(x)+'">'+E(x)+'</option>').join('')}
function field(t,k,v='',type='text',extra=''){return '<label>'+E(t)+'<input name="'+k+'" type="'+type+'" value="'+E(v)+'" '+extra+'></label>'}
function pick(t,k,xs,v){return '<label>'+E(t)+'<select name="'+k+'">'+opts(xs,v)+'</select></label>'}
function save(){localStorage.setItem(KEY,JSON.stringify(db));render()}
function notify(t){toast.textContent=t;clearTimeout(timer);timer=setTimeout(()=>toast.textContent='',3600)}
function modal(title,body,ok,onSave){
 dialog.innerHTML='<form><div class="bar"><h2>'+E(title)+'</h2>'+btn('Закрыть','close')+'</div>'+body+'<footer>'+btn('Закрыть','close')+(ok?'<button class="primary">'+E(ok)+'</button>':'')+'</footer></form>';
 if(!dialog.open)dialog.showModal();
 dialog.querySelector('form').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);try{const next=await onSave(Object.fromEntries(f),f);dialog.close();save();if(next)next()}catch(err){const n=document.createElement('p');n.className='note';n.textContent=err.message;dialog.querySelector('.error')?.remove();n.classList.add('error');e.target.querySelector('footer').before(n)}};
}
function go(hash){if(route()===hash)render();else location.hash=hash}
function audit(r,text){if(r)r.history.unshift(new Date().toLocaleString('ru-RU')+' · '+text)}
function reqState(r){const p=paid(r.id);return p>=r.amount?'Оплачено':p>0?'Частично оплачено':flat().some(x=>x.rid===r.id)?'Передано':r.status}
function state(l){if(!l.reg)return 'К оплате';const x=reg(l.reg)?.rows.find(x=>x.lid===l.id);return x?.paid>=l.amount?'Оплачено':x?.paid?'Частично оплачено':'Передано'}
function check(id,disabled=false){return '<input aria-label="Выбрать '+E(id)+'" data-select="'+E(id)+'" type="checkbox" '+(sel.has(id)?'checked ':'')+(disabled?'disabled':'')+'>'}
function reqMatch(r,l){return (!q||[r.id,r.company,r.invoice,r.internal,r.deal].some(v=>String(v||'').toLowerCase().includes(q.toLowerCase())))&&(!who||(l?.owner||r.owner)===who)&&(!currency||r.cur===currency)&&(!status||(l?state(l)===status:[r.status,paymentState(r),reqState(r)].includes(status)))&&(!urgent||urgencyOf(r)===urgent)&&(!due||(r.due&&r.due<=due))&&(!onlyOpen||(l?!l.reg:available(r)>0))}
function filterBar(plan){return '<div class="filters"><input aria-label="Поиск" id="search" type="search" placeholder="Поиск по счёту, сделке или контрагенту" value="'+E(q)+'"><select aria-label="Ответственный" id="who">'+opts([...new Set([...db.requests.map(r=>r.owner),...db.lines.map(l=>l.owner)])],who,'Все ответственные')+'</select><select id="cur" aria-label="Валюта">'+opts(currencies,currency,'Все валюты')+'</select><select aria-label="Статус" id="status">'+opts(plan?['К оплате','Передано','Частично оплачено','Оплачено']:['На согласовании','Одобрена','Возвращена','Отложено','Передано','Не оплачено','Частично оплачено','Оплачено'],status,'Все статусы')+'</select><label>Срок до <input type="date" id="due" value="'+E(due)+'"></label><select id="urg" aria-label="Срочность">'+opts(urgencyLabels,urgent,'Любая срочность')+'</select><label><input id="openOnly" type="checkbox" '+(onlyOpen?'checked':'')+'> Есть остаток</label></div>'}
function metrics(){const b=balance(),ls=lines(),available=b.bank+b.vtb+(b.mode==='Факт'?b.fact:b.plan),expense=total(ls.filter(x=>!['ЛТТК','Резерв'].includes(operation(x))),cost),reserve=total(ls.filter(x=>operation(x)==='Резерв'),cost);return '<div class="metrics">'+[['Доступные средства',available,'С учётом поступлений'],['План к оплате',expense,'С комиссиями'],['Резерв',reserve,'Неснижаемый остаток'],['Остаток после оплаты',available-expense-reserve,'Прогноз на '+fmt(date)]].map(([t,n,d])=>'<div class="metric">'+t+'<b>'+cash(n)+'</b><small>'+d+'</small></div>').join('')+'</div>'}
function moneyCells(r,l){return '<td class="num"><b>'+cash(l.amount,r.cur)+'</b><small>'+cash(base(l))+' · курс '+E(l.rate)+'</small>'+(l.fee?'<small>Комиссия '+cash(l.fee)+'</small>':'')+'</td>'}
function details(r,l){return '<td><b>'+E(r.company)+'</b><small>'+E(l?.owner||r.owner)+'</small></td><td>'+E(r.internal||'—')+'<small>'+E(r.invoice||'—')+'</small></td><td>'+E(r.deal||'—')+'<small>'+fmt(r.docDate)+'</small></td><td>'+E(l?.act||r.act||'—')+'<small>'+fmt(l?.actDate||r.actDate)+'</small></td>'}
let showCurrencies=false;
function planTable(){
 const ls=lines().filter(l=>reqMatch(model(l),l)),head=['','Заявка','Контрагент / ответственный','Счёт СУП / внешний','Сделка / дата счёта','Акт / ожидается','К оплате','Срок / статус','Комментарий',''];
 const codes=showCurrencies?currencies.filter(c=>c==='RUB'||ls.some(l=>model(l).cur===c)):[];head.splice(7,0,...codes.map(c=>'Расход, '+c));
 return table(head,ls.map(l=>{const r=model(l);return '<tr><td>'+check(l.id,!!l.reg||operation(l)==='Резерв')+'</td><td>'+(r.id?btn(r.id,'detail',r.id,'link'):'—')+'</td>'+details(r,l)+moneyCells(r,l)+codes.map(c=>'<td class="num">'+(c==='RUB'?cash(base(l)):r.cur===c?cash(l.amount,c):'—')+'</td>').join('')+'<td>'+tag(operation(l)==='Резерв'?'Резерв':state(l))+(operation(l)==='ЛТТК'?'<small>ЛТТК</small>':'')+'<small>'+deadline(r)+'</small></td><td>'+E(r.comment||'—')+(l.note?'<small>'+E(l.note)+'</small>':'')+'</td><td>'+btn(l.reg?'Открыть реестр':'Редактировать',l.reg?'reg':'editLine',l.reg||l.id,'link')+'</td></tr>'}).join(''))}

function table(h,rows){return '<div class="scroll"><table><thead><tr>'+h.map(x=>'<th>'+E(x)+'</th>').join('')+'</tr></thead><tbody>'+(rows||'<tr><td class="empty" colspan="'+h.length+'">Нет строк по выбранным условиям</td></tr>')+'</tbody></table></div>'}
function incoming(){return table(['','Заявка','Контрагент / ответственный','Счёт СУП / внешний','Сделка / дата счёта','Акт / ожидается','Сумма / доступно','Срок / статус','Комментарий',''],db.requests.filter(r=>reqMatch(r)).map(r=>'<tr><td>'+check(r.id)+'</td><td>'+btn(r.id,'detail',r.id,'link')+(urgencyOf(r)!==urgencyLabels[0]?'<small>'+E(urgencyOf(r))+'</small>':'')+'</td>'+details(r)+'<td class="num">'+cash(r.amount,r.cur)+'<small>'+cash(available(r),r.cur)+'</small></td><td>'+tag(r.status,r.status==='На согласовании')+'<small>'+E(paymentState(r))+'</small><small>'+deadline(r)+'</small></td><td>'+E(r.comment)+'</td><td>'+btn('Редактировать','edit',r.id,'link')+'</td></tr>').join(''))}
function totals(rows){return currencies.map(c=>{const n=total(rows.filter(x=>x.cur===c),x=>x.amount);return n?cash(n,c):''}).filter(Boolean).join(' · ')}
function render(){
 const p=route()==='plan',regs=route()==='registers';
 nav.innerHTML='<a href="#requests" class="'+(!regs?'active':'')+'">Заявки на оплату</a><a href="#registers" class="'+(regs?'active':'')+'">Реестры на оплату</a>';
 view.innerHTML='<div class="top"><h1>'+(regs?'Реестры на оплату':'Заявки на оплату')+'</h1><div class="actions">'+(regs?btn('Реестр счетов','plan'):p?btn('Скачать реестр счетов','export')+btn('Параметры дня','balance'):btn('Создать заявку','create','','primary'))+'</div></div>'+(regs?'<section class="panel">'+registers()+'</section>':'<div class="bar"><div class="switch">'+btn('Входящие','requests','',p?'':'on')+btn('Реестр счетов','plan','',p?'on':'')+'</div>'+(p?'<label>Дата плана <input id="day" type="date" value="'+date+'"></label>':'')+'</div>'+(p?metrics():'')+'<section class="panel"><div class="bar"><h2>'+(p?'Счета на '+fmt(date):'Входящие заявки')+'</h2><div class="actions">'+(p?btn(showCurrencies?'Свернуть валюты':'Валютные колонки','columns')+btn('Добавить расход','extra')+btn('Подготовить реестр'+(sel.size?' ('+sel.size+')':''),'prepare','','primary'):btn('Согласовать выбранные','approve')+btn('Добавить в план','add','','primary'))+'</div></div>'+filterBar(p)+(p?planTable():incoming())+'</section>');
}
const num=(t,k,n,max)=>field(t,k,n,'number','required min="0.01" step="0.01" '+(max!==undefined?'max="'+max+'"':''));
const zero=(t,k,n)=>field(t,k,n,'number','required min="0" step="0.01"');
function editRequest(r){
 const fresh=!r;r=r||{author:'А. Котова',createdAt:new Date().toLocaleDateString('sv-SE'),plannedPayment:false,id:'ЗП-'+(Math.max(...db.requests.map(x=>+x.id.slice(3)))+1),source:'Ручная',owner:'А. Котова',cur:'RUB',amount:1,rate:1,status:'На согласовании',docDate:date,due:date,history:[],act:'Ожидается'};
 const can=fresh||(r.source==='Ручная'&&r.status!=='Одобрена');
 modal(fresh?'Создать заявку':'Редактировать · '+r.id,'<h3>Данные заявки</h3><fieldset class="fields" '+(can?'':'disabled')+'>'+field('Контрагент','company',r.company,'text','required')+field('Счёт на оплату','invoice',r.invoice)+field('Дата документа','docDate',r.docDate,'date')+field('Оплата до','due',r.due,'date','required')+num('Сумма счёта','amount',r.amount)+pick('Валюта','cur',currencies,r.cur)+field('Комментарий пользователя','comment',r.comment)+field('Файл счёта','attachment','','file')+'</fieldset><h3>Обработка финансистом</h3><div class="fields">'+field('Ответственный','owner',r.owner,'text','required')+pick('Состояние акта','act',['Ожидается','Получен','Не требуется'],r.act)+field('Ожидаемая дата акта','actDate',r.actDate,'date')+pick('Решение','status',fresh?['На согласовании']:spent(r.id)>0?[r.status]:['На согласовании','Одобрена','Отложено','Возвращена'],r.status)+field('Заметка / причина решения','note',r.note)+pick('Срочность','urgent',urgencyLabels,urgencyOf(r))+'</div>','Сохранить',async v=>{
 if(['Возвращена','Отложено'].includes(v.status)&&!v.note.trim())throw Error('Укажите причину решения.');
 const before=clone(r);if(can){if(+v.amount<spent(r.id))throw Error('Сумма меньше запланированной.');Object.assign(r,{company:v.company,invoice:v.invoice,docDate:v.docDate,due:v.due,amount:+v.amount,cur:v.cur,comment:v.comment});if(v.attachment?.size)r.file=await fileData(v.attachment)}
 Object.assign(r,{owner:v.owner,act:v.act,actDate:v.actDate,status:v.status,note:v.note,urgencyLabel:v.urgent,urgent:v.urgent===urgencyLabels[3]});if(fresh)db.requests.unshift(r);audit(r,fresh?'Заявка передана финансисту':changes(before,r));notify('Заявка сохранена')});
}
function changes(a,b){const names={owner:'Ответственный',amount:'Сумма',rate:'Курс',operation:'Учёт суммы',note:'Заметка',date:'Дата плана',act:'Акт',actDate:'Срок акта',status:'Решение',invoice:'Номер счёта',company:'Контрагент',due:'Оплата до',comment:'Комментарий',cur:'Валюта',docDate:'Дата документа',fee:'Комиссия',urgent:'Срочность'};return Object.keys(names).filter(k=>String(a[k]??'')!==String(b[k]??'')).map(k=>names[k]+' · '+(a[k]||'—')+' → '+(b[k]||'—')).join(', ')||'Данные сохранены'}
function fileData(file){if(file.size>500000)throw Error('В мокапе поддерживаются файлы до 500 КБ.');return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve({name:file.name,data:reader.result});reader.onerror=()=>reject(Error('Не удалось открыть файл'));reader.readAsDataURL(file)})}
function deadline(r){
 const late=r.overdue??(r.due&&r.due<DAY&&r.status==='Одобрена'&&paid(r.id)<r.amount);
 return fmt(r.due)+(late?' · Просрочено':'');
}
function paymentState(r){
 if(paid(r.id)>=r.amount)return 'Оплачено';
 if(paid(r.id)>0)return 'Частично оплачено';
 return r.status==='Одобрена'?'Не оплачено':'После согласования';
}
function sourceDetails(r){
 const fields=[
  ['Срочность',urgencyOf(r)],['Инициатор',r.author],['Ответственный',r.owner],['Создан',fmt(r.createdAt)],
  ['Оплата до',deadline(r)],['Курс заявки',r.rate],['Валюта заявки',r.cur],
  ['Плановый платёж',r.plannedPayment==null?'—':r.plannedPayment?'Да':'Нет'],
  ['Готовность счёта',r.readiness],['Статус заявки',r.status],['Статус оплаты',paymentState(r)],
  ['Вид платежа',r.kind],['Тип платежа',r.paymentType],['Код платежа',r.paymentCode]
 ];
 const docs=[...(r.documents||[]),...(r.file?[r.file]:[])];
 return '<h3>Реквизиты заявки</h3><dl class="facts">'+fields.map(([k,v])=>'<div><dt>'+E(k)+'</dt><dd>'+E(v??'—' )+'</dd></div>').join('').replaceAll('<dd></dd>','<dd>—</dd>')+'</dl><h3>Документы</h3>'+(docs.length?docs.map(f=>'<p>'+fileLink(f)+'</p>').join(''):'<p>Нет вложений</p>');
}
function detail(r){
 const allocations=db.regs.filter(g=>g.rows.some(x=>x.rid===r.id));const onPlan=db.lines.filter(x=>x.rid===r.id&&!x.reg);
 modal(r.id+' · '+r.company,'<p>'+E(r.source)+'</p><p>Счёт СУП '+E(r.internal||'—')+' · Счёт на оплату '+E(r.invoice||'—')+' · '+fmt(r.docDate)+'</p><p>Сумма <b>'+cash(r.amount,r.cur)+'</b> · Оплачено <b>'+cash(paid(r.id),r.cur)+'</b> · Остаток <b>'+cash(r.amount-paid(r.id),r.cur)+'</b></p><p>'+E(r.comment)+' '+E(r.note||'')+'</p>'+sourceDetails(r)+'<div class="actions">'+btn('Редактировать заявку','edit',r.id)+(available(r)>0?btn('Добавить в план','addOne',r.id):'')+'</div><h3>План и реестры</h3>'+onPlan.map(l=>'<p>'+fmt(l.date)+' · '+cash(l.amount,r.cur)+' · '+btn('Редактировать строку','editLine',l.id,'link')+'</p>').join('')+allocations.map(g=>'<p>'+btn(g.id,'reg',g.id,'link')+' · '+fmt(g.date)+' · '+g.rows.filter(x=>x.rid===r.id).map(x=>E(orderName(g,x))+' · '+cash(x.amount,x.cur)).join(', ')+'</p>'+paymentList(g.rows.filter(x=>x.rid===r.id))).join('')+(!onPlan.length&&!allocations.length?'<p>Пока нет строк плана</p>':'')+'<h3>История заявки</h3><div class="history">'+(r.history.map(h=>'<p>'+E(h)+'</p>').join('')||'Заявка создана')+'</div>');
}
function fileLink(f){return f?'<a download="'+E(f.name)+'" href="'+E(f.data)+'">'+E(f.name)+'</a>':''}
function paymentList(rows){return rows.flatMap(x=>(x.payments||[]).map(p=>'<p>ПП '+E(p.no)+' · '+fmt(p.date)+' · '+cash(p.amount,x.cur)+' '+fileLink(p.file)+'</p>')).join('')}
function editLine(l,r){
 const fresh=!l,extra=!r&&!l?.rid;r=r||model(l||{title:'',amount:0});const max=extra?undefined:available(r)+(l?.amount||0);
 l=l||{id:uid(),rid:r.id,date,amount:max||1,rate:r.rate||1,owner:r.owner,operation:extra?'Резерв':'Оплата',act:r.act||'Не требуется',actDate:r.actDate||'',note:'',fee:0};
 if(l.reg)return openReg(reg(l.reg));
 modal(fresh?(extra?'Добавить расход':'Добавить в план · '+r.id):'Строка плана · '+r.company,'<h3>'+E(r.company||'Операция без заявки')+'</h3><div class="fields">'+(extra?field('Наименование операции','title',l.title,'text','required'):'')+field('Дата плана','date',l.date,'date','required')+pick('Учёт суммы','operation',extra?operations:['Оплата','ЛТТК'],operation(l))+num('К оплате, '+r.cur,'amount',l.amount,max)+num('Плановый курс к RUB','rate',l.rate)+zero('Комиссия, RUB','fee',l.fee)+field('Ответственный','owner',l.owner,'text','required')+pick('Акт','act',['Ожидается','Получен','Не требуется'],l.act)+field('Срок получения акта','actDate',l.actDate,'date')+field('Заметка финансиста','note',l.note)+'</div>'+(!fresh?'<p>'+btn('Исключить из плана','remove',l.id)+' '+(l.rid?btn('Открыть заявку','detail',l.rid):'')+'</p>':''),'Сохранить',v=>{
 if(r.cur==='RUB'&&+v.rate!==1)throw Error('Для RUB курс равен 1.');
 const before=clone(l);Object.assign(l,v,{amount:+v.amount,rate:+v.rate,fee:+v.fee});if(fresh)db.lines.push(l);audit(by(l.rid),fresh?'Включена в план на '+fmt(l.date):changes(before,l));date=l.date;sel.clear();go('plan');notify('План сохранён')});
}
function add(ids){
 const rs=ids.map(by).filter(Boolean);if(!rs.length)return notify('Выберите заявки для плана');
 if(rs.some(r=>available(r)<=0))return notify('У одной из заявок нет доступного остатка');
 if(rs.length===1)return editLine(null,rs[0]);
 modal('Добавить заявки в план','<p>'+rs.map(r=>E(r.id)+' · '+cash(available(r),r.cur)).join('<br>')+'</p>'+field('Дата плана','date',date,'date','required'),'Добавить',v=>{date=v.date;for(const r of rs){db.lines.push({id:uid(),rid:r.id,date,amount:available(r),rate:r.rate,owner:r.owner,act:r.act,actDate:r.actDate,note:r.note||'',fee:0});audit(r,'Включена в план на '+fmt(date))}sel.clear();go('plan')});
}
function prepare(){
 const ls=lines().filter(l=>sel.has(l.id)&&!l.reg&&operation(l)!=='Резерв');if(!ls.length)return notify('Выберите строки плана для передачи');
 const rows=ls.map(l=>({...l,...{cur:model(l).cur,company:model(l).company}}));
 const compatible=rows.length>1&&rows.every(x=>x.rid&&x.company===rows[0].company&&x.cur==='RUB'&&urgencyOf(model(x))===urgencyOf(model(rows[0]))&&operation(x)===operation(rows[0]));
 const combine=compatible?'<p><label><input type="checkbox" name="combine"> Объединить выбранные счета в одно ПП для 1С</label></p><div class="fields" id="bankFields" style="display:none">'+field('Плательщик и счёт списания','payer','ЛТГФ · 0112')+field('Общий счёт получателя','account')+field('Общий договор, если есть','contract')+'</div>':'';
 modal('Подготовить реестр на оплату','<p>Дата оплаты <b>'+fmt(date)+'</b> · '+ls.length+' строк</p>'+rows.map((x,i)=>'<div class="fields"><label><span><input type="checkbox" name="use'+i+'" checked> '+E(x.company)+'</span><small>'+E(x.rid||x.title)+'</small></label>'+num('К оплате, '+x.cur,'a'+i,x.amount,x.amount)+'</div>').join('<hr>')+combine+'<p id="previewTotal"></p>','Передать бухгалтерии',v=>{
 const chosen=rows.map((x,i)=>v['use'+i]?{...x,amount:+v['a'+i]}:null).filter(Boolean);if(!chosen.length)throw Error('Выберите хотя бы одну строку.');
 for(const x of chosen){const r=by(x.rid);if(r&&(r.status!=='Одобрена'||!r.invoice?.trim()||!r.company.trim()))throw Error('Проверьте согласование и реквизиты '+r.id)}
 if(v.combine&&(chosen.length<2||!v.account.trim()||!v.payer.trim()))throw Error('Для одного ПП выберите минимум два счёта и укажите общие реквизиты.');
 const previous=db.regs.find(old=>old.withdrawn&&chosen.every(x=>old.rows.some(o=>o.lid===x.id)));const g={id:previous?previous.id.split(' / ')[0]+' / v'+(previous.version+1):'РП-'+String(db.regs.length+1).padStart(3,'0'),version:previous?previous.version+1:1,date,rows:[]};db.nextRegister??=100;while(db.regs.some(other=>other.id===g.id)){
  g.id='РП-'+String(++db.nextRegister);
 }
 for(const x of chosen){const l=line(x.id);if(x.amount<l.amount){db.lines.push({...l,id:uid(),amount:rnd(l.amount-x.amount),fee:0});l.amount=x.amount}l.reg=g.id;const source=model(l);g.rows.push({...clone(l),lid:l.id,...(v.combine?{order:'ПП '+g.id+'-1',account:v.account,payer:v.payer,contract:v.contract}:{}),company:x.company,cur:x.cur,invoice:source.invoice,internal:source.internal,deal:source.deal,docDate:source.docDate,due:source.due,comment:source.comment,urgencyLabel:l.rid?urgencyOf(source):'',paid:0,payments:[]});audit(by(l.rid),'Передана в '+g.id+' · '+cash(l.amount,x.cur))}db.regs.unshift(g);sel.clear();go('registers');return ()=>openReg(g)});
 const form=dialog.querySelector('form');function update(){const f=new FormData(form);if(compatible)form.querySelector('#bankFields').style.display=f.has('combine')?'grid':'none';document.querySelector('#previewTotal').textContent='Итого к передаче · '+totals(rows.flatMap((x,i)=>f.has('use'+i)?[{cur:x.cur,amount:Number(f.get('a'+i))}]:[]))}form.oninput=update;update();
}
function exportRegister(g){
 if(g.withdrawn)return notify('Реестр отозван');
 const headers=['Реестр','Версия','Дата оплаты','Заявка','Ответственный','Сделка №','Счёт СУП','Счёт на оплату','Контрагент','Дата документа','Оплата до','Акт','Срок получения акта','Срочность','К оплате','Валюта','Курс к RUB',...currencies.map(c=>'Расход, '+c),'Комиссия, RUB','Тип операции','Долг ЛТГФ, RUB','Комментарий логиста','Заметка финансиста','Поручение','Плательщик и счёт','Счёт получателя','Договор'];
 const excelDate=value=>value?new Date(value+'T00:00:00'):null;
 const rows=g.rows.map(x=>[
  g.id,g.version,excelDate(g.date),x.rid,x.owner,x.deal,x.internal,x.invoice,x.company,
  excelDate(x.docDate),excelDate(x.due),x.act,excelDate(x.actDate),x.urgencyLabel,
  x.amount,x.cur,x.rate,...currencies.map(c=>c==='RUB'?base(x):c===x.cur?x.amount:null),
  x.fee||0,operation(x),operation(x)==='ЛТТК'?cost(x):null,x.comment,x.note,orderName(g,x),x.payer,x.account,x.contract
 ]);
 const sheet=XLSX.utils.aoa_to_sheet([headers,...rows],{dateNF:'dd"."mm"."yyyy'});
 sheet['!autofilter']={ref:sheet['!ref']};
 sheet['!cols']=headers.map(h=>({wch:Math.max(14,h.length+3)}));
 const book=XLSX.utils.book_new();
 XLSX.utils.book_append_sheet(book,sheet,'Реестр на оплату');
 XLSX.writeFile(book,'Реестр на оплату '+g.id.replaceAll(' / ','-')+' — '+fmt(g.date)+'.xlsx');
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
  db.regs.push({id,date:DAY,version:1,rows,sent:no==='81'});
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
  const statusText=g.withdrawn?'Отозван':items.every(x=>x.paid>=x.amount)?'Оплачено':items.some(x=>x.paid)?'Частично оплачено':g.sent?'ПП создано в 1С':'Передано бухгалтерии';
  return '<tr><td>'+btn(g.id,'reg',g.id,'link')+'</td><td>'+fmt(g.date)+'</td><td>'+E(first.company)+'</td><td>'+btn(name,'reg',g.id,'link')+(items.length>1?'<small>Объединено счетов · '+items.length+'</small>':'')+'</td><td>'+items.map(x=>'<div class="nowrap">'+E(x.invoice||x.title)+' · '+cash(x.amount,x.cur)+'</div>').join('')+'</td><td class="num"><b>'+totals(items)+'</b></td><td>'+tag(statusText)+'</td><td>'+btn('Открыть','reg',g.id,'link')+'</td></tr>';
 })).join(''));
}
function openReg(g){
 const actions=g.withdrawn?tag('Отозван'):btn('Скачать XLSX','exportRegister',g.id)+(!g.sent&&!g.rows.some(x=>x.paid)&&g.rows.every(x=>x.cur==='RUB'&&x.account)?btn('Создать ПП в 1С · демо','sendOrder',g.id,'primary'):'');
 const body=orders(g).map(([name,items])=>{
  const first=items[0];
  const left=total(items,x=>x.amount-x.paid);
  return '<h3>'+E(name)+' · '+E(first.company)+' · '+totals(items)+'</h3>'+
   (first.account?'<p>Списание · '+E(first.payer)+'<br>Получатель · '+E(first.account)+' · '+E(first.contract||'Без договора')+'</p>':'')+
   table(['Заявка','Счёт на оплату','Доля в ПП','Оплачено'],items.map(x=>'<tr><td>'+(x.rid?btn(x.rid,'detail',x.rid,'link'):E(x.title))+'</td><td>'+E(x.invoice||'—')+'</td><td>'+cash(x.amount,x.cur)+'</td><td>'+cash(x.paid,x.cur)+'</td></tr>').join(''))+
   (g.withdrawn?'':left?'<p>'+btn('Прикрепить оплату','pay',first.lid)+'</p>':tag('Оплачено'))+paymentList(items);
 }).join('');
 modal(g.id+' · Реестр на оплату','<p>'+fmt(g.date)+' · Версия '+g.version+' · '+totals(g.rows)+'</p><div class="actions">'+actions+'</div>'+(g.sent?'<p>ПП создано в 1С · учебный обмен</p>':'')+body+(!g.withdrawn&&!g.sent&&!g.rows.some(x=>x.paid)?btn('Отозвать для исправления','recall',g.id):''));
}
function payment(l){
 const g=reg(l.reg);
 const items=orders(g).find(([,rows])=>rows.some(x=>x.lid===l.id))[1];
 const open=items.filter(x=>x.amount>x.paid);
 const fields=open.map((x,i)=>field((x.rid||x.title)+' · '+(x.invoice||'')+' · '+x.cur,'part'+i,rnd(x.amount-x.paid),'number','required min="0" step="0.01" max="'+rnd(x.amount-x.paid)+'"')).join('');
 modal('Прикрепить оплату · '+items[0].company,'<div class="fields">'+field('Номер исполненного ПП','no','','text','required')+field('Дата платежа','date',g.date,'date','required')+fields+field('Файл ПП','file','','file')+'</div><p id="distributed"></p>','Прикрепить',async v=>{
  const no=v.no.trim();
  if(!no||!open.some((x,i)=>+v['part'+i]>0))throw Error('Укажите номер и распределите сумму.');
  if(items.some(x=>x.payments.some(p=>p.no===no&&p.date===v.date)))throw Error('ПП уже прикреплено.');
  const file=v.file?.size?await fileData(v.file):null;
  open.forEach((x,i)=>{
   const amount=+v['part'+i];
   if(!amount)return;
   x.payments.push({no,date:v.date,amount,file});
   x.paid=rnd(x.paid+amount);
   audit(by(x.rid),'ПП '+no+' · '+cash(amount,x.cur));
  });
  return ()=>openReg(g);
 });
 const form=dialog.querySelector('form');
 form.oninput=()=>{dialog.querySelector('#distributed').textContent='Итого по ПП · '+cash(total([...form.querySelectorAll('[name^=part]')],el=>Number(el.value)),items[0].cur)};
 form.oninput();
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
 switch(a){case 'sendOrder':{const g=reg(id);g.sent=true;save();openReg(g);break}case 'columns':showCurrencies=!showCurrencies;render();break;case 'close':dialog.close();break;case 'plan':case 'requests':go(a);break;case 'detail':detail(r);break;case 'edit':editRequest(r);break;case 'create':editRequest();break;case 'editLine':editLine(l);break;case 'extra':editLine();break;case 'reg':openReg(reg(id));break;case 'pay':payment(l);break;case 'add':add([...sel]);break;case 'addOne':add([id]);break;case 'prepare':prepare();break;case 'exportRegister':exportRegister(reg(id));break;case 'export':exportPlan();break;
 case 'approve':{const rs=db.requests.filter(r=>sel.has(r.id)&&r.status==='На согласовании');if(!rs.length)return notify('Выберите заявки на согласовании');modal('Согласовать заявки','<p>'+rs.map(r=>E(r.id)).join(', ')+'</p>','Согласовать',()=>{rs.forEach(r=>{r.status='Одобрена';audit(r,'Заявка согласована')});sel.clear()});break}
 case 'remove':modal('Исключить из плана','<div class="fields">'+field('Причина','reason','','text','required')+'</div>','Исключить',v=>{const r=by(l.rid);if(r){r.note=v.reason;audit(r,'Исключена из плана · '+v.reason)}db.lines=db.lines.filter(x=>x.id!==id);sel.delete(id)});break;
 case 'recall':{const g=reg(id);modal('Отозвать '+g.id,'<p>Строки вернутся в план на '+fmt(g.date)+'. Бухгалтер увидит статус «Отозван».</p>'+field('Причина','reason','','text','required'),'Отозвать',v=>{if(g.rows.some(x=>x.paid))throw Error('В реестре есть исполнение.');g.withdrawn=v.reason;for(const x of g.rows){delete line(x.lid).reg;audit(by(x.rid),g.id+' отозван · '+v.reason)}date=g.date;go('plan')});break}
 case 'balance':{const b=balance();modal('Параметры дня · '+fmt(date),'<div class="fields">'+zero('Текущий баланс, RUB','bank',b.bank)+zero('На балансе ВТБ, RUB','vtb',b.vtb)+zero('План поступлений, RUB','plan',b.plan)+zero('Факт поступлений, RUB','fact',b.fact)+pick('Поступления для прогноза','mode',['Факт','План'],b.mode)+'</div>','Сохранить',v=>{db.balances[date]={bank:+v.bank,vtb:+v.vtb,plan:+v.plan,fact:+v.fact,mode:v.mode}});break}}
});
document.addEventListener('change',e=>{const el=e.target;if(el.dataset.select){el.checked?sel.add(el.dataset.select):sel.delete(el.dataset.select);render();return}
 switch(el.id){case 'day':if(!el.value)return;date=el.value;break;case 'cur':currency=el.value;break;case 'who':who=el.value;break;case 'status':status=el.value;break;case 'urg':urgent=el.value;break;case 'openOnly':onlyOpen=el.checked;break;case 'due':due=el.value;break;default:return}sel.clear();render()});
document.addEventListener('input',e=>{if(e.target.id==='search'){q=e.target.value;sel.clear();render();document.querySelector('#search').focus()}});
window.addEventListener('hashchange',()=>{sel.clear();q=who=currency=status=due='';urgent='';onlyOpen=false;render()});
window.addEventListener('storage',e=>{if(e.key===KEY&&e.newValue){db=JSON.parse(e.newValue);if(dialog.open)dialog.close();sel.clear();render();notify('Данные обновлены в другой вкладке')}});
seedOrders();
save();
