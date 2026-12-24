// Код страниц для поиска. Собирает sobrat.js: сюда вставляются тексты одного языка (T), готовый файл лежит в папке страниц.
// Работает и без него: все шаги страницы просто видны подряд.
(()=>{
const T=/*ТЕКСТЫ*/{};
const $=i=>document.getElementById(i),R=document.documentElement,ROOT=new URL(T.root,document.currentScript.src).href;
const keep=(k,v)=>{try{v===null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}},read=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
const VT=!!document.startViewTransition,RM=matchMedia('(prefers-reduced-motion:reduce)');
if(VT)R.classList.add('vt');

/* переход между экранами, как в приложении: что осталось, меняет место, новое въезжает, старое уходит */
let MV=null,named=[];
function names(on){named.forEach(e=>e.style.viewTransitionName=e.style.viewTransitionClass='');named=[];if(!on)return;
  const put=(k,e)=>{if(!e||!e.checkVisibility())return;const r=e.getBoundingClientRect();if(!r.width||r.bottom<=0||r.top>=innerHeight)return;e.style.viewTransitionName=k;if(e.matches('.card,.grp'))e.style.viewTransitionClass='card';named.push(e)};
  put('gt',$('gTabs'));document.querySelectorAll('.grp').forEach((e,i)=>put('g'+i,e));
  put('top',document.querySelector('.apptop'));put('toc',$('toc'));document.querySelectorAll('[data-pane]>*').forEach((e,i)=>put('c'+i,e));put('dock',$('dock'));put('head',document.querySelector('.head'));put('foot',document.querySelector('.foot'))}
function go(fn,how){if(!VT||RM.matches||document.hidden)return void fn();
  const on=how!=='plain';R.dataset.mv=how;names(on);
  const t=MV=document.startViewTransition(()=>{fn();names(on)});
  t.ready.catch(()=>{});t.finished.catch(()=>{}).then(()=>{if(MV===t){MV=null;names(false);delete R.dataset.mv}})}
// нажали во время движения: обрываем его и передаём нажатие тому, что под пальцем
let hit=false;
addEventListener('pointerdown',e=>{hit=!!MV&&e.target===R;if(hit)MV.skipTransition()},true);
addEventListener('click',e=>{if(!hit||e.target!==R)return;hit=false;const x=document.elementFromPoint(e.clientX,e.clientY),b=x&&x.closest('button,a,label,summary,input');if(b){b.focus({preventScroll:true});b.click()}},true);

/* шаги страницы: ответ, что делать, по закону, вопросы */
const S=[...document.querySelectorAll('#toc .s')],at={},now=()=>S.findIndex(a=>a.classList.contains('on')),byHash=()=>Math.max(0,S.findIndex(a=>a.hash===location.hash));
function show(i,y,then){const n=now();if(i===n)return;at[n]=scrollY;go(()=>{window.krug(i);scrollTo(0,y);if(then)then()},i<n?'back':'fwd')}
addEventListener('popstate',()=>{const i=byHash();show(i,at[i]||0)});
if(S.length){const size=()=>{const st=innerWidth<980,f=document.querySelector('.flow').getBoundingClientRect().top+scrollY;R.style.setProperty('--hh',(st?$('toc').offsetHeight:0)+'px');if(st)R.style.setProperty('--lt',Math.round(f)+'px')};
  size();addEventListener('resize',size);if(document.fonts)document.fonts.ready.then(size);
  // адрес с #шагом открывает шаг с самого верха, а не прокручивает к нему
  S.forEach(a=>{const e=a.hash&&$(a.hash.slice(1));if(e)e.removeAttribute('id')});
  if(byHash()&&(performance.getEntriesByType('navigation')[0]||{}).type==='navigate')scrollTo(0,0)}

/* окошко: закон, условия, тема */
const dlg=$('lawDlg'),body=$('lawBody'),LAW=JSON.parse(($('law')||{textContent:'{}'}).textContent);
const open=(html,note,close)=>{body.innerHTML=html;$('lawNote').textContent=note;$('lawClose').textContent=close;if(!dlg.open)dlg.showModal();dlg.scrollTop=0};
const add=(n,t,o)=>Object.assign(document.createElement(n),{textContent:t},o);
// из частых вопросов открыли условия или источники: кнопка возвращает к вопросам
let from='';const info=(k,f='')=>{open(T.info[k],'',f?T.back:T.close);from=f};
$('lawClose').onclick=()=>from?info(from):dlg.close();dlg.addEventListener('close',()=>{from=''});dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});

// статья сначала открывает окошко, на adilet.zan.kz ведёт только кнопка в нём; адрес в странице нужен, когда скриптов нет
if(dlg.showModal)document.querySelectorAll('a.lawa').forEach(a=>{['href','target','rel'].forEach(n=>a.removeAttribute(n));a.tabIndex=0;a.setAttribute('role','button')});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches('a.lawa:not([href])')){e.preventDefault();e.target.click()}});

const KEYT='zashchitnik_theme',BAR=T.bar;let cur=read(KEYT);if(!BAR[cur])cur='auto';
const bar=()=>document.querySelectorAll('meta[name=theme-color]').forEach((m,i)=>{m.content=BAR[cur]||BAR[i?'dark':'light']});bar();
// выбранная тема подписана в строке внизу телефона
const themeV=()=>{const b=document.createElement('div');b.innerHTML=T.theme;const s=b.querySelector(`[data-v=${cur}] span`);if(s)$('themeBtn').dataset.v=s.firstChild.textContent};themeV();
function pick(v){cur=v;keep(KEYT,v==='auto'?null:v);go(()=>{document.querySelector('meta[name=color-scheme]').content=v==='auto'?'light dark':v==='dark'?'dark':'only light';if(v==='auto')delete R.dataset.theme;else R.dataset.theme=v;bar();themeV()},'plain')}
$('themeBtn').onclick=()=>{open(T.theme,T.themeNote,T.done);body.querySelectorAll('input').forEach(e=>{e.checked=e.value===cur;if(e.checked)e.focus();e.onchange=()=>pick(e.value)})};

document.addEventListener('click',e=>{const q=s=>e.target.closest&&e.target.closest(s);let a;
  if((e.ctrlKey||e.metaKey||e.shiftKey)&&!q('a.lawa'))return;
  if((a=q('a.lawa'))&&dlg.showModal){e.preventDefault();open('',T.lawNote,T.close);
    a.dataset.law.split(' ').forEach(k=>{const [t,d,u]=LAW[k];body.append(add('h3',t),add('p',d),add('a',T.lawGo,{className:'lawgo',href:u,target:'_blank',rel:'noopener noreferrer'}))})}
  else if((a=q('[data-info]'))&&dlg.showModal)info(a.dataset.info,a.dataset.from);
  else if((a=q('a[href^="#"]'))){const i=S.findIndex(s=>s.hash===a.hash);if(i<0)return;e.preventDefault();
    if(i===now())return scrollTo({top:0,behavior:RM.matches?'auto':'smooth'});
    history.pushState(null,'',a.hash);const f=!a.matches('.s');show(i,0,()=>f&&S[i].focus({preventScroll:true}))}
  // язык страницы запоминается, и приложение откроется на нём же
  else if((a=q('#langBtn'))){keep('zashchitnik_lang',T.other);if(S.length)a.hash=T.hash[now()]}
  else if(q('[data-app]'))keep('zashchitnik_lang',T.lang);
  else if((a=q('#gTabs button')))go(()=>{R.dataset.gt=a.dataset.g;document.querySelectorAll('#gTabs button').forEach(b=>b.setAttribute('aria-pressed',b===a))},'soft')});

if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register(ROOT+'sw.js').catch(()=>{}));
})();
