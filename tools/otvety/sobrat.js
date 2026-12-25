// Страницы для поиска: собирает otvety/ (русский), zhauaptar/ (казахский) и sitemap.xml. Нужен playwright.
//   node tools/otvety/sobrat.js           собрать заново
//   node tools/otvety/sobrat.js --check   только проверить, что они не отстали от приложения
// Вид, права, ссылки на законы, суммы, условия и даты берутся из самого index.html, поэтому страницы не расходятся с ним.
// Поменяли в index.html стили, законы, общие вопросы или DATES: запустите сборку и положите изменения в тот же коммит.
const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'../..'),HERE=f=>path.join(__dirname,f);
const SITE='https://nikita50752-rgb.github.io/zashchitnik/'; // адрес сайта; сменится домен — поправить здесь и в index.html
const DAY='2027-01-15'; // на этот день посчитаны примеры, он назван в текстах
const DIR=['otvety','zhauaptar'],LANG=['ru','kk'],HASH=[['','#shagi','#zakon','#voprosy'],['','#qadamdar','#zan','#suraqtar']];
const TEXTS=['teksty-dengi.js','teksty-dogovor.js','teksty-zdorove.js','teksty-temy.js'];
const W={ // общие слова страниц
 toc:[['Ответ','Жауап'],['Что делать','Не істеу керек'],['По закону','Заң бойынша'],['Вопросы','Сұрақтар']],
 short:['Коротко','Қысқаша'],time:['Сколько есть времени','Қанша уақыт бар'],ex:['Пример','Мысал'],steps:['Что делать по шагам','Не істеу керек: қадамдар'],
 law:['Что говорит закон','Заң не дейді'],faq:['Частые вопросы','Жиі қойылатын сұрақтар'],see:['Похожие вопросы','Ұқсас сұрақтар'],all:['Все ответы','Барлық жауаптар'],
 free:['Бесплатно, без регистрации','Тегін, тіркеусіз'],other:['Қазақша','Русский'],brand:['Защитник','Қорғаушы'],
 h1:['Ответы на вопросы о работе','Жұмыс туралы сұрақтарға жауаптар'],
 sub:['Выберите вопрос. Ответим коротко, по законам Казахстана, и покажем, что делать по шагам.','Сұрақты таңдаңыз. Қазақстан заңдары бойынша қысқа жауап беріп, не істеу керегін қадамдап көрсетеміз.'],
 title:['Ответы на вопросы о работе в Казахстане','Қазақстандағы жұмыс туралы сұрақтарға жауаптар'],
 desc:['Не платят зарплату, уволили, не дают отпуск, штрафуют, не оплатили больничный: короткие ответы по Трудовому кодексу Казахстана и шаги, что делать.','Жалақы бермейді, жұмыстан шығарды, демалыс бермейді, айыппұл салады: Қазақстанның Еңбек кодексі бойынша қысқа жауаптар және не істеу керегі.'],
 app:['Посчитать сумму и составить документ','Соманы есептеу және құжат жасау'],appS:['В приложении «Защитник», бесплатно','«Қорғаушы» қосымшасында, тегін'],
 wipe:['Откройте главную страницу «Защитника» и нажмите внизу «Удалить мои данные». Сделайте это на чужом или общем телефоне. Восстановить удалённое нельзя.','«Қорғаушының» басты бетін ашып, төменде «Деректерімді жою» түймесін басыңыз. Мұны бөтен немесе ортақ телефонда жасаңыз. Жойылғанды қайтару мүмкін емес.']};

// статьи, которых ещё нет в kz/laws.js; появится там — возьмётся оттуда
const LAW_PLUS={tk:{97:["Отпуск без сохранения заработной платы", "Отпуск «без содержания» дают по заявлению работника и по соглашению с работодателем. Заставить взять его нельзя. До 5 календарных дней обязаны дать на свадьбу, рождение ребёнка, при смерти супруга или близких и в случаях из договора.", "Жалақы сақталмайтын демалыс", "Жалақысы сақталмайтын демалыс жұмыскердің өтінішімен және жұмыс берушімен келісім бойынша беріледі. Оны алуға мәжбүрлеуге болмайды. Үйлену, бала туу, жұбайының немесе жақындарының қайтыс болуы кезінде және шартта көрсетілген жағдайларда күнтізбелік 5 күнге дейін беруге міндетті.", ["z97", "z97"]]}};

const TYPE={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const attr=t=>t.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');

// работает внутри приложения: собирает содержание всех страниц на одном языке
function inApp({i,DIR,HASH,W,LAW_PLUS}){
  for(const c in LAW_PLUS)for(const n in LAW_PLUS[c])LAWDB[c].a[n]=LAWDB[c].a[n]||LAW_PLUS[c][n];
  const kk=i===1,D={},$=x=>document.getElementById(x),sp=t=>t.replace(/(\d) (?=\d{3}(?!\d))/g,'$1\u00a0').replace(/(\d) (₸|%|МРП|АЕК)/g,'$1\u00a0$2').replace(/(ст\.|п\.) (?=\d)/g,'$1\u00a0'),bad=[];
  const by=k=>OTVETY.find(p=>p.k===k)||bad.push('нет страницы '+k)&&OTVETY[0];
  // «от 28 ноября» оставляем с обычным пробелом: по нему lawLink узнаёт постановление
  const nbs=t=>kk?t:nb(t).replace(/(^| )от\u00a0(?=\d)/g,'$1от ');
  const SITES=/(eotinish\.kz|office\.sud\.kz|enbek\.kz|kgd\.gov\.kz)/g;
  const rich=t=>{const s=esc(sp(nbs(t))),links=[];
    const x=s.replace(/\{(\w+)\|([^}]+)\}/g,(m,k,w)=>{links.push(`<a href="../${by(k).slug[i]}/">${w.replace(SITES,'$1')}</a>`);return '\u0001'+(links.length-1)+'\u0002'})
      .replace(SITES,'<a href="https://$1" target="_blank" rel="noopener noreferrer">$1</a>');
    return x.replace(/\u0001(\d+)\u0002/g,(m,n)=>links[n])};
  const law=t=>` <span class="law">${esc(nbs(t))}</span>`;
  const card=(w,h,b,id)=>`<section class="card" data-w="${w}"${id?` id="${id}"`:''}><h2>${esc(h)}</h2>${b}</section>`;
  const Q=[TFAQ,{k:KOMFAQ,a:ALLFAQ,f:FAQ}].flatMap(o=>Object.values(o)).flat();
  const faq=q=>{if(Array.isArray(q))return [q[0][i],'<p class="hint" style="margin:6px 0 10px">'+rich(q[1][i])+'</p>'];
    const f=Q.find(x=>x[0]===q);if(!f){bad.push('нет такого вопроса в приложении: '+q);return ['','']}
    if(/(^|\s)выше|в шаге|вкладк|дневник/i.test(f[1]))bad.push('вопрос ссылается на экран приложения: '+q);
    return [L(f[0]),faqP(f[1],' class="hint" style="margin:6px 0 10px"').replace(/&lt;b&gt;|&lt;\/b&gt;/g,'')]};
  const link=k=>`<a class="go1" href="../${by(k).slug[i]}/"><span><b>${esc(by(k).h[i])}</b></span></a>`;
  OTVETY.forEach(p=>{const E=EX[p.k],used=new Set;
    let H=card('calc',W.short[i],p.a.map(a=>'<p>'+rich((typeof a==='function'?a(AX):a)[i])+'</p>').join('')+(p.dl?`<div class="dl"><b>${esc((p.dlh||W.time)[i])}</b><p>${rich(p.dl[i])}</p></div>`:''));
    if(p.list)H+=card('calc',p.list.h[i],'<ul class="trl">'+p.list.i.map(x=>'<li>'+rich(x[i])+'</li>').join('')+'</ul>'+(p.list.n?'<p class="hint">'+rich(p.list.n[i])+'</p>':''));
    if(E)H+=card('calc',W.ex[i],'<p>'+rich(E.t[i])+'</p><div class="sum"><div class="big">'+esc(Array.isArray(E.big)?E.big[i]:E.big)+'</div><div class="hint">'+rich(E.l[i])+'</div></div>');
    H+=`<div class="row" data-w="calc"><a class="btn" href="${HASH[i][1]}">${esc(W.steps[i])}</a></div>`;
    H+=card('doc',W.steps[i],'<div id="trSteps">'+p.steps.map(([h,t],n)=>`<div class="st"><h3>${n+1}. ${esc(kk?h[i]:nb(h[i]))}</h3><div class="stb">${rich(t[i])}</div></div>`).join('')+'</div>',HASH[i][1].slice(1));
    const R=typeof p.law==='string'?TR[p.law].rights().map(([x,l])=>x+(l?LAWS(L(l)):'')):p.law.map(([t,l])=>rich(t[i])+law(l[i]));
    H+=card('case',W.law[i],'<ul class="trl">'+R.map(x=>'<li>'+x+'</li>').join('')+'</ul>',HASH[i][2].slice(1));
    H+=card('more',W.faq[i],'<div id="trFaq">'+p.faq.map(faq).map(([q,a])=>`<details><summary>${esc(q)}</summary>${a}</details>`).join('')+'</div>',HASH[i][3].slice(1));
    H+=`<section class="near" data-w="more"><h2>${esc(W.see[i])}</h2>${p.see.map(link).join('')}<a class="go1" href="../"><span><b>${esc(W.all[i])}</b></span></a></section>`;
    const box=document.createElement('div');box.innerHTML=H;lawLink(box);
    // без скриптов окошка нет, поэтому в готовой странице у статьи остаётся адрес; stranica.js его убирает
    box.querySelectorAll('a.lawa').forEach(a=>{a.removeAttribute('role');a.removeAttribute('tabindex');a.removeAttribute('aria-haspopup');a.href=lawItem(a.dataset.law.split(' ')[0]).u;a.target='_blank';a.rel='noopener noreferrer';a.setAttribute('aria-haspopup','dialog')});
    box.querySelectorAll('a.lawa').forEach(a=>a.dataset.law.split(' ').forEach(x=>used.add(x)));
    // номер статьи или постановления, который не стал ссылкой: такого закона нет в kz/laws.js
    const w=document.createTreeWalker(box,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode())if(!n.parentElement.closest('a')&&/(^|[^а-яё])ст\. ?\d|\d-ба[пб]|№ ?\d+-Н|№ ?\d+ от |қарашадағы № ?\d/i.test(n.nodeValue))bad.push(p.k+': закон не стал ссылкой: '+n.nodeValue.trim().slice(0,90));
    D[p.k]={html:box.innerHTML,law:Object.fromEntries([...used].sort().map(x=>{const a=lawItem(x);return [x,[a.t,a.d,a.u]]}))}});
  // общее: окошки, подвал
  const dlg=$('lawDlg'),info={};['terms','data','src','faq'].forEach(k=>{infoOpen(k);info[k]=$('lawBody').innerHTML.replace(/<button[^>]*data-info="laws".*?<\/button>/,'').replace('<div class="fql"></div>','');dlg.close()});
  ['data','faq'].forEach(k=>{const was=[...document.createRange().createContextualFragment(info[k]).querySelectorAll('p')].map(x=>x.textContent).find(x=>x.includes(L('Удалить мои данные')));
    if(!was)bad.push('нет строки про «Удалить мои данные»: '+k);else info[k]=info[k].replace(esc(was),()=>esc(W.wipe[i])).replace(was,()=>esc(W.wipe[i]))});
  info.faq=info.faq.replace(/(<div class="fql">)<a .*?<\/a>/,'$1'); // мы уже на странице ответов
  $('themeBtn').click();const theme=$('lawBody').innerHTML.replace(/ checked=""| autofocus=""/g,''),themeNote=$('lawNote').textContent,done=$('lawClose').textContent;dlg.close();
  lawOpen(['tk113']);const lawNote=$('lawNote').textContent,lawGo=document.querySelector('.lawgo').textContent,close=$('lawClose').textContent;dlg.close();
  const day=dayT(DATES.laws),names=['Деньги','Увольнение и договор','Здоровье и семья'].map(x=>L(x));
  return {D,bad:[...bad,...[...(window.MISS||[])].map(x=>'нет перевода: '+x)],T:{info,theme,themeNote,done,lawNote,lawGo,close,back:L('Назад')},
    W:{groups:names,ver:$('fVer').textContent,own:$('fOwn').textContent,theme:L('Тема'),small:L('Ваши права в Казахстане'),faq:L('Частые вопросы'),home:L('Все проблемы'),site:L('О сайте'),
      note:kk?`Заңдар ${day} күні салыстырылды. Бұл мәтінді заңгер тексерген жоқ: сот алдында құжаттарды заңгерге көрсетіңіз.`:`Законы сверены ${day}. Юрист этот текст не проверял: перед судом покажите документы юристу.`},
    LIST:OTVETY.map(p=>({k:p.k,g:p.g,app:[p.app,p.app2].find(k=>k&&(PTITLE[k]||typeof KPAR!=='undefined'&&KPAR[k]))||'',slug:p.slug,h:p.h,t:p.t,d:p.d,s:p.s,btn:p.btn}))};
}
// считает примеры самим приложением
function calcAll(){
  const $=x=>document.getElementById(x),set=(k,v,vm)=>{TRF.forEach(f=>{if($(f)&&$(f).tagName!=='SELECT')$(f).value=''});if(vm)document.querySelector(`input[name=trVm][value=${vm}]`).checked=true;KPAR[k]?openProblem(KPAR[k],k):openProblem(k);for(const x in v)$(x).value=v[x];return trCalcVals()};
  const M={ru:MG,kk:MONKK};
  window.AX={fmt,rate:($('rate').value||String(15.75)).replace('.',','),mrp:y=>MRPY[y],calc:set,env:trEnvLoss,addWork:(d,n)=>iso(addWork(pd(d),n)),
    day:(s,l)=>{const d=pd(s);return l==='kk'?d.getFullYear()+' жылғы '+d.getDate()+' '+M.kk[d.getMonth()]:d.getDate()+' '+M.ru[d.getMonth()]+' '+d.getFullYear()+' года'},
    pay:(sum,m)=>{openProblem('pay');$('per').value=sum;$('months').value=m.join(',');result();return {debt:CTX.debt,pen:CTX.pen,days:CTX.all.map(r=>Math.round((T0()-r.due)/864e5))}}};
  window.EX={};OTVETY.forEach(p=>{if(p.ex)EX[p.k]=p.ex(AX)});return JSON.parse(JSON.stringify(EX));
}
// стили приложения: те же правила, но заголовок страницы — h1, а часть кнопок стала ссылками
function css(parts){
  let s=parts.join('\n').replace(/\/\*[\s\S]*?\*\//g,'').replace(/url\(fonts\//g,'url(../fonts/');
  const swap=[[/button\.(tile|go1)\b/g,':is(button,a).$1'],[/\.head button/g,'.head :is(button,a.sec)'],[/\.brand h1/g,'.brand :is(h1,b)'],[/#toc button/g,'#toc :is(button,.s)'],[/\.dock button/g,'.dock :is(button,a)'],[/\.hero h2/g,'.hero :is(h1,h2)']];
  swap.forEach(([a,b])=>{if(!a.test(s))throw Error('в стилях index.html больше нет '+a);a.lastIndex=0;s=s.replace(a,b)});
  s+=`
  .head a,.dock a,#toc .s,a.tile,a.go1,.brand{text-decoration:none!important}
  .brand{color:inherit}.brand b{display:block;font-weight:var(--hw)}.head #langBtn{font-weight:500}
  a.cta{display:flex;align-items:center;justify-content:center;text-align:center;padding:13px 18px;border-radius:var(--r);background:var(--btn);color:var(--btn-ink);font-weight:600;line-height:1.3;transition:background-color .2s}
  a.cta:hover{background:var(--btn-h)}
  .card>p{margin:0 0 12px}.card>p:last-child{margin-bottom:0}.card h2+p.hint{margin-top:0}
  .dl p{margin:4px 0 0}.sum .hint{margin-top:4px}.st .stb{line-height:1.5}
  [data-pane]>.note{display:block}
  .near{margin-bottom:14px}.near h2{font-size:1.0625rem;letter-spacing:0;margin:8px 4px 8px}.near .go1{margin-bottom:8px}
  #trFlow:not([data-pane])~.dock{position:static}
  @media (max-width:699px){.hero p:last-child{margin-bottom:14px}}
  @media (max-width:979px){a.cta:active,a.go1:active{transform:scale(.985)}}`;
  return s.split('\n').map(x=>x.trim()).filter(Boolean).join('\n')+'\n';
}

const THEME0=`try{const t=localStorage.getItem('zashchitnik_theme');if(t==='light'||t==='warm'||t==='dark'){document.documentElement.dataset.theme=t;document.querySelector('meta[name=color-scheme]').content=t==='dark'?'dark':'only light'}}catch(e){}`;
// показать шаг страницы. Стоит сразу после оглавления, чтобы при открытии ничего не мигало
const PANE0=`window.krug=function(i){document.querySelectorAll('#toc .s').forEach(function(a,n){a.classList.toggle('on',n===i);if(n===i)a.setAttribute('aria-current','step');else a.removeAttribute('aria-current')});document.getElementById('trFlow').dataset.pane=['calc','doc','case','more'][i]};krug(Math.max(0,[].findIndex.call(document.querySelectorAll('#toc .s'),function(a){return a.hash===location.hash})))`;

function html({i,up,url,alt,title,desc,crumbs,body,law,inapp,W2}){
  const o=1-i,ver='?v=',J=x=>JSON.stringify(x).replace(/</g,'\\u003c');
  return `<!DOCTYPE html>
<html lang="${LANG[i]}"${inapp?' class="inapp"':''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'none'">
<!-- страница собрана: node tools/otvety/sobrat.js, руками не править -->
<script>${THEME0}</script>
<title>${attr(title)}</title>
<meta name="description" content="${attr(desc)}">
<link rel="canonical" href="${SITE+url}">
<link rel="alternate" hreflang="${LANG[i]}" href="${SITE+url}">
<link rel="alternate" hreflang="${LANG[o]}" href="${SITE+alt}">
<link rel="alternate" hreflang="x-default" href="${SITE+(i?alt:url)}">
<link rel="stylesheet" href="${up}otvety/stil.css">
<link rel="manifest" href="${up}manifest.webmanifest">
<link rel="icon" type="image/png" sizes="192x192" href="${up}icon-192.png">
<link rel="apple-touch-icon" href="${up}apple-touch-icon.png">
<meta property="og:type" content="article">
<meta property="og:locale" content="${i?'kk_KZ':'ru_KZ'}">
<meta property="og:title" content="${attr(title)}">
<meta property="og:description" content="${attr(desc)}">
<meta property="og:image" content="${SITE}thumb.png">
<meta property="og:url" content="${SITE+url}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#e5eae8" media="(prefers-color-scheme:light)">
<meta name="theme-color" content="#181b1c" media="(prefers-color-scheme:dark)">
<script type="application/ld+json">${J({'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:crumbs.map(([name,u],n)=>({'@type':'ListItem',position:n+1,name,item:SITE+u}))})}</script>
</head>
<body>
<div class="wrap">
<header class="head"><a class="brand" id="brand" data-app href="${up}?lang=${LANG[i]}"><b>${W.brand[i]}</b><small>${W2.small}</small></a><button type="button" id="themeBtn" aria-haspopup="dialog">${W2.theme}</button><a class="sec" id="langBtn" lang="${LANG[o]}" hreflang="${LANG[o]}" href="${up+alt}">${W.other[i]}</a></header>
${body}
<footer class="foot">
<nav class="flinks" aria-label="${attr(W2.site)}">
<button type="button" data-info="faq">${W2.faq}</button>
<a href="${up+DIR[i]}/">${W.all[i]}</a>
<a data-app href="${up}?lang=${LANG[i]}">${W2.home}</a>
</nav>
<div class="fsmall"><p>${W2.ver}</p><p>${W2.own}</p></div>
</footer>
</div>
<dialog id="lawDlg" aria-labelledby="lawBody"><div id="lawBody"></div><p id="lawNote"></p><button type="button" class="sec" id="lawClose"></button></dialog>
${law?`<script type="application/json" id="law">${J(law)}</script>\n`:''}<script src="${up}otvety/${LANG[i]}.js" defer></script>
</body>
</html>
`}

const page=(p,i,o)=>{const W2=o.W,up='../../',app=`${up}?${p.app?`p=${p.app}&amp;`:''}lang=${LANG[i]}`;
  const toc=W.toc.map((t,n)=>`<a class="s${n===3?' m':''}${n?'':' on'}" data-n="${n===3?'?':n+1}" href="${HASH[i][n]||'#'}"${n?'':' aria-current="step"'}>${t[i]}</a>`).join('');
  return html({i,up,W2,inapp:true,url:`${DIR[i]}/${p.slug[i]}/`,alt:`${DIR[1-i]}/${p.slug[1-i]}/`,title:p.t[i]+' | '+W.brand[i],desc:p.d[i],law:o.D[p.k].law,
    crumbs:[[W.brand[i],''],[W.all[i],DIR[i]+'/'],[p.h[i],`${DIR[i]}/${p.slug[i]}/`]],
    body:`<main id="app" data-grp="${p.g}">
<div class="apptop"><nav id="crumbs"><a href="../"><span>${W.all[i]}</span></a></nav><h1 id="appT">${attr(p.h[i])}</h1></div>
<div class="lay"><nav id="toc">${toc}<a class="all" href="../">${W.all[i]}</a></nav><div class="flow">
<article id="trFlow"><script>${PANE0}</script>${o.D[p.k].html}<p class="note">${W2.note}</p></article>
<div class="dock" id="dock"><div><small>${W.free[i]}</small></div><a class="cta" data-app href="${app}">${attr(p.btn[i])}</a></div>
</div></div>
</main>`})};
const list=(i,o)=>{const W2=o.W,up='../',G=['g1','g2','g3'];
  return html({i,up,W2,url:DIR[i]+'/',alt:DIR[1-i]+'/',title:W.title[i]+' | '+W.brand[i],desc:W.desc[i],crumbs:[[W.brand[i],''],[W.all[i],DIR[i]+'/']],
    body:`<main id="home"><div class="hstep" id="hProb" data-v="menu">
<div class="hero"><h1>${W.h1[i]}</h1><p>${W.sub[i]}</p></div>
<div class="cont"><a class="go1" data-app href="${up}?lang=${LANG[i]}"><span><b>${W.app[i]}</b><small>${W.appS[i]}</small></span></a></div>
<div class="gtabs" id="gTabs">${G.map((g,n)=>`<button type="button" class="${g}" data-g="${g}" aria-pressed="${!n}">${W2.groups[n]}</button>`).join('')}</div>
<div class="cols">
${G.map((g,n)=>`<section class="grp ${g}" id="${g}"><h2 class="tgrp">${W2.groups[n]}</h2><div class="tiles">
${o.LIST.filter(p=>p.g===g).map(p=>`<a class="tile" href="${p.slug[i]}/"><b>${attr(p.h[i])}</b><small>${attr(p.s[i])}</small></a>`).join('\n')}
</div></section>`).join('\n')}
</div>
<p class="after">${W2.note}</p>
</div></main>
<noscript><style>.gtabs{display:none!important}#hProb .grp{display:block!important;margin-bottom:12px}#hProb .tgrp{position:static!important;width:auto!important;height:auto!important;clip-path:none!important}</style></noscript>`})};

// всё содержимое: {путь: текст}
async function build(chromium){
  const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]).replace(/\/$/,'/index.html'));
    if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':TYPE[path.extname(f)]||'text/plain'});r.end(fs.readFileSync(f))});
  await new Promise(d=>srv.listen(0,d));const b=await chromium.launch(),out={},errs=[];
  try{const c=await b.newContext({viewport:{width:1280,height:900},reducedMotion:'reduce',serviceWorkers:'block',timezoneId:'Asia/Almaty'}),g=await c.newPage();
    g.on('pageerror',e=>errs.push(e.message));await g.clock.setFixedTime(new Date(DAY+'T12:00:00+05:00'));
    await g.goto(`http://localhost:${srv.address().port}/?lang=ru`);
    await g.waitForFunction(()=>typeof navOn!=='undefined'&&navOn&&typeof LAWDB!=='undefined'&&LAWDB&&document.querySelector('.lawa'));
    await g.evaluate(()=>pack('temy')); // тексты новых тем приложение загружает отдельно
    for(const f of TEXTS)await g.addScriptTag({content:fs.readFileSync(HERE(f),'utf8')});
    await g.evaluate(calcAll);
    const o=[await g.evaluate(inApp,{i:0,DIR,HASH,W,LAW_PLUS})];
    await g.evaluate(()=>pickLang('kk'));await g.waitForFunction(()=>LANG==='kk');o.push(await g.evaluate(inApp,{i:1,DIR,HASH,W,LAW_PLUS}));
    errs.push(...o.flatMap(x=>x.bad));if(errs.length)throw Error('Страницы для поиска не собраны:\n  '+[...new Set(errs)].join('\n  '));
    out['otvety/stil.css']=css(await g.evaluate(()=>[...document.querySelectorAll('head style:not(#boot)')].map(s=>s.textContent)));
    const code=fs.readFileSync(HERE('stranica.js'),'utf8'),bar={light:'#e5eae8',warm:'#e9dfcb',dark:'#181b1c'};
    o.forEach((x,i)=>{const T={root:'../',lang:LANG[i],other:LANG[1-i],hash:HASH[1-i],bar,...x.T};
      out[`otvety/${LANG[i]}.js`]=code.replace('/*ТЕКСТЫ*/{}',()=>JSON.stringify(T));
      out[DIR[i]+'/index.html']=list(i,x);x.LIST.forEach(p=>{out[`${DIR[i]}/${p.slug[i]}/index.html`]=page(p,i,x)})});
    // карта сайта для поисковиков
    const day=await g.evaluate(()=>DATES.site),pair=(a,b)=>[[a,b,a],[b,b,a]].map(([u])=>`<url><loc>${SITE+u}</loc><lastmod>${day}</lastmod><xhtml:link rel="alternate" hreflang="ru" href="${SITE+a}"/><xhtml:link rel="alternate" hreflang="kk" href="${SITE+b}"/></url>`).join('\n');
    out['sitemap.xml']=`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n<url><loc>${SITE}</loc><lastmod>${day}</lastmod></url>\n${pair(DIR[0]+'/',DIR[1]+'/')}\n${o[0].LIST.map(p=>pair(`${DIR[0]}/${p.slug[0]}/`,`${DIR[1]}/${p.slug[1]}/`)).join('\n')}\n</urlset>\n`;
  }finally{await b.close();srv.close()}
  return out}

// чем собранное отличается от того, что лежит в папках
function stale(out){const bad=[],on=[];const walk=d=>{if(fs.existsSync(path.join(ROOT,d)))fs.readdirSync(path.join(ROOT,d),{withFileTypes:true}).forEach(e=>e.isDirectory()?walk(d+'/'+e.name):on.push(d+'/'+e.name))};DIR.forEach(walk);
  for(const f in out){const p=path.join(ROOT,f);if(!fs.existsSync(p)||fs.readFileSync(p,'utf8')!==out[f])bad.push(f)}
  return bad.concat(on.filter(f=>!(f in out)).map(f=>f+' (лишний)'))}

module.exports={build,stale,DIR,HASH,LANG};
if(require.main===module)(async()=>{const out=await build(require('playwright').chromium),d=stale(out);
  if(process.argv.includes('--check')){console.log(d.length?'Отстали от приложения: '+d.length+'\n  '+d.slice(0,9).join('\n  ')+'\nЗапустите: node tools/otvety/sobrat.js':'Страницы для поиска свежие');process.exit(d.length?1:0)}
  DIR.forEach(x=>fs.rmSync(path.join(ROOT,x),{recursive:true,force:true}));
  for(const f in out){const p=path.join(ROOT,f);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,out[f])}
  console.log('Собрано файлов: '+Object.keys(out).length+', изменилось: '+d.length)})().catch(e=>{console.error(e.message);process.exit(1)});
