// Общая основа вкладок «Семья», «Жильё» и «Пособия»: заготовки документов и случай, где спор не с работодателем. Описание полей случая: шапка kz/temy.js.
// Документы на русском, остальной текст переводится: kz/semya-kk.js, kz/zhilye-kk.js, kz/posobiya-kk.js.
const OSN=(()=>{
const J=n=>'_'.repeat(n),S=(x,n)=>(x?nn(x):J(n||10))+' тенге',DD=d=>d?dstr(d):'«___» ________ 20__ г.',DT=x=>DD(x&&pd(x));
const num=a=>a.filter(Boolean).map((x,i)=>(i+1)+'. '+x).join('\n'),low=t=>t.charAt(0).toLowerCase()+t.slice(1),two=(...a)=>a.filter(Boolean).join(' ');
const plus=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n),ago=n=>plus(T0(),-n);
// ответ в списке прямо из поля: внутри show() нельзя звать optV, она сама читает show()
const RAW=(...k)=>k.includes($('trOpt').value),RAW2=(...k)=>k.includes($('trOpt2').value),Q=id=>(TC().fq||{})[id],PT=()=>TC().p||{};
// то же у случая k, даже когда на экране другой: «Мои дела» читают шаги всех случаев
const OPT=(k,...v)=>v.includes(trKind()===k?$('trOpt').value:((TCALL[k]||{}).f||{}).trOpt),OPT2=(k,...v)=>v.includes(trKind()===k?$('trOpt2').value:((TCALL[k]||{}).f||{}).trOpt2),QO=(k,id)=>((TCALL[k]||{}).fq||{})[id],SKO=(k,id)=>!!((TCALL[k]||{}).ps||{})[id];
const D1=()=>ymd($('trP1').value),D2=()=>ymd($('trP2').value);
// закон о республиканском бюджете на 2027–2029 годы, ст. 8 и 11: прожиточный минимум вырос до 55 173, но пособия по инвалидности, уходу и потере кормильца считают от прежних 50 851, а детские, специальное и погребение от прежнего МРП 4 325
const PMY={2026:50851,2027:55173},pmOf=y=>PMY[y]||PMY[2027],PMB=50851,MRPK=4325,YN=()=>T0().getFullYear();
const WHO=o=>ln(o.trMe,24)+', ИИН '+(o.trIin||J(12))+'\nадрес: '+(o.trAddr||J(26))+', тел. '+(o.trTel||J(12))+(o.trMail?', e-mail: '+o.trMail:'');
const ORG=o=>ln(o.trEmp,24),TO=o=>'В '+ORG(o)+(o.trEmpAddr?'\nадрес: '+o.trEmpAddr:''),KOMU=o=>'Кому: '+ORG(o)+(o.trEmpAddr?'\nадрес: '+o.trEmpAddr:'');
const story=(o,n)=>{const t=(o.trStory||'').replace(/\s+/g,' ').replace(/[. ]+$/,'');return !t?J(n||60)+'.':/[?!…]$/.test(t)?t:t+'.'};
const tale=(o,body,no)=>o.trStory&&!no&&!body.includes(story(o))?'\n\nОбстоятельства: '+story(o):'';
// отмеченное в быстрой проверке: одной строкой или списком
// no: какие вопросы сюда не писать
const hits=(k,no)=>{const a=chkHit(k||tcK()).filter(x=>x[0]!==no).map(x=>typeof x[4]==='function'?x[4]():x[4]).filter(Boolean);return a.length?a.join('. ')+'.':''},hitP=(k,no)=>{const h=hits(k,no);return h?'\n\n'+h:''};
// письмо, заявление, жалоба. noS: рассказ человека здесь ни к чему
const paper=(o,to,kind,about,body,asks,apx,noS)=>to+'\nОт: '+WHO(o)+'\n\n'+kind+'\n'+about+'\n\n'+body+tale(o,body,noS)+'\n\nПрошу:\n'+num(asks)+(apx?'\n\nПриложения: '+apx+'.':'')+trSign(o);
// иск: p.sud, p.me и p.he (как названы стороны), p.bare (вторая сторона без адреса: умерший), p.price, p.fee, p.kind, p.about, p.body, p.asks, p.apx (ГПК ст. 148, 149)
const SUDT=(n)=>'В '+J(22)+' '+(n||'районный (городской) суд'),SPEC='специализированный межрайонный суд по делам несовершеннолетних';
// свидетели, записанные на экране «Доказательства»: суд вызывает их по просьбе в иске (ГПК ст. 80)
const wits=()=>{const W=TC().wit||[];return W.length?'\n\nПрошу вызвать свидетелей (статья 80 ГПК РК):\n'+num(W.map(w=>w.n+', адрес: '+(w.a||J(20))+(w.t?', тел. '+w.t:'')+'; подтвердит: '+low(w.w||J(20)).replace(/([^.!?…])$/,'$1.'))):''};
// они же в заявлении в полицию или инспекцию: witR одной строкой, witP отдельным абзацем
const witR=()=>(TC().wit||[]).map(w=>w.n+(w.a||w.t?' ('+[w.a,w.t&&'тел. '+w.t].filter(Boolean).join(', ')+')':'')).join('; '),witP=()=>{const w=witR();return w?'\n\nСвидетели: '+w+'.':''};
const isk=(o,p)=>(p.sud||SUDT())+'\n\n'+(p.me||'Истец')+': '+ln(o.trMe,24)+', дата рождения: '+(o.trBirth||J(10))+', ИИН '+(o.trIin||J(12))+'\nадрес: '+(o.trAddr||J(26))+', тел. '+(o.trTel||J(12))+', e-mail: '+(o.trMail||J(12))+
 '\n'+(p.he||'Ответчик')+': '+(p.hen||ORG(o))+(p.bare?'':', адрес: '+(o.trEmpAddr||J(26))+', тел. '+J(12))+(p.third?'\n'+p.third:'')+(p.price?'\nЦена иска: '+p.price:'')+(p.fee?'\nГосударственная пошлина: '+p.fee:'')+
 '\n\n'+(p.kind||'ИСКОВОЕ ЗАЯВЛЕНИЕ')+'\n'+p.about+'\n\n'+p.body+tale(o,p.body,p.noS)+'\n\n'+(p.law?'На основании '+p.law+' прошу:':'Прошу:')+'\n'+num(p.asks)+(p.kind&&!p.third?'':wits())+'\n\nПриложения: '+p.apx+'.'+trSign(o);
const GIVE='Отдайте 2 экземпляра, на втором пусть поставят дату и подпись о приёме. Или отправьте заказным письмом с уведомлением.';
const GIVEP='Отдайте лично: на втором экземпляре пусть распишется и поставит дату. Не берёт? Отправьте заказным письмом с уведомлением.';
const SUDW='Подайте через office.sud.kz с ЭЦП или отдайте в канцелярию суда.';
const EOT=['eotinish.kz ↗','https://eotinish.kz'],EGV=['egov.kz ↗','https://egov.kz'],OFS=['office.sud.kz ↗','https://office.sud.kz'],ENB=['enbek.kz ↗','https://enbek.kz'];
// пошлина: имущественный иск 1% (не больше 10 000 МРП), неимущественный 0,5 МРП, развод 0,3 МРП (Налоговый кодекс ст. 665)
const FEE=x=>x?Math.round(Math.min(x*.01,10000*mrpOf(YN()))):0;
// законы, на которые опираются права случая, одной строкой для документа юристу: «Закон А: ст. 1, 2; Закон Б: ст. 3»
const lawsOf=R=>{const m=new Map;R.forEach(([,l])=>(l||'').split('; ').forEach(x=>{const q=x.match(/^(.*?),? (ст|п)\. (.*)$/);if(!q)return;const k=q[1]+': '+q[2]+'.',a=m.get(k)||m.set(k,[]).get(k);q[3].split(', ').forEach(y=>a.includes(y)||a.push(y))}));
 return [...m].map(([k,a])=>k+' '+a.sort((x,y)=>parseFloat(x)-parseFloat(y)).join(', ')).join('; ')};
// случай не о работе: общее для всех. Копируем с геттерами, Object.assign их бы посчитал сразу
const C=o=>{const R=Array.isArray(o.rights)?o.rights:[];return Object.defineProperties({solo:true,nosum:true,noBin:true,big:()=>0,sumL:()=>'',rem:()=>[],kom:()=>J(40),claim:{subj:'о защите прав',ask:()=>J(40)},lawX:lawsOf(R)},Object.getOwnPropertyDescriptors(o))};
return {J,S,DD,DT,num,low,two,plus,ago,RAW,RAW2,Q,PT,OPT,OPT2,QO,SKO,D1,D2,pmOf,PMB,MRPK,YN,WHO,ORG,TO,KOMU,story,hits,hitP,paper,SUDT,SPEC,isk,witR,witP,GIVE,GIVEP,SUDW,EOT,EGV,OFS,ENB,FEE,C};
})();
