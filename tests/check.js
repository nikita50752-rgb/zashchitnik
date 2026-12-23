// Проверка перед публикацией: node tests/check.js (нужен playwright). Открывает сайт как телефон и смотрит, что ничего не сломалось.
const http=require('http'),fs=require('fs'),path=require('path'),zlib=require('zlib');
const {chromium}=require('playwright');
const ROOT=path.resolve(__dirname,'..'),MAX_KB=170; // столько сжатых килобайт можно загрузить до первого нажатия (сама страница)
const TYPE={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.webmanifest':'application/manifest+json','.png':'image/png','.woff2':'font/woff2'};
const P=['pay','fire','final','nocon','over','vac','sick','fine','injury','mom','book','change','night','env'];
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
  const ready=async g=>{await g.waitForFunction(()=>typeof navOn!=='undefined'&&navOn);await g.waitForFunction(()=>document.querySelector('.lawa'))};

  const kb=Math.round(zlib.gzipSync(fs.readFileSync(ROOT+'/index.html')).length/1024);
  ok(`index.html сжатый — ${kb} КБ, предел ${MAX_KB}`,kb<=MAX_KB,'вынесите большие тексты в отдельный файл');
  ok('нет ничего, что работает только через Claude',!['index.html','kz/kk.js','kz/laws.js','sw.js'].some(f=>/claude/i.test(fs.readFileSync(path.join(ROOT,f),'utf8'))),'решение владельца 22.12.2026: такие части из приложения убраны');

  // все разделы на двух языках: без ошибок, без прокрутки вбок, всё переведено
  await Promise.all(['ru','kk'].map(async lang=>{const [c,g]=await open();const fail=[];
    for(const p of P){await g.goto(`${U}?p=${p}&lang=${lang}`);await ready(g);await g.waitForFunction(l=>LANG===l,lang);
      const r=await g.evaluate(p=>{if(p==='pay')payDemo();else trDemo();
        [...document.querySelectorAll(p==='pay'?'.tab:not(#trTabs .tab)':'#trTabs .tab')].forEach(t=>t.click());
        return {view:navView(),wide:document.documentElement.scrollWidth-innerWidth,doc:document.getElementById(p==='pay'?'doc':'trDoc').textContent.length,miss:[...MISS]}},p);
      if(!r.view.startsWith('p:'+p))fail.push(p+': открылся другой экран');if(r.wide>0)fail.push(p+': прокрутка вбок '+r.wide);
      if(r.doc<200)fail.push(p+': документ пустой');if(r.miss.length)fail.push(p+': нет перевода: '+r.miss.slice(0,3).join(' | '))}
    ok(`14 разделов, ${lang==='kk'?'казахский':'русский'}`,!fail.length&&!g.bad.length,[...fail,...g.bad].slice(0,8).join('\n   '));await c.close()}));

  // без интернета после первого захода
  {const [c,g]=await open({serviceWorkers:'allow'});await g.goto(U);await ready(g);await g.evaluate(()=>navigator.serviceWorker.ready);
    await g.waitForFunction(async()=>(await (await caches.open((await caches.keys())[0])).keys()).length>=10);
    await c.setOffline(true);await g.goto(U+'?p=over');await ready(g);await g.click('#langBtn');await g.waitForFunction(()=>LANG==='kk');
    await g.evaluate(()=>trDemo());await g.click('#toc [data-w0=doc]');const [d]=await Promise.all([g.waitForEvent('download'),g.click('#dockB')]);
    const z=fs.readFileSync(await d.path());ok('без интернета: раздел, законы, казахский и Word',z.readUInt32LE(0)===0x04034b50&&z.includes('word/document.xml')&&!g.bad.length,g.bad.join(' | '));
    await c.setOffline(false);silent=true;const t=Date.now(),g2=await c.newPage();await g2.goto(U,{waitUntil:'domcontentloaded',timeout:15000}).catch(()=>{});
    ok('сеть молчит: открывается из копии',Date.now()-t<5000,(Date.now()-t)+' мс');silent=false;await c.close()}

  // удаление данных
  {const [c,g]=await open();await g.goto(U+'?p=over');await ready(g);await g.click('#toc [data-w0=doc]');await g.fill('#trMe','Иванов Иван');await g.click('#wipeBtn');
    await Promise.all([g.waitForEvent('load'),g.click('#wipeBtn')]);await ready(g);
    ok('«Удалить мои данные» стирает всё',await g.evaluate(()=>!/Иванов/.test(JSON.stringify(localStorage))&&!document.getElementById('trMe').value));await c.close()}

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
    for(const [k,n] of [['terms',9],['data',4]]){await g.click(`.foot [data-info=${k}]`);is(k+': мало пунктов',await g.locator('#lawBody h4').count()>=n);await g.click('#lawClose')}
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
    for(const k of ['g1','g2','g3']){await g.click(`#gTabs [data-g=${k}]`);const r=await g.evaluate(()=>[...document.querySelectorAll('#hProb [data-p]')].filter(e=>e.offsetParent).map(e=>[e.dataset.p,e.getBoundingClientRect().bottom]));
      r.forEach(([p])=>seen.add(p));if(r.some(([,y])=>y>844))fail.push(k+': список не помещается на экран')}
    if(P.some(p=>!seen.has(p)))fail.push('не найти: '+P.filter(p=>!seen.has(p)));
    await g.fill('#find',lang==='kk'?'жұмыстан шығарды':'меня уволили');if(!await g.isVisible('[data-p=fire]')||await g.isVisible('#gTabs'))fail.push('поиск не показал раздел из другой группы');
    await g.click('[data-p=fire]');await g.waitForFunction(()=>navView().startsWith('p:fire'));await g.evaluate(()=>{document.getElementById('find').value='';findRun();leave(2)});await g.waitForFunction(()=>navView()==='h2');
    if(!await g.isVisible('[data-p=fire]'))fail.push('после раздела открыта не та группа');
    const tints=await g.evaluate(()=>[...document.querySelectorAll('#gTabs button')].map(e=>getComputedStyle(e).getPropertyValue('--tint').trim()));if(new Set(tints).size!==3)fail.push('кнопки групп одного цвета: '+tints);
    ok(`главная на телефоне, ${lang==='kk'?'казахский':'русский'}`,!fail.length&&!g.bad.length,[...fail,...g.bad].join('\n   '));await c.close()}));

  // анкета на телефоне: текст ошибки виден сразу под полем, его не закрывает нижняя полоса
  await Promise.all(['ru','kk'].map(async lang=>{const [c,g]=await open({viewport:{width:390,height:664},reducedMotion:'reduce'}),fail=[];await g.goto(`${U}?lang=${lang}&p=pay`);await ready(g);await g.waitForFunction(l=>LANG===l,lang);
    await g.click('label:has(input[name=status][value=fired])');
    for(const [step,what,at,fill] of [[1,'дата увольнения','fdD'],[2,'зарплата','per'],[2,'месяцы','mGrid',{per:'300 000'}],[3,'работодатель','emp'],[3,'БИН','bin',{emp:'ТОО',bin:'12'}],[5,'ФИО','me'],[5,'ИИН','iin',{me:'Иванов И. И.',iin:'12'}]]){
      await g.evaluate(([n,f])=>{s=n;show();Object.entries(f||{}).forEach(([k,v])=>document.getElementById(k).value=v)},[step,fill]);await g.click('#next');
      const seen=await g.waitForFunction(i=>{const m=[...document.querySelectorAll('#f .msg')].find(e=>e.textContent&&e.offsetParent);if(!m)return false;const r=m.getBoundingClientRect(),f=document.getElementById(i).getBoundingClientRect();
        return r.top-f.bottom<60&&[r.top+2,r.bottom-2].every(y=>m.contains(document.elementFromPoint(r.left+4,y)))},at,{timeout:3000}).catch(()=>null);if(!seen)fail.push('не видно ошибку: '+what)}
    ok(`ошибки анкеты на телефоне, ${lang==='kk'?'казахский':'русский'}`,!fail.length&&!g.bad.length,[...fail,...g.bad].join('\n   '));await c.close()}));

  // темы: светлая остаётся светлой, даже если браузер телефона сам затемняет сайты; в тёмной нет ярких пятен и слишком резкого текста
  {const [c,g]=await open({viewport:{width:390,height:664},colorScheme:'dark',reducedMotion:'reduce'}),fail=[];await (await c.newCDPSession(g)).send('Emulation.setAutoDarkModeOverride',{enabled:true});
    const eye=await c.newPage(),light=async()=>{const png=(await g.screenshot()).toString('base64');return eye.evaluate(async d=>{const i=new Image;i.src='data:image/png;base64,'+d;await i.decode();const k=document.createElement('canvas');k.width=k.height=1;const x=k.getContext('2d');x.drawImage(i,0,0,1,1);const p=x.getImageData(0,0,1,1).data;return (p[0]+p[1]+p[2])/3},png)};
    const vars=()=>g.evaluate(()=>{const s=getComputedStyle(document.documentElement);return ['color-scheme','--ink','--tone','--tilemix','--sheet'].map(k=>s.getPropertyValue(k)).join()});
    await g.goto(`${U}?lang=ru`);await ready(g);
    for(const [v,good] of [['light',n=>n>180],['warm',n=>n>170&&n<232],['dark',n=>n<80],['auto',n=>n<80],['light',n=>n>180]]){await theme(g,v);const n=await light();if(!good(n))fail.push(`${v}: яркость ${Math.round(n)}`);
      const mix=await vars();if(/light|warm/.test(v)){await g.emulateMedia({colorScheme:'light'});const day=await vars();await g.emulateMedia({colorScheme:'dark'});if(mix!==day)fail.push(`${v}: в неё попали цвета тёмной`)}}
    await g.reload();await ready(g);if(await light()<180)fail.push('светлая не сохранилась');await theme(g,'dark');
    for(const p of ['pay','fire','injury']){await g.goto(`${U}?lang=ru&p=${p}`);await ready(g);await g.evaluate(p=>p==='pay'?payDemo():trDemo(),p);
      for(const w of ['calc','doc','case','more']){await g.evaluate(w=>setPane(w),w);await g.waitForTimeout(60);fail.push(...await g.evaluate(at=>{
        const lum=s=>{const v=s.match(/[\d.]+/g).map(Number);if(v.length>3&&v[3]<.5)return null;const k=/^color/.test(s)?1:255,[a,b,d]=v.map(x=>x/k).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*a+.7152*b+.0722*d};
        const out=[];document.querySelectorAll('body *').forEach(e=>{const r=e.getBoundingClientRect();if(!r.width||!e.checkVisibility())return;const s=getComputedStyle(e),l=lum(s.backgroundColor);if(l>.25&&r.width*r.height>1500)out.push(at+': яркое пятно '+(e.id||e.className||e.tagName))});return [...new Set(out)]},p+' '+w))}}
    ok('темы на телефоне: светлая и тёплая не темнеют, тёмная не слепит',!fail.length&&!g.bad.length,[...fail,...g.bad].join('\n   '));await c.close()}

  await b.close();srv.close();srv.closeAllConnections();console.log(bad?`\nНе прошло: ${bad}`:'\nВсё в порядке');process.exit(bad?1:0)
})().catch(e=>{console.error('✗',e.message);process.exit(1)});
