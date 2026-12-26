// Проверка перед публикацией: node tests/check.js (нужен playwright). Открывает сайт как телефон и смотрит, что ничего не сломалось.
const http=require('http'),fs=require('fs'),path=require('path'),zlib=require('zlib');
const {chromium}=require('playwright');
const ROOT=path.resolve(__dirname,'..'),MAX_KB=170; // столько сжатых килобайт можно загрузить до первого нажатия (сама страница)
const TYPE={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.webmanifest':'application/manifest+json','.png':'image/png','.woff2':'font/woff2'};
const P=['pay','fire','final','nocon','over','vac','sick','fine','injury','mom','book','change','night','env','loss','idle','prob','term','jobless','danger','harm','trip','hire','spec','won','insno'],PD=['debt','coll','took','fraud','notar'],PF=['ali','div','split','kid','viol'],PH=['rent','lord','neig','util','newh'],PB=['kidb','poor','inv','bread','bno'];
const TAB={debt:PD,fam:PF,hous:PH,ben:PB},ALLP=[...P,...PD,...PF,...PH,...PB]; // разделы по вкладкам, кроме «Работы»: там группы
const KZ=fs.readdirSync(ROOT+'/kz').filter(f=>f.endsWith('.js')).map(f=>'kz/'+f),ST=fs.readdirSync(ROOT+'/kz/st').map(f=>'kz/st/'+f); // ST — тексты статей: грузятся по одному, когда открыли окошко
const CORE=JSON.parse(fs.readFileSync(ROOT+'/sw.js','utf8').match(/CORE=(\[.*?\])/)[1].replace(/'/g,'"'));
let silent=false,bad=0;
const srv=http.createServer((q,r)=>{if(silent)return; // сеть есть, но не отвечает
  const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]).replace(/\/$/,'/index.html'));
  if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end()}
  r.writeHead(200,{'content-type':TYPE[path.extname(f)]||'text/plain','cache-control':'max-age=0'});r.end(fs.readFileSync(f))});
const ok=(name,pass,info='')=>{if(!pass)bad++;console.log((pass?'✓ ':'✗ ')+name+(pass?'':'  '+info))};
(async()=>{
  await new Promise(d=>srv.listen(0,d));const U=`http://localhost:${srv.address().port}/`,b=await chromium.launch();
  const open=async(o={})=>{const c=await b.newContext({viewport:{width:320,height:640},acceptDownloads:true,serviceWorkers:'block',...o}),g=await c.newPage();
    g.bad=[];g.on('pageerror',e=>g.bad.push(e.message));g.on('console',m=>{if(m.type()==='error')g.bad.push(m.text())});
    g.on('request',r=>{if(/^http/.test(r.url())&&!r.url().startsWith(U))g.bad.push('чужой сервер: '+r.url())});return [c,g]};
  const theme=async(g,v)=>{await g.click('#themeBtn');await g.click(`#lawDlg .th[data-v=${v}]`);await g.click('#lawClose');await g.waitForTimeout(500)};
  const ready=async g=>{await g.waitForFunction(()=>typeof navOn!=='undefined'&&navOn);await g.waitForFunction(()=>document.querySelector('.lawa')&&Object.keys(FINDW).length)};

  const kb=Math.round(zlib.gzipSync(fs.readFileSync(ROOT+'/index.html')).length/1024);
  ok(`index.html сжатый — ${kb} КБ, предел ${MAX_KB}`,kb<=MAX_KB,'вынесите большие тексты в отдельный файл');
  ok('нет ничего, что работает только через Claude',!['index.html','papka.js','sw.js',...KZ,...ST].some(f=>/claude/i.test(fs.readFileSync(path.join(ROOT,f),'utf8'))),'решение владельца 22.12.2026: такие части из приложения убраны');

  // все разделы и случаи внутри них на двух языках: без ошибок, без прокрутки вбок, всё переведено
  await Promise.all(['ru','kk'].map(async lang=>{const [c,g]=await open();const fail=[];let cases=0;
    for(const p of ALLP){await g.goto(`${U}?p=${p}&lang=${lang}`);await ready(g);await g.waitForFunction(l=>LANG===l,lang);
      const R=await g.evaluate(async p=>{await packAll();const out=[];
        for(const [k] of SUBS[p]||[[p]]){if(SUBS[p])openProblem(p,k);if(p==='pay')payDemo();else trDemo();let doc='',short=0;const lost=p==='pay'||!TR[k].solo?[]:Object.keys(TR[k].more||{}).filter(t=>!document.querySelector('#trTabs [data-k="'+t+'"]:not(.hide)'));
          [...document.querySelectorAll(p==='pay'?'.tab:not(#trTabs .tab)':'#trTabs .tab:not(.hide)')].forEach(t=>{t.click();const d=document.getElementById(p==='pay'?'doc':'trDoc').textContent;doc+=d;if(d.length<200||!d.split('\n').some(l=>DOCT.test(l.trim())))short++});
          out.push({k,view:navView(),wide:document.documentElement.scrollWidth-innerWidth,short,lost,junk:(doc.match(/.{0,30}(undefined|NaN|\[object).{0,20}/)||[''])[0],miss:[...MISS]});MISS.clear()}
        return out},p);
      for(const r of R){cases++;const n=r.k===p?p:p+'/'+r.k;if(!r.view.startsWith('p:'+p))fail.push(n+': открылся другой экран');if(r.wide>0)fail.push(n+': прокрутка вбок '+r.wide);
        if(r.short)fail.push(n+': документ пустой');if(r.lost.length)fail.push(n+': у документа нет кнопки: '+r.lost);if(r.junk)fail.push(n+': мусор в документе: '+r.junk);if(r.miss.length)fail.push(n+': нет перевода: '+r.miss.slice(0,3).join(' | '))}}
    ok(`${ALLP.length} разделов, ${cases} случаев, ${lang==='kk'?'казахский':'русский'}`,!fail.length&&!g.bad.length,[...fail,...g.bad].slice(0,8).join('\n   '));await c.close()}));

  // каждый файл сайта лежит в копии для работы без интернета
  {const lost=KZ.filter(f=>!CORE.includes(f)),none=CORE.filter(f=>f!=='./'&&!fs.existsSync(path.join(ROOT,f)));ok('список файлов для работы без интернета',!lost.length&&!none.length&&!ST.some(f=>CORE.includes(f)),'нет в списке: '+lost+'; нет файла: '+none+'; тексты статей в список не входят, это лишние 6 МБ при первом заходе')}

  // без интернета после первого захода
  {const [c,g]=await open({serviceWorkers:'allow'});await g.goto(U);await ready(g);await g.evaluate(()=>navigator.serviceWorker.ready);
    await g.waitForFunction(async n=>(await (await caches.open((await caches.keys())[0])).keys()).length>=n,CORE.length);
    await c.setOffline(true);await g.goto(U+'?p=over');await ready(g);await g.click('#langBtn');await g.waitForFunction(()=>LANG==='kk');
    await g.evaluate(()=>trDemo());await g.goto(U+'?p=loss');await g.waitForFunction(()=>TR.loss&&trKind()==='loss');await g.goto(U+'?p=notar');await g.waitForFunction(()=>TR.notar&&trKind()==='notar');for(const p of ['viol','neig','kidb']){await g.goto(U+'?p='+p);await g.waitForFunction(()=>LANG==='kk'&&TR[trKind()]&&$('trRights').textContent);if(await g.evaluate(()=>MISS.size))g.bad.push(p+': нет перевода без интернета')}
    await g.goto(U+'?p=loss');await g.waitForFunction(()=>TR.loss&&trKind()==='loss');await g.evaluate(()=>trDemo());await g.click('#toc [data-w0=doc]');const [d]=await Promise.all([g.waitForEvent('download'),g.click('#dockB')]);
    const z=fs.readFileSync(await d.path());ok('без интернета: разделы, законы, казахский и Word',z.readUInt32LE(0)===0x04034b50&&z.includes('word/document.xml')&&!g.bad.length,g.bad.join(' | '));
    await c.setOffline(false);silent=true;const t=Date.now(),g2=await c.newPage();await g2.goto(U,{waitUntil:'domcontentloaded',timeout:15000}).catch(()=>{});
    ok('сеть молчит: открывается из копии',Date.now()-t<5000,(Date.now()-t)+' мс');silent=false;await c.close()}

  // удаление данных
  {const [c,g]=await open();await g.goto(U+'?p=over');await ready(g);await g.click('#toc [data-w0=doc]');await g.fill('#trMe','Иванов Иван');await g.click('#wipeBtn');
    await g.click('#wipeBtn');const kept=await g.evaluate(()=>/Иванов/.test(JSON.stringify(localStorage)));await g.waitForTimeout(800); // случайное двойное нажатие ничего не стирает
    await Promise.all([g.waitForEvent('load'),g.click('#wipeBtn')]);await ready(g);
    ok('«Удалить мои данные» стирает всё, но не с двойного нажатия',kept&&await g.evaluate(()=>!/Иванов/.test(JSON.stringify(localStorage))&&!document.getElementById('trMe').value));await c.close()}

  // то, на чём споткнулись тестировщики 24.12.2026
  {const [c,g]=await open(),fail=[],is=(n,v)=>v||fail.push(n);await g.goto(U+'?p=over');await ready(g);
    for(const [x,want] of [['300000,50',300001],['300 000,00',300000],['300.000',300000],['1 250 000',1250000]]){await g.fill('#trSal','');await g.type('#trSal',x);const n=await g.evaluate(()=>n0('trSal'));is('сумма «'+x+'» прочитана как '+n,n===want)}
    // ответ в списке выбирает только человек: до этого документа нет
    await g.evaluate(()=>packAll());const R=await g.evaluate(()=>{const out=[];for(const k of Object.keys(TR)){openProblem(KPAR[k]||k,k);if(!TR[k].calc||!TR[k].calc.show().opt)continue;setPane('doc');out.push([k,$('trOptS').value===''&&!$('trNeed').classList.contains('hide')&&!$('trDoc').offsetParent])}return out});
    is('выбрано за человека: '+R.filter(x=>!x[1]).map(x=>x[0]),R.length>20&&R.every(x=>x[1]));
    // конец раньше начала: ни дат, ни мусора в документах
    const B=await g.evaluate(()=>{const out=[];for(const k of Object.keys(TR)){openProblem(KPAR[k]||k,k);trDemo();const p=TR[k].calc&&TR[k].calc.show().per;if(!p||!p[1])continue;$('trP1').value='2026-12-20';$('trP2').value='2026-12-01';trRender();document.querySelectorAll('#trTabs .tab:not(.hide)').forEach(t=>{t.click();if(/undefined|NaN|\(-|с 20\.12\.2026 по 01\.12\.2026/.test($('trDoc').textContent))out.push(k+' '+t.dataset.k)})}return out});
    is('даты наоборот попали в документ: '+B,!B.length);
    // праздники в отпуск не входят (ТК ст. 90): 1, 7 и 9 мая
    is('праздники в отпуске',await g.evaluate(()=>{openProblem('vac','vac');trDemo();$('trP1').value='2027-05-01';$('trP2').value='2027-05-14';return trCalcVals().cal})===11);
    // замечания сверки с законом: без права на отказ нет жалобы и иска; доплата без договорённости объяснена и не названа долгом; расчёт по месяцам в иске
    const Z=await g.evaluate(()=>{const o=[],pk=(k,v,fq)=>{openProblem(KPAR[k]||k,k);trDemo();if(v){$('trOptS').value=v;$('trOptS').dispatchEvent(new Event('change'))}TC().fq=fq||{};trRender()},doc=t=>{trTab=t;trDocShow();return $('trDoc').textContent};
      pk('tripno','none');if(document.querySelectorAll('#trTabs .tab:not(.hide)').length!==1||/жалоб|отказ/i.test(doc('main')))o.push('командировка без права на отказ');pk('tripno','kid');if(document.querySelectorAll('#trTabs .tab:not(.hide)').length<4)o.push('у отказа от командировки пропали жалоба и иск');
      pk('overtwo','pay',{w0:'n'});const c=doc('court');if($('trBigL').textContent!=='Можно просить'||!/Определить размер доплаты/.test(c)||!/Исходя из объёма работы/.test(c))o.push('доплата без договорённости');pk('overtwo','pay');if(!/Вам должны/.test($('trBigL').textContent)||/Определить размер/.test(doc('court')))o.push('доплата по договорённости');
      pk('change');if(!/Недоплата: .+ из .+ рабочих дней\) — /.test(doc('court')))o.push('нет расчёта по месяцам');
      pk('nocgph','offer',{c1:'n',c2:'n',c3:'n'});$('trD').value='2026-01-12';trRender();if(/отпуска/.test($('trRes').textContent))o.push('отпуск при законном договоре услуг');return o});is('сверка с законом: '+Z,!Z.length);
    // поиск открывает найденный случай
    await g.evaluate(()=>leave(2));await g.waitForSelector('#find',{state:'visible'});for(const [q,k] of [['няня','nanny'],['начальник орёт','mobb'],['не берут на работу','hire'],['курьер','nocapp'],['работаю за двоих','overtwo'],['коллекторы звонят','coll'],['арестовали счет','arrest'],['мошенники взяли кредит','fraud'],['исполнительная надпись','notar'],['дистанция','']]){await g.fill('#find',q);const x=await g.evaluate(()=>[...document.querySelectorAll('#hProb.q .tile:not(.hide)')].map(e=>e.dataset.k||e.dataset.p));is('поиск «'+q+'»: '+x,k?x.length===1&&x[0]===k:!x.length)}
    ok('суммы, даты, списки и поиск после проверки людьми',!fail.length&&!g.bad.length,[...fail,...g.bad].join('\n   '));await c.close()}

  // адреса инспекций труда: все регионы, на двух языках, регион берётся из того, что вписано о работодателе
  await Promise.all(['ru','kk'].map(async lang=>{const [c,g]=await open(),fail=[],is=(n,v)=>v||fail.push(n);await g.goto(`${U}?p=vac&lang=${lang}`);await ready(g);await g.waitForFunction(l=>LANG===l,lang);
    await g.evaluate(()=>{document.getElementById('trCity').value='Алматинская область'});await g.click('.foot [data-info=adr]');await g.waitForSelector('#adrS');
    is('регион не узнан',await g.inputValue('#adrS')==='almobl-enbek');
    const r=await g.evaluate(()=>[...document.querySelectorAll('#adrS option')].map(o=>o.value).filter(Boolean).map(v=>{const s=document.getElementById('adrS'),b=document.getElementById('adrB');s.value=v;s.onchange({target:s});
      return [v,b.querySelector('p').textContent.length>15&&[...b.querySelectorAll('a[href^="tel:"]')].every(a=>/^tel:\+7\d{10}$/.test(a.getAttribute('href')))&&b.querySelectorAll('a[href^="tel:"]').length>1&&b.querySelector('.lawgo').href.includes('/'+v+'?')]}));
    is('регионов '+r.length,r.length===20);is('плохой адрес или номер: '+r.filter(x=>!x[1]).map(x=>x[0]),r.every(x=>x[1]));is('окошко шире экрана',await g.evaluate(()=>document.getElementById('lawDlg').scrollWidth<=innerWidth));
    await g.click('#lawClose');const n=await g.evaluate(()=>{trDemo();setTC({docDate:iso(T0()),resp:'no'});trRender();setPane('case');return document.querySelectorAll('#trNext [data-info=adr]').length});is('нет кнопки у жалобы в инспекцию',n===1);
    const miss=await g.evaluate(()=>[...MISS]);is('нет перевода: '+miss.slice(0,3).join(' | '),!miss.length);
    ok(`адреса инспекций труда, ${lang==='kk'?'казахский':'русский'}`,!fail.length&&!g.bad.length,[...fail,...g.bad].join('\n   '));await c.close()}));

  // правки юридической проверки: их легко потерять при слиянии веток
  await Promise.all(['ru','kk'].map(async lang=>{const [c,g]=await open(),fail=[];const is=(n,v)=>v||fail.push(n);
    await g.goto(`${U}?p=change&lang=${lang}`);await ready(g);await g.waitForFunction(l=>LANG===l,lang);await g.evaluate(()=>trDemo());
    const doc=()=>g.textContent('#trDoc');await g.click('#toc [data-w0=doc]');
    is('отказ от изменений: нет оговорки о ст. 58',(await doc()).includes('От продолжения работы не отказываюсь'));
    is('в жалобу попала ст. 58',!await g.evaluate(()=>/58/.test(trLaws('change')+trLaws('change',1))));
    await g.evaluate(()=>{document.getElementById('trMore').open=true});await g.fill('#trIin','123');await g.fill('#trBirth','01.01.'+(new Date().getFullYear()-16));
    is('моложе 18: нет подсказки',await g.isVisible('#trAge'));
    let got=0;g.on('download',()=>got++);await g.click('#trWord');await g.waitForTimeout(600);
    is('ИИН из 3 цифр: документ всё равно скачался',!got);is('ИИН из 3 цифр: нет сообщения',(await g.textContent('#trIinE')).trim());
    for(const [k,n] of [['terms',9],['data',4]]){await g.click('.foot [data-info=faq]');is('мало частых вопросов',await g.locator('.fqs details').count()>=8);await g.click(`.fql [data-info=${k}]`);is(k+': мало пунктов',await g.locator('#lawBody h4').count()>=n);await g.click('#lawClose');is(k+': нет возврата к вопросам',await g.isVisible('.fqs'));await g.click('#lawClose');is(k+': окошко не закрылось',!await g.evaluate(()=>document.getElementById('lawDlg').open))}
    // день зарплаты из договора: пеня считается раньше, и это видно в документе
    await g.goto(`${U}?p=pay&lang=${lang}`);await ready(g);await g.waitForFunction(l=>LANG===l,lang);
    const pay=await g.evaluate(()=>{payDemo();const a=CTX.pen,q=payDue(2026,1),w=payDue(2026,1,'n5'),z=payDue(2026,1,'s31');document.getElementById('payD').value='n5';result();
      return {more:CTX.pen>a,doc:document.getElementById('doc').textContent.includes('по трудовому договору — 5-е число следующего месяца'),d:[q,w,z].map(x=>x.getDate()+'.'+(x.getMonth()+1)).join()}});
    is('день зарплаты: пеня не выросла',pay.more);is('день зарплаты: нет в документе',pay.doc);is('день зарплаты: сроки '+pay.d,pay.d==='10.3,5.3,27.2');
    const miss=await g.evaluate(()=>[...MISS]);is('нет перевода: '+miss.slice(0,3).join(' | '),!miss.length);
    ok(`правки юридической проверки, ${lang==='kk'?'казахский':'русский'}`,!fail.length&&!g.bad.length,[...fail,...g.bad].join('\n   '));await c.close()}));

  // крупный шрифт в телефоне: шапка не наезжает сама на себя, страница не шире экрана, долг по месяцам читается списком
  await Promise.all(['ru','kk'].map(async lang=>{const W=360,[c,g]=await open({viewport:{width:W,height:740},isMobile:true,hasTouch:true}),fail=[];
    const grow=()=>g.evaluate(()=>[...document.body.querySelectorAll('*')].map(e=>[e,parseFloat(getComputedStyle(e).fontSize)]).forEach(([e,s])=>e.style.fontSize=s*1.35+'px'));
    for(const p of ['','pay','fire']){await g.goto(`${U}?${p&&`p=${p}&`}lang=${lang}`);await ready(g);await g.waitForFunction(l=>LANG===l,lang);if(p)await g.evaluate(p=>p==='pay'?payDemo():trDemo(),p);await grow();
      const r=await g.evaluate(()=>{const R=e=>e.getBoundingClientRect(),q=document.createRange();q.selectNodeContents(document.querySelector('#brand h1'));const a=R(q),b=R(document.getElementById('themeBtn')),t=document.querySelector('#tbl td:nth-child(3)');
        return {wide:document.documentElement.scrollWidth,hit:a.right>b.left&&a.bottom>b.top&&b.bottom>a.top,lbl:t&&getComputedStyle(t,'::before').content}});
      if(r.wide>W)fail.push(`${p||'главная'}: шире экрана, ${r.wide}`);if(r.hit)fail.push(`${p||'главная'}: «Тема» поверх названия`);if(p==='pay'&&!/:/.test(r.lbl||''))fail.push('у срока в списке нет подписи')}
    ok(`крупный шрифт на телефоне, ${lang==='kk'?'казахский':'русский'}`,!fail.length&&!g.bad.length,[...fail,...g.bad].join('\n   '));await c.close()}));

  // главная на телефоне: список одной группы виден без прокрутки, все проблемы открываются кнопками групп, поиск ищет во всех
  await Promise.all(['ru','kk'].map(async lang=>{const [c,g]=await open({viewport:{width:390,height:844}}),fail=[],seen=new Set;await g.goto(`${U}?lang=${lang}`);await ready(g);await g.waitForFunction(l=>LANG===l,lang);
    // сначала меню вкладок, потом разделы; поиск общий; «Все темы» и кнопка «Назад» телефона возвращают в меню
    const vis=()=>g.evaluate(()=>[...document.querySelectorAll('#hProb [data-p]')].filter(e=>e.offsetParent).map(e=>e.dataset.p)),at=v=>g.waitForFunction(v=>navView()===v&&!MV,v);
    if((await vis()).length||await g.locator('#menu .topic').count()!==5)fail.push('первый экран не меню');if(await g.evaluate(()=>[...document.querySelectorAll('#menu .topic')].some(e=>e.getBoundingClientRect().bottom>innerHeight)))fail.push('меню не помещается на экран');
    await g.fill('#find',lang==='kk'?'ақша':'деньги');const both=await vis();if(!both.some(p=>P.includes(p))||!both.some(p=>PD.includes(p)))fail.push('поиск в меню не общий: '+both);await g.fill('#find','');
    for(const t in TAB){const h='h'+await g.evaluate(t=>TABS.lastIndexOf(t),t),p=TAB[t][1];await g.click(`#menu [data-tab=${t}]`);await at(h);const D=await vis();if(D.join()!==TAB[t].join())fail.push('вкладка '+t+': '+D);if(await g.evaluate(()=>[...document.querySelectorAll('#hProb .tile')].some(e=>e.offsetParent&&e.getBoundingClientRect().bottom>innerHeight)))fail.push(t+': список не помещается на экран');
      await g.click(`#hProb .one [data-p=${p}]`);await g.waitForFunction(p=>navView().startsWith('p:'+p),p);await g.goBack();await at(h);await g.click('#toMenu');await at('h1')}
    await g.click('#menu [data-tab=work]');await at('h2');
    for(const k of ['g1','g2','g3']){await g.click(`#gTabs [data-g=${k}]`);await g.waitForFunction(k=>document.getElementById(k).offsetParent&&!MV,k);const r=await g.evaluate(()=>[...document.querySelectorAll('#hProb [data-p]')].filter(e=>e.offsetParent).map(e=>[e.dataset.p,e.getBoundingClientRect().bottom]));
      r.forEach(([p])=>seen.add(p));if(r.some(([p,y])=>y>844&&!['won','insno'].includes(p)))fail.push(k+': список не помещается на экран')}
    if(P.some(p=>!seen.has(p)))fail.push('не найти: '+P.filter(p=>!seen.has(p)));
    await g.fill('#find',lang==='kk'?'жұмыстан шығарды':'меня уволили');if(!await g.isVisible('[data-p=fire]')||await g.isVisible('#gTabs'))fail.push('поиск не показал раздел из другой группы');
    await g.click('[data-p=fire]');await g.waitForFunction(()=>navView().startsWith('p:fire'));await g.evaluate(()=>{document.getElementById('find').value='';findRun();leave(2)});await g.waitForFunction(()=>navView()==='h2');
    if(!await g.isVisible('[data-p=fire]'))fail.push('после раздела открыта не та группа');
    const tints=await g.evaluate(()=>[...document.querySelectorAll('#gTabs button')].map(e=>getComputedStyle(e).getPropertyValue('--tint').trim()));if(new Set(tints).size!==3)fail.push('кнопки групп одного цвета: '+tints);
    ok(`главная на телефоне, ${lang==='kk'?'казахский':'русский'}`,!fail.length&&!g.bad.length,[...fail,...g.bad].join('\n   '));await c.close()}));

  // анкета на телефоне: текст ошибки виден сразу под полем, его не закрывает нижняя полоса
  await Promise.all(['ru','kk'].map(async lang=>{const [c,g]=await open({viewport:{width:390,height:664},reducedMotion:'reduce'}),fail=[];await g.goto(`${U}?lang=${lang}&p=pay`);await ready(g);await g.waitForFunction(l=>LANG===l,lang);
    await g.click('label:has(input[name=status][value=fired])');
    for(const [step,what,at,fill] of [[1,'дата увольнения','fdD'],[2,'зарплата','per'],[2,'месяцы','mGrid',{per:'300 000'}]]){
      await g.evaluate(([n,f])=>{s=n;show();Object.entries(f||{}).forEach(([k,v])=>document.getElementById(k).value=v)},[step,fill]);await g.click('#next');
      const seen=await g.waitForFunction(i=>{const m=[...document.querySelectorAll('#f .msg')].find(e=>e.textContent&&e.offsetParent);if(!m)return false;const r=m.getBoundingClientRect(),f=document.getElementById(i).getBoundingClientRect();
        return r.top-f.bottom<60&&[r.top+2,r.bottom-2].every(y=>m.contains(document.elementFromPoint(r.left+4,y)))},at,{timeout:3000}).catch(()=>null);if(!seen)fail.push('не видно ошибку: '+what)}
    // в документе: полоса внизу ведёт к пустому полю, ошибка в БИН и ИИН видна под полем
    for(const p of ['pay','vac']){await g.goto(`${U}?lang=${lang}&p=${p}`);await ready(g);await g.waitForFunction(l=>LANG===l,lang);
      const F=p==='pay'?['me','emp','bin','iin']:['trMe','trEmp','trBin','trIin'];await g.evaluate(p=>{if(p==='pay')payDemo();else trDemo();setPane('doc')},p);
      for(const i of F){const old=await g.inputValue('#'+i);await g.evaluate(([i,v])=>{const e=document.getElementById(i);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))},[i,/bin|iin/i.test(i)?'12':'']);await g.evaluate(()=>document.activeElement.blur());
        await g.click('#dockB');const at=await g.waitForFunction(i=>document.activeElement.id===i,i,{timeout:3000}).catch(()=>null);if(!at)fail.push(p+': полоса не ведёт к полю '+i);
        if(/bin|iin/i.test(i)&&!await g.waitForFunction(i=>{const m=document.getElementById(i+'E'),r=m.getBoundingClientRect(),f=document.getElementById(i).closest('.grid2,div').getBoundingClientRect();return m.textContent&&r.height>0&&r.top>=0&&r.bottom<innerHeight-70},i,{timeout:3000}).catch(()=>null))fail.push(p+': не видно ошибку '+i);
        await g.evaluate(([i,v])=>{const e=document.getElementById(i);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))},[i,/bin|iin/i.test(i)?'':old])}}
    ok(`ошибки анкеты на телефоне, ${lang==='kk'?'казахский':'русский'}`,!fail.length&&!g.bad.length,[...fail,...g.bad].join('\n   '));await c.close()}));

  // путь дела: день отмечается одним нажатием, отметка отменяется, стереть дело можно только со второго нажатия, начатое видно на главной
  await Promise.all(['ru','kk'].map(async lang=>{const [c,g]=await open({viewport:{width:390,height:844},reducedMotion:'reduce'}),fail=[],is=(n,v)=>v||fail.push(n);
    for(const [p,act,undo,again,sent] of [['pay','#nextAct','#undo','#again','claimDate'],['vac','#trNextAct','#trUndo','#trReset','docDate']]){await g.goto(`${U}?lang=${lang}&p=${p}`);await ready(g);await g.waitForFunction(l=>LANG===l,lang);
      const mark=()=>g.evaluate(([p,k])=>(p==='pay'?CASE:TC())[k]||'',[p,sent]);
      await g.evaluate(p=>{const v=(i,x)=>{const e=document.getElementById(i);e.value=x;e.dispatchEvent(new Event('input',{bubbles:true}))};if(p==='pay'){v('per','300 000');v('months','2026-09');v('me','Иванов И');v('emp','ТОО');result()}else{v('trSal','300 000');v('trMe','Иванов И');v('trEmp','ТОО');trRender()}setPane('case')},p);
      is(p+': три списка даты видны сразу',!await g.isVisible(act+' .dsel'));is(p+': можно отменить, хотя отметок нет',!await g.isVisible(undo));
      await g.click(act+' .dq [data-ago="1"]');is(p+': «Вчера» не отметило день',await mark());is(p+': отмену не видно рядом с шагом',await g.evaluate(u=>!!document.querySelector(u).closest('.next'),undo));is(p+': дела нет в «Моих делах»',await g.evaluate(p=>!!CASES[p],p));
      await g.click(undo);is(p+': отметка не отменилась',!await mark());
      await g.click(act+' .dq [data-ago=""]');is(p+': «Другой день» не открыл списки',await g.isVisible(act+' .dsel'));await g.click(act+' .dq [data-ago="0"]');is(p+': «Сегодня» не отметило день',await mark());
      await g.click('#crumbs a');await g.waitForFunction(()=>navView()==='h2');await g.click('#toMenu');await g.waitForFunction(()=>navView()==='h1');is(p+': на главной нет дела',await g.isVisible(`#contL [data-p0=${p}]`));await g.click(`#contL [data-p0=${p}]`);await g.waitForFunction(()=>PANE==='case');
      await g.click(again);is(p+': дело стёрлось с первого нажатия',await mark());await g.waitForTimeout(800);await g.click(again);is(p+': дело не стёрлось',!await mark()&&!await g.evaluate(p=>CASES[p],p));is(p+': пропало имя',await g.evaluate(()=>document.getElementById('me').value||document.getElementById('trMe').value))}
    const miss=await g.evaluate(()=>[...MISS]);is('нет перевода: '+miss.slice(0,3).join(' | '),!miss.length);
    ok(`путь дела и «Мои дела», ${lang==='kk'?'казахский':'русский'}`,!fail.length&&!g.bad.length,[...fail,...g.bad].join('\n   '));await c.close()}));

  // выплата при потере работы: здесь свой путь без работодателя, каждый шаг отмечается, отметки снимаются по одной
  {const [c,g]=await open({viewport:{width:390,height:844},reducedMotion:'reduce'}),fail=[],is=(n,v)=>v||fail.push(n);await g.goto(`${U}?lang=ru&p=jobless`);await ready(g);await g.waitForFunction(()=>TR.jobless&&trKind()==='jobless');
    for(const [k,n] of [['jobless',4],['joblessno',3]]){await g.evaluate(k=>{openProblem('jobless',k);setPane('case')},k);const head=()=>g.evaluate(()=>$('trNext').innerText);let was=await head();const first=was;is(k+': шаг зовёт к работодателю',!/работодател/i.test(was));
      for(let i=0;i<n;i++){await g.click('#trNextAct .dq [data-ago="0"]');const now=await head();is(k+': шаг '+(i+1)+' не сменился',now!==was);was=now}
      is(k+': после последнего шага ещё спрашивают день',!await g.locator('#trNextAct .dq').count());
      for(let i=0;i<n;i++)await g.click('#trUndo');is(k+': отметки не отменились',await head()===first&&!await g.isVisible('#trUndo'))}
    // на жалобу не ответили за 5 рабочих дней: месяц на иск считается с конца этого срока; сумма: фонд берёт доход без 10% пенсионных взносов
    const m=await g.evaluate(()=>{const t=T0();t.setDate(t.getDate()-20);setTC({p:{comp:iso(t)}});const due=addWork(t,5);$('trNextAct').querySelector('[data-d]').click();return [TC().p.ans===iso(due),$('trNextX').innerText.includes(dstr(addMon(due,1)))]});
    is('нет ответа на жалобу: срок иска посчитан неверно',m[0]&&m[1]);is('выплата посчитана с дохода до вычетов',await g.evaluate(()=>{openProblem('jobless','jobless');trDemo();const v=(i,x)=>{$(i).value=x;$(i).dispatchEvent(new Event('input',{bubbles:true}))},a=trCalcVals().pay;v('trA','2 000 000');v('trB','10');return a===103883&&trCalcVals().pay===21263}));
    ok('выплата при потере работы: свой путь и отмена',!fail.length&&!g.bad.length,[...fail,...g.bad].join('\n   '));await c.close()}

  // после суда: у исполнителя, инспектора и налоговой свои пути; решение отмечается в деле и ведёт в раздел «После суда всё равно не платят»
  await Promise.all(['ru','kk'].map(async lang=>{const [c,g]=await open({viewport:{width:390,height:844},reducedMotion:'reduce'}),fail=[],is=(n,v)=>v||fail.push(n);
    const go=async p=>{await g.goto(`${U}?lang=${lang}&p=${p}`);await ready(g);await g.waitForFunction(l=>LANG===l,lang)};
    for(const [p,k,docs] of [['won','won',2],['won','wonslow',2],['won','woninsp',1],['env','envtax',1],['book','bookgone',2],['insno','insno',1]]){await go(p);await g.waitForFunction(k=>TR[k],k);await g.evaluate(([p,k])=>{openProblem(p,k);setPane('case')},[p,k]);
      const head=()=>g.evaluate(()=>$('trNext').innerText),first=await head();let was=first,n=0;
      while(n<8&&await g.locator('#trNextAct .dq').count()){await g.click('#trNextAct .dq [data-ago="0"]');const now=await head();is(k+': шаг '+(n+1)+' не сменился',now!==was);was=now;n++}
      is(k+': шагов '+n,n>1&&n<8);for(let i=0;i<n;i++)await g.click('#trUndo');is(k+': отметки не отменились',await head()===first&&!await g.isVisible('#trUndo'));
      is(k+': документов не '+docs,await g.locator('#trTabs .tab:not(.hide)').count()===docs)}
    for(const [p,act] of [['pay','#nextAct'],['vac','#trNextAct']]){await go(p);
      await g.evaluate(p=>{const v=(i,x)=>{const e=document.getElementById(i);e.value=x;e.dispatchEvent(new Event('input',{bubbles:true}))},d=iso(T0());if(p==='pay'){v('per','300 000');v('months','2026-09');v('me','Иванов И');v('emp','ТОО');result();Object.assign(CASE,{claimDate:d,paid:'none',inspDate:d,inspRes:'fail',komNone:true,courtDate:d});result()}else{trDemo();setTC({docDate:d,resp:'no',inspSkip:true,komDate:d,komRes:'fail',courtDate:d});trRender()}setPane('case')},p);
      await g.click(act+' '+(p==='pay'?'[data-a=win]':'[data-ta=win]'));await g.click(act+' '+(p==='pay'?'[data-a=won]':'[data-ta=won]'));is(p+': после решения суда не открылся нужный раздел',await g.waitForFunction(()=>navView().startsWith('p:won'),null,{timeout:4000}).then(()=>1,()=>0))}
    const miss=await g.evaluate(()=>[...MISS]);is('нет перевода: '+miss.slice(0,3).join(' | '),!miss.length);
    ok(`после суда: исполнитель, инспектор, налоговая, ${lang==='kk'?'казахский':'русский'}`,!fail.length&&!g.bad.length,[...fail,...g.bad].join('\n   '));await c.close()}));

  // приложения иска: документы о согласительной комиссии названы во всех случаях, кроме тех, где она не нужна (ТК ст. 159; ГПК ст. 149, 152)
  {const [c,g]=await open({viewport:{width:390,height:844},reducedMotion:'reduce'});await g.goto(`${U}?lang=ru&p=fire`);await ready(g);await g.evaluate(()=>pack('temy'));
    const r=await g.evaluate(()=>{const bad=[];let n=0;Object.keys(TR).filter(k=>!TR[k].solo).forEach(k=>{openProblem(KPAR[k]||k,k);trDemo();
      if(TR[k].noKom&&/комисси/.test($('trLim').textContent))bad.push(k+': комиссии нет, а срок назван и для неё');
      [[{},TR[k].noKom?null:/заявления в согласительную комиссию/],[{komNone:true},TR[k].noKom?null:/документ об отсутствии согласительной комиссии/],[{komEx:'micro'},null]].forEach(([x,w])=>{Object.assign(TC(),{komNone:false,komEx:''},x);n++;
        const t=trCourt(trF()).match(/Приложения:.*/)[0];if(w?!w.test(t)||x.komNone&&/решение/.test(t):/согласительн/.test(t))bad.push(k+' '+JSON.stringify(x)+': '+t.slice(0,300))})});return {bad,n}});
    ok('иск: приложения о согласительной комиссии',r.n>100&&!r.bad.length&&!g.bad.length,[r.n,...r.bad.slice(0,6),...g.bad].join('\n   '));await c.close()}

  // телефон: документ на весь экран, пустые места подписаны и заполняются прямо в нём; кнопки ровным списком, полоса у нижнего края
  await Promise.all(['ru','kk'].map(async lang=>{const [c,g]=await open({viewport:{width:360,height:700},isMobile:true,hasTouch:true,reducedMotion:'reduce'}),fail=[],is=(n,v)=>v||fail.push(n);await g.goto(`${U}?lang=${lang}&p=book`);await ready(g);await g.waitForFunction(l=>LANG===l,lang);
    await g.evaluate(()=>scrollTo(0,1e6));await g.waitForTimeout(100);is('полоса не у нижнего края',await g.evaluate(()=>{const R=e=>document.querySelector(e).getBoundingClientRect(),d=R('#dock');return Math.abs(d.bottom-innerHeight)<2&&R('.fsmall').bottom<=d.top}));
    await g.evaluate(()=>setPane('doc'));await g.tap('#trTabs .oth');const T=await g.evaluate(()=>[...document.querySelectorAll('#trTabs>button')].filter(e=>e.offsetParent).map(e=>{const r=e.getBoundingClientRect();return Math.round(r.left)+'-'+Math.round(r.right)+(r.height<44?' низкая':'')}));is('список документов неровный: '+T,T.length===4&&new Set(T).size===1);
    await g.tap('#trTabs [data-k=court]');is('список документов не свернулся',await g.isVisible('#trTabs .oth')&&!await g.isVisible('#trTabs [data-k=kom]'));
    await g.tap('#trDocCard .fopen');const V=()=>g.evaluate(()=>{const d=document.getElementById('docDlg'),r=d.getBoundingClientRect(),p=document.getElementById('dvP');return {full:d.open&&r.width===innerWidth&&r.height===innerHeight,same:p.textContent===document.getElementById('trDoc').textContent&&p.textContent===trDocText(),wide:p.scrollWidth>p.clientWidth,gaps:p.querySelectorAll('.dgp').length}});
    let v=await V();is('документ не на весь экран',v.full);is('в просмотре другой текст',v.same);is('текст шире листа',!v.wide);is('пустые места не подписаны',v.gaps>5);
    await g.tap('#dvP .dgp');for(let i=0;i<14&&await g.isVisible('#dvI');i++){const f=await g.evaluate(()=>dvF);await g.fill('#dvV',/Iin|Bin/.test(f)?'990101300123':f==='trBirth'?'01.01.1990':'Проба');const n=(await V()).gaps;if(n>=v.gaps)fail.push('поле не заполнило место: '+f);v.gaps=n;await g.keyboard.press('Enter')}
    v=await V();is('остались пустые места: '+v.gaps,!v.gaps);is('после заполнения другой текст',v.same&&await g.inputValue('#trMe')==='Проба');const z=()=>g.evaluate(()=>getComputedStyle(document.querySelector('#dvP')).fontSize),a=await z();await g.tap('#dvL');is('крупнее не стало',parseFloat(await z())>parseFloat(a));
    await g.tap('#dvP .lawa');is('в просмотре не открылось окошко закона',await g.evaluate(()=>document.getElementById('lawDlg').open));await g.tap('#lawClose');is('окошко закона закрыло и документ',(await V()).full);
    await g.tap('#dvX');is('просмотр не закрылся',!await g.evaluate(()=>document.getElementById('docDlg').open));
    ok(`документ на телефоне, ${lang==='kk'?'казахский':'русский'}`,!fail.length&&!g.bad.length,[...fail,...g.bad].join('\n   '));await c.close()}));

  // документ: пустые места посчитаны и заполняются, на печать уходит только он
  {const [c,g]=await open({viewport:{width:390,height:844},reducedMotion:'reduce'}),fail=[],is=(n,v)=>v||fail.push(n);await g.goto(`${U}?lang=ru&p=vac`);await ready(g);
    await g.evaluate(()=>{trDemo();setPane('doc');document.querySelector('#trTabs [data-k=court]').click()});let n=await g.evaluate(()=>+document.getElementById('trDocB').dataset.n);is('в иске не найдены пустые места',n>0);
    for(let i=0;i<9&&await g.locator('#trDocB button').count();i++){await g.click('#trDocB button');await g.waitForTimeout(60);const id=await g.evaluate(()=>document.activeElement.id);await g.fill('#'+id,id==='trBirth'?'01.01.1990':'990101300123');const m=await g.evaluate(()=>+document.getElementById('trDocB').dataset.n);if(m>=n)fail.push('поле не убрало пустое место: '+id);n=m}
    await g.emulateMedia({media:'print'});const r=await g.evaluate(()=>{printFill();const t=i=>document.getElementById(i).textContent.replace(/\s/g,'');return {same:t('printDoc')===t('trDoc'),only:document.getElementById('printDoc').checkVisibility()&&!document.querySelector('.wrap').checkVisibility(),link:document.querySelectorAll('#printDoc a').length}});
    is('на печати другой текст',r.same);is('на печать попала сама страница',r.only);is('в печатном документе ссылки',!r.link);
    ok('документ: пустые места и печать',!fail.length&&!g.bad.length,[...fail,...g.bad].join('\n   '));await c.close()}

  // доказательства: файлы лежат на устройстве и не пропадают, папка собирается целой, стереть дело и данные можно вместе с файлами
  await Promise.all(['ru','kk'].map(async lang=>{const [c,g]=await open({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'}),fail=[],is=(n,v)=>v||fail.push(n);
    const go=async p=>{await g.goto(`${U}?lang=${lang}&p=${p}`);await ready(g);await g.waitForFunction(l=>LANG===l&&window.evDraw,lang)},png=fs.readFileSync(path.join(ROOT,'icon-192.png'));
    const N=k=>g.waitForFunction(k=>evN(k)===2,k,{timeout:5000}).then(()=>1,()=>0);
    for(const [p,box,k,id,q] of [['pay','#res','pay','dog','list'],['over','#trFlow','over','tab','list']]){await go(p);
      await g.evaluate(p=>{const v=(i,x)=>{const e=document.getElementById(i);e.value=x;e.dispatchEvent(new Event('input',{bubbles:true}))};if(p==='pay'){v('per','300 000');v('months','2026-09');v('me','Иванов И');v('emp','ТОО');result()}else{v('trSal','300 000');v('trMe','Иванов И');v('trEmp','ТОО');trRender()}setPane('case')},p);
      await g.click(box+' [data-evb=go] button');const it=x=>`${box} [data-e=${x}]`,show=async x=>{if(!await g.isVisible(it(x)+' .evb'))await g.click(it(x)+' summary')};
      await show(id);const [f]=await Promise.all([g.waitForEvent('filechooser'),g.click(it(id)+' [data-x=file]')]);
      await f.setFiles([{name:'Скан.png',mimeType:'image/png',buffer:png},{name:'Письмо.txt',mimeType:'text/plain',buffer:Buffer.from('текст')}]);is(p+': файлы не сохранились',await N(k));
      await show(q);await g.click(it(q)+' [data-x=ask]');await show('wit');await g.fill('#evwN','Петров Пётр');await g.click(it('wit')+' [data-x=wit]');
      const doc=await g.evaluate(p=>{if(p==='pay')return DOCS.court[0];document.querySelector('#trTabs [data-k=court]').click();return document.getElementById('trDoc').textContent},p);
      is(p+': в иске нет свидетеля',/Прошу вызвать свидетелей[^]*Петров Пётр/.test(doc));is(p+': в иске нет просьбы истребовать документ',/Прошу истребовать у ответчика/.test(doc));
      await g.reload();await ready(g);await g.waitForFunction(()=>window.evDraw&&PANE==='ev');is(p+': файлы пропали после обновления страницы',await N(k));
      await g.click(box+' [data-x=build]');const [d]=await Promise.all([g.waitForEvent('download'),g.click(box+' [data-x=zip]')]);const z=fs.readFileSync(await d.path()),names=[];
      // архив читаем по оглавлению: размер и контрольная сумма каждого файла должны сойтись
      for(let i=z.readUInt32LE(z.length-6),n=z.readUInt16LE(z.length-12);n--;){const m=z.readUInt16LE(i+28),at=z.readUInt32LE(i+42),len=z.readUInt32LE(i+24),from=at+30+z.readUInt16LE(at+26)+z.readUInt16LE(at+28),raw=z.subarray(from,from+len),name=z.toString('utf8',i+46,i+46+m);
        let r=-1;for(const b of raw){r^=b;for(let j=0;j<8;j++)r=r>>>1^(r&1?0xEDB88320:0)}names.push(name);if((r^-1)>>>0!==z.readUInt32LE(i+16))fail.push(p+': файл в папке испорчен: '+name);if(/pdf$/.test(name)&&!/^%PDF[^]*%%EOF$/.test(raw.toString('latin1')))fail.push(p+': PDF не закончен');i+=46+m+z.readUInt16LE(i+30)+z.readUInt16LE(i+32)}
      is(p+': в папке не то: '+names.join(', '),names.length===4&&names[0]==='Опись доказательств.docx'&&names.some(n=>/^1\. .*\.pdf$/.test(n))&&names.some(n=>/^1\. .*\.txt$/.test(n))&&names.some(n=>/^Оригиналы фото\/1\. .*\.png$/.test(n)));
      is(p+': шире экрана',await g.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))}
    const count=()=>g.evaluate(()=>[evN('pay'),evN('over')].join());
    await g.evaluate(()=>setPane('case'));await g.click('#trReset');await g.waitForTimeout(800);await g.click('#trReset');is('«Начать заново» не стёрло файлы дела или стёрло чужие: '+await count(),await g.waitForFunction(()=>evN('over')===0&&evN('pay')===2,null,{timeout:3000}).then(()=>1,()=>0));
    const miss=await g.evaluate(()=>[...MISS]);is('нет перевода: '+miss.slice(0,3).join(' | '),!miss.length);
    await g.click('#wipeBtn');await g.waitForTimeout(800);await Promise.all([g.waitForEvent('load'),g.click('#wipeBtn')]);await ready(g);await go('pay');is('«Удалить мои данные» оставило файлы',await count()==='0,0'&&await g.evaluate(()=>new Promise(d=>{const r=indexedDB.open('zashchitnik');r.onsuccess=()=>{const q=r.result.transaction('data').objectStore('data').count();q.onsuccess=()=>d(!q.result)}})));
    ok(`доказательства: файлы, папка, удаление, ${lang==='kk'?'казахский':'русский'}`,!fail.length&&!g.bad.length,[...fail,...g.bad].join('\n   '));await c.close()}));

  // доказательства во всех разделах и случаях: у каждого пункта есть пояснение и перевод, статьи нажимаются, самое нужное открыто
  {const fail=[];let D;new Function('addDok',fs.readFileSync(path.join(ROOT,'kz/dokaz.js'),'utf8'))(o=>D=o);
    for(const k in D)for(const i in D[k])if(D[k][i].own&&!D[k][i].s)fail.push(`${k}.${i}: нет названия документа для просьбы к суду`);
    ok('доказательства: у документов работодателя есть название для иска',!fail.length,fail.join('\n   '))}
  await Promise.all(['ru','kk'].map(async lang=>{const [c,g]=await open({viewport:{width:320,height:640},reducedMotion:'reduce'}),fail=[];let cases=0;
    for(const p of ALLP){await g.goto(`${U}?p=${p}&lang=${lang}`);await ready(g);await g.waitForFunction(l=>LANG===l&&window.evDraw,lang);
      const R=await g.evaluate(async p=>{await packAll();const out=[];
        for(const [k] of SUBS[p]||[[p]]){if(SUBS[p])openProblem(p,k);if(p==='pay')payDemo();else trDemo();setPane('ev');await new Promise(r=>setTimeout(r));
          const w=document.getElementById(p==='pay'?'res':'trFlow').querySelector('[data-evb=list]'),I=[...w.querySelectorAll('.evi:not([data-e="+"])')],ids=t=>I.filter(t).map(e=>e.dataset.e);
          out.push({k,n:I.length,open:I.filter(e=>e.open).length,no:ids(e=>!e.querySelector('summary small')||!e.querySelector('.evb p')),law:ids(e=>[...e.querySelectorAll('.evb p')].some(t=>/ст\. \d|\d-бап/.test(t.textContent)&&!t.querySelector('.lawa'))),
            ask:!!w.querySelector('[data-x=ask]'),solo:p!=='pay'&&!!TR[k].solo,wide:document.documentElement.scrollWidth-innerWidth,miss:[...MISS]});MISS.clear()}
        return out},p);
      for(const r of R){cases++;const n=r.k===p?p:p+'/'+r.k;if(r.n<3||r.open!==1)fail.push(`${n}: пунктов ${r.n}, открыто ${r.open}`);if(r.no.length)fail.push(n+': нет пояснения: '+r.no);if(r.law.length)fail.push(n+': статья не нажимается: '+r.law);
        if(r.solo&&r.ask)fail.push(n+': работодателя в деле нет, а сайт предлагает просить документ у него');if(r.wide>0)fail.push(n+': прокрутка вбок '+r.wide);if(r.miss.length)fail.push(n+': нет перевода: '+r.miss.slice(0,3).join(' | '))}}
    ok(`доказательства во всех разделах, ${cases} случаев, ${lang==='kk'?'казахский':'русский'}`,!fail.length&&!g.bad.length,[...fail,...g.bad].join('\n   '));await c.close()}));

  // подвал: ссылки ровными столбцами, все нажимаются пальцем; поиск без ответа не оставляет пустой экран
  await Promise.all(['ru','kk'].map(async lang=>{const [c,g]=await open({viewport:{width:360,height:740},isMobile:true,hasTouch:true}),fail=[];await g.goto(`${U}?lang=${lang}`);await ready(g);await g.waitForFunction(l=>LANG===l,lang);
    const B=await g.evaluate(()=>[...document.querySelectorAll('.flinks>*')].filter(e=>e.offsetParent).map(e=>{const r=e.getBoundingClientRect();return [Math.round(r.left),Math.round(r.right),r.height,e.scrollWidth>e.clientWidth]}));
    if(new Set(B.map(x=>x[0])).size>2||new Set(B.map(x=>x[1])).size>2)fail.push('ссылки стоят неровно');if(B.some(x=>x[2]<44))fail.push('ссылка ниже 44 точек');if(B.some(x=>x[3]))fail.push('текст ссылки не помещается');
    await g.fill('#find','кактус');if(!await g.isVisible('#none')||!await g.isVisible('#menu [data-tab=work]'))fail.push('поиск без ответа: пустой экран');
    for(const [q,p] of [['не выплачивают','pay'],['оштрафовали','fine'],['айлық','pay'],['құлап қалдым','injury']]){await g.fill('#find',q);if(!await g.isVisible(`#hProb [data-p=${p}]`)||await g.isVisible('#none'))fail.push('поиск не понял «'+q+'»')}
    ok(`подвал и поиск, ${lang==='kk'?'казахский':'русский'}`,!fail.length&&!g.bad.length,[...fail,...g.bad].join('\n   '));await c.close()}));

  // плавные переходы: быстрые нажатия и «Назад» не теряются, после движения ничего не остаётся; кто выключил движение, видит экран сразу
  {const [c,g]=await open({viewport:{width:390,height:760}}),fail=[],is=(n,v)=>v||fail.push(n);await g.goto(U+'?lang=ru&t=work');await ready(g);
    const tap=async q=>{await g.waitForFunction(q=>document.querySelector(q),q);const r=await g.evaluate(q=>{const r=document.querySelector(q).getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]},q);await g.mouse.click(...r);await g.waitForTimeout(90)};
    const still=()=>g.waitForFunction(()=>!MV&&!document.documentElement.dataset.mv&&!document.querySelector('[style*=view-transition]'),null,{timeout:4000}).then(()=>1,()=>0);
    await tap('#hProb [data-p=vac]');await g.waitForFunction(()=>PANE==='calc'&&navView()==='p:vac');for(const w of ['doc','case','more'])await tap(`#toc [data-w0=${w}]`);
    is('быстрое нажатие потерялось',await g.waitForFunction(()=>navView()==='p:vac::more',null,{timeout:3000}).then(()=>1,()=>0));is('движение не закончилось',await still());
    await g.evaluate(()=>{history.back();setTimeout(()=>history.back(),70);setTimeout(()=>history.back(),140)});is('быстрое «Назад» сбилось',await g.waitForFunction(()=>navView()==='p:vac'&&!MV,null,{timeout:4000}).then(()=>1,()=>0));is('движение не закончилось после «Назад»',await still());
    await g.emulateMedia({reducedMotion:'reduce'});is('движение выключено, а экран сменился не сразу',await g.evaluate(()=>{document.querySelector('#toc [data-w0=doc]').click();return PANE==='doc'&&!MV}));
    ok('плавные переходы',!fail.length&&!g.bad.length,[...fail,...g.bad].join('\n   '));await c.close()}

  // темы: светлая остаётся светлой, даже если браузер телефона сам затемняет сайты; в тёмной нет ярких пятен и слишком резкого текста
  {const [c,g]=await open({viewport:{width:390,height:664},colorScheme:'dark',reducedMotion:'reduce'}),fail=[];await (await c.newCDPSession(g)).send('Emulation.setAutoDarkModeOverride',{enabled:true});
    const eye=await c.newPage(),light=async()=>{const png=(await g.screenshot()).toString('base64');return eye.evaluate(async d=>{const i=new Image;i.src='data:image/png;base64,'+d;await i.decode();const k=document.createElement('canvas');k.width=k.height=1;const x=k.getContext('2d');x.drawImage(i,0,0,1,1);const p=x.getImageData(0,0,1,1).data;return (p[0]+p[1]+p[2])/3},png)};
    const vars=()=>g.evaluate(()=>{const s=getComputedStyle(document.documentElement);return ['color-scheme','--ink','--tone','--tilemix','--sheet'].map(k=>s.getPropertyValue(k)).join()});
    await g.goto(`${U}?lang=ru`);await ready(g);
    for(const [v,good] of [['light',n=>n>180],['warm',n=>n>170&&n<232],['dark',n=>n<80],['auto',n=>n<80],['light',n=>n>180]]){await theme(g,v);const n=await light();if(!good(n))fail.push(`${v}: яркость ${Math.round(n)}`);
      const mix=await vars();if(/light|warm/.test(v)){await g.emulateMedia({colorScheme:'light'});const day=await vars();await g.emulateMedia({colorScheme:'dark'});if(mix!==day)fail.push(`${v}: в неё попали цвета тёмной`)}}
    await g.reload();await ready(g);if(await light()<180)fail.push('светлая не сохранилась');await theme(g,'dark');
    for(const p of ['pay','fire','injury','coll']){await g.goto(`${U}?lang=ru&p=${p}`);await ready(g);await g.evaluate(p=>p==='pay'?payDemo():trDemo(),p);
      for(const w of ['calc','doc','case','more']){await g.evaluate(w=>setPane(w),w);await g.waitForTimeout(60);fail.push(...await g.evaluate(at=>{
        const lum=s=>{const v=s.match(/[\d.]+/g).map(Number);if(v.length>3&&v[3]<.5)return null;const k=/^color/.test(s)?1:255,[a,b,d]=v.map(x=>x/k).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*a+.7152*b+.0722*d};
        const out=[];document.querySelectorAll('body *').forEach(e=>{const r=e.getBoundingClientRect();if(!r.width||!e.checkVisibility())return;const s=getComputedStyle(e),l=lum(s.backgroundColor);if(l>.25&&r.width*r.height>1500)out.push(at+': яркое пятно '+(e.id||e.className||e.tagName))});return [...new Set(out)]},p+' '+w))}}
    ok('темы на телефоне: светлая и тёплая не темнеют, тёмная не слепит',!fail.length&&!g.bad.length,[...fail,...g.bad].join('\n   '));await c.close()}

  // страницы для поиска: свежие, открываются без ошибок, ссылки живые, шаги, окошки, язык и тема работают как в приложении
  TYPE['.css']='text/css; charset=utf-8';
  {const O=require('../tools/otvety/sobrat.js'),out=await O.build(chromium),old=O.stale(out);
    ok('страницы для поиска не отстали от приложения',!old.length,old.slice(0,5).join('\n   ')+'\n   запустите node tools/otvety/sobrat.js и положите изменения в коммит');
    const SITE=(fs.readFileSync(ROOT+'/index.html','utf8').match(/rel="canonical" href="([^"]+)"/)||[])[1],isFile=u=>{const f=path.join(ROOT,new URL(u).pathname.replace(/\/$/,'/index.html'));return fs.existsSync(f)};
    const list=O.DIR.map(d=>Object.keys(out).filter(f=>f.startsWith(d+'/')&&/index\.html$/.test(f)).map(f=>f.replace('index.html',''))),apps=new Set;
    await Promise.all(list.map(async(L,i)=>{const [c,g]=await open({viewport:{width:320,height:640},isMobile:true,hasTouch:true,reducedMotion:'reduce'}),fail=[],seen={};
      for(const u of L){await g.goto(U+u);const r=await g.evaluate(async()=>{await document.fonts.ready;const q=s=>[...document.querySelectorAll(s)],A=(s,a)=>q(s).map(e=>e.getAttribute(a)),S=q('#toc .s'),wide=[],small=[],look=n=>{const w=document.documentElement.scrollWidth-innerWidth;if(w>0)wide.push(n+': '+w);q('a,button,summary').forEach(e=>{const r=e.getBoundingClientRect();if(r.height&&!e.matches('.card a,.st a,p a,.head *')&&r.height<40)small.push(e.textContent.trim().slice(0,30)+' '+Math.round(r.height))})};
          look(1);S.forEach((a,n)=>{if(n){a.click();q('details').forEach(d=>d.open=true);look(n+1)}});
          return {title:document.title,desc:A('meta[name=description]','content')[0],h1:q('h1').length,can:A('link[rel=canonical]','href')[0],alt:Object.fromEntries(q('link[hreflang]').map(e=>[e.hreflang,e.href])),lang:document.documentElement.lang,links:q('a[href]').map(e=>e.href),wide,small,steps:S.length,text:document.querySelector('main').textContent.length}});
        const bad=t=>fail.push(u+': '+t);
        if(r.h1!==1)bad('заголовков h1 '+r.h1);if(r.title.length>75||r.desc.length>160)bad(`заголовок ${r.title.length}, описание ${r.desc.length}`);if(r.can!==SITE+u)bad('canonical '+r.can);if(r.lang!==O.LANG[i])bad('язык '+r.lang);
        for(const k of ['title','desc'])if(seen[r[k]])bad('повторяется '+k+' с '+seen[r[k]]);else seen[r[k]]=u;
        const pair=r.alt[O.LANG[1-i]].replace(SITE,'');if(r.alt[O.LANG[i]]!==SITE+u||!(out[pair+'index.html']||'').includes(`hreflang="${O.LANG[i]}" href="${SITE+u}"`))bad('языки не ссылаются друг на друга');
        if(r.wide.length)bad('прокрутка вбок '+r.wide);if(r.small.length)bad('мелкая кнопка '+[...new Set(r.small)].slice(0,3));if(r.steps&&(r.steps!==4||r.text<2500))bad('мало текста или шагов');
        r.links.filter(x=>x.startsWith(U)).forEach(x=>{if(!isFile(x))bad('ссылка в никуда '+x);const p=new URL(x).searchParams.get('p');if(p)apps.add(p)})}
      ok(`${L.length} страниц для поиска, ${i?'казахский':'русский'}`,L.length>1&&!fail.length&&!g.bad.length,[...fail,...g.bad].slice(0,8).join('\n   '));await c.close()}));
    const map=out['sitemap.xml'],lost=list.flat().filter(u=>!map.includes(`<loc>${SITE+u}</loc>`));ok('карта сайта называет все страницы',!lost.length,lost.join());

    const [c,g]=await open({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),fail=[],is=(n,v)=>v||fail.push(n),pane=w=>g.waitForFunction(w=>document.getElementById('trFlow').dataset.pane===w&&!document.documentElement.dataset.mv,w,{timeout:4000}).then(()=>1,()=>0);
    for(const p of apps){await g.goto(`${U}?p=${p}&lang=ru`);await ready(g);is(`кнопка ?p=${p} не открывает раздел`,await g.evaluate(p=>{const k=typeof KPAR==='object'&&KPAR[p];return navView().startsWith('p:'+(k||p))&&(!k||trKind()===p)},p))}
    const [ru,kk]=[0,1].map(i=>list[i].find(u=>(out[u+'index.html'].match(/\?p=pay/)||[]).length)); // первая страница про зарплату
    await g.goto(U+ru);await g.tap('.row[data-w=calc] a');is('кнопка под ответом не открыла шаги',await pane('doc'));await g.tap('#toc .s:nth-child(3)');is('не открылся закон',await pane('case'));is('шаг открылся не сверху',await g.evaluate(()=>scrollY<2));
    await g.goBack();is('«Назад» не вернул на шаг',await pane('doc'));await g.goBack();is('«Назад» не вернул к ответу',await pane('calc'));
    // статья сначала открывает окошко, на сайт закона ведёт только кнопка в нём
    const direct=()=>g.evaluate(()=>[...document.querySelectorAll('.lawa')].filter(a=>a.hasAttribute('href')).length);let tabs=0;c.on('page',()=>tabs++);
    is('статья ведёт на сайт закона мимо окошка',!await direct());await g.focus('.lawa');await g.keyboard.press('Enter');is('с клавиатуры окошко закона не открылось',await g.evaluate(()=>document.getElementById('lawDlg').open));await g.tap('#lawClose');
    await g.tap('.lawa');is('окошко закона пустое',await g.evaluate(()=>document.getElementById('lawDlg').open&&document.querySelectorAll('#lawBody h3,#lawBody .lawgo').length>1));await g.tap('#lawClose');
    for(const k of ['terms','data','src']){await g.click('.foot [data-info=faq]');await g.click(`.fql [data-info=${k}]`);is('окошко пустое: '+k,await g.evaluate(()=>document.getElementById('lawDlg').open&&document.getElementById('lawBody').textContent.length>200));await g.click('#lawClose');await g.click('#lawClose')}
    await theme(g,'dark');is('тема не сменилась',await g.evaluate(()=>document.documentElement.dataset.theme==='dark'));
    await g.click('#toc .s:nth-child(4)');await pane('more');await g.click('#langBtn');await g.waitForURL(U+'zhauaptar/**');is('другой язык открылся не на том же шаге',await pane('more'));is('тема не перешла на другую страницу',await g.evaluate(()=>document.documentElement.dataset.theme==='dark'));
    await g.click('#dock a');await ready(g);is('в приложении статья ведёт на сайт закона мимо окошка',!await direct());await g.evaluate(async()=>{await pack('temy');openProblem('over','over');trDemo();setPane('more');document.querySelectorAll('#trFlow details').forEach(d=>d.open=true)});await g.waitForTimeout(400);await g.locator('.lawa:visible').first().tap();is('в приложении окошко закона не открылось',await g.evaluate(()=>document.querySelector('#lawDlg[open] .lawgo[href^="https://adilet.zan.kz"]')));await g.tap('#lawClose');is('нажатие на статью открыло новую вкладку',!tabs);is('приложение открылось не на языке страницы',await g.evaluate(()=>LANG==='kk'&&navView().startsWith('p:')));is('тема не перешла в приложение',await g.evaluate(()=>document.documentElement.dataset.theme==='dark'));
    is('из приложения нет ссылки на ответы',await g.evaluate(()=>document.getElementById('fOtv').getAttribute('href')==='zhauaptar/'));
    ok('страница для поиска: шаги, окошки, язык, тема, приложение',!fail.length&&!g.bad.length,[...fail,...g.bad].join('\n   '));await c.close();

    // без скриптов весь текст виден сразу; без сети незнакомая страница ведёт на главную, а знакомая открывается
    {const [c,g]=await open({javaScriptEnabled:false});await g.goto(U+ru);const n=await g.locator('.card').count();let v=0;for(let i=0;i<n;i++)v+=await g.locator('.card').nth(i).isVisible();ok('страница для поиска без скриптов',n>3&&v===n,`видно ${v} из ${n}`);await c.close()}
    {const [c,g]=await open({serviceWorkers:'allow'});await g.goto(U);await ready(g);await g.evaluate(()=>navigator.serviceWorker.ready);await g.waitForFunction(()=>navigator.serviceWorker.controller);await g.goto(U+ru);await g.waitForFunction(async u=>!!await caches.match(u),U+ru);
      await c.setOffline(true);await g.goto(U+ru);const seen=await g.isVisible('#appT');await g.goto(U+kk);ok('страницы для поиска без интернета',seen&&g.url()===U&&await g.evaluate(()=>typeof LANG==='string'));await c.close()}}

  // вкладка «Кредиты и долги»: расчёты и сроки на дату после Нового года, шаги отмечаются и отменяются, адресат у каждого случая свой
  await Promise.all(['ru','kk'].map(async lang=>{const [c,g]=await open({viewport:{width:390,height:844},reducedMotion:'reduce'}),fail=[],is=(n,v)=>v||fail.push(n);await c.clock.setFixedTime(new Date('2027-01-20T12:00:00+05:00'));await g.goto(`${U}?lang=${lang}&t=debt`);await ready(g);await g.waitForFunction(l=>LANG===l,lang);
    const R=await g.evaluate(async()=>{await packAll();const n=t=>t.replace(/\s/g,' '),S=(k,o,v,fq)=>{openProblem(KPAR[k],k);TRF.forEach(f=>{if($(f)&&$(f).tagName!=='SELECT')$(f).value=''});o.split('/').forEach((y,i)=>{const e=$(i?'trOpt2S':'trOptS');if(y){e.value=y;e.dispatchEvent(new Event('change',{bubbles:true}))}});for(const x in v)$(x).value=v[x];TC().fq=fq||{};trRender();return trCalcVals()},res=()=>n($('trRes').textContent),doc=(t='main')=>{setPane('doc');trTab=t;trDocShow();const x=n($('trDoc').textContent);trTab='main';return x};
      const pick=(a,b)=>[a,b],o=[];
      let v=S('debtpen','bank',{trA:'100 000',trB:'70 000',trP1:'2026-11-01',trP2:'2026-12-31'});o.push(pick('пеня: 61 день по 0,5%',v.max===30500&&v.sum===39500));
      v=S('debtpen','mfo',{trA:'100 000',trB:'70 000',trP1:'2026-08-01',trP2:'2026-12-31'});o.push(pick('пеня после 90 дней не растёт',v.max===45000&&v.stop&&/29/.test(res())));
      v=S('took','sal',{trD:'2027-01-11',trA:'150 000',trB:'100 000'});o.push(pick('списание: остаются 2 прожиточных минимума',v.max===150000-2*55173&&v.sum===100000-v.max));
      v=S('took','sal',{trD:'2027-01-11',trA:'400 000',trB:'300 000'});o.push(pick('списание: не больше половины',v.max===200000));
      v=S('took','sal',{trD:'2026-12-30',trA:'150 000',trB:'100 000'});o.push(pick('списание в 2026 году: минимум 2026 года',v.max===150000-2*50851));
      v=S('arrest','sal',{trD:'2027-01-11',trA:'90 000',trB:'45 000'});o.push(pick('исполнитель: остаётся прожиточный минимум',v.max===90000-55173));
      v=S('notar','',{trP1:'2027-01-05'});o.push(pick('возражение: 10 рабочих дней, 7 января выходной',iso(v.end)==='2027-01-20'));
      v=S('debt','bank',{trD:'2027-01-11',trA:'100 000',trB:'160 000'},{v0:'y'});o.push(pick('обязательная отсрочка',v.must&&iso(v.end)==='2027-02-10'));
      v=S('debt','bank',{trD:'2027-01-11',trA:'120 000',trB:'160 000'},{v0:'y'});o.push(pick('доход упал меньше чем на 30%: отсрочка не обязательна',!v.must));
      // замечания тестировщиков и юридической проверки 24.12.2026
      v=S('debt','bank',{trD:'2027-01-11',trA:'0',trB:'160 000'},{v0:'y'});o.push(pick('дохода нет: отсрочка обязательна',v.must&&$('trA').value==='0'));
      // срок к омбудсману считают по дню отказа, а не по сегодняшнему дню
      for(const w of ['bank','mfo']){v=S('debtno','no/'+w,{trP1:'2026-12-20'});o.push(pick(w+': отказ до 2027 года, 15 дней вышли, но обратиться советуем',iso(v.end)==='2027-01-04'&&v.try3&&!v.over&&TR.debtno.path[0][0]==='omb'));v=S('debtno','no/'+w,{trP1:'2027-01-11'});o.push(pick(w+': отказ в 2027 году, 3 месяца',iso(v.end)==='2027-04-11'&&!v.try3))}
      v=S('debtno','deal/bank',{trP1:'2026-12-10'});o.push(pick('переговоры кончились в 2027 году: 3 месяца',iso(v.end)==='2027-04-09'));
      v=S('debtno','no/koll',{trP1:'2026-12-20'});o.push(pick('агентство: 15 дней вышли, остаётся жалоба',v.over&&TR.debtno.path[0][0]==='arr'));
      v=S('debtpen','bank',{trA:'500 000',trB:'225 000',trP1:'2026-10-23',trP2:'2027-01-20'});o.push(pick('предел 10% назван в расчёте и в заявлении',!v.sum&&/10%/.test(res())&&/десяти процентов от суммы займа за каждый год/.test(doc())));
      for(const [q,x] of [['n',1],['y',0],['',0]]){S('block','got',{trP1:'2027-01-11'},q?{b4:q}:{});o.push(pick('чужие деньги, трогали: '+(q||'нет ответа'),/не распоряжался/.test(doc())===!!x))}
      v=S('debtno','late/koll',{trP1:'2027-01-11'});o.push(pick('агентство отвечает 15 дней',iso(v.due)==='2027-01-26'));
      v=S('debtpen','pdl',{trA:'40 000',trB:'12 000',trC:'100 000',trP1:'2026-12-01',trP2:'2026-12-31'});o.push(pick('короткий заём: 0,3% в день',v.max===Math.floor(40000*.003*31)));
      S('took','sal',{trD:'2027-01-11',trA:'400 000',trB:'300 000'},{k1:'n'});o.push(pick('нет согласия: вернуть всё',/всю списанную сумму, 300 000 тенге/.test(doc())));
      v=S('took','sal',{trD:'2027-01-11',trA:'150 000',trB:'70 000',trC:'200 000'});o.push(pick('другие счета в том же банке',v.max===75000&&!v.sum));
      v=S('took','sal',{trD:'2027-01-11',trA:'100 000',trB:'50 000'});o.push(pick('списывать было нечего',v.max===0&&v.sum===50000&&/списывать деньги было нельзя/.test(doc())));
      v=S('arrest','sal/gsi',{trD:'2027-01-11',trA:'200 000',trB:'90 000'},{e4:'y'});o.push(pick('пособие: не больше 25%',v.max===50000&&/В департамент юстиции/.test(doc('insp'))));
      S('arrest','sal/chsi',{trD:'2027-01-11',trA:'200 000',trB:'50 000'});o.push(pick('частный исполнитель: палата, лишнего нет',/региональную палату/.test(doc('insp'))&&!/излишне/.test(doc())));
      v=S('block','arr',{trP1:'2027-01-11'});o.push(pick('арест: у банка нет срока и жалобы на него',!v.due&&!TR.block.more.insp&&TR.block.path.length===3));
      v=S('fraud','bank',{trA:'5 000 000',trP1:'2027-01-11'},{g5:'y',g8:'n'});o.push(pick('деньги пришли на счёт и ушли: сказано честно',v.first&&v.big&&/поступили на мой счёт и были переведены неизвестным/.test(doc())));
      for(const [k,q] of [['fraud',{g5:'y',g8:'y'}],['fraudpay',{h6:'y',h8:'y'}]]){S(k,k==='fraud'?'bank':'post/bank',{trA:'5 000 000',trP1:'2027-01-11'},q);const t=doc();o.push(pick(k+': деньги ещё на счёте',/остаются на нём/.test(t)&&/Принять обратно деньги/.test(t)&&!/переведены неизвестным/.test(t)))}
      S('fraud','bank',{trA:'5 000 000',trP1:'2027-01-11'},{g5:'y'});o.push(pick('не сказали, где деньги: не выдумываем',!/остаются на нём|переведены неизвестным/.test(doc())));
      for(const [k,q] of [['fraud',{g6:'y',g7:'n'}],['fraudpay',{h5:'y',h7:'n'}]]){S(k,k==='fraud'?'bank':'post/bank',{trA:'5 000 000',trP1:'2027-01-11'},q);const t=doc();o.push(pick(k+': товар из магазина не получал(а)',/Товар я не получал/.test(t)&&/документ о получении товара/.test(t)))}
      S('fraud','bank',{trA:'5 000 000',trP1:'2027-01-11'},{g7:'n'});o.push(pick('не покупка: о товаре не пишем',!/Товар я не получал/.test(doc())&&chkList('fraud').every(x=>x[0]!=='g7')));
      v=S('fraudpay','post/bank',{trA:'50 000',trP1:'2027-01-04',trP2:'2027-01-11'},{h2:'y',h4:'y'});o.push(pick('маленький кредит: правила о пороге не действуют',!v.hard&&!/двадцать четыре часа|личного присутствия/.test(doc())&&iso(v.due)==='2027-01-14'));
      v=S('fraudpay','post/bank',{trA:'800 000',trP1:'2027-01-11'},{h2:'y',h4:'y'});o.push(pick('визит обязателен, пауза нет',v.hard&&/личного присутствия/.test(doc())&&!/двадцать четыре часа/.test(doc())&&TR.fraudpay.chkW().split('\u0001')[0]===L('Пауза 24 часа для такой суммы не обязательна, на этот довод не ссылайтесь.')));
      const asks=L('Эта просьба уже есть в документе в шаге 2.');for(const [w,q] of [['none/bank',{}],['sud/bank',{}],['post/bank',{}],['post/bank',{h3:'y'}]]){S('fraudpay',w,{trA:'5 000 000',trP1:'2027-01-11'},{h5:'y',h7:'n',...q});o.push(pick('просьба о товаре: подсказка и документ '+w,TR.fraudpay.chkW().includes(asks)===/документ о получении товара/.test(doc())))}
      v=S('fraudpay','post/mfo',{trA:'50 000',trP1:'2027-01-04',trP2:'2027-01-11'},{h3:'y'});o.push(pick('чужое лицо: списание при любой сумме',v.hard));
      S('notar','bank',{trP1:'2027-01-11'},{n4:'y'});o.push(pick('пеня в надписи по кредиту банка',/не взыскивают по исполнительной надписи/.test(doc())));
      S('notarno','late',{trP1:'2027-01-15'},{z4:'y'});o.push(pick('срок не пропущен: восстанавливать нечего',!/Восстановить срок/.test(doc())));
      v=S('notarno','late',{trP1:'2026-12-30'});o.push(pick('срок пропущен: просим восстановить',v.over&&!v.late&&/Восстановить срок/.test(doc())&&iso(v.back)==='2027-01-30'));
      // общий график, банкротство, жильё в залоге, чужой и старый долг, выезд, кредитная история, суд
      const next=()=>{setPane('case');return n($('trNext').innerText)};
      for(const [a,re] of [['600 000','703 950'],['3 000 000',''],['9 000 000','7 508 800']]){S('debtmany','',{trA:a},{});o.push(pick('общий график, долг '+a,re?res().includes(re):!/703 950|7 508 800/.test(res())))}
      v=S('bankr','none',{trA:'3 000 000',trP1:'2026-10-01'},{b2:'n',b1:'n'});o.push(pick('банкротство: 12 месяцев без платежей',v.way==='out'&&/01\.10\.2027/.test(res())&&/ЗАПРОС/.test(doc())));
      v=S('bankr','none',{trA:'3 000 000',trP1:'2020-10-01'},{b2:'y'});o.push(pick('долг старше 5 лет: ждать не нужно',v.way==='out'&&!/2027/.test(res())&&!TR.bankr.chkW()));
      v=S('bankr','none',{trA:'3 000 000',trP1:'2026-10-01'},{b2:'y'});o.push(pick('ответ про 5 лет спорит с датой платежа',/01\.10\.2027/.test(res())&&TR.bankr.chkW().split('\u0001')[0]===L('Вы вписали платёж за последние 5 лет, а ответили, что не платите больше 5 лет. Проверьте дату или ответ.')));
      v=S('bankr','none',{trA:'3 000 000',trP1:'2025-10-01'},{b7:'y'});o.push(pick('ИП открыто: сначала закрыть',v.no&&next().includes(L('Закройте ИП'))));
      v=S('bankr','none',{trA:'9 000 000',trP1:'2025-10-01'},{b2:'n'});o.push(pick('долг больше 1600 МРП: через суд',v.way!=='out'&&/судебного банкротства/.test(doc())));
      v=S('bankr','inc',{trA:'3 000 000',trP1:'2026-12-01'},{b7:'n'});o.push(pick('есть доход: план выплат',/восстановления платежеспособности/.test(doc())));
      v=S('debthome','note/bank',{trD:'2026-10-01',trA:'900 000',trB:'18 000 000',trP1:'2027-01-11'});o.push(pick('письмо о продаже жилья: 30 дней',iso(v.end)==='2027-02-10'&&v.small&&/ХОДАТАЙСТВО/.test(doc())));
      v=S('debthome','court/bank',{trD:'2026-10-01',trA:'2 700 000',trB:'18 000 000',trP1:'2027-01-11'});o.push(pick('ровно 15% цены жилья: нарушение уже значительное',!v.small&&iso(v.end)==='2027-01-25'&&!/статьи 317/.test(doc())));
      v=S('debthome','court/bank',{trD:'2026-07-20',trA:'900 000',trB:'18 000 000',trP1:'2027-01-11'});o.push(pick('6 месяцев просрочки: нарушение уже значительное',!v.small));
      S('debthome','court/bank',{trD:'2026-10-01',trA:'900 000',trB:'18 000 000',trP1:'2027-01-11'});TC().p={app:'2027-01-12'};o.push(pick('дата отзыва не выдаётся за дату просьбы',!/12\.01\.2027/.test(doc('insp'))));TC().p={};
      S('collwrong','rel/koll',{},{w0:'y'});o.push(pick('подписал договор: просим документы, а не прекратить звонки',/ЗАПРОС/.test(doc())&&!TR.collwrong.more.insp));
      S('collwrong','rel/koll',{},{w0:'n'});o.push(pick('нарушение не названо, если его не отметили',!/Нарушена статья|211-1/.test(doc('insp'))));
      S('collwrong','rel/koll',{},{w0:'n',w1:'y'});o.push(pick('звонят после отказа: нарушение названо',/Нарушена статья 5/.test(doc('insp'))&&/211-1/.test(doc('insp'))));
      v=S('collwrong','dead/bank',{trA:'500 000',trB:'900 000'},{w7:'y'});o.push(pick('долг наследодателя: не больше наследства',/500 000/.test(res())&&/500 000 тенге/.test(doc())));
      for(const [w,q,re] of [['taken/bank',{h6:'n'},/ЗАПРОС/],['taken/bank',{h6:'y',h5:'n'},/аренду/]]){S('debthome',w,{trP1:'2027-01-11'},q);o.push(pick('жильё у банка: '+(q.h6==='n'?'спрашиваем про остаток долга':'просим аренду'),re.test(doc())))}
      v=S('debthome','note/bank',{trD:'2026-10-01',trA:'2 000 000',trB:'18 000 000',trP1:'2027-01-11'},{h0:'y'});o.push(pick('кредит на бизнес: порог 10%',!v.small&&/10%/.test(res())));
      v=S('collwrong','dead/bank',{trA:'500 000',trB:'900 000'},{w7:'n'});o.push(pick('наследство не принято: по долгам не платят',v.no&&/не отвечаю/.test(doc())&&!/500 000/.test(doc())));
      v=S('collold','old/koll',{trP1:'2020-06-01',trP2:'2021-03-01'},{o1:'n',o2:'n'});o.push(pick('давность: 5 лет от последнего платежа',iso(v.end)==='2026-03-01'&&v.over&&/истёк 01\.03\.2026/.test(doc())&&!!TR.collold.more.insp));
      v=S('collold','old/bank',{trP1:'2023-06-01',trP2:'2026-06-01'},{o1:'n',o2:'n'});o.push(pick('срок не вышел: заявления в суд нет, лишнего не пишем',!v.over&&!TR.collold.more.insp&&!/не платил\(а\)|исковой давности/.test(doc())));
      v=S('collold','old/bank',{trP1:'2020-03-01',trP2:'2026-10-01'},{o1:'n',o2:'y'});o.push(pick('платёж после пяти лет срок не вернул',v.over&&v.aft&&/срок он не прерывает/.test(doc('insp'))));
      v=S('collold','old/bank',{trP1:'2015-03-01'},{o1:'n',o2:'y'});o.push(pick('платили недавно, а день не назван: срок не считаем',v.ask&&!v.end&&!/исковой давности/.test(doc())));
      v=S('collold','old/bank',{trP1:'2020-06-01'},{o1:'y'});o.push(pick('есть решение суда: о давности не пишем',!TR.collold.more.insp&&!/исковой давности/.test(doc())));
      v=S('exitban','ban/chsi',{trA:'187 000',trP1:'2027-01-11'},{x2:'n'});o.push(pick('выезд: долг меньше 40 МРП 2027 года',v.limB===187720&&v.low&&/меньше сорока/.test(doc())));
      v=S('exitban','ban/chsi',{trA:'187 000',trP1:'2026-12-20'},{x2:'n'});o.push(pick('выезд закрыли в 2026 году: порог того года',v.limB===173000&&!v.low&&!/меньше сорока/.test(doc())));
      v=S('exitban','ban/chsi',{trA:'187 000'},{x2:'n'});o.push(pick('день запрета неизвестен: называем оба порога',v.mid&&/173 000/.test(res())&&/187 720/.test(res())&&!/меньше сорока/.test(doc())));
      v=S('exitban','paid/chsi',{trP1:'2027-01-18'},{x6:'n'});o.push(pick('исполнителю не доплатили: срока снятия нет',v.fee&&!v.due&&/реквизиты/.test(doc())&&!TR.exitban.more));
      S('exitban','ban/chsi',{trA:'900 000'},{});o.push(pick('письмо взыскателю',/снятии ограничения на выезд/.test(doc('kom'))));
      v=S('exitban','ban/chsi',{trA:'100 000'},{x2:'y',x3:'y'});o.push(pick('алименты: порог 40 МРП не действует',!v.low&&!/меньше сорока/.test(doc())));
      v=S('exitban','paid/gsi',{trP1:'2027-01-18'});o.push(pick('оплату исполнителю не подтвердили: даты и жалобы нет',!v.due&&!TR.exitban.more&&!/01\.2027/.test(res())));v=S('exitban','paid/gsi',{trP1:'2027-01-18'},{x7:'y'});o.push(pick('долг оплачен: когда проверить выезд',iso(v.due)==='2027-01-21'&&/21\.01\.2027/.test(res())&&/В департамент юстиции/.test(doc('insp'))));
      for(const w of ['closed','late','alien','oth']){S('credhist',w,{});o.push(pick('кредитная история: '+w,/ЗАЯВЛЕНИЕ/.test(doc())&&/В кредитное бюро/.test(doc('kom'))&&/ЖАЛОБА/.test(doc('insp'))))}
      v=S('courtdebt','isk/bank',{trP1:'2027-01-11'},{c4:'y'});o.push(pick('иск: 10 и 15 рабочих дней, давность в отзыве',iso(v.end)==='2027-01-25'&&iso(v.end2)==='2027-02-01'&&/статья 179/.test(doc())&&/Отказать в иске полностью/.test(doc())));
      v=S('courtdebt','resh/bank',{trP1:'2027-01-15'},{c8:'n'});o.push(pick('решение без вас: 5 рабочих дней',iso(v.end)==='2027-01-22'&&/об отмене решения/.test(doc())&&!/Восстановить срок/.test(doc())));
      v=S('courtdebt','resh/bank',{trP1:'2027-01-15'},{c8:'y'});o.push(pick('о деле знали: просим полное решение, а не отмену',!v.end&&/мотивировочной частью/.test(doc())&&!/Отменить решение/.test(doc())));
      v=S('courtdebt','prik/mfo',{trP1:'2026-12-20'},{c1:'n'});o.push(pick('приказ: срок вышел, просим восстановить',v.over&&/Восстановить срок/.test(doc())&&/копии документов для взыскателя/.test(doc())));
      S('courtdebt','isk/bank',{trP1:'2027-01-11'},{c5:'n'});o.push(pick('не предупредили о просрочке: без рассмотрения',/подпункт 1 статьи 279/.test(doc())&&/Оставить иск без рассмотрения/.test(doc())));
      S('courtdebt','isk/bank',{trP1:'2027-01-11'},{c1:'y',c2:'n',c3:'n',c4:'n',c5:'y',c6:'n',c7:'n'});o.push(pick('с долгом согласны: просим график',/мировое соглашение/.test(doc())&&/не оспариваю/.test(doc())&&!/Отказать в иске/.test(doc())&&!TR.courtdebt.chkW()));
      S('courtdebt','isk/bank',{trP1:'2027-01-11'},{c1:'y'});o.push(pick('согласие с суммой не выдаём за признание долга',!/не оспариваю|мировое соглашение/.test(doc())&&!!TR.courtdebt.chkW()));
      v=S('courtdebt','resh/bank',{trP1:'2026-12-01'},{c1:'n'});o.push(pick('месяц на восстановление срока прошёл',v.over&&v.late&&!/01\.01\.2027/.test(res())));
      v=S('courtdebt','resh/bank',{trP1:'2026-12-28'},{c1:'n'});o.push(pick('месяц на восстановление срока идёт',v.over&&!v.late&&/28\.01\.2027/.test(res())));
      S('courtdebt','sogl/bank',{trA:'1 000 000',trB:'300 000'},{c9:'y'});o.push(pick('дело у исполнителя: статья 246',/статьи 246/.test(doc())));
      v=S('courtdebt','sogl/bank',{trA:'1 000 000',trB:'300 000'});o.push(pick('рассрочка: число месяцев с запасом',v.n===4&&/на 4 мес/.test(doc())));
      return o.concat([[ 'расчёт: '+res().slice(0,80),1]]).filter(x=>!x[1]).map(x=>x[0])});is('расчёты: '+R.join('; '),!R.length);
    for(const p of PD)for(const k of await g.evaluate(p=>SUBS[p].map(x=>x[0]),p)){await g.evaluate(([p,k])=>{openProblem(p,k);['opt','opt2'].forEach((x,i)=>{const e=$(i?'trOpt2S':'trOptS');if(TR[k].calc&&TR[k].calc.show()[x]){e.selectedIndex=1;e.dispatchEvent(new Event('change',{bubbles:true}))}});setPane('case')},[p,k]);
      const head=()=>g.evaluate(()=>$('trNext').innerText),first=await head();let was=first,n=0;
      while(n<8&&await g.locator('#trNextAct .dq').count()){await g.click('#trNextAct .dq [data-ago="0"]');const now=await head();is(k+': шаг '+(n+1)+' не сменился',now!==was);was=now;n++}
      is(k+': шагов '+n,n>1&&n<8);for(let i=0;i<n;i++)await g.click('#trUndo');is(k+': отметки не отменились',await head()===first&&!await g.isVisible('#trUndo'))}
    // у каждого положения дел свои отметки, шаг можно пропустить, старые и будущие годы есть там, где они нужны
    const own=await g.evaluate(()=>{const E=[],o=(k,...v)=>{openProblem(KPAR[k],k);v.forEach((y,i)=>{const e=$(i?'trOpt2S':'trOptS');e.value=y;e.dispatchEvent(new Event('change',{bubbles:true}))})},Y=()=>[...$('p1Y').options].map(x=>+x.value),P=()=>(TC().p||{}).app;
      o('debthome','note','bank');TC().p={app:'2027-01-15'};trRender();o('debthome','court','bank');if(P())E.push('отметка перешла в другой вариант');o('debthome','note','bank');if(P()!=='2027-01-15')E.push('отметка не вернулась');
      setPane('case');const s=document.querySelector('#trNextAct [data-s]');if(s)s.click();if(!s||!TC().ps.ok||TR.debthome.path[2][0]!=='omb'||!trSummary().includes('не понадобилось'))E.push('отказ банка не ведёт к омбудсману');TC().p={};TC().ps={};
      o('bankr','none');if(!Y().includes(2013))E.push('нет старых лет');o('exitban','med','chsi');if(!Y().includes(2028))E.push('нет будущего года');o('debt');if(Y().includes(2013)||Y().includes(2028))E.push('лишние годы');return E.join('; ')});is(own,!own);
    is('дата из будущего осталась',await g.evaluate(()=>{openProblem('notar','notar');[['p1Y',2027],['p1M',2],['p1D',1]].forEach(([i,x])=>{$(i).value=x;$(i).dispatchEvent(new Event('change',{bubbles:true}))});return !$('trP1').value&&!!$('trPM').textContent}));
    // банк из одного случая не попадает в другой и не становится работодателем
    is('адресат смешался',await g.evaluate(()=>{const put=(k,x)=>{openProblem(KPAR[k],k);$('trEmp').value=x;$('trEmp').dispatchEvent(new Event('input',{bubbles:true}))};put('debt','Банк А');put('coll','Агентство Б');openProblem('vac','vac');const w=$('trEmp').value;openProblem('debt','debt');return !/Банк|Агентство/.test(w)&&$('trEmp').value==='Банк А'}));
    const miss=await g.evaluate(()=>[...MISS]);is('нет перевода: '+miss.slice(0,3).join(' | '),!miss.length);
    ok(`«Кредиты и долги»: расчёты, шаги, адресат, ${lang==='kk'?'казахский':'русский'}`,!fail.length&&!g.bad.length,[...fail,...g.bad].join('\n   '));await c.close()}));

  // новые вкладки и новые случаи: суммы и сроки посчитаны вручную по закону на 20.01.2027, а не взяты из кода; у каждого варианта шаги отмечаются и отменяются, ответы «да» и «нет» не дают мусора и фраз без перевода
  {const NEW={
    fam:()=>{const {S,res,doc}=tst,o=[],is=(n,v)=>v||o.push(n);let v;
      for(const [n,x] of [['1',75000],['2',100000],['3',150000],['5',150000]]){v=S('ali','prik',{trA:n,trB:'300 000'});is('алименты, детей '+n,v.sum===x&&res().includes(nn(x).replace(/\s/g,' ')))}
      v=S('ali','past',{trA:'1',trB:'300 000',trP1:'2026-07-20'});is('алименты за полгода назад',v.n===6&&v.past===450000);
      v=S('ali','past',{trA:'1',trB:'300 000',trP1:'2023-01-20'});is('алименты за прошлое: не больше трёх лет',v.n===36&&v.past===2700000);
      v=S('alidebt','isp',{trA:'50 000',trB:'100 000',trP1:'2026-09-20'});is('долг по алиментам: заплаченное закрывает первые месяцы',v.n===4&&v.debt===100000&&v.pen===1550&&v.long);
      v=S('alidebt','isp',{trA:'50 000',trB:'0',trP1:'2026-11-20'});is('долг за два месяца',v.debt===100000&&v.pen===1550&&!v.long);
      v=S('alidebt','isp',{trA:'50 000',trB:'0',trP1:'2026-09-20',trP2:'2026-12-31'});is('неустойка 0,1% за каждый день: 72, 41 и 11 дней',v.debt===150000&&v.pen===6200&&v.long);
      S('alisum','dop',{trA:'800 000'});is('лечение пополам',/400 000/.test(res()));v=S('alisum','more',{trA:'50 000',trB:'80 000'});is('алименты больше на 30 000',v.dif===30000);
      v=S('alipay','wrong',{trA:'500 000',trP1:'2026-11-10'});is('жалоба на постановление о долге: 3 месяца',iso(v.due)==='2027-02-10');
      v=S('aliwife','wife',{trA:'60 000',trP1:'2026-06-15'});is('жене до трёх лет ребёнка',iso(v.end)==='2029-06-15');
      v=S('aliwife','nomar',{trA:'60 000',trP1:'2026-11-01'});is('без брака: 70 дней до родов и 56 после',iso(v.from)==='2026-08-23'&&iso(v.to)==='2026-12-27');
      v=S('alipar','par',{trA:'3',trB:'60 000'});is('родителю поровну',v.one===20000);
      v=S('div','both',{trP1:'2027-01-08'});is('развод через месяц',iso(v.day)==='2027-02-08');v=S('div','both',{trP1:'2027-02-21'});is('месяц кончился в Наурыз: первый рабочий день',iso(v.day)==='2027-03-25');
      v=S('divcourt','prop',{trA:'40 000 000',trP1:'2027-01-11'});is('развод с разделом: 0,3 МРП и 1% от своей половины',v.base===1408&&v.fee===200000&&iso(v.day)==='2027-02-11');
      v=S('split','court',{trA:'40 000 000',trB:'4 000 000',trP1:'2025-05-10'});is('раздел: долги тоже пополам',v.half===18000000&&v.fee===200000&&iso(v.end)==='2028-05-10');
      v=S('splitsell','home',{trA:'25 000 000',trP1:'2024-03-01'});is('сделка без согласия: 3 года',v.fee===250000&&iso(v.end)==='2027-03-01'&&/250 000/.test(doc('court')+doc()));v=S('splitsell','home',{trA:'25 000 000',trP1:'2023-12-01'});is('три года прошли',v.end<T0());
      v=S('splitdebt','his',{trA:'1 000 000',trP1:'2027-01-11'});is('чужой долг: 10 рабочих дней на жалобу',iso(v.end)==='2027-01-25');v=S('splitdebt','div',{trA:'1 000 000'});is('общий долг пополам',v.half===500000);
      S('kidsee','exec',{});is('исполнителю мешают: 2 МРП за день',/9 386/.test(res()+n1($('trFlow').textContent)+doc()));
      v=S('violbrk','order',{trP1:'2026-12-10',trP2:'2027-01-05'});is('предписание 30 суток со дня вручения',iso(v.end)==='2027-01-09'&&!v.out);v=S('violbrk','order',{trP1:'2026-12-10',trP2:'2027-01-12'});is('нарушение после 30 суток',v.out);
      S('marcon','bad',{},{m6:'y'});is('условие о детях в договоре: пункт 3 статьи 41',/пункт 3 статьи 41/.test(doc()));S('marcon','bad',{},{m6:'n',m7:'n'});is('таких условий нет: о них не пишем',!/пункт 3 статьи 41/.test(doc()));
      return o},
    hous:()=>{const {S,res,doc}=tst,o=[],is=(n,v)=>v||o.push(n);let v;
      v=S('rent','no',{trA:'150 000',trB:'20 000',trP1:'2026-12-21'});is('залог: 30 дней пени по 15,75%, пошлина 1%',v.x===130000&&v.n===30&&v.pen===1683&&v.fee===1317);
      for(const [w,d] of [['noterm','2027-04-10'],['live','2027-02-10'],['exp/no','2027-04-10']]){v=S('rentout',w,{trP1:'2027-01-10'});is('предупреждение о выезде '+w,iso(v.day)===d)}v=S('rentout','exp/yes',{});is('возражал сразу: срока нет',!v.day);
      v=S('rentout','exp/same',{});is('живём с хозяином вместе: договор сам не продлился',!v.ren&&!v.day&&/пункту 3 статьи 25/.test(doc())&&!/558/.test(doc()));v=S('rentup','end/same',{trA:'150 000',trB:'200 000'});is('живём с хозяином вместе: прежняя цена не держится',!v.ren&&!/558/.test(doc()));
      v=S('rentout','force',{trA:'50 000'});is('выгнали силой: убытки и пошлина',v.a===50000&&v.fee===500);
      v=S('rentup','can',{trA:'150 000',trB:'200 000',trP1:'2026-06-01'});is('плату меняют не чаще раза в год',v.x===50000&&iso(v.day)==='2027-06-01');
      v=S('rentfix','big',{trA:'80 000'});is('ремонт за хозяином',v.x===80000);v=S('rentfix','small',{trA:'80 000'});is('мелочь за жильцом',v.x===0);
      v=S('rentgo','term',{trP1:'2027-01-10'});is('съехать раньше: месяц',iso(v.day)==='2027-02-10');v=S('rentgo','live',{trP1:'2027-01-10'});is('хозяин живёт рядом: в любой день',!v.day);is('акт не обещает, что претензий нет',!/Претензий друг к другу нет/i.test(['main',...Object.keys(TR.rentgo.more||{})].map(doc).join(' ')));
      v=S('lord','debt',{trA:'150 000',trB:'2'});is('долг за два платежа: выселять рано',v.sum===300000&&v.few);v=S('lord','debt',{trA:'150 000',trB:'4'});is('долг за четыре месяца',v.sum===600000&&v.fee===6000&&!v.few);
      for(const [w,d] of [['stay/ren','2027-04-10'],['nod/pay','2027-04-10'],['nod/free','2027-02-10'],['ex','2027-04-10']]){v=S('lord',w,{trA:'100 000',trB:'1',trP1:'2027-01-10'});is('предупредить жильца '+w,iso(v.end)===d)}
      for(const [k,w] of [['lord','ex/com'],['lord','ex/rod'],['lordreg','lives/com'],['lordreg','lives/rod']]){S(k,w,{});const all=n1($('trRes').textContent+' '+TR[k].steps().join(' ')+' '+TR[k].path.map(x=>x[2]()).join(' ')),rod=/rod/.test(w),vis=TR[k].chk.filter(x=>!x[7]||x[7]()).map(x=>x[0]);
       is('жильё общее: не выселяем, предлагаем раздел '+k+' '+w,/ПРЕДЛОЖЕНИЕ о разделе общего жилья/.test(doc())&&/статьям 218 и 221/.test(doc())&&!/выселить|освободить|снять с учёта/i.test(doc())&&!Object.keys(TR[k].more||{}).length);
       is('иск «Разделить имущество» только для бывших супругов '+k+' '+w,/«Семья»|«Отбасы»/.test(all)===!rod&&/юрист|заңгер/i.test(all)===rod&&/браке/.test(doc())===!rod);is('о детях спрашиваем только бывших супругов '+k+' '+w,vis.length>0&&vis.some(x=>x==='h6'||x==='i4')===!rod)}
      S('lordreg','lives/ten',{});is('жилец прописан: сначала съезжает, потом снятие с учёта',/ЗАЯВЛЕНИЕ о снятии/.test(doc())&&!/раздел/i.test(doc()));
      v=S('lorddmg','dmg',{trA:'200 000',trB:'150 000'});is('ущерб больше залога',v.x===50000&&!v.back);v=S('lorddmg','dmg',{trA:'100 000',trB:'150 000'});is('залог больше ущерба: остаток вернуть',!v.x&&v.back===50000);
      v=S('flood','up',{trA:'500 000',trB:'100 000',trP1:'2026-12-01'});is('затопили: ущерб минус отданное, 3 года',v.x===400000&&v.fee===4000&&iso(v.end)==='2029-12-01');
      S('noise','night',{});is('шум ночью: 5 МРП',/23 465/.test(res()));
      v=S('osi','rep',{trP1:'2027-01-10'});is('отчёт ОСИ: месяц',iso(v.day)==='2027-02-10');
      v=S('osifee','vote',{trA:'100',trB:'50'});is('из 100 нужно 51, половины мало',v.need===51&&/51/.test(res()));v=S('osifee','vote',{trA:'101',trB:'51'});is('из 101 нужно 51',v.need===51);
      v=S('osifee','debt',{trA:'12 000',trP1:'2026-06-01'});is('пеня за взнос: 25-е число, 3 месяца и ещё день',iso(v.day)==='2026-09-26');v=S('osifee','up',{trA:'12 000',trB:'8 000'});is('взнос подняли: капремонт не меньше 0,005 МРП',v.x===4000&&/23,47/.test(res()));
      v=S('util','met',{trA:'50 000',trB:'30 000'});is('лишнее в счёте',v.x===20000);
      for(const [w,d] of [['el','2027-02-09'],['wat','2027-01-13'],['gas','2027-01-20']]){v=S('utilcut',w,{trA:'24 000',trP1:'2027-01-10'});is('предупреждение об отключении '+w,iso(v.day)===d)}is('рассрочку долга без ответа не просим',!/рассрочк/i.test(doc()));
      v=S('utilcold','heat',{trA:'30 000',trB:'10'});is('холодно 10 дней из 30',v.sum===10000);
      v=S('newh','dol',{trA:'20 000 000',trP1:'2026-12-01'},{b4:'n'});is('дом задержали: 50 дней по 0,1%',v.n===50&&v.pen===1000000&&v.fee===10000);
      S('newh','oth',{trA:'10 000 000',trP1:'2026-10-01'});is('бронь вместо долевого договора: вернуть деньги, пеню не обещаем',/10 000 000 тенге/.test(doc('court'))&&/100 000 тенге/.test(doc('court'))&&/157-1/.test(doc('court'))&&!/пен[юия]/i.test(doc('main')+doc('insp')+doc('court')));
      S('depo','me',{trA:'500 000'});is('передумал покупатель: предложение, иска нет',/ПРЕДЛОЖЕНИЕ/.test(doc())&&!TR.depo.more.court);S('depo','me',{trA:'500 000'},{e5:'n'});is('бумагу не назвали задатком: требование и иск',/ТРЕБОВАНИЕ/.test(doc())&&!!TR.depo.more.court);
      v=S('newh','dol',{trA:'20 000 000',trP1:'2026-12-01',trP2:'2027-03-01'},{b4:'y'});is('срок перенесли: пени ещё нет',!v.pen&&!v.late);v=S('newh','dol',{trA:'20 000 000',trP1:'2026-12-01',trP2:'2027-06-01'},{b4:'y'});is('перенос больше пяти месяцев',v.late);
      v=S('newh','dol',{trA:'20 000 000',trP1:'2026-12-01'},{b4:'y'});is('письмо о переносе есть, срока нет: сумму не подставляем',v.wait&&!v.pen&&!/1 000 000/.test(doc()+doc('court')));
      v=S('newdef','live',{trA:'300 000',trP1:'2026-08-01'});is('дом сдан после 01.07.2026',v.new2026);v=S('newdef','live',{trA:'300 000',trP1:'2026-06-30'});is('дом сдан до 01.07.2026',!v.new2026);
      for(const [w,q,x] of [['sel',{},1000000],['me',{},0],['me',{e5:'n'},500000],['no',{},500000],['bron',{},500000]]){v=S('depo',w,{trA:'500 000'},q);is('задаток '+w+' '+JSON.stringify(q),v.x===x&&v.fee===x/100)}
      v=S('oldhome','hide',{trA:'300 000',trP1:'2026-10-01'});is('дефекты вторички: 2 года',iso(v.end)==='2028-10-01'&&v.fee===3000);
      return o},
    ben:()=>{const {S,res,doc}=tst,o=[],is=(n,v)=>v||o.push(n);let v;
      v=S('kidb','c1',{trA:'0',trP1:'2027-01-10'});is('рождение: 38 МРП по 4 325, 18 месяцев',v.one===164350&&!v.soc&&iso(v.end)==='2028-07-10'&&/164 350/.test(res()));v=S('kidb','c4',{trA:'300 000',trP1:'2027-01-10'});is('четвёртый: 63 МРП, декретные минус 10%',v.one===272475&&v.soc===1134000);
      v=S('kidb','c1',{trA:'2 000 000',trP1:'2027-01-10'});is('декретные: не больше 7 минимальных зарплат',v.soc===2910600);
      for(const [w,x] of [['k1',24912],['k2',29454],['k3',33952],['k4',38493]]){v=S('kidcare','no/'+w,{trP1:'2027-01-10'});is('уход '+w,v.net===x&&iso(v.end)==='2028-07-10')}
      for(const [a,x] of [['300 000',108000],['50 000',24912],['1 000 000',277200]]){v=S('kidcare','wrk/k1',{trA:a,trP1:'2027-01-10'});is('уход при зарплате '+a,v.net===x)}
      for(const [w,x] of [['kids/m4',69330],['kids/m5',86673],['kids/m6',104017],['kids/m7',121360],['kids/m8',138400],['silv',27680],['gold',32005]]){v=S('kidmany',w,{});is('многодетным '+w,v.x===x)}
      v=S('poor','',{trA:'150 000',trB:'4',trC:'45 000'});is('адресная помощь: до черты бедности и 1,5 МРП на ребёнка',v.x===30000&&v.dop===7040);v=S('poor','',{trA:'200 000',trB:'4',trC:'45 000'});is('доход выше черты',v.x===0);
      v=S('hsub','d5',{trA:'40 000',trB:'300 000'});is('коммунальные: доля 5%',v.x===25000);v=S('hsub','d10',{trA:'40 000',trB:'300 000'});is('коммунальные: доля 10%',v.x===10000);
      for(const [w,x] of [['g1',111873],['g2',89498],['g3',61022],['c1',111873],['c2',93058],['c3',81871]]){v=S('inv',w,{trP1:'2026-12-01'});is('инвалидность '+w,v.x===x&&iso(v.from)==='2026-12-01')}v=S('inv','g1',{trP1:'2026-06-01'});is('инвалидность: только 3 месяца назад',v.cut&&iso(v.from)==='2026-10-20');
      v=S('invno','no',{trP1:'2026-11-10'});is('спор с экспертизой: 3 месяца',iso(v.end)==='2027-02-10');
      v=S('invkid','u7',{});is('ребёнок до 7 лет и родитель',v.k1===81871&&v.par===81871&&v.x===163742);v=S('invkid','s1',{});is('ребёнок, первая группа',v.x===193744);
      v=S('invcare','g1',{});is('уход за взрослым первой группы',v.x===81871);v=S('invcare','g2',{});is('вторая группа: пособия нет',v.x===0);
      for(const [w,b,x] of [['n1','1',46783],['n2','2',86447],['n3','3',114415],['n4','4',132213],['n5','5',139841],['n6','6',152553],['orf','1',78311],['orf','3',148485]]){v=S('bread',w,{trA:'0',trB:b,trP1:'2026-12-01'});is('кормилец '+w+' '+b,v.pos===x&&!v.soc)}
      v=S('bread','n1/y6',{trA:'300 000',trB:'1',trP1:'2026-12-01'});is('фонд: смерть в 2026 году, половина от 85 000',v.soc===77250);v=S('bread','n2/y6',{trA:'300 000',trB:'2',trP1:'2027-01-05'});is('фонд: смерть в 2027 году, двое детей',v.soc===95550);
      v=S('bread','n2/y6',{trA:'300 000',trB:'0',trP1:'2027-01-05'});is('фонд не платит родителям и пенсионерам',!v.soc);v=S('bread','n1',{trA:'0',trB:'1',trP1:'2025-06-01'});is('кормилец: только 12 месяцев назад',v.cut&&iso(v.from)==='2026-01-20');
      for(const [w,x] of [['pens',151375],['vov',158295],['enpf',441142],['none',0]]){v=S('bury',w,{trP1:'2027-01-10'});is('погребение '+w,v.x===x)}
      for(const [w,b,d] of [['m','1964-03-15','2027-03-15'],['w','1966-02-10','2027-02-10'],['w','1966-12-20','2027-12-20'],['w','1967-03-01','2028-09-01'],['w5','1974-05-05','2027-05-05']]){v=S('pens',w,{trA:'10',trP1:b});is('пенсия '+w+' '+b,iso(v.day)===d)}
      for(const [a,x] of [['0',38622],['10',38622],['25',55173],['35',66208],['45',66208]]){v=S('pens','m',{trA:a,trP1:'1964-03-15'});is('базовая пенсия, стаж '+a,v.x===x)}
      v=S('bno','ref/gos',{trP1:'2027-01-10'});is('жалоба: 3 месяца',iso(v.end)==='2027-04-10');v=S('bno','jal/gos',{trP1:'2027-01-10'});is('в суд после жалобы: месяц',iso(v.end)==='2027-02-10');
      v=S('bno','sil/gos',{trP1:'2027-01-04'});is('молчат: 10 рабочих дней, потом 3 месяца',iso(v.due)==='2027-01-19'&&iso(v.end)==='2027-04-19');v=S('bno','sil/asp',{trP1:'2026-12-28'});is('акимат: 15 рабочих дней',iso(v.due)==='2027-01-21');
      v=S('bstop','acc',{trA:'40 000',trP1:'2026-11-01'});is('не пришло за три месяца',v.n===3&&v.x===120000);
      // уровень семьи не помеха: деньги просим со дня остановки, у каждого пособия своё основание, а где прямой нормы нет, так и сказано
      const U=(w,q)=>{S('bstop',w,{trA:'40 000',trP1:'2027-01-01'},q);return doc()+' '+doc('comp')},LV=/Проверить данные, по которым определён уровень/;
      for(const [w,n,r] of [['inv','v5',/№ 870/],['bread','v6',/№ 870/],['kid','v7',/пункта 41-2/],['oth','v8',/№ 192/],['oth','v9',/№ 192/],['oth','v10',/№ 521/]]){const t=U('lvl/'+w,{[n]:'y'}),r2=res();
        is('уровень не помеха: '+n,r.test(t)&&/выплатить деньги с 01.01.2027/.test(t)&&/Выплатить деньги со дня остановки/.test(t)&&!LV.test(t)&&/прямо это не написано|тікелей жазылмаған/.test(r2)===/v5|v6/.test(n));is('уровень важен: '+n,LV.test(U('lvl/'+w,{[n]:'n'}))&&LV.test(U('lvl/'+w,{}))&&!/№ 192|№ 521|пункта 41-2/.test(U('lvl/'+w,{})))}
      is('ответ о другом пособии не действует',LV.test(U('lvl/care',{v5:'y',v8:'y'}))&&!/со дня остановки/.test(U('lvl/care',{v5:'y'})));is('остановили не из-за уровня',!/№ 192/.test(U('acc/oth',{v8:'y'})));
      is('переосвидетельствование: причина и три года',/не более чем за три года/.test(U('docs/inv',{v12:'y'}))&&!/три года/.test(U('docs/inv',{}))&&/со дня выдачи нового документа/.test(U('docs/inv',{v11:'y',v12:'y'})));
      const I=(w,q)=>{S('inv',w,{trP1:'2026-12-01'},q);return doc('comp')};is('отказ из-за уровня: первая и вторая группа',/№ 870/.test(I('g2',{i5:'y'}))&&/отказ. Причина отказа: уровень/.test(I('c1',{i5:'y'}))&&!/№ 870|Причина отказа: уровень/.test(I('g3',{i5:'y'})+I('g1',{})));
      S('bread','n1/y6',{trA:'300 000',trB:'0'});is('фонд взрослым не платит: заявления в фонд нет',!TR.bread.more.fond&&!/фонд|қор/i.test(TR.bread.path[0][2]()));S('bread','n1/y6',{trA:'300 000',trB:'1'});is('ребёнку фонд платит: заявление есть',!!TR.bread.more.fond&&/фонд|қор/i.test(TR.bread.path[0][2]()));
      S('bback','late/oth',{trA:'100 000',trP1:'2027-01-10'});is('с долгом до расчёта не соглашаемся',!/Остаток разрешить вернуть/.test(doc())&&/не согласен/.test(doc()));
      const B=(w,q)=>{S('bback',w,{trA:'100 000',trP1:'2027-01-10'},q);return doc()+' '+doc('otz')},all=/Отказать в иске полностью/;
      for(const w of ['err/oth','late/oth']){let t=B(w,{u2:'y',u3:'y'});is('не скрывали и потратили: ст. 960 '+w,/статьи 960/.test(t)&&all.test(t)===/err/.test(w)&&/В остальной части учесть подпункт 3 статьи 960/.test(t)===/late/.test(w));for(const q of [{},{u2:'n',u3:'y'},{u2:'y',u3:'n'}]){t=B(w,q);is('о добросовестности без ответов не пишем '+w+JSON.stringify(q),!all.test(t)&&!/960|добросовестн/.test(t)&&/расчёт по месяцам/.test(t))}}
      is('скрывали: «не по моей вине» не пишем',!/не по моей вине/.test(B('err/oth',{u2:'n',u3:'y'}))&&/не по моей вине/.test(B('err/oth',{u2:'y',u3:'y'})));is('право было: ст. 960 только запасной довод',/право на выплату у меня было/.test(B('wrong/oth',{u2:'y',u3:'y'}))&&!all.test(B('wrong/oth',{u2:'y',u3:'y'}))&&/Если суд решит, что права не было, учесть/.test(B('wrong/oth',{u2:'y',u3:'y'})));
      is('пенсия за месяц смерти положена',/статьи 202/.test(B('paid/pen'))&&/Исключить из суммы выплату за месяц смерти/.test(B('paid/pen')));is('умер получатель пособия: о пенсии не пишем',!/пенси|960/i.test(B('paid/oth')));is('право на выплату было',/право на выплату у меня было/.test(B('wrong/oth'))&&!/960/.test(B('wrong/oth')));
      return o},
    rest:()=>{const {S,res,doc}=tst,o=[],is=(n,v)=>v||o.push(n);let v;
      v=S('insur','ins/bank',{trA:'60 000',trB:'12',trP1:'2027-01-10'});is('страховка: 14 дней, минус 10 прошедших дней и 10%',iso(v.end)==='2027-01-24'&&v.sum===52356);v=S('insur','ins/bank',{trA:'60 000',trB:'12',trP1:'2026-12-10'});is('14 дней прошли',v.over&&!v.sum);
      v=S('iou','rasp/date',{trA:'500 000',trB:'100 000',trP1:'2026-06-01',trP2:'2026-11-01'});is('долг по расписке: 80 дней, не больше 10% в год',v.n===80&&v.pen===8767&&v.sum===408767&&v.fee===4088&&iso(v.lim)==='2029-11-01');
      v=S('iou','rasp/any',{trA:'500 000',trB:'100 000',trP1:'2026-06-01',trP2:'2026-12-01'});is('срок не назвали: 30 дней после требования',iso(v.due)==='2026-12-31'&&v.n===20&&v.pen===2192);
      v=S('iou','none/date',{trA:'440 000',trB:'100 000',trP1:'2026-06-01',trP2:'2026-11-01'});is('бумага нужна с 100 МРП года, когда дали деньги',v.lim100===432500&&v.big);v=S('iou','none/date',{trA:'440 000',trB:'100 000',trP1:'2027-01-05',trP2:'2027-01-10'});is('в 2027 году порог выше',v.lim100===469300&&!v.big);
      for(const [q,r,n] of [[{d4:'n'},/годовая эффективная ставка вознаграждения 0 процентов/,/не выше 100/],[{d4:'y'},/годовая эффективная ставка вознаграждения _+ процентов \(не выше 100\)/,/беспроцентный/],[{},/не выше 100; если заём беспроцентный, 0/,/ 0 процентов/]]){S('iou','none/date',{trA:'440 000',trB:'0',trP1:'2027-01-05',trP2:'2027-01-10'},q);is('в расписке есть годовая эффективная ставка '+JSON.stringify(q),r.test(doc('priz'))&&!n.test(doc('priz')))}
      v=S('quit','mon',{trP1:'2027-01-11'});is('уволиться: месяц, деньги за 3 рабочих дня',iso(v.end)==='2027-02-11'&&iso(v.pay)==='2027-02-16');v=S('quit','mon',{trP1:'2027-02-22'});is('последний день в Наурыз: первый рабочий',iso(v.end)==='2027-03-25');
      v=S('quit','broke',{trP1:'2027-01-11'});is('нарушает договор: 7 и 3 рабочих дня',iso(v.fix)==='2027-01-20'&&iso(v.out)==='2027-01-26');
      return o}};
   const WALK=ps=>{const E=[],bad=/undefined|NaN|\[object|Invalid Date|Infinity/,head=()=>$('trNext').innerText,look=(k,t)=>{const m=t.match(/.{0,40}(undefined|NaN|\[object|Invalid Date|Infinity)/);if(m)E.push(k+': '+m[0])},pick=(id,v)=>{const e=$(id);e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}))};
    for(const [p,k] of ps){openProblem(p,k);const sh=TR[k].calc&&TR[k].calc.show?TR[k].calc.show():{},Q=(TR[k].chk||[]).map(x=>x[0]);
     const V=[];for(const o of sh.opt?sh.opt[1].map(x=>x[0]):['']){if(o)pick('trOptS',o);const s2=TR[k].calc&&TR[k].calc.show&&TR[k].calc.show().opt2;(s2?s2[1]:[['']]).forEach(x=>V.push([o,x[0]]))}
     for(const [o1,o2] of V){const o=o1+(o2?'/'+o2:'');openProblem(p,k);trDemo();if(o1)pick('trOptS',o1);if(o2)pick('trOpt2S',o2);
      for(const a of ['','y','n']){TC().fq=a?Object.fromEntries(Q.map(q=>[q,a])):{};trRender();setPane('calc');look(k+'/'+o,$('trFlow').innerText);if(TR[k].chkW)TR[k].chkW();setPane('doc');const vis=[...document.querySelectorAll('#trTabs .tab:not(.hide)')].map(t=>t.dataset.k);if(TR[k].solo)Object.keys(TR[k].more||{}).forEach(t=>vis.includes(t)||E.push(k+'/'+o+': у документа '+t+' нет кнопки'));document.querySelectorAll('#trTabs .tab:not(.hide)').forEach(t=>{t.click();look(k+'/'+o+' документ',$('trDoc').textContent)});$('trTabs').querySelector('.tab').click()}
      TC().fq={};TC().p={};TC().ps={};trRender();setPane('case');const first=head();let was=first,n=0,b;
      while(n<8&&(b=document.querySelector('#trNextAct .dq [data-ago="0"]'))){const st=TR[k].path&&TR[k].path.find(x=>!(TC().p||{})[x[0]]);if(st&&st[6])st[6](t=>['','doc:'+t]).forEach(([,h])=>{if(h.startsWith('doc:')&&h!=='doc:main'&&!(TR[k].more||{})[h.slice(4)])E.push(k+'/'+o+': шаг '+st[0]+' ведёт к документу '+h.slice(4)+', а его нет')});b.click();const now=head();if(now===was)E.push(k+'/'+o+': шаг '+(n+1)+' не сменился');was=now;n++;look(k+'/'+o,$('trFlow').innerText);if(TR[k].rem)TR[k].rem()}
      if(n<1||n>7)E.push(k+'/'+o+': шагов '+n);for(let i=0;i<n;i++)$('trUndo').click();if(head()!==first||$('trUndo').offsetParent)E.push(k+'/'+o+': отметки не отменились')}}
    return [...E,...[...MISS].map(x=>'нет перевода: '+x)]};
   await Promise.all(['ru','kk'].flatMap(lang=>Object.keys(NEW).map(async tab=>{const [c,g]=await open({viewport:{width:390,height:844},reducedMotion:'reduce'});await c.clock.setFixedTime(new Date('2027-01-20T12:00:00+05:00'));await g.goto(`${U}?lang=${lang}`);await ready(g);await g.waitForFunction(l=>LANG===l,lang);
    await g.evaluate(async()=>{await packAll();window.n1=t=>t.replace(/\s/g,' ');
     window.tst={S:(k,o,v,fq)=>{openProblem(KPAR[k],k);TRF.forEach(f=>{if($(f)&&$(f).tagName!=='SELECT')$(f).value=''});o.split('/').forEach((y,i)=>{const e=$(i?'trOpt2S':'trOptS');if(y){e.value=y;e.dispatchEvent(new Event('change',{bubbles:true}))}});for(const x in v)$(x).value=v[x];TC().fq=fq||{};trRender();return trCalcVals()},
      res:()=>n1($('trRes').textContent),doc:(t='main')=>{setPane('doc');trTab=t;trDocShow();const x=n1($('trDoc').textContent);trTab='main';return x}}});
    const fail=await g.evaluate(NEW[tab]);fail.push(...await g.evaluate(WALK,await g.evaluate(ps=>ps.flatMap(p=>SUBS[p].map(x=>[p,x[0]])),tab==='rest'?[]:TAB[tab]).then(x=>tab==='rest'?[['debt','insur'],['notar','iou'],['fire','quit'],['nocon','consign'],['spec','foreign']]:x)));
    ok(`${tab==='rest'?'новые случаи «Работы» и «Долгов»':{fam:'«Семья»',hous:'«Жильё»',ben:'«Пособия»'}[tab]}: суммы и сроки по закону 2027 года, шаги всех вариантов, ${lang==='kk'?'казахский':'русский'}`,!fail.length&&!g.bad.length,[...fail.slice(0,40),...g.bad].join('\n   '));await c.close()})))}

  // закон рядом с каждым утверждением: в расчёте, шагах, проверке, вопросах и правах новых вкладок стоит статья или честно сказано, что это совет; каждая статья открывается с официальным текстом на двух языках, у постановления № 870 вместо него пересказ (на adilet.zan.kz его нет)
  {const X={};new Function('addSt','addLaws',[...ST,'kz/laws.js'].map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n'))((k,d,o)=>X[k]=o,o=>X.db=o.db);
    const lost=[];let n=0;for(const [k,c] of Object.entries(X.db))for(const l of ['ru','kk'])for(const x of [...Object.keys(c.a||{}),...(c.p?c.p.split(' '):[])]){n++;const s=c.r&&!(c.a||{})[x]?(c.r[x]||[])[l==='kk'?1:0]:(X[k+'-'+l]||{})[x];if(!s||s.length<20)lost.push(k+' '+x+' '+l)}
    ok(`у каждой статьи есть текст, ${n}`,n>1400&&!lost.length,lost.slice(0,12).join(', ')+' — запустите tools/zakony/sobrat.js');
    const WALK=([ps,all])=>{const E=new Set(),ids=new Set(),law=t=>t.includes('\u0001'),ASK=['Впишите дату, посчитаем срок.','Укажите день, и мы посчитаем срок.','Ваш телефон могут проверить? После работы сотрите всё кнопкой «Удалить мои данные» внизу страницы.'].map(x=>L(x)),pick=(id,v)=>{const e=$(id);e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}))};
      const see=w=>{lawLink($('trFlow'));document.querySelectorAll('#trFlow a.lawa').forEach(a=>a.dataset.law.split(' ').forEach(x=>ids.add(x)));document.querySelectorAll('#trFlow .lawl:not(.sov)').forEach(e=>{const c=e.cloneNode(true);c.querySelectorAll('.lawa').forEach(a=>a.remove());if(c.textContent.replace(/[\s;,.]/g,''))E.add(w+': статья не открывается: '+e.textContent)})};
      for(const [p,k] of ps){openProblem(p,k);const T=TR[k],sh=()=>T.calc&&T.calc.show?T.calc.show():{},V=[];for(const o of sh().opt?sh().opt[1].map(x=>x[0]):['']){if(o)pick('trOptS',o);(sh().opt2?sh().opt2[1]:[['']]).forEach(x=>V.push([o,x[0]]))}
        for(const [o1,o2] of V)for(const full of [1,0]){const w=k+'/'+o1+(o2?'/'+o2:''),no=(q,s)=>E.add(w+': '+q+' без закона: '+String(s).slice(0,90));openProblem(p,k);if(full)trDemo();if(o1)pick('trOptS',o1);if(o2)pick('trOpt2S',o2);
          for(const a of full?all?['','y','n']:['y','n']:['']){TC().fq=a?Object.fromEntries((T.chk||[]).map(x=>[x[0],a])):{};trRender();setPane('calc');see(w);if(!$('trRights').textContent.trim())E.add(w+': пустой блок «Что говорит закон»');
            if(T.calc&&T.calc.res&&!optMiss()&&!perBad())T.calc.res(trCalcVals()).split('<br>').forEach(x=>{const s=x.replace(/<[^>]+>/g,'').trim();if(s&&!law(x)&&!ASK.includes(s))no('расчёт',s)});
            const cw=T.chkW&&T.chkW();if(cw&&!law(cw))no('предупреждение',cw);chkList(k).forEach(x=>x[2]!=='-'&&!(T.chkL||{})[x[0]]&&no('подсказка',x[1]));
            const P=T.path||[],was=TC().p;P.forEach(x=>{TC().p=Object.assign(Object.fromEntries(P.map(y=>[y[0],iso(T0())])),was);const s=x[2](),e=x[5]&&x[5](new Date());TC().p=was;if(!law(s))no('шаг',s);if(e&&!law(e))no('шаг',e)});
            (typeof T.rights==='function'?T.rights():T.rights||[]).forEach(x=>x[1]||no('право',x[0]))}
          if(!full)continue;(typeof T.faq==='function'?T.faq():T.faq||[]).forEach(x=>{const s=String(typeof x[1]==='function'?x[1]():x[1]);x[2]||law(s)||/ст\. \d/.test(s)||no('ответ',x[0])});TC().fq={};TC().p={};TC().ps={};trRender();setPane('case');see(w);for(let i=0,b;i<8&&(b=document.querySelector('#trNextAct .dq [data-ago="0"]'));i++){b.click();see(w)}setPane('more');see(w)}}
      return {E:[...E],ids:[...ids],miss:[...MISS]}};
    const seen=new Set();await Promise.all(['ru','kk'].flatMap(lang=>['debt','fam','hous','ben','work'].map(async tab=>{const [c,g]=await open({viewport:{width:390,height:844},reducedMotion:'reduce'});await g.goto(`${U}?lang=${lang}`);await ready(g);await g.waitForFunction(l=>LANG===l,lang);await g.evaluate(()=>packAll());
      const ps=tab==='work'?[['fire','quit'],['nocon','consign'],['spec','foreign']]:await g.evaluate(P=>P.flatMap(p=>SUBS[p].map(x=>[p,x[0]])),TAB[tab]),r=await g.evaluate(WALK,[ps,lang==='ru']);r.ids.forEach(x=>seen.add(x));const F=[...r.E,...r.miss.map(x=>'нет перевода: '+x),...g.bad];
      ok(`закон рядом с каждым утверждением: ${({debt:'«Кредиты и долги»',fam:'«Семья»',hous:'«Жильё»',ben:'«Пособия»',work:'новые случаи «Работы»'})[tab]}, ${lang==='kk'?'казахский':'русский'}`,!F.length&&r.ids.length>10,r.ids.length+' статей; '+F.slice(0,12).join('\n   '));await c.close()})));
    const none=[...seen].filter(x=>{const [i,p]=x.split(':'),c=X.db[i],m=c?0:/^([a-z]+)(\d+(?:-\d+)?)$/.exec(i);return c?p&&p.split(',').some(y=>!c.p.split(' ').includes(y)):!m||!X.db[m[1]].a[m[2]]});ok(`названные статьи открываются, ${seen.size}`,seen.size>300&&!none.length,none.join(', '));
    // само окошко: сверху коротко, ниже официальный текст; без интернета остаётся пересказ, а не пустое место; «Все законы и статьи»: из списка в статью и назад на то же место
    for(const lang of ['ru','kk']){const [c,g]=await open(),f=[],is=(n,v)=>v||f.push(n),T=()=>g.evaluate(()=>$('lawBody').innerText);await g.goto(`${U}?p=ali&lang=${lang}`);await ready(g);await g.waitForFunction(l=>LANG===l,lang);await g.evaluate(()=>{trDemo();lawLink($('trFlow'))});
      await g.tap('#trRes .lawl .lawa').catch(()=>g.click('#trRes .lawl .lawa'));await g.waitForSelector('#lawBody .lawt h4');is('в окошке нет текста закона',await g.evaluate(()=>document.querySelector('.lawt div').textContent.length>150));is('окошко шире экрана',await g.evaluate(()=>$('lawDlg').scrollWidth<=$('lawDlg').clientWidth));await g.click('#lawClose');
      const o=async id=>{await g.evaluate(x=>lawOpen([x]),id);await g.waitForTimeout(250);const t=await T();return t};const H=()=>g.evaluate(()=>$('lawBody').scrollHeight);let t=await o('sk10');const all=g.locator('#lawBody .lawt .lnk');if(await all.count()){const h=await H();await all.click();is('«Показать весь текст» ничего не открыла',await H()>h+100)}else f.push('у длинной статьи нет кнопки');await g.click('#lawClose');
      t=await o('p870:2,5');is('№ 870: нет пересказа пунктов',lang==='ru'?/П\. 2\. .{40}/.test(t)&&/П\. 5\. /.test(t):/2-тармақ\. .{40}/.test(t)&&/5-тармақ\. /.test(t));is('№ 870: обещан официальный текст',!(await g.locator('#lawBody .lawt').count())&&/online\.zakon\.kz/.test(t));await g.click('#lawClose');
      await g.route('**/kz/st/**',r=>r.abort());t=await o('gk960');is('без сети пустое окошко',t.length>120&&!/undefined/.test(t)&&await g.locator('#lawBody .lawt .m').count()===1);await g.click('#lawClose');await g.unroute('**/kz/st/**');g.bad=g.bad.filter(x=>!/ERR_FAILED/.test(x));t=await o('gk960');is('сеть вернулась, а текста нет',await g.locator('#lawBody .lawt h4').count()===1);
      await g.click('#lawClose');await g.click('.foot [data-info=laws]');await g.waitForSelector('#lawBody .fqs');const S=await g.evaluate(()=>({n:document.querySelectorAll('#lawBody details').length,all:Object.keys(LAWDB).length,ids:[...document.querySelectorAll('#lawBody a.lawa')].map(a=>[a.dataset.law,a.textContent.trim().length])}));is('в списке не все законы: '+S.n+' из '+S.all,S.n===S.all&&S.ids.length>700&&S.ids.every(x=>x[1]>3));
      const bad=await g.evaluate(I=>I.filter(([x])=>{try{const l=lawItem(x);return !l.t||!l.d||!l.u||/undefined/.test(l.t+l.d+l.u)}catch(e){return true}}).map(x=>x[0]),S.ids);is('в списке не открываются: '+bad,!bad.length);await g.locator('#lawBody summary').nth(6).click();const at=await g.evaluate(()=>{const a=document.querySelectorAll('#lawBody details[open] a.lawa');a[2].scrollIntoView();return $('lawDlg').scrollTop});await g.locator('#lawBody details[open] a.lawa').nth(2).click();await g.waitForSelector('#lawBody .lawt h4');
      await g.click('#lawClose');is('«Назад» вернул не туда',await g.evaluate(y=>$('lawDlg').open&&document.querySelectorAll('#lawBody details[open]').length===1&&Math.abs($('lawDlg').scrollTop-y)<60,at));await g.click('#lawClose');is('список не закрылся',!await g.evaluate(()=>$('lawDlg').open));
      is('нет перевода: '+await g.evaluate(()=>[...MISS].join(' | ')),!await g.evaluate(()=>MISS.size));ok(`окошко статьи: текст, пересказ и работа без сети, ${lang==='kk'?'казахский':'русский'}`,!f.length&&!g.bad.length,[...f,...g.bad].join('; '));await c.close()}}

  // после Нового года: суммы, календарь и пособия нового года, выбор месяца открыт на прошлом году
  for(const lang of ['ru','kk']){const [c,g]=await open();await c.clock.setFixedTime(new Date('2027-01-05T12:00:00+05:00'));await g.goto(`${U}?lang=${lang}`);await ready(g);
    const r=await g.evaluate(async()=>{await pack('temy');const n=[];for(let m=0;m<12;m++){let k=0;for(const d=new Date(2027,m,1);d.getMonth()===m;d.setDate(d.getDate()+1))k+=isWork(d);n.push(k)}
      const law=k=>TR[k].rights().map(x=>x[0]).join(' ').replace(/\s/g,' ');
      openProblem(KPAR.injpay,'injpay');$('trSal').value='1 000 000';$('trA').value=50;
      const inj=['2026-11-10','2027-01-04'].flatMap(d=>{$('trD').value=d;const v=TR.injpay.vals({sal:1e6,a:50,b:0});return [v.ins,v.ins0]});
      return {year:$('yTxt').textContent,days:n.join(),fine:Object.keys(TR).filter(k=>TR[k].rights&&law(k).includes('703 950')).length>1,sick:law('sick').includes('108 125')&&law('sick').includes('117 325'),kids:[mrpKids(2026),mrpKids(2027),mrpOf(2027)].join(),rate:$('rateOld').classList.contains('hide'),inj:inj.join(),miss:[...(window.MISS||[])].slice(0,3).join()}});
    const want={year:'2026',days:'18,20,18,22,18,22,21,22,22,20,22,22',fine:true,sick:true,kids:'4325,4325,4693',rate:true,inj:'425000,0,500000,425000',miss:''};
    ok('январь 2027 года, '+(lang==='ru'?'русский':'казахский'),JSON.stringify(r)===JSON.stringify(want)&&!g.bad.length,JSON.stringify(r)+g.bad.join());await c.close()}

  await b.close();srv.close();srv.closeAllConnections();console.log(bad?`\nНе прошло: ${bad}`:'\nВсё в порядке');process.exit(bad?1:0)
})().catch(e=>{console.error('✗',e.message);process.exit(1)});
