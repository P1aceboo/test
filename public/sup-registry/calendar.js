'use strict';
const Planner=(()=>{
 const C=()=>db.calendar;
 const shift=(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10);
 const monday=d=>shift(d,-((new Date(d).getUTCDay()+6)%7));
 const short=d=>fmt(d).slice(0,5);
 const B=(label,a,id='',cls='',disabled=false)=>'<button type="button" data-cal="'+a+'" data-key="'+E(id)+'" class="'+cls+'" '+(disabled?'disabled':'')+'>'+E(label)+'</button>';
 const L=(label,a,id)=>B(label,a,id,'link');
 const acctList=()=>holdings.map(([name,cur])=>({name,cur,org:'ЛТГФ',code:name.slice(-4)})).concat({name:'ВТБ · 0019',cur:'RUB',org:'Логистика',code:'0019'});
 let ui={code:'0941',mode:7,section:'grid',filter:'Все',open:{},selection:[]};
 const bank=()=>acctList().find(a=>a.code===ui.code);
 const money=n=>Number.isFinite(n)?cash(n,bank().cur):'—';
 const digits=n=>Number.isFinite(n)?n.toLocaleString('ru-RU',{maximumFractionDigits:2}):'—';
 const account=l=>l.code||(bound(l)?.payer||l.payer||payerOptions(payCur(model(l)))[0]).slice(-4);
 const value=l=>l.frozenValue??(bound(l)?(unfinished(bound(l))?outstanding(bound(l)):0):l.income?l.amount:payValue({...model(l),rate:l.rate,nominal:l.nominal},l.amount));
 const reviewLabel=r=>r.review==='returned'?'На доработке':approved(r)?'Проверен':r.readiness==='План'?'Плановый':r.review==='pending'?'На проверке':'Не готов';
 const own=l=>l.income?l:model(l);
 const key=l=>l.income?l.id:own(l).invoice||l.title||l.rid;
 const all=()=>[...db.lines,...C().receipts];
 const find=id=>all().find(l=>l.id===id);
 const visible=l=>account(l)===ui.code&&value(l)>0&&(l.income||debitLine(l));
 const availableToPick=l=>!l.archived&&!!l.rid&&!l.reg&&l.date>=C().today&&approved(model(l))&&value(l)>0&&debitLine(l);
 const income=(d,code)=>total((C()?.receipts||[]).filter(l=>l.date===d&&(!code||l.code===code)&&l.code!=='0019'),l=>l.amount);
 const priorIncome=(code,d)=>total(C().receipts.filter(l=>l.code===code&&l.date>=C().today&&l.date<d),l=>l.amount);
 const log=(l,what,from,to,reason='',author='Анна Котова')=>{
  const h={at:fmt(C().today)+' '+new Date().toLocaleTimeString('ru-RU'),author,id:l.id,rid:l.rid,code:account(l),number:key(l),what,from,to,reason};
  C().history.unshift(h);
  if(l.rid)audit(by(l.rid),[h.author,l.planNo,what,from,'→',to,reason].filter(Boolean).join(' · '));
 };
 function forecast(r,d){
  return {id:uid(),rid:r.id,amount:debt(r),date:d,...planSource(r),owner:r.owner,note:'',act:r.act,actDate:r.actDate,fee:0,pending:true,payer:r.payer||payerOptions(payCur(r))[0]};
 }
 function init(){
  db.calendar={serial:0,today:DAY,history:[],receipts:[],closed:{}};
  for(const [id,company,amount,n,code] of [['Д4','Клиент А',150000,0,'0941'],['Д5','Клиент Г',200000,1,'0941'],['Д6','Клиент Д',900000,2,'0941'],['Д7','Восток',20000,0,'0112'],['Д8','Север',57000,0,'0019']]){
   C().receipts.push({id,invoice:id,company,date:shift(DAY,n),amount,code,income:true,owner:'Ирина М.',cur:'RUB',readiness:id==='Д5'?'План':'Факт',docDate:DAY});
  }
  const weeks=[[1160,990],[1020,1240],[780,1080],[730,510],[1390,970],[810,1120],[1070,920],[990,850],[1210,1340],[880,700],[940,890],[1080,970]];
  const outlook=weeks.map(([inc,out],i)=>{
   const id='Д'+(20+i),n=7*(i+1);
   C().receipts.push({id,invoice:id,company:'Поступления по сделкам',date:shift(DAY,n+1),amount:inc*1000,code:'0941',income:true,owner:'Ирина М.',cur:'RUB',readiness:'План',docDate:DAY});
   return [20+i,out*1000,n,'plan'];
  });
  for(const [i,amount,n,review] of [[2,500000,0],[4,200000,0],[8,100000,1,'pending'],[9,300000,2],[12,120000,2,'plan'],[17,120000,null],[18,69000,null,'old'],[19,72000,null,'missing'],...outlook]){
   const r=initial().requests[i===4?3:0],deal='LT'+(125400+i);
   Object.assign(r,{id:requestNumber(9300+i),company:i===4?'Терминал Восточный':'Северная логистика',deal,dealId:deal.slice(2),internal:deal+'R1',invoice:'R'+i,amount,urgent:i===4,due:shift(DAY,n||0),contract:'Договор № '+i,readiness:review==='plan'?'План':'Факт',review:review==='pending'?review:'approved',payer:'ЛТГФ · 0941',issue:review==='old'?'Старый долг':review==='missing'?'Данные на уточнение':'',comment:'Оплата перевозки'});
   if(i===2)r.distribution=[{deal,amount:320000},{deal:'LT113312',amount:180000}];
   if(by(r.id))continue;
   r.bankNumber=accounts(payBank(r))[0]?.settlementAccount;
   r.documents=[sampleDoc(r,'Счёт '+r.invoice,'Расходный счёт')];
   db.requests.push(r);
   if(n!==null)db.lines.push(forecast(r,shift(DAY,n)));
  }
 }
 function identify(l){
  if(!l.planNo&&l.rid)l.planNo='ПЗ-'+String(++C().serial).padStart(4,'0');
 }
 function sync(){
  if(!db.calendar)init();
  if(!ui.day){focus(C().today);date=C().today}
  for(const l of all()){
   l.firstDate ||= l.date;
   if(!l.rid)continue;
   const r=model(l);
   if(!l.reg&&!payerOptions(payCur(r)).includes(l.payer))l.payer=payerOptions(payCur(r))[0];
   if(!l.pending&&!l.reg&&!approved(r)&&!l.planNo)l.pending=true;
   if(!l.pending)identify(l);
   if(l.reg){
    if(l.lastReg!==l.reg&&l.signature)log(l,'Создан черновик ПП',l.planNo,l.reg);
    l.lastReg=l.reg;l.selected=false;continue;
   }
   if(l.lastReg){
    log(l,'Удалён черновик ПП',l.lastReg,l.planNo);
    l.lastReg=null;l.selected=l.confirmed=availableToPick(l);l.signature=null;
   }
   if(!l.part&&l.sourceAmount!==undefined&&l.sourceAmount!==r.amount)l.amount=Math.max(0,debt(r));
   l.sourceAmount=r.amount;
   const signature=[l.amount,r.amount,l.rate,l.nominal,l.fee,l.date,approved(r),l.payer].join('/');
   if(l.signature&&l.signature!==signature&&(l.selected||l.confirmed)){
    l.issue=approved(r)?'Данные изменились. Проверьте сумму и выберите выплату заново.':'Допуск снят. Требуется повторная проверка.';
    log(l,'Снято подтверждение',l.planNo||'Выбрано','Черновик',l.issue);
    l.pending=true;l.confirmed=false;l.selected=false;
   }
   l.signature=signature;
   if(!l.pending&&l.confirmed===undefined&&availableToPick(l))l.confirmed=l.selected=true;
  }
 }
 function focus(d,code=ui.code){
  const back=ui.back;
  Object.assign(ui,{day:d,first:d,code,mode:7,section:'grid',filter:'Все',back});
 }
 function add(rows){
  if(rows.some(l=>l.date<C().today))throw Error('Прошлые дни доступны только для просмотра.');
  for(const l of rows){
   const r=model(l);
   if(r.issue==='Данные на уточнение')throw Error('Сначала уточните расчётный счёт в заявке '+r.id);
   Object.assign(l,{pending:true,payer:l.payer||r.payer||payerOptions(payCur(r))[0],selected:availableToPick(l)});
   db.lines.push(l);log(l,'Добавлено в календарь','Без даты',fmt(l.date));
  }
  date=rows[0].date;focus(date,account(rows[0]));ui.batch=rows.map(l=>l.id);
 }
 function move(l,d,reason,auto=false){
  if(l.reg||l.date<C().today||!d||d<C().today||d===l.date||!reason.trim())throw Error('Укажите другую дату от сегодняшнего дня и причину.');
  log(l,auto?'Автоперенос':'Перенос',fmt(l.date),fmt(d),reason,auto?'Система':'Анна Котова');
  Object.assign(l,{date:d,selected:false,confirmed:false,pending:!!l.rid,issue:''});
  if(!auto)focus(d,account(l));
 }
 const link=l=>L(l.planNo||'В календаре','details',l.id);
 const references=r=>db.lines.filter(l=>l.rid===r.id&&!l.reg).map(l=>'<small>'+link(l)+' · '+short(l.date)+'</small>').join('');
 const reviewButton=r=>{
  const l=db.lines.find(l=>l.rid===r.id&&!l.reg&&l.date>=C().today);
  return l&&r.deal&&r.readiness==='Факт'?B('Проверить','review',l.id):'';
 };
 function summary(d){
  const ls=db.lines.filter(l=>l.date===d&&l.pending);
  return '<div class="planSummary">Прогноз учитывает все выплаты календаря. В таблице — запланированные заявки и расходы. '+L('Открыть календарь'+(ls.length?' · в черновике '+ls.length:''),'jump',d)+'</div>';
 }
 function restore(){
  if(route()==='plan'){for(const id of ui.selection)if(line(id)&&canTransfer(line(id)))sel.add(id);ui.selection=[]}
 }
 // Выписка учитывается по идентификатору банковского платежа, даже при нескольких ПП.
 function statement(d,code){
  const ops=new Map();
  const push=(id,time,company,amount,invoice='',inc=false)=>ops.set(id,{time,company,amount,invoice,inc});
  if(code==='0112'&&d===DAY)push('in','10:15','Клиент · без привязки',480000,'',true);
  if(code==='0112'&&d===oldDay)push('out','11:00','Банковская операция',350000);
  for(const x of flat()){
   for(const p of x.payments||[])if(p.date===d&&d<=DAY&&x.payer?.endsWith(code)){
    const id=p.externalId||p.paymentId||[p.date,p.no,x.payer,x.cur].join('/');
    push(id,p.time||'14:32',by(x.rid)?.company,p.actual,[...new Set([ops.get(id)?.invoice,x.invoice].filter(Boolean))].join(', '));
   }
   if(x.feePosted===d&&x.fee&&code===(payCur(x)==='RUB'?x.payer.slice(-4):'0112'))push('fee'+x.lid,'14:33','Комиссия банка',x.fee);
  }
  return [...ops.values()];
 }
 const sum=(ls,k)=>total(ls,l=>l[k]);
 const plus=(n,v)=>n==null?null:rnd(n+v);
 function movements(){
  const items=all().filter(visible);
  for(const l of db.lines.filter(debitLine)){
   const x=bound(l);
   if(bankFee(l)&&!x?.feePosted&&!x?.feeCancelled&&!x?.deleted&&(payCur(x||model(l))==='RUB'?account(l):'0112')===ui.code)
    items.push({id:'fee'+l.id,title:'Комиссия банка',amount:bankFee(l),date:l.date,feeFor:l.id});
  }
  return items;
 }
 function days(start,end,items=movements()){
  const code=ui.code;
  const anchor=start<DAY||start>demoEnd?start:DAY;
  const seed=dayData(anchor).accounts.find(a=>a.name.endsWith(code));
  let base=seed?.opening??null,chosen=base;
  const data=[];
  for(let d=anchor;d<=end;d=shift(d,1)){
   const saved=C().closed[d]?.[code];
   const ls=saved?.items.map(l=>({...l,archived:true}))||items.filter(l=>l.date===d);
   const ops=statement(d,code),incoming=ls.filter(l=>l.income),out=ls.filter(l=>!l.income);
   const picks=out.filter(l=>l.selected&&!l.reg),fixed=out.filter(l=>l.reg||!l.rid);
   const pi=total(incoming,value),po=total(out,value),fi=sum(ops.filter(p=>p.inc),'amount'),fo=sum(ops.filter(p=>!p.inc),'amount');
   const selected=total(picks,value),use=picks.length?selected+total(fixed,value):po;
   const net=rnd(pi+fi-po-fo);
   const day={d,ls,ops,opening:base,pi,po,fi,fo,available:plus(base,pi+fi),selected,net,close:plus(base,net),after:plus(chosen,pi+fi-fo-use)};
   if(d>=start)data.push(day);
   // Архив показывает состояние до переноса. В следующий день уходит только факт закрытого дня.
   if(saved){base=chosen=plus(base,fi-fo-total(fixed,value))}
   else {base=day.close;chosen=day.after}
  }
  return data;
 }
 function minimum(ds){return ds.reduce((m,v)=>v.close<m.close?v:m)}
 function period(){
  const ds=days(ui.first,shift(ui.first,ui.mode===13?90:ui.mode-1));
  if(ui.mode!==13)return {ds,cols:ds};
  const cols=[];
  for(let i=0;i<91;i+=7){
   const w=ds.slice(i,i+7),last=w[6],min=minimum(w);
   const c={d:w[0].d,ls:w.flatMap(v=>v.ls),opening:w[0].opening,close:last.close,after:last.after,min:min.close,low:min.d};
   for(const k of ['pi','po','fi','fo','selected','net'])c[k]=sum(w,k);
   c.available=plus(c.opening,c.pi+c.fi);cols.push(c);
  }
  return {ds,cols};
 }
 const rows=()=>[['opening','На начало'],['pi','План поступлений'],['fi','Зачисления по выписке'],['available','Доступно для платежей'],['po','План выплат'],['fo','Списания по выписке'],['net','Чистый поток'],['close','На конец'],...(ui.mode===13?[['min','Минимум за неделю']]:[]),['selected','Выбрано'],['after','После выбора']];
 const dayTitle=d=>['Вс','Пн','Вт','Ср','Чт','Пт','Сб'][new Date(d).getUTCDay()]+' '+short(d);
 const title=d=>ui.mode===13?short(d)+' – '+short(shift(d,6)):dayTitle(d);
 const table=(headers,body,cls='')=>'<div class="pcScroll"><table class="pcTable '+cls+'"><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></div>';
 const tr=arr=>'<tr>'+arr.map(h=>'<td>'+h+'</td>').join('')+'</tr>';
 const deals=r=>r.distribution?r.distribution.map(a=>dealLink(a)+' '+cash(a.amount,r.cur)).join('<br>'):dealLink(r);
 function matrix(cols){
  const weekly=ui.mode===13;
  const tone=c=>(c.d===ui.day?' pcActive':'')+(!weekly&&[0,6].includes(new Date(c.d).getUTCDay())?' pcWeekend':'');
  return table(['Показатели · '+bank().cur,...cols.map(c=>B(title(c.d),'day',c.d,'link'+tone(c)))],rows().map(([k,label])=>{
   const plan=['pi','po'].includes(k),fact=['fi','fo'].includes(k);
   const head=plan?L((ui.open[k]?'− ':'+ ')+label,'expand',k):label;
   const row='<tr class="row-'+k+'"><td>'+head+'</td>'+cols.map(c=>{
    const a=fact?'statement':k==='min'?'low':plan?k:'day';
    return '<td class="'+tone(c)+(c[k]<0?' pcRed':'')+'">'+B(digits(c[k]),a,k==='min'?c.low:c.d,'link')+'</td>';
   }).join('')+'</tr>';
   if(!plan||!ui.open[k])return row;
   return row+cols.flatMap(c=>c.ls.filter(l=>!!l.income===(k==='pi')).map(l=>tr([L(key(l),'details',l.id)+'<small>'+E(own(l).company)+'</small>',...cols.map(col=>c===col?L(digits(value(l)),'details',l.id):'')]))).join('');
  }).join(''),'pcMatrix');
 }

 function issues(){
  return db.requests.filter(r=>available(r)>0&&account({rid:r.id,payer:r.payer})===ui.code).map(r=>({...forecast(r,''),id:'request:'+r.id,problem:r.issue||'Без даты'}));
 }
 function issueTable(){
  const ls=issues();
  return '<div class="bar"><h2>Вне расчёта</h2>До уточнения эти суммы не входят в календарь.</div>'+table(['Причина','Счёт','Контрагент','Остаток','Действия'],ls.map(l=>{
   const r=own(l);
   return tr([tag(l.problem,true),btn(key(l),'detail',r.id,'link'),E(r.company),money(value(l)),l.problem==='Данные на уточнение'?B('Уточнить в счёте','correct',r.id):B('Назначить дату','assign',r.id)]);
  }).join('')||tr(['Нет позиций']));
 }
 function history(ls){
  return table(['Дата и автор','Счёт','Действие','Было','Стало','Причина'],ls.map(h=>tr([E(h.at)+'<small>'+E(h.author)+'</small>',E(h.number),E(h.what),E(h.from),E(h.to),E(h.reason||'—')])).join('')||tr(['Пока нет изменений']));
 }
 function actions(l){
  if(l.archived)return tag('Только просмотр');
  if(l.reg)return btn(l.reg,'reg',l.reg,'link');
  if(l.date<C().today||l.feeFor||(!l.rid&&!l.income))return '';
  const r=own(l);
  return (l.rid&&r.readiness==='Факт'&&r.deal&&!approved(r)?B('Проверить','review',l.id):'')+B('Перенести','move',l.id)+(availableToPick(l)&&!l.part?B('Разделить','split',l.id):'');
 }
 const picked=d=>d.ls.filter(l=>availableToPick(l)&&l.selected);
 function panel(d){
  const allowed=d.ls.filter(availableToPick),ls=picked(d),past=d.d<C().today;
  const ok=ls.length>0&&allowed.every(l=>!!l.confirmed===!!l.selected);
  const check=(id,name,on)=>'<input type="checkbox" data-choice="'+id+'" aria-label="'+E(name)+'" '+(on?'checked':'')+'>';
  const list=d.ls.filter(l=>ui.filter==='Все'||(l.income?'Поступления':'Выплаты')===ui.filter);
  return '<section class="panel pcDay" id="pcDay"><div class="bar"><h2>План дня · '+fmt(d.d)+'</h2><div class="actions">'+(past?tag('Только просмотр'):tag(ok?'Подтверждён':'Черновик',!ok)+B('Добавить в план','add')+B('Подтвердить план','confirm','','primary',ok||!ls.length))+'</div></div>'+
   '<div class="bar"><div class="switch">'+['Все','Поступления','Выплаты'].map(k=>B(k,'filter',k,k===ui.filter?'on':'')).join('')+'</div><div class="actions">'+(past?'':'Выбрано '+ls.length+' · '+money(total(ls,value))+' '+B('Сбросить выбор','clear','','link',!ls.length))+(ok||d.ls.some(l=>l.planNo&&!l.pending)?B('К заявкам →','planned',d.d):'')+'</div></div>'+
   table([allowed.length?check('*','Все доступные выплаты',allowed.length===ls.length):'','Счёт и сделка','Контрагент','Сумма','Проверка','Действия'],list.map(l=>{
    const r=own(l);
    return tr([availableToPick(l)?check(l.id,'Выбрать '+key(l),l.selected):'',L(key(l),'details',l.id)+(l.part?' · '+E(l.part):'')+'<small>'+deals(r)+'</small>',E(r.company)+(r.urgent?'<small class="urgent">Срочный платёж</small>':'')+(l.planNo?'<small>'+link(l)+'</small>':''),'<b class="'+(l.income?'pcIn':'')+'">'+(l.income?'+':'−')+money(value(l))+'</b><small>'+(l.income?'Поступление':'Выплата')+'</small>',l.income||!l.rid?'—':tag(reviewLabel(r),!approved(r))+(l.issue?'<small class="pcRed">'+E(l.issue)+'</small>':''),'<div class="pcActions">'+L('Детали','details',l.id)+actions(l)+'</div>']);
   }).join('')||tr(['','Нет операций за день']))+'</section>';
 }
 function draw(){
  const left=view.querySelector('.pcGrid .pcScroll')?.scrollLeft||0;
  const {ds,cols}=period(),low=minimum(ds),a=bank(),accounts=acctList(),group=accounts.filter(x=>x.org===a.org);
  const last=ds.at(-1),balance=dayData(DAY).accounts.find(x=>x.name===a.name)?.balance;
  const card=(label,n,info,cls='')=>'<div class="'+cls+'"><small>'+label+'</small><strong>'+money(n)+'</strong><small>'+info+'</small></div>';
  const kpis='<div class="pcCards">'+card('План поступлений',sum(ds,'pi'),'Зачислено '+money(sum(ds,'fi')),'pcIn')+card('План выплат',sum(ds,'po'),'Списано '+money(sum(ds,'fo')))+card('На счёте',balance,balance==null?'Нет выписки':'Выписка на '+fmt(DAY))+(low.close<0?card('Кассовый разрыв',low.close,'Минимум за '+fmt(low.d),'pcRed'):card('На конец периода',last.close,last.close==null?'Нет начального остатка':fmt(last.d)))+'</div>';
  const periodButtons='<div class="switch">'+[1,7,13].map(k=>B(k===13?'13 недель':k===7?'7 дней':'1 день','mode',k,k===ui.mode?'on':'')).join('')+'</div>';
  const dates='<div class="actions">'+B('‹','arrow',-1)+field('Дата','pcDate',ui.day,'date')+B('›','arrow',1)+B('Сегодня','today')+'</div>';
  const filters='<div class="bar pcFilters">'+pick('Организация','pcOrg',[...new Set(accounts.map(x=>x.org))],a.org)+pick('Расчётный счёт','pcAccount',group.map(x=>x.name),a.name)+pick('Валюта','pcCurrency',[...new Set(group.map(x=>x.cur))],a.cur)+dates+periodButtons+'</div>';
  const menu=[['grid','Календарь'],['issues','На уточнение · '+issues().length],['history','История изменений']];
  const codes=[...new Set((ui.batch||[]).map(line).filter(l=>l?.date===ui.day&&l.pending).map(account))];
  const batch=codes.length>1?'<div class="planSummary">Выбранные счета распределены по счетам списания. '+codes.map(code=>B(acctList().find(a=>a.code===code).name,'switch',code,code===ui.code?'primary':'')).join(' ')+'</div>':'';
  const grid=kpis+'<section class="panel pcGrid">'+matrix(cols)+(ui.mode===13?'<div class="bar">'+B('← Столбцы','scroll',-1)+fmt(ui.first)+' — '+fmt(last.d)+B('Столбцы →','scroll',1)+'</div>':'')+'</section>';
  const week=ui.mode===13?'<div class="bar pcWeek">Выберите день недели '+Array.from({length:7},(_,i)=>{const d=shift(monday(ui.day),i);return B(dayTitle(d),'low',d)}).join('')+'</div>':panel(ds.find(d=>d.d===ui.day)||ds[0]);
  view.innerHTML='<div class="top"><h1>Платёжный календарь</h1><div class="actions">'+B('Демо · следующий день','next')+B('Выгрузить Excel','excel','','primary')+'</div></div><div class="pc"><div class="bar"><div class="switch">'+menu.map(([k,label])=>B(label,'section',k,k===ui.section?'on':'')).join('')+'</div>'+(ui.back?B('Вернуться к 13 неделям','back'):'<small>Демо · сегодня '+fmt(C().today)+'</small>')+'</div>'+batch+filters+(ui.section==='grid'?grid+week:'<section class="panel">'+(ui.section==='issues'?issueTable():history(C().history.filter(h=>h.code===ui.code)))+'</section>')+'</div>';
  const matrixScroll=view.querySelector('.pcGrid .pcScroll');
  if(matrixScroll)matrixScroll.scrollLeft=ui.restoreLeft??left;delete ui.restoreLeft;
 }
 function details(l){
  if(!l)return notify('Операция уже изменена.');
  if(l.feeFor)return details(line(l.feeFor));
  const r=own(l),parts=l.rid?db.lines.filter(x=>x.rid===r.id):[l];
  const cur=acctList().find(a=>a.code===account(l)).cur;
  const reason=l.rid&&!l.reg&&blockReason(r)?blockReason(r):r.review==='returned'?r.reviewReason:r.readiness==='План'?'Плановый счёт. Для выбора нужен фактический счёт.':!approved(r)&&l.rid?'Требуется проверка или согласование.':'';
  modal((l.planNo?'Запланированная заявка '+l.planNo:'Счёт '+key(l))+' · '+r.company,
   '<p>'+E(key(l))+' · '+deals(r)+'</p>'+(l.rid?'<p>Исходная заявка '+btn(r.id,'detail',r.id,'link')+' · '+tag(reviewLabel(r))+' · '+(l.pending?'Черновик плана':state(l))+(l.reg?' · '+E(orderName(reg(l.reg),bound(l))):'')+'</p>':'')+
   facts([['Сумма счёта',cash(r.amount,r.cur)],['Оплачено',cash(l.rid?paid(r.id):0,r.cur)],['Остаток',cash(l.rid?debt(r):r.amount,r.cur)],['Срок оплаты',fmt(r.due)],['Первая дата',fmt(l.firstDate)],['Текущая дата',fmt(l.date)],['Расчётный счёт',acctList().find(a=>a.code===account(l)).name],['Сумма заявки',cash(l.planAmount??l.amount,r.cur)],['К исполнению',cash(value(l),cur)],['Ответственный по сделке',r.owner]])+
   '<p>'+E([r.comment,l.note,reason,l.issue].filter(Boolean).join(' · '))+'</p>'+
   (parts.length>1?'<h3>Части платежа</h3>'+parts.map(x=>'<p>'+link(x)+' · '+fmt(x.date)+' · '+cash(x.amount,r.cur)+'</p>').join(''):'')+
   '<div class="pcActions">'+actions(l)+(l.rid&&!l.pending?B('К заявкам','planned',l.date):'')+B('В календарь','jump',l.date+'|'+account(l))+'</div>'+
   '<h3>История изменений</h3>'+history(C().history.filter(h=>h.id===l.id)));
 }
 const dateField=(label,d)=>field(label,'when',d,'date','required min="'+C().today+'"');
 const reasonField=()=>field('Причина','why','','text','required');
 function review(l,back=false){
  const r=own(l);
  if(l.date<C().today||l.reg||!r.deal||r.readiness!=='Факт')return;
  modal(back?'Вернуть на доработку':'Проверка перед оплатой','<p>'+E(key(l))+' · '+E(r.company)+' · '+cash(l.amount,r.cur)+' · '+docButton(r)+'</p><p>'+E(r.reviewReason||r.comment)+'</p>'+
   (back?reasonField():dateField('Плановая дата оплаты',l.date)+' '+B('Вернуть на доработку','reject',l.id)),back?'Вернуть':'Одобрить счёт',v=>{
   if(back&&!v.why.trim())throw Error('Укажите причину возврата.');
   if(!back&&v.when!==l.date)move(l,v.when,'Дата при проверке');
   const old=reviewLabel(r);
   r.review=back?'returned':'approved';r.reviewReason=v.why||'';
   log(l,'Проверка',old,reviewLabel(r),r.reviewReason);
   for(const x of db.lines.filter(x=>x.rid===r.id&&!x.reg)){
    x.selected=x.confirmed=false;x.pending=true;x.issue=back?'Допуск снят · '+v.why:'';
   }
  });
 }
 function confirmDay(d){
  const ls=picked(d);
  if(!ls.length)return;
  modal('Подтвердить план · '+fmt(d.d),table(['Счёт','Получатель','Сумма'],ls.map(l=>tr([E(key(l)),E(own(l).company),money(value(l))])).join(''))+
   '<p>Выбрано '+ls.length+' · <b>'+money(total(ls,value))+'</b></p><p>После выбора '+money(d.after)+'</p><p>Для выбранных выплат сохранятся запланированные заявки. ПП формируются отдельно.</p>','Подтвердить',()=>{
   for(const l of d.ls.filter(availableToPick)){
    if(l.selected){l.issue='';identify(l);log(l,'Подтверждение','Черновик',l.planNo+' · '+fmt(d.d))}
    l.confirmed=!!l.selected;l.pending=!l.confirmed;
   }
   return ()=>planned(d.d,ls);
  });
 }
 function planned(d,ls=[]){
  selections.delete('plan');date=d;ui.selection=ls.map(l=>l.id);dialog.close();go('plan');
 }
 function choose(d,id,checked){
  for(const l of d.ls.filter(availableToPick)){
   if(id==='*'||id===l.id)l.selected=checked;
  }
  for(const l of d.ls.filter(availableToPick)){
   if(l.confirmed)log(l,'Выбор изменён',l.planNo,'Черновик');
   l.confirmed=false;l.pending=true;
  }
 }

 function transfer(l){
  const r=own(l);
  modal('Перенести · '+key(l),'<p>'+fmt(l.date)+' · '+cash(l.amount,r.cur)+' · срок '+fmt(r.due)+'</p><div class="fields">'+dateField('Новая дата',shift(l.date,1))+reasonField()+'</div><div id="pcForecast"></div>','Перенести',v=>move(l,v.when,v.why));
  const f=dialog.querySelector('form');
  f.oninput=()=>{
   const d=f.elements.when.value;
   if(!d||d<C().today||d.length!==10)return;
   if(d>demoEnd){f.querySelector('#pcForecast').textContent='Нет выписки за выбранный период.';return}
   const end=d>l.date?d:l.date,code=ui.code;
   ui.code=account(l);
   const before=days(C().today,end),after=days(C().today,end,movements().map(x=>x===l||x.feeFor===l.id?{...x,date:d}:x));
   f.querySelector('#pcForecast').innerHTML=(d>r.due?'<p class="pcRed">Дата позже срока оплаты. Срок счёта сохранится.</p>':'')+table(['Дата','Остаток до','После переноса'],[l.date,d].map(k=>tr([fmt(k),money(before.find(x=>x.d===k)?.close),money(after.find(x=>x.d===k)?.close)])).join(''));
   ui.code=code;
  };f.oninput();
 }
 function split(l){
  if(l.part||!availableToPick(l))return;
  const r=own(l),first=rnd(l.amount/2);
  modal('Разделить выплату · '+key(l),'<p>Остаток '+cash(l.amount,r.cur)+'</p><div id="pcParts"></div><div class="bar">'+B('Добавить часть','more')+'<b id="pcTotal"></b></div>'+field('Основание разделения','why','','text','required'),'Разделить выплату',(v,f)=>{
   const amounts=f.getAll('amount').map(Number),dates=f.getAll('partDay');
   if(!v.why.trim()||amounts.length<2||amounts.some(n=>!(n>0))||total(amounts,n=>n)!==l.amount||dates.some(d=>!d||d<C().today))throw Error('Укажите основание и минимум две положительные части на сумму остатка.');
   const parts=amounts.map((amount,i)=>({...l,id:i?uid():l.id,planNo:i?undefined:l.planNo,part:(i+1)+' из '+amounts.length,amount,date:dates[i],note:v.why,fee:i?0:l.fee,selected:false,confirmed:false,pending:true,signature:null}));
   db.lines.splice(db.lines.indexOf(l),1,...parts);
   for(const x of parts)log(x,'Разделение · '+x.part,cash(l.amount,r.cur),fmt(x.date)+' · '+cash(x.amount,r.cur),v.why);
   focus(dates[0],account(l));
  });
  const root=dialog.querySelector('#pcParts');
  function part(d,n){
   root.insertAdjacentHTML('beforeend','<div class="pcPart">'+field('Дата','partDay',d,'date','required min="'+C().today+'"')+num('Сумма, '+r.cur,'amount',n,l.amount)+field('Доля, %','percent',rnd(100*n/l.amount),'number','step="any" min="0" max="100"')+B('×','less')+'</div>');
  }
  const update=()=>{const n=total([...root.querySelectorAll('[name=amount]')],el=>Number(el.value));dialog.querySelector('#pcTotal').textContent='Итого '+cash(n,r.cur)};
  part(l.date,first);part(shift(l.date,1),rnd(l.amount-first));update();
  dialog.querySelector('[data-cal=more]').onclick=()=>{part(l.date,0);update()};
  root.onclick=e=>{if(e.target.dataset.cal==='less'&&root.children.length>2){e.target.parentElement.remove();update()}};
  root.oninput=e=>{
   const el=e.target,other=k=>el.closest('.pcPart').querySelector('[name='+k+']');
   if(el.name==='percent')other('amount').value=rnd(l.amount*el.value/100);
   if(el.name==='amount')other('percent').value=rnd(100*el.value/l.amount);
   update();
  };
 }
 function picker(){
  const d=ui.day;
  const ls=[...issues().filter(l=>l.problem!=='Данные на уточнение'),...all().filter(l=>visible(l)&&!l.reg&&l.date>=C().today&&l.date!==d&&(l.income||l.rid))].filter(l=>own(l).readiness==='Факт'||!own(l).deal&&!l.income);
  const selected=f=>f.getAll('include').map(i=>ls[+i]);
  modal('Добавить в план · '+fmt(d),'<div class="fields">'+field('Счёт, сделка или контрагент','query','','search')+pick('Направление','direction',['Все','Поступления','Выплаты'],'Все')+field('Дата сделки','dealDate','','date')+field('Плановая дата','planned','','date')+'</div>'+
   table(['Выбор','Счёт','Контрагент','Дата плана','Сумма'],ls.map((l,i)=>tr(['<input aria-label="'+E(key(l))+'" name="include" type="checkbox" value="'+i+'">',E(key(l))+'<small>'+deals(own(l))+'</small>',E(own(l).company),fmt(l.date),money(value(l))])).join('')||tr(['Нет доступных счетов']))+
   '<p>Счета с другой даты будут перенесены. Счета этого дня уже учтены.</p>'+field('Причина переноса','why')+'<p id="pcPreview"></p>','Добавить в план',(v,f)=>{
   const list=selected(f);
   if(!list.length)throw Error('Выберите счета.');
   verifyInvoices(list.filter(l=>l.rid&&!l.part).map(own));
   if(list.some(l=>l.date)&&!v.why.trim())throw Error('Укажите причину переноса.');
   for(const l of list){
    if(l.date){move(l,d,v.why);l.selected=availableToPick(l);l.signature=null}
    else add([forecast(own(l),d)]);
   }
  });
  const form=dialog.querySelector('form');
  form.oninput=()=>{
   const f=new FormData(form),v=Object.fromEntries(f),list=selected(f);
   form.querySelectorAll('tbody tr').forEach((row,i)=>{
    const l=ls[i];if(!l)return;
    const r=own(l);
    row.hidden=![key(l),r.deal,r.internal,r.company].join(' ').toLowerCase().includes(v.query.toLowerCase())||
     (v.direction!=='Все'&&v.direction!==(l.income?'Поступления':'Выплаты'))||!!v.dealDate&&v.dealDate!==(r.dealDate||r.createdAt||r.docDate)||!!v.planned&&v.planned!==l.date;
   });
   const items=movements().filter(x=>!list.includes(x)).map(x=>list.some(l=>l.id===x.feeFor)?{...x,date:d}:x).concat(list.map(x=>({...x,date:d})));
   const p=days(d,d,items)[0];
   form.querySelector('#pcPreview').textContent='Выбрано '+list.length+' · Поступления '+money(p.pi)+' · Выплаты '+money(p.po)+' · На конец '+money(p.close);
  };form.oninput();
 }
 function excel(){
  const wb=XLSX.utils.book_new(),{cols,ds}=period();
  function sheet(name,headers,data){
   const ws=XLSX.utils.aoa_to_sheet([headers,...data]);
   ws['!cols']=headers.map(h=>({wch:Math.max(19,h.length+2)}));
   XLSX.utils.book_append_sheet(wb,ws,name);
  }
  sheet('Календарь',[bank().org+' · '+bank().name+' · '+bank().cur,...cols.map(c=>title(c.d))],rows().map(([k,label])=>[label,...cols.map(c=>c[k]??'—')]));
  sheet('Платежи',['Дата','План / факт','Направление','Счёт','Контрагент',bank().cur,'Выбрано','Заявка СУП','Запланированная заявка','Реестр ПП'],ds.flatMap(d=>[...d.ls.map(l=>[fmt(d.d),'План',l.income?'Поступление':'Выплата',key(l),own(l).company,value(l),l.selected?'Да':'',l.rid,l.planNo,l.reg]),...d.ops.map(p=>[fmt(d.d),'Факт',p.inc?'Зачисление':'Списание',p.invoice,p.company,p.amount])]));
  sheet('На уточнение',['Счёт','Контрагент','Причина',bank().cur],issues().map(l=>[key(l),own(l).company,l.problem,value(l)]));
  XLSX.writeFile(wb,'Календарь '+ui.code+' '+ui.first+'.xlsx');
 }
 function nextDay(){
  const d=C().today,next=shift(d,1);
  modal('Закрыть день · '+fmt(d),'<p>Демо сохранит план дня и перенесёт неоплаченные выплаты без ПП на '+fmt(next)+'. Поступления, выписка и ПП останутся на исходных датах.</p>','Следующий день',()=>{
   const code=ui.code;
   C().closed[d]={};
   for(const a of acctList()){
    ui.code=a.code;C().closed[d][a.code]={items:clone(movements().filter(l=>l.date===d).map(l=>({...l,archived:true,frozenValue:value(l)})))};
   }
   for(const l of db.lines.filter(l=>l.date===d&&!l.reg&&l.rid&&debitLine(l)&&remainingLine(l)>0))move(l,next,'Неоплаченный остаток',true);
   C().today=next;date=next;focus(next,code);
  });
 }
 function showStatement(d){
  const ops=statement(d,ui.code);
  modal('Выписка · '+fmt(d),table(['Время','Операция','Контрагент','Сумма','Счёт'],ops.map(p=>tr([E(p.time),p.inc?'Зачисление':'Списание',E(p.company),money(p.amount),E(p.invoice||'Без привязки')])).join('')||tr(['Нет операций'])));
 }
 const mutate=f=>commitChange(f).catch(err=>notify(err.message));
 const current=()=>period().ds.find(v=>v.d===ui.day);
 function setDate(d,mode=ui.mode){
  ui.day=d;ui.mode=mode;ui.first=mode===1?d:monday(d);
 }
 document.addEventListener('change',e=>{
  const el=e.target,v=el.value;
  if(el.dataset.choice)return mutate(()=>choose(current(),el.dataset.choice,el.checked));
  if(!v)return;
  if(el.name==='pcDate'&&v.length!==10)return;
  const list=acctList();
  switch(el.name){
   case 'pcOrg':ui.code=list.find(a=>a.org===v).code;break;
   case 'pcAccount':ui.code=list.find(a=>a.name===v).code;break;
   case 'pcCurrency':ui.code=list.find(a=>a.org===bank().org&&a.cur===v).code;break;
   case 'pcDate':setDate(v);break;
   default:return;
  }
  render();
 });
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-cal]');if(!b)return;
  const {cal:a,key:id}=b.dataset,l=find(id);
  switch(a){
   case 'jump':{dialog.close();const [d,code]=id.split('|');focus(d,code);return go('calendar')}
   case 'planned':return planned(id);
   case 'details':return details(b.closest('.pcDay')&&C().closed[ui.day]?.[ui.code]?.items.find(x=>x.id===id)||l);
   case 'review':case 'reject':return review(l,a==='reject');
   case 'move':return transfer(l);
   case 'split':return split(l);
   case 'confirm':return confirmDay(current());
   case 'clear':return mutate(()=>choose(current(),'*',false));
   case 'add':return picker();
   case 'next':return nextDay();
   case 'excel':return excel();
   case 'correct':{
    const r=by(id);
    return modal('Счёт '+r.invoice+' · '+r.company,pick('Расчётный счёт','payer',payerOptions(payCur(r)),r.payer),'Сохранить',v=>{r.payer=v.payer;r.issue='';log(forecast(r,''),'Уточнение','Нет счёта',v.payer);ui.code=v.payer.slice(-4)});
   }
   case 'assign':{
    const r=by(id);
    return modal('Назначить дату · '+r.invoice,dateField('Дата по графику',ui.day<C().today?C().today:ui.day),'Добавить в план',v=>add([forecast(r,v.when)]));
   }
   case 'switch':ui.code=id;break;
   case 'section':ui.section=id;break;
   case 'filter':ui.filter=id;break;
   case 'mode':ui.back=null;setDate(ui.day,+id);break;
   case 'arrow':{
    const n=+id*(ui.mode===1?1:7);
    ui.first=shift(ui.first,n);ui.day=shift(ui.day,n);break;
   }
   case 'today':setDate(C().today);break;
   case 'expand':ui.open[id]=!ui.open[id];break;
   case 'scroll':return view.querySelector('.pcGrid .pcScroll').scrollBy({left:+id*440,behavior:'smooth'});
   case 'back':Object.assign(ui,ui.back,{back:null});break;
   case 'statement':if(ui.mode!==13)return showStatement(id);
   case 'low':case 'day':case 'pi':case 'po':
    if(ui.mode===13){
     if(a==='day'){ui.day=id;render();view.querySelector('.pcWeek').scrollIntoView({block:'nearest'});return}
     ui.back={first:ui.first,day:ui.day,mode:13,filter:ui.filter,code:ui.code,restoreLeft:view.querySelector('.pcGrid .pcScroll').scrollLeft};setDate(id,7);
    }else ui.day=id;
    ui.filter=a==='pi'?'Поступления':a==='po'?'Выплаты':'Все';
    render();view.querySelector('#pcDay').scrollIntoView({block:'nearest'});return;
   default:return;
  }
  render();
 });
 return {sync,focus,add,log,move,draw,restore,account,value,income,priorIncome,details,link,references,summary,reviewLabel,reviewButton};
})();

