// Проверка перед публикацией: node tests/check.js (нужен playwright). Открывает сайт как телефон и смотрит, что ничего не сломалось.
const http=require('http'),fs=require('fs'),path=require('path'),zlib=require('zlib');
const {chromium}=require('playwright');
const ROOT=path.resolve(__dirname,'..'),MAX_KB=170; // столько сжатых килобайт можно загрузить до первого нажатия (сама страница)
const TYPE={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.webmanifest':'application/manifest+json','.png':'image/png','.woff2':'font/woff2'};
const P=['pay','fire','final','nocon','over','vac','sick','fine','injury','mom','book','change','night','env','loss','idle','prob','term','jobless','danger','harm'];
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
  const ready=async g=>{await g.waitForFunction(()=>typeof navOn!=='undefined'&&navOn);await g.waitForFunction(()=>document.querySelector('.lawa'))};

  const kb=Math.round(zlib.gzipSync(fs.readFileSync(ROOT+'/index.html')).length/1024);
  ok(`index.html сжатый — ${kb} КБ, предел ${MAX_KB}`,kb<=MAX_KB,'вынесите большие тексты в отдельный файл');
  ok('нет ничего, что работает только через Claude',!['index.html','kz/kk.js','kz/laws.js','kz/temy.js','sw.js'].some(f=>/claude/i.test(fs.readFileSync(path.join(ROOT,f),'utf8'))),'решение владельца 22.12.2026: такие части из приложения убраны');

  // все разделы и случаи внутри них на двух языках: без ошибок, без прокрутки вбок, всё переведено
  await Promise.all(['ru','kk'].map(async lang=>{const [c,g]=await open();const fail=[];let cases=0;
    for(const p of P){await g.goto(`${U}?p=${p}&lang=${lang}`);await ready(g);await g.waitForFunction(l=>LANG===l,lang);
      const R=await g.evaluate(async p=>{await pack('temy');const out=[];
        for(const [k] of SUBS[p]||[[p]]){if(SUBS[p])openProblem(p,k);if(p==='pay')payDemo();else trDemo();let doc='',short=0;
          [...document.querySelectorAll(p==='pay'?'.tab:not(#trTabs .tab)':'#trTabs .tab:not(.hide)')].forEach(t=>{t.click();const d=document.getElementById(p==='pay'?'doc':'trDoc').textContent;doc+=d;if(d.length<200)short++});
          out.push({k,view:navView(),wide:document.documentElement.scrollWidth-innerWidth,short,junk:(doc.match(/.{0,30}(undefined|NaN|\[object).{0,20}/)||[''])[0],miss:[...MISS]});MISS.clear()}
        return out},p);
      for(const r of R){cases++;const n=r.k===p?p:p+'/'+r.k;if(!r.view.startsWith('p:'+p))fail.push(n+': открылся другой экран');if(r.wide>0)fail.push(n+': прокрутка вбок '+r.wide);
        if(r.short)fail.push(n+': документ пустой');if(r.junk)fail.push(n+': мусор в документе: '+r.junk);if(r.miss.length)fail.push(n+': нет перевода: '+r.miss.slice(0,3).join(' | '))}}
    ok(`${P.length} разделов, ${cases} случаев, ${lang==='kk'?'казахский':'русский'}`,!fail.length&&!g.bad.length,[...fail,...g.bad].slice(0,8).join('\n   '));await c.close()}));

  // без интернета после первого захода
  {const [c,g]=await open({serviceWorkers:'allow'});await g.goto(U);await ready(g);await g.evaluate(()=>navigator.serviceWorker.ready);
    await g.waitForFunction(async()=>(await (await caches.open((await caches.keys())[0])).keys()).length>=10);
    await c.setOffline(true);await g.goto(U+'?p=over');await ready(g);await g.click('#langBtn');await g.waitForFunction(()=>LANG==='kk');
    await g.evaluate(()=>trDemo());await g.goto(U+'?p=loss');await g.waitForFunction(()=>TR.loss&&trKind()==='loss');await g.evaluate(()=>trDemo());await g.click('#toc [data-w0=doc]');const [d]=await Promise.all([g.waitForEvent('download'),g.click('#dockB')]);
    const z=fs.readFileSync(await d.path());ok('без интернета: разделы, законы, казахский и Word',z.readUInt32LE(0)===0x04034b50&&z.includes('word/document.xml')&&!g.bad.length,g.bad.join(' | '));
    await c.setOffline(false);silent=true;const t=Date.now(),g2=await c.newPage();await g2.goto(U,{waitUntil:'domcontentloaded',timeout:15000}).catch(()=>{});
    ok('сеть молчит: открывается из копии',Date.now()-t<5000,(Date.now()-t)+' мс');silent=false;await c.close()}

  // удаление данных
  {const [c,g]=await open();await g.goto(U+'?p=over');await ready(g);await g.click('#toc [data-w0=doc]');await g.fill('#trMe','Иванов Иван');await g.click('#wipeBtn');
    await Promise.all([g.waitForEvent('load'),g.click('#wipeBtn')]);await ready(g);
    ok('«Удалить мои данные» стирает всё',await g.evaluate(()=>!/Иванов/.test(JSON.stringify(localStorage))&&!document.getElementById('trMe').value));await c.close()}

  await b.close();srv.close();srv.closeAllConnections();console.log(bad?`\nНе прошло: ${bad}`:'\nВсё в порядке');process.exit(bad?1:0)
})().catch(e=>{console.error('✗',e.message);process.exit(1)});
