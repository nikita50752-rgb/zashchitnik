// «Доказательства»: фото и файлы дела лежат в памяти браузера (IndexedDB) на устройстве человека и никуда не отправляются.
// Здесь экран раздела, просмотр файла и сборка папки: опись, фото в PDF, архив. Пояснения к пунктам — в папке страны (dokaz.js).
(function(){
const MB=1<<20,MAXF=100*MB,DBN='zashchitnik';
let DOK={all:{}},META=[],dbP=null,mem=null,openE=null,openK='',built=null,busy='',target='',addErr='';
window.addDok=o=>{DOK=o};

/* ---------- хранилище: описание файла (meta) отдельно от содержимого (data), чтобы список открывался быстро ---------- */
function db(){return dbP||(dbP=new Promise((ok,no)=>{const r=indexedDB.open(DBN,1);
  r.onupgradeneeded=()=>{r.result.createObjectStore('meta',{keyPath:'id',autoIncrement:true});r.result.createObjectStore('data')};
  r.onsuccess=()=>{r.result.onversionchange=()=>{r.result.close();dbP=null};ok(r.result)};r.onerror=()=>no(r.error)}))}
const tx=(st,mode,fn)=>db().then(d=>new Promise((ok,no)=>{const t=d.transaction(st,mode);let q;t.oncomplete=()=>ok(q&&q.result);t.onabort=t.onerror=()=>no(t.error||new Error('idb'));q=fn(...st.map(s=>t.objectStore(s)))}));
// нет IndexedDB (режим инкогнито, чужое окно) — держим файлы в памяти страницы и говорим об этом
async function put(m,buf){if(mem){m.id=++mem.n;mem.set(m.id,buf);return m}
  await tx(['meta','data'],'readwrite',(a,b)=>{const q=a.add(m);q.onsuccess=()=>{m.id=q.result;b.put(buf,m.id)};return q});return m}
const data=id=>mem?Promise.resolve(mem.get(id)):tx(['data'],'readonly',b=>b.get(id));
const keep=m=>mem?Promise.resolve():tx(['meta'],'readwrite',a=>a.put(m));
async function drop(L0){if(!mem)await tx(['meta','data'],'readwrite',(a,b)=>{L0.forEach(m=>{a.delete(m.id);b.delete(m.id)})});else L0.forEach(m=>mem.delete(m.id));META=META.filter(m=>!L0.includes(m))}

/* ---------- дело, пункты и файлы ---------- */
const caseOf=()=>inPay()?{}:TR[tcK()]||{},pays=()=>!!caseOf().solo||tcK()==='injfam'&&!inPay();
// свой путь, но не выплата (налоговая, исполнение решения): [название, зачем собирать, что проверить]
const pap=()=>caseOf().pap;
// «Начните с…» нужно, пока ничего не собрано. Дальше общая подсказка
const papT=n=>{const P=pap(),go=/^Начните/.test(P[2]);return n?L(!go?P[2]:tabOf(key())==='ben'?'Проверьте, всё ли есть. Без нужной бумаги в выплате могут отказать.':'Собирать всё не обязательно, но чем больше, тем проще доказать свою правоту.'):L(P[1])+(go?' '+L(P[2]):'')};
const kase=()=>inPay()?CASE:TC(),key=()=>inPay()?'pay':tcK(),items=()=>inPay()?payL():tevL(tcK());
const info=id=>(DOK[key()]||{})[id]||(DOK[inPay()?'':tabOf(key())]||{})[id]||DOK.all[id]||{},filesOf=id=>META.filter(m=>m.c===key()&&m.e===id);
const box=()=>inPay()?$('res'):$('trFlow'),part=n=>box().querySelector(`[data-evb=${n}]`),own=id=>/^x/.test(id);
const demo=()=>(inPay()?$('emp'):$('trEmp')).value===DEMO_EMP;
function patch(o){built=null;if(!demo()){CASES[val('trouble')||'pay']=Date.now();casesSave()}inPay()?setCase(o):setTC(o)}
const mark=(k,id,on)=>({[k]:Object.assign({},kase()[k]||{},{[id]:on})});
const nFiles=n=>{const a=n%10,b=n%100;return a===1&&b!==11?L`${n} файл`:a>1&&a<5&&(b<12||b>14)?L`${n} файла`:L`${n} файлов`};
const size=n=>n<MB/10?Math.max(1,Math.round(n/1024))+' КБ':(n/MB).toFixed(1).replace('.',',')+' МБ';
window.evN=k=>META.filter(m=>m.c===k).length;
window.evDrop=k=>drop(META.filter(m=>m.c===k)).catch(()=>{});
// файл есть, а отметки нет (очистили пример, отметка из старой версии) — ставим её
function sync(){const c=kase(),id=items().map(e=>e[0]).filter(i=>!(c.ev||{})[i]&&filesOf(i).length);if(!id.length||demo())return;
  c.ev=Object.assign({},c.ev);id.forEach(i=>{c.ev[i]=true});try{inPay()?localStorage.setItem(CKEY,JSON.stringify(CASE)):localStorage.setItem(TCKEY,JSON.stringify(TCALL))}catch(e){}}

/* ---------- экран ---------- */
const count=()=>{const ev=kase().ev||{},I=items();return [I.filter(e=>ev[e[0]]).length,I.length]};
const bar=(n,N)=>`<i class="evbar" aria-hidden="true"><i style="width:${N?Math.round(n/N*100):0}%"></i></i>`;
const allFiles=()=>items().reduce((n,e)=>n+filesOf(e[0]).length,0);
function draw(){sync();const [n,N]=count(),f=allFiles(),g=part('go');if(!g)return;
  g.innerHTML=`<button type="button" class="go1"><span><b>${L(pap()?pap()[0]:caseOf().solo?'Документы для выплаты':'Доказательства')}</b><small>${n?L`Собрано ${n} из ${N}`+(f?' · '+nFiles(f):''):L(pays()?'Сфотографируйте документы, и сайт соберёт из них папку':'Сфотографируйте документы и переписку, и сайт соберёт папку для юриста и суда')}</small>${n?bar(n,N):''}</span></button>`;
  if(PANE!=='ev')return;
  part('head').innerHTML=`<h2>${n?L`Собрано ${n} из ${N}`:L(pays()?'Соберите документы':'Соберите доказательства')}</h2>${bar(n,N)}<div>${pap()?papT(n):n?L(caseOf().solo?'Проверьте, всё ли есть. Без нужной бумаги в выплате могут отказать.':'Собирать всё не обязательно, но чем больше, тем проще доказать свою правоту.'):pays()?L('Выплату назначают по документам. Сложите их сюда, и сайт сам соберёт папку.'):L('Работодатель может сказать: «Такого не было». Ответят ему документы, переписка и свидетели. Сложите их сюда, и сайт сам соберёт папку для юриста и суда.')}</div>`+
    `<p class="hint">${mem?L('Этот браузер не сохраняет файлы: они пропадут, когда вы закроете страницу. Соберите папку и скачайте её сразу.'):L('Файлы лежат только на этом устройстве. Сайт никуда их не отправляет.')}</p>`+
    (!mem&&IOS&&!APPED?`<p class="hint">${L('Safari стирает их, если не открывать сайт 7 дней. Скачайте папку или добавьте сайт на экран «Домой».')}</p>`:'');
  const I=items(),two=I.length>4,list=part('list'),fk=list.contains(document.activeElement)&&document.activeElement.dataset.x,typed=list.dataset.k===key()?[...list.querySelectorAll('input[id],textarea[id]')].map(e=>[e.id,e.value]):[];
  if(openK!==key()){openK=key();openE=null}
  if(openE===null){const x=I.find(e=>!(kase().ev||{})[e[0]]);openE=n||!x?'':x[0]}
  list.innerHTML=`<h2>${two?L('Сначала соберите это'):L('Что собрать')}</h2>`+I.map((e,i)=>(two&&i===3?`<h3>${L('Ещё поможет')}</h3>`:'')+item(e)).join('')+
    `<details class="evi" data-e="+"${openE==='+'?' open':''}><summary><i class="evs plus"></i><span><b>${L('Добавить своё')}</b></span></summary><div class="evb"><label for="evxT">${L('Что это за доказательство')}</label><input id="evxT" maxlength="120" placeholder="${L('Например: акт сверки')}"><div class="msg" id="evxE" aria-live="polite"></div><div class="row"><button type="button" data-x="own">${L('Добавить')}</button></div></div></details>`;
  // начатую запись о свидетеле перерисовка не теряет
  list.dataset.k=key();typed.forEach(([i,v])=>{const e=$(i);if(e&&v)e.value=v});
  if(fk){const b=list.querySelector(`[data-e="${openE}"] [data-x="${fk}"]`);if(b)b.focus({preventScroll:true})}
  packDraw()}
function item(e){const [id,t]=e,c=kase(),x=info(id),F=filesOf(id),on=!!(c.ev||{})[id],q=!on&&!!(c.evq||{})[id],W=x.wit?c.wit||[]:[],late=F.filter(m=>told(m)&&!m.note);
  const st=W.length?L`Вписано свидетелей: ${W.length}`:F.length?nFiles(F.length)+(late.length?'. '+L(late.some(rec)?'Подпишите запись':'Подпишите фото'):''):on?(x.wit?L('Впишите имена'):L('Есть на бумаге')):q?L('Есть только у работодателя'):x.u?L(x.u):own(id)?L('Файлов пока нет'):'';
  return `<details class="evi${on?' has':q?' boss':''}" data-e="${id}"${openE===id?' open':''}><summary><i class="evs"></i><span><b>${esc(own(id)?t:L(t))}</b>${st?`<small>${st}</small>`:''}</span></summary><div class="evb">`+
    (on||q?x.u?`<p>${L(x.u)}</p>`:'':'')+(x.w?`<p>${L(x.w)}</p>`:'')+(x.wit?wits(W):files(id,x,F,on,q))+'</div></details>'}
const rec=m=>/^(audio|video)\//.test(m.t),snap=m=>m.im&&m.e==='photo',told=m=>rec(m)||snap(m),ext=m=>(/\.([a-z0-9]{1,5})$/i.exec(m.n)||['','файл'])[1].toUpperCase();
function files(id,x,F,on,q){const cam=!x.d&&matchMedia('(pointer:coarse)').matches,B=[];
  if(cam)B.push(`<button type="button" class="${F.length?'sec':''}" data-x="cam">${L('Сфотографировать')}</button>`);
  B.push(`<button type="button" class="${cam||F.length?'sec':''}" data-x="file">${F.length&&!cam?L('Добавить ещё'):L('Выбрать файлы')}</button>`);
  const tick=(k,on,t)=>`<label class="ev"><input type="checkbox" data-x="${k}"${on?' checked':''}><span>${t}</span></label>`;
  return (F.length?`<div class="evf">${F.map(m=>`<button type="button" data-x="f${m.id}" data-f="${m.id}" aria-label="${esc(L`Открыть файл ${m.n}`)}"${m.im?` style="background-image:url(${m.th})"`:''}>${m.im?'':`<b>${esc(ext(m))}</b>`}${told(m)&&!m.note?'<i>!</i>':''}</button>`).join('')}</div>`:'')+
    `<div class="row">${B.join('')}</div><div class="msg" aria-live="polite">${busy&&target===id?busy:target===id?addErr:''}</div>`+
    (F.length?'':tick('paper',on,L('Есть на бумаге, файл добавлю потом')))+(x.own&&!on?tick('ask',q,L('Есть только у работодателя')):'')+
    (q?`<div class="tip">${L('Впишем в иск просьбу, чтобы суд сам потребовал этот документ. Сначала попросите его письменно и приложите копию просьбы к иску. Не отдаст и суду? Тогда суд может решить, что документ говорит против работодателя (ГПК ст. 73).')}</div>`:'')+
    (inPay()&&x.own&&!on?`<button type="button" class="lnk evreq" data-x="req">${L('Готовая просьба выдать копии')}</button>`:'')+
    (own(id)?`<button type="button" class="lnk evreq" data-x="unown">${L('Убрать этот пункт')}</button>`:'')}
function wits(W){const f=(i,l,p,a='')=>`<label for="${i}">${l}</label><input id="${i}" placeholder="${p}" ${a}>`;
  return W.map((w,i)=>`<div class="evw"><span><b>${esc(w.n)}</b><small>${esc([w.a,w.t].filter(Boolean).join(', ')||L('Адрес или место работы не вписаны'))}</small>${w.w?`<small>${esc(w.w)}</small>`:''}</span><button type="button" class="lnk" data-x="wd${i}" data-wd="${i}">${L('Убрать')}</button></div>`).join('')+
    `<div class="evwf">${f('evwN',L('ФИО свидетеля'),L('Петров Пётр Петрович'),'maxlength="120" autocomplete="off"')}<div class="msg" id="evwE" aria-live="polite"></div>${f('evwA',L('Адрес или место работы'),L(notWork(key())?'г. Алматы, ул. Примерная, 5':'ТОО «Ромашка», кассир'),'maxlength="160" autocomplete="off"')}${f('evwT',L('Телефон'),'','inputmode="tel" maxlength="30" autocomplete="off"')}<label for="evwW">${L('Что он видел')}</label><textarea id="evwW" rows="2" maxlength="300" placeholder="${L(notWork(key())?'Например: был рядом, когда это случилось':'Например: работали в одной смене с марта по август')}"></textarea></div>`+
    `<div class="row"><button type="button" data-x="wit">${W.length?L('Добавить ещё одного'):L('Добавить свидетеля')}</button></div><p class="hint">${L(caseOf().solo?'Спросите согласие человека. Свидетели появятся в описи документов, а если в деле есть иск, то и в нём.':'Спросите согласие человека. Свидетели сами появятся в тексте иска.')}</p>`}

/* ---------- добавить файлы ---------- */
const picker=(o)=>{const i=Object.assign(document.createElement('input'),{type:'file',className:'evin',tabIndex:-1},o);i.setAttribute('aria-hidden','true');i.onchange=()=>{const F=[...i.files];i.value='';if(F.length)add(target,F)};document.body.append(i);return i};
const cam=picker({accept:'image/*'}),pick=picker({multiple:true,accept:'image/*,application/pdf,audio/*,video/*,.doc,.docx,.xls,.xlsx,.txt,.zip'});cam.setAttribute('capture','environment');
const img=blob=>new Promise((ok,no)=>{const i=new Image,u=URL.createObjectURL(blob);i.onload=()=>ok([i,()=>URL.revokeObjectURL(u)]);i.onerror=()=>{URL.revokeObjectURL(u);no(new Error('img'))};i.src=u});
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,w,h);return [c,x]};
async function thumb(blob){const [i,off]=await img(blob),S=220,k=S/Math.min(i.naturalWidth,i.naturalHeight),[c,x]=canvas(S,S);
  x.drawImage(i,(S-i.naturalWidth*k)/2,0,i.naturalWidth*k,i.naturalHeight*k);off();return c.toDataURL('image/jpeg',.72)}
async function add(id,F){const k=key(),sect=()=>key()===k;let n=0,big=0,full=0,none=0,dead=0,heic=0;addErr='';if(navigator.storage&&navigator.storage.persist&&!/Firefox/.test(navigator.userAgent))navigator.storage.persist().catch(()=>{});
  for(const f of F){busy=L`Сохраняю ${++n} из ${F.length}`;if(sect())draw();
    if(META.some(m=>m.c===k&&m.e===id&&m.n===f.name&&m.s===f.size&&m.m===f.lastModified))continue;
    if(f.size>MAXF){big++;continue}
    if(!f.size){none++;continue}
    try{const m={c:k,e:id,n:f.name||'файл',t:f.type||'',s:f.size,m:f.lastModified,d:iso(T0()),note:''};
      if(/^image\//.test(m.t)||/\.(jpe?g|png|webp|heic|heif|gif|bmp)$/i.test(m.n))try{m.th=await thumb(f);m.im=1}catch(e){
        // снимки HEIC открывает не каждый браузер: файл сохраняем, но в PDF он не попадёт. Другое фото, которое не открылось, испорчено
        if(/hei[cf]/i.test(m.t+m.n))heic++;else{dead++;continue}}
      META.push(await put(m,await f.arrayBuffer()))}catch(e){full++}}
  busy='';addErr=[none&&L('Файл пустой. Выберите или снимите его заново.'),dead&&L('Фото не открывается: файл испорчен. Снимите его заново.'),heic&&L('Фото HEIC этот браузер не показывает. Файл сохранён, но в PDF не попадёт. Лучше добавьте его ещё раз как JPG.'),big&&L('Файл больше 100 МБ не поместится. Обрежьте запись или храните её отдельно.'),full&&L('Не удалось сохранить: на устройстве не хватает места.')].filter(Boolean).join(' ');
  if(!sect())return;openE=id;
  if(filesOf(id).length)patch(Object.assign(mark('ev',id,true),mark('evq',id,false)));else draw()}

/* ---------- посмотреть файл ---------- */
async function view(m){const d=$('lawDlg'),b=$('lawBody'),el=(n,o)=>{const e=Object.assign(document.createElement(n),o);b.append(e);return e},t=items().find(e=>e[0]===m.e),buf=await data(m.id).catch(()=>null);
  if(!buf)return toast(L('Файл не открылся. Возможно, браузер его стёр.'));
  const blob=new Blob([buf],{type:m.t}),u=URL.createObjectURL(blob);b.textContent='';el('h3',{textContent:own(m.e)?t[1]:L(t[1])});
  if(m.im){const w=el('div',{className:'evshow',tabIndex:0}),i=Object.assign(new Image,{src:u,alt:m.n});i.onload=()=>w.classList.toggle('tall',i.naturalHeight>i.naturalWidth*2);w.append(i)}else if(rec(m))el(m.t.slice(0,5)==='video'?'video':'audio',{className:'evimg',src:u,controls:true,preload:'metadata'});
  el('p',{className:'hint',textContent:[m.n,size(m.s),L('добавлен')+' '+dstr(pd(m.d))].join(', ')});
  el('label',{htmlFor:'evNote',textContent:rec(m)?L('Когда, кто и где сделал запись'):snap(m)?L('Когда, кто и где снял'):L('Подпись для описи')});
  const n=el('textarea',{id:'evNote',rows:2,maxLength:300,value:m.note||'',placeholder:told(m)?L('Например: 12 марта, я, в кабинете директора'):L('Например: чат с мастером за август')});
  if(told(m))el('p',{className:'hint',textContent:L('Без этого суд не станет изучать записи и фото (ГПК ст. 99).')});
  n.oninput=()=>{m.note=n.value.trim();built=null;keep(m).catch(()=>{})};
  const r=el('div',{className:'row'}),s=document.createElement('button'),x=document.createElement('button');s.type=x.type='button';s.className=x.className='sec';s.textContent=L('Скачать');x.textContent=L('Удалить');r.append(s,x);
  s.onclick=()=>saveFile(m.n,blob);
  x.onclick=async()=>{if(!x.dataset.sure){x.dataset.sure='1';x.textContent=L('Точно удалить?');return}
    await drop([m]).catch(()=>{});d.close();filesOf(m.e).length?patch({}):patch(mark('ev',m.e,false))};
  d.addEventListener('close',()=>{URL.revokeObjectURL(u);b.textContent='';draw()},{once:true});
  $('lawNote').textContent='';$('lawClose').textContent=L('Готово');d.showModal();d.scrollTop=0;$('lawClose').focus({preventScroll:true})}

/* ---------- нажатия ---------- */
function act(e){const b=e.target.closest('[data-x]'),D=e.target.closest('[data-e]');if(!b||!D)return;const x=b.dataset.x,id=D.dataset.e,c=kase();
  if(x==='cam'||x==='file'){target=id;(x==='cam'?cam:pick).click()}
  else if(b.dataset.f)view(META.find(m=>m.id===+b.dataset.f));
  else if(x==='req')paneGo('doc',()=>{setDoc('req');$('tabs').classList.add('all')});
  else if(x==='own'){const t=$('evxT').value.trim();if(!t){$('evxE').textContent=L('Напишите, что это.');$('evxT').focus();return}
    $('evxT').value='';openE='x'+Date.now().toString(36);patch({evx:[...(c.evx||[]),[openE,t.charAt(0).toUpperCase()+t.slice(1)]]})}
  else if(x==='unown'){if(!b.dataset.sure&&filesOf(id).length){b.dataset.sure='1';b.textContent=L('Удалить вместе с файлами?');return}
    openE='';drop(filesOf(id)).catch(()=>{}).then(()=>patch(Object.assign(mark('ev',id,false),{evx:(kase().evx||[]).filter(e=>e[0]!==id)})))}
  else if(x==='wit'){const v=i=>$(i).value.trim().replace(/\s+/g,' ');if(!v('evwN')){$('evwE').textContent=L('Впишите имя свидетеля.');$('evwN').focus();return}
    const w={n:v('evwN'),a:v('evwA'),t:v('evwT'),w:v('evwW')};['evwN','evwA','evwT','evwW'].forEach(i=>{$(i).value=''});
    patch(Object.assign({wit:[...(c.wit||[]),w]},mark('ev',id,true)))}
  else if(b.dataset.wd){const wit=c.wit.filter((_,i)=>i!==+b.dataset.wd);patch(Object.assign({wit},mark('ev',id,!!wit.length)))}}
['res','trFlow'].forEach(i=>{const w=$(i);
  w.querySelector('[data-evb=go]').onclick=e=>{if(e.target.closest('button')){openE=null;paneGo('ev')}};
  const l=w.querySelector('[data-evb=list]');l.onclick=act;
  // ввод здесь не должен пересчитывать весь раздел
  ['input','change'].forEach(t=>l.addEventListener(t,e=>{e.stopPropagation();const x=e.target.dataset.x,D=e.target.closest('[data-e]');if(t!=='change'||!x||!D)return;const id=D.dataset.e;
    if(x==='paper')patch(Object.assign(mark('ev',id,e.target.checked),mark('evq',id,false)));else if(x==='ask')patch(mark('evq',id,e.target.checked))}));
  l.addEventListener('toggle',e=>{const D=e.target;if(!D.matches||!D.matches('.evi'))return;if(D.open){openE=D.dataset.e;l.querySelectorAll('.evi[open]').forEach(o=>{if(o!==D)o.open=false})}else if(openE===D.dataset.e)openE=''},true);
  w.querySelector('[data-evb=pack]').onclick=e=>{const b=e.target.closest('[data-x]');if(b)packAct(b.dataset.x)}});

/* ---------- тексты на русском: опись и просьбы для иска ---------- */
const low=t=>/^.[а-яёa-z ]/.test(t)?t.charAt(0).toLowerCase()+t.slice(1):t,dot=t=>/[.!?…]$/.test(t)?t:t+'.';
// n — название для документов, если подпись на экране туда не годится; s — документ, который просим у суда: без «своего учёта» и конвертов
const nameOf=e=>info(e[0]).n||e[1];window.evName=nameOf;
// что подтверждает документ, для иска (ГПК ст. 148): «трудовой договор (подтверждает факт работы)»
window.evWhy=e=>{const x=info(e[0]),t=nameOf(e).split(/[ ,:]/)[0].toLowerCase();return !x.p||x.wit?'':` (подтвержда${x.m||/(ы|и|ые|ния|ства|фото)$/.test(t)?'ют':'ет'}${/^(что|заключён ли) /.test(x.p)?',':''} ${x.p})`};
// период известен только в расчёте зарплаты: это выбранные месяцы
const period=t=>{const m=inPay()?$('months').value.split(',').filter(Boolean).sort():[];if(!m.length)return t;const [y,k]=m[m.length-1].split('-').map(Number);return t.replace('с ___ по ___',`с ${dstr(pd(m[0]+'-01'))} по ${dstr(new Date(y,k,0))}`)};
const need=()=>{const c=kase();return items().filter(e=>(c.evq||{})[e[0]]&&!(c.ev||{})[e[0]]&&info(e[0]).own)},needRu=e=>'– '+low(period(info(e[0]).s||nameOf(e)))+(info(e[0]).p?'; нужно, чтобы подтвердить: '+info(e[0]).p:'')+'.';
window.evNeed=need;
// просьбы к суду: вызвать свидетелей (ГПК ст. 80) и истребовать документы у работодателя (ГПК ст. 73)
window.evCourt=()=>{const c=kase(),W=c.wit||[],Q=need(),R=[],H=inPay()?items().filter(e=>(c.ev||{})[e[0]]&&!info(e[0]).wit):[];
  if(H.length)R.push('Доказательства: '+H.map(e=>low(nameOf(e))+evWhy(e)).join('; ')+'.\n');
  if(W.length)R.push('Прошу вызвать свидетелей (статья 80 Гражданского процессуального кодекса РК):\n'+W.map((w,i)=>`${i+1}) ${w.n}, адрес или место работы: ${w.a||'_'.repeat(20)}${w.t?', тел. '+w.t:''}; подтвердит: ${dot(low(w.w||'_'.repeat(20)))}`).join('\n')+(Q.length?'\n':''));
  if(Q.length)R.push('Прошу истребовать у ответчика документы (статья 73 Гражданского процессуального кодекса РК). Эти документы находятся у ответчика, мне на руки не выданы:\n'+Q.map(needRu).join('\n'));
  return R.join('\n').trim()};
function have(){const ev=kase().ev||{};let n=0;return items().filter(e=>ev[e[0]]&&!info(e[0]).wit).map(e=>({n:++n,t:myDoc(low(nameOf(e))).replace(/^./,x=>x.toUpperCase()),p:info(e[0]).p,F:filesOf(e[0])}))}
function listText(H){const c=kase(),v=i=>$(i).value.trim(),me=v(inPay()?'me':'trMe'),emp=v(inPay()?'emp':'trEmp'),W=c.wit||[],Q=need(),R=[],X=caseOf();
  R.push(X.solo?'ОПИСЬ ДОКУМЕНТОВ':'ОПИСЬ ДОКАЗАТЕЛЬСТВ',inPay()?'невыплата заработной платы':TRU[tcK()],'',(X.solo?'Заявитель':X.me||'Работник')+': '+(me||'_'.repeat(24)),...(X.noEmp?[]:['Работодатель: '+(emp||'_'.repeat(24))]),'');
  H.forEach(h=>{const im=h.F.filter(m=>m.im).length,o=h.F.length-im;R.push(`${h.n}. ${dot(h.t)}${h.p?' Подтверждает: '+h.p+'.':''} ${h.F.length?[im&&'фото и снимки экрана: '+im,o&&'другие файлы: '+o].filter(Boolean).join(', ').replace(/^./,x=>x.toUpperCase())+'.':'Документ на бумаге.'}`);
    h.F.filter(m=>m.note).forEach(m=>R.push(`– ${rec(m)?'запись «'+m.n+'» сделана: ':snap(m)?'фото «'+m.n+'» сделано: ':'«'+m.n+'»: '}${dot(m.note)}`))});
  if(W.length)R.push('','Свидетели:',...W.map((w,i)=>`${i+1}) ${w.n}${w.a?', '+w.a:''}${w.t?', тел. '+w.t:''}${w.w?'. Подтвердит: '+dot(low(w.w)):'.'}`));
  if(Q.length)R.push('','Находится у работодателя, на руки не выдано:',...Q.map(needRu));
  R.push('',dstr(T0())+'                    ____________ / '+(me||'_'.repeat(16)));return R.join('\n')}

/* ---------- фото в PDF: страница A4 рисуется на холсте и вставляется в файл картинкой, поэтому шрифты в PDF не нужны ---------- */
const PW=1654,PH=2339,PM=110,FONT='Nunito,system-ui,sans-serif';
const jpeg=c=>new Promise((ok,no)=>c.toBlob(b=>b?b.arrayBuffer().then(x=>ok(new Uint8Array(x)),no):no(new Error('canvas')),'image/jpeg',.82));
function wrap(x,t,w){const R=[];let l='';t.split(/\s+/).forEach(a=>{const s=l?l+' '+a:a;if(l&&x.measureText(s).width>w){R.push(l);l=a}else l=s});if(l)R.push(l);return R}
function clip(x,t,w){if(x.measureText(t).width<=w)return t;while(t&&x.measureText(t+'…').width>w)t=t.slice(0,-1);return t+'…'}
async function photoPages(h,m,i,N){const [im,off]=await img(new Blob([await data(m.id)],{type:m.t})),w=im.naturalWidth,H=im.naturalHeight,out=[];
  // длинный снимок экрана режем на части с небольшим нахлёстом, чтобы текст читался
  const cut=H/w>2.6?w*1.45:H,step=cut*.96,parts=Math.max(1,Math.ceil((H-cut)/step)+1);
  for(let p=0;p<parts;p++){const [c,x]=canvas(PW,PH),y0=Math.min(p*step,H-cut);x.fillStyle='#222';x.font='600 36px '+FONT;const num=N>1||parts>1?`${i+1} из ${N}${parts>1?', часть '+(p+1):''}`:'',nw=num?x.measureText(num).width+40:0;
    x.fillText(clip(x,`Приложение ${h.n}. ${h.t}`,PW-2*PM-nw),PM,120);if(num){x.textAlign='right';x.fillText(num,PW-PM,120);x.textAlign='left'}
    x.font='400 32px '+FONT;const T=m.note?wrap(x,m.note,PW-2*PM).slice(0,4):[],bot=PH-PM-(T.length?T.length*44+20:0),k=Math.min((PW-2*PM)/w,(bot-170)/cut,3);
    x.drawImage(im,0,y0,w,cut,(PW-w*k)/2,170,w*k,cut*k);T.forEach((l,j)=>x.fillText(l,PM,bot+60+j*44));out.push(await jpeg(c));c.width=0}
  off();return out}
async function textPages(text){const out=[];let c,x,y=0;const page=()=>{[c,x]=canvas(PW,PH);x.fillStyle='#222';y=PM+60};page();
  for(const [i,t] of text.split('\n').entries()){if(!t.trim()){y+=26;continue}x.font=(i<1?'700 46px ':'400 36px ')+FONT;const sg=/____ \//.test(t)&&t.split(/\s{2,}/);if(sg)y+=70;
    for(const l of sg?[sg.join('          ')]:wrap(x,t,PW-2*PM)){if(y>PH-PM){out.push(await jpeg(c));page();x.font='400 36px '+FONT}x.textAlign=i<2?'center':'left';x.fillText(l,i<2?PW/2:PM,y);y+=i<1?64:52}y+=10}
  out.push(await jpeg(c));return out}
function pdf(P){const te=new TextEncoder(),out=[],at=[];let pos=0;const w=b=>{const u=typeof b==='string'?te.encode(b):b;out.push(u);pos+=u.length},obj=(n,b,s)=>{at[n]=pos;w(n+' 0 obj\n'+b);if(s){w('\nstream\n');w(s);w('\nendstream')}w('\nendobj\n')};
  w('%PDF-1.4\n');obj(1,'<</Type/Catalog/Pages 2 0 R>>');obj(2,`<</Type/Pages/Count ${P.length}/Kids[${P.map((_,i)=>3+i*3+' 0 R').join(' ')}]>>`);
  P.forEach((j,i)=>{const n=3+i*3,s='q 595 0 0 842 0 0 cm /I Do Q';obj(n,`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</XObject<</I ${n+2} 0 R>>>>/Contents ${n+1} 0 R>>`);obj(n+1,`<</Length ${s.length}>>`,s);
    obj(n+2,`<</Type/XObject/Subtype/Image/Width ${PW}/Height ${PH}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${j.length}>>`,j)});
  const x=pos,n=at.length;w(`xref\n0 ${n}\n0000000000 65535 f \n`+at.slice(1).map(a=>String(a).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<</Size ${n}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);return new Blob(out,{type:'application/pdf'})}

/* ---------- собрать папку ---------- */
const safe=t=>t.replace(/[\\/:*?"<>|\n\r]+/g,' ').replace(/\s+/g,' ').trim().slice(0,70).replace(/[ .]+$/,'');
const entry=async(name,b)=>{const u=new Uint8Array(await b.arrayBuffer());return [name,{b,n:u.length,crc:crc32(u)}]};
async function build(){const k=key(),H=have(),tot=H.reduce((n,h)=>n+h.F.length,0),Z=[],S=[],say=n=>{const p=part('pack').querySelector('[data-evp]');if(p&&key()===k)p.textContent=L`Готовлю файлы: ${n} из ${tot}`};let done=0,bad=0;
  if(document.fonts)await Promise.all(['700 46px Nunito','600 36px Nunito','400 36px Nunito'].map(f=>document.fonts.load(f,'Опись'))).catch(()=>{});
  const text=listText(H),all=await textPages(text);Z.push(await entry(caseOf().solo?'Опись документов.docx':'Опись доказательств.docx',await makeDocx(text)));
  for(const h of H){const name=h.n+'. '+safe(h.t),im=h.F.filter(m=>m.im),P=[];let part=0;
    for(const [i,m] of im.entries()){say(++done);try{P.push(...await photoPages(h,m,i,im.length));Z.push(await entry(`Оригиналы фото/${name}${im.length>1?' ('+(i+1)+')':''}.${ext(m).toLowerCase()}`,new Blob([await data(m.id)],{type:m.t})))}catch(e){bad++}}
    if(P.length){part++;all.push(...P);Z.push(await entry(name+'.pdf',pdf(P)))}
    for(const m of h.F.filter(m=>!m.im)){say(++done);try{const f=`${name}${part++?' ('+part+')':''}.${ext(m).toLowerCase()}`,b=new Blob([await data(m.id)],{type:m.t});Z.push(await entry(f,b));S.push(new File([b],f,{type:m.t}))}catch(e){bad++}}}
  const who=safe($(inPay()?'me':'trMe').value.trim().split(/\s+/)[0]||''),base=(caseOf().solo?'Документы':'Доказательства')+(who?' — '+who:''),one=pdf(all),zipB=zip(Z,'application/zip');
  return {k,n:tot,bad,zip:zipB,pdf:one,base,share:[new File([one],base+'.pdf',{type:'application/pdf'}),...S]}}
const canSend=()=>{try{return !!(navigator.share&&navigator.canShare&&navigator.canShare({files:built.share}))}catch(e){return false}};
function packDraw(msg){const p=part('pack'),H=have(),c=kase(),any=H.length||(c.wit||[]).length;if(built&&built.k!==key())built=null;const send=built&&canSend();
  p.innerHTML=`<h2>${L(caseOf().solo?'Папка с документами':'Папка для юриста и суда')}</h2>`+(!any?`<p class="hint">${L(pays()?'Добавьте хотя бы один документ, и здесь можно будет собрать папку: опись и все файлы по номерам.':'Добавьте хотя бы одно доказательство, и здесь можно будет собрать папку: опись и все файлы по номерам.')}</p>`:
   built?`<p><b class="ok">${L('Папка готова')}</b><br>${L`Внутри опись и ${nFiles(built.n)}, всего ${size(built.zip.size)}.`}${built.bad?' '+L`Не открылось файлов: ${built.bad}.`:''}</p><div class="row">${send?`<button type="button" data-x="send">${L('Отправить')}</button>`:''}<button type="button" class="${send?'sec':''}" data-x="zip">${L('Скачать папку')}</button><button type="button" class="sec" data-x="pdf">${L(built.share.length>1?'Опись и фото в PDF':'Одним файлом PDF')}</button></div>${built.share.length>1?`<p class="hint">${L('В этот PDF не войдут другие файлы. Приложите их отдельно, они лежат в папке:')} ${built.share.slice(1).map(f=>esc(f.name)).join('; ')}.</p>`:''}`:
   `<p>${L('Сайт пронумерует файлы, сложит фото в PDF и напишет опись: что это за документ и что он подтверждает.')}</p><div class="row"><button type="button" data-x="build">${L('Собрать папку')}</button></div>`)+
   `<div class="msg" data-evp aria-live="polite">${msg||''}</div>`+
   (built&&!caseOf().solo?`<p class="hint">${L('Отдайте суду всё сразу: что не показали в первой инстанции, потом могут не принять (ГПК ст. 73).')}</p>`:'')+
   (any?`<p class="hint">${L(caseOf().solo?'Оригиналы храните у себя: их могут попросить показать.':'Оригиналы храните у себя: суд может попросить их показать (ГПК ст. 100).')} <button type="button" class="lnk" data-x="sum">${L('Сводка для юриста')}</button></p>`:'')}
async function packAct(x){const say=t=>{part('pack').querySelector('[data-evp]').textContent=t};
  if(x==='build'){part('pack').querySelector('[data-x=build]').disabled=true;try{built=await build();packDraw();const b=part('pack').querySelector('.row button');if(b)b.focus({preventScroll:true})}catch(e){built=null;packDraw(L('Не получилось собрать папку. Освободите место на устройстве и попробуйте ещё раз.'))}}
  else if(x==='zip'){saveFile(built.base+'.zip',built.zip);say(L('Папка в загрузках. Нажмите на неё, чтобы открыть.'))}
  else if(x==='pdf'){saveFile(built.base+'.pdf',built.pdf);say(built.share.length>1?L('В PDF опись и фото. Другие файлы приложите отдельно, они лежат в папке.'):L('Файл в загрузках. Его можно распечатать.'))}
  else if(x==='send'){try{await navigator.share({files:built.share,title:built.base})}catch(e){if(!e||e.name!=='AbortError')say(L('Не получилось отправить. Скачайте папку и приложите её к письму.'))}}
  else if(x==='sum'){const a=$(inPay()?'sumCopy':'trSumCopy');openCard(a)}}

window.evDraw=draw;
const again=()=>{if(inPay()?CTX:!$('trFlow').classList.contains('hide'))inPay()?result(true):trRender()};
pack('dokaz').catch(()=>{}).then(()=>tx(['meta'],'readonly',a=>a.getAll())).then(r=>{META=r||[]},()=>{mem=new Map;mem.n=0}).then(again);
})();
