// Официальные тексты для окошка закона. Запуск: node tools/zakony/sobrat.js <папка для скачанных документов>
// Список статей и пунктов правил берётся из kz/laws.js (у закона a — статьи, p — пункты и приложения: 24, a3; pr — какие по счёту правила в приказе; у кого есть r, там пересказ пунктов вместо текста). Чего нет в папке, скачивается с adilet.zan.kz на двух языках.
// Пишет kz/st/<закон>-<ru|kk>.js. Запускать заново, когда законы изменились: удалить старые документы из папки, запустить, потом node tests/check.js.
// Правки, которые вступают в силу позже, adilet показывает примечанием. Те, что нужны раньше, описаны в pravki.js: текст берётся из закона о поправках.
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const ROOT=path.resolve(__dirname,'../..'),DIR=process.argv[2]&&path.resolve(process.argv[2]),OUT=ROOT+'/kz/st';
if(!DIR){console.log('Укажите папку для скачанных документов');process.exit(1)}
let L;global.addLaws=o=>{L=o};eval(fs.readFileSync(ROOT+'/kz/laws.js','utf8'));
const WHEN={}; // день, когда скачан документ

function raw(doc,l){const f=path.join(DIR,doc+'.'+l+'.json');
  if(!fs.existsSync(f)||fs.statSync(f).size<500)for(let i=0;i<4;i++){try{execFileSync('curl',['-sS','-m','90',...(process.env.CA?['--cacert',process.env.CA]:[]),'-o',f,`https://adilet.zan.kz/api/documents/by-ngr/${doc}?language=${l==='kk'?'kaz':'rus'}`]);if(fs.statSync(f).size>500)break}catch(e){}}
  const d=fs.statSync(f).mtime;WHEN[doc]=new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10);
  let best='';(function w(x){if(typeof x==='string'){if(x.length>best.length)best=x}else if(x&&typeof x==='object')Object.values(x).forEach(w)})(JSON.parse(fs.readFileSync(f,'utf8')));return best}
const ENT={nbsp:' ',laquo:'«',raquo:'»',ndash:'–',mdash:'—',quot:'"',amp:'&',lt:'<',gt:'>',sect:'§',deg:'°',minus:'−',times:'×'};
const T={};
function text(doc,l){const k=doc+l;return T[k]||(T[k]=raw(doc,l).replace(/<br\s*\/?>/gi,'\n').replace(/<\/(p|div|h\d|tr|li|table)>/gi,'\n').replace(/<\/td>/gi,' | ').replace(/<[^>]+>/g,'')
  .replace(/&#(\d+);/g,(m,n)=>String.fromCharCode(n)).replace(/&(\w+);/g,(m,n)=>ENT[n]===undefined?m:ENT[n]).replace(/[ \t\u00a0]+/g,' ').replace(/\n\s*\n+/g,'\n'))}

// статья целиком, строками, без сносок о прошлых изменениях
const esc=s=>s.replace(/[-]/g,'\\-');
function art(doc,l,n){const t=text(doc,l),head=l==='ru'?`Статья\\s+${esc(n)}(?:\\.|\\s)`:`${esc(n)}[- ]бап(?:\\.|\\s)`,
    stop=l==='ru'?'Статья\\s+\\d+(?:-\\d+)?(?:\\.|\\s+[А-ЯЁ])|Глава\\s|ГЛАВА\\s|РАЗДЕЛ|Раздел\\s|§|Параграф|Подраздел|ПОДРАЗДЕЛ':'\\d+(?:-\\d+)?[- ]бап(?:\\.|\\s+[А-ЯӘҒҚҢӨҰҮҺІ])|\\d+(?:-\\d+)?-тарау|\\d+-ТАРАУ|\\d+-БӨЛІМ|\\d+-бөлім|§|Параграф';
  const m=new RegExp(`^\\s*${head}[\\s\\S]*?(?=^\\s*(?:${stop})|$(?![\\s\\S]))`,'m').exec(t);if(!m)return m;
  const a=lines(m[0]),h=a[0].replace(/^Статья\s+[\d-]+\.?\s*|^[\d-]+[- ]бап\.?\s*/,'');// примечание перед заголовком тоже относится к этой статье
  if(/^1\. /.test(a[2])&&!/^\d/.test(a[1])&&!NOTE.test(a[1]))a.splice(1,1); // название статьи в две строки
  const b=t.slice(Math.max(0,m.index-2000),m.index).split('\n').map(x=>x.trim()).filter(Boolean).slice(-2),pre=b.length>1&&NOTE.test(b[0])&&!NOTE.test(b[1])?b:[];
  return [...pre,.../:$/.test(h)||a.length<2?[h,...a.slice(1)]:a.slice(1)]} // у закона о бюджете заголовок и есть текст
// пункт правил: ищем после начала самих правил, а не в приказе, который их утвердил. В одном приказе бывает несколько правил: pr — какие по счёту нужны, их название встанет над текстом
const DVA={V2300032921:{ru:['Пособие по инвалидности','Пособие по случаю потери кормильца'],kk:['Мүгедектік бойынша жәрдемақы','Асыраушысынан айырылу бойынша жәрдемақы']}}; // короткие названия, если в приказе двое правил
const ODNI={'o257 50':'2','o257 51':'1','o257 53':'1'}; // этот пункт нужен только из одних правил
function point(doc,l,n,pr){const t=text(doc,l),H=[...t.matchAll(l==='ru'?/^\s*Глава 1[.\s]/mg:/^\s*1[- ]тарау/mg)].map(m=>m.index),out=[];
  for(const k of String(pr||1).split(' ')){const i=H[k-1]||0,s=t.slice(i,pr?H[k]:undefined);
    const m=new RegExp(`^\\s*${esc(n)}\\.\\s[\\s\\S]*?(?=^\\s*\\d+(?:-\\d+)?\\.\\s|^\\s*(?:Глава|ГЛАВА|Параграф|§|Приложение|\\d+-тарау|\\d+-параграф)|$(?![\\s\\S]))`,'m').exec(s);if(!m)return null;
    if(pr)out.push('~'+(DVA[doc]?DVA[doc][l][k-1]:lines(t.slice(Math.max(0,i-3000),i)).pop()));
    // примечание о новой редакции этого пункта стоит перед ним
    const b=s.slice(Math.max(0,m.index-2000),m.index).split('\n').map(x=>x.trim()).filter(Boolean).slice(-2);if(b.length>1&&NOTE.test(b[0])&&!NOTE.test(b[1]))out.push(...b);
    out.push(...lines(m[0]))}
  return out}
// приложение к правилам: его название и одна нужная строка (срок услуги в таблице или пункт). Ключ в kz/laws.js: a3, номер строки здесь
const PRIL={'o248 a5':3,'o169 a3':5,'o169 a7':5,'o169 a10':5,'o92 a5':3};
function annex(doc,l,n,k){const t=text(doc,l),h=new RegExp(l==='ru'?`^\\s*Приложение ${n}\\s*$`:`^\\s*(?:талаптарға\\s+)?${n}-қосымша\\s*\\|?\\s*$`,'m').exec(t);if(!h)return null;
  const A=lines(t.slice(h.index,h.index+40000)),b=A.slice(A.findIndex(x=>x.includes('|'))+1),at=(q,f)=>b.findIndex((x,i)=>i>=f&&new RegExp(`^${q}(?:\\.\\s|\\.?$)`).test(x)),i=at(k,0);if(i<0)return null;
  return ['~'+(l==='ru'?'Приложение '+n:n+'-қосымша')+'. '+b.slice(0,at(1,0)).join(' '),...b.slice(i,at(k+1,i)).map(x=>x.replace(/^\|\s*/,'')).filter(x=>x&&!/^\d+\.?$/.test(x))]}
const NOTE=/(?:Примечание (?:ИЗПИ|РЦПИ)|(?:ЗҚАИ|РҚАО)-ның ескертпесі)!?/;
function lines(s){return s.split('\n').map(x=>x.trim()).filter(x=>x&&!/^(Сноска|Ескерту)[.\s]/.test(x))}
// примечания о будущих изменениях остаются в тексте и помечены «~»; примечания о соседней статье не нужны
function notes(a,l,n,pt){const out=[];for(let i=0;i<a.length;i++){if(!NOTE.test(a[i])){out.push(a[i]);continue}
    const own=a[i].replace(NOTE,'').trim(),x=a[++i];if(x===undefined)break;
    const other=l==='ru'?/^(?:В )?[Сс]тать[юяи] (\d+(?:-\d+)?)|^Главу/.exec(x)||pt&&/^(?:Часть [а-я]+ пункта|Пункт|Заголовок|Приложение) (\d+(?:-\d+)?)|^Правил/.exec(x):/^(\d+(?:-\d+)?)-бап/.exec(x)||pt&&/^(\d+(?:-\d+)?)-(?:тармақ|қосымша)|^Қағида|^\d+-тарау/.exec(x);
    if(other&&other[1]!==n||/^\d+(?:-\d+)?-баппен толықтыру/.test(x))continue;out.push('~'+(own?own+' ':'')+x)}
  return out}
// кусок закона о поправках: от слов a до слов b
function take(doc,l,a,b){const t=text(doc,l),m=a.exec?a.exec(t):{0:a,index:t.indexOf(a)};if(!m||m.index<0)throw Error(`${doc} ${l}: нет слов «${a}»`);
  const f=m.index+m[0].length,e=b.exec?b.exec(t.slice(f)):{index:t.indexOf(b,f)-f},j=e?f+e.index:-1;if(j<f)throw Error(`${doc} ${l}: нет конца «${b}»`);return lines(t.slice(m.index,j).replace(/^\s*"/,''))}
const PR=require('./pravki.js'),done=[];
function patch(z,n,l,a){PR.filter(p=>p.z===z&&p.n===n&&p[l]).forEach(p=>{const no=w=>console.log(`правка не подошла, проверьте: ${z} ${n} ${l} ${w}`);
    p[l].forEach(o=>{const put=o.put?Array.isArray(o.put)?take(o.put[0],l,o.put[1],o.put[2]):[o.put]:[];
      if(o.all){a=take(o.all[0],l,o.all[1],o.all[2]).slice(z==='fin'?1:0);done.push(z+n+l);return}
      if(o.top){a.unshift(o.top);return}
      if(o.end){a.push(...put);done.push(z+n+l);return}
      // замена слов: строка та, что названа в on, или единственная, где эти слова есть
      if(o.rep&&!o.at){o.rep.forEach(([f,t])=>{const I=a.map((x,i)=>i).filter(i=>(!o.on||o.on.test(a[i]))&&(f.test?f.test(a[i]):a[i].includes(f)));if(I.length!==1)return no(`«${f}»: ${I.length}`);a[I[0]]=a[I[0]].replace(f,t);done.push(z+n+l)});return}
      const i=a.findIndex(x=>(o.at||o.on).test(x));if(i<0)return no(o.at||o.on);
      if(o.on)a.splice(i+(o.after||0),o.del||0,...put);
      else{const s=NOTE.test(a[i-1]||'')?i-1:i;if(o.rep)a[i+1]=o.rep.reduce((x,[f,t])=>{if(!x.includes(f))no(`«${f}»`);return x.replace(f,t)},a[i+1]);a.splice(s,i+1+(o.del||0)-s,...put)}
      done.push(z+n+l)});
    // примечания, которые правка исполнила
    if(p.clean)for(let i=a.length-1;i>0;i--)if(p.clean.test(a[i])&&NOTE.test(a[i-1]))a.splice(--i,2)});return a}

fs.rmSync(OUT,{recursive:true,force:true});fs.mkdirSync(OUT,{recursive:true});
let files=0,size=0;const lost=[],left=[];
for(const z in L.db)for(const l of ['ru','kk']){const c=L.db[z],A={};let day='';
  const add=(doc,n,a)=>{if(!a){lost.push(`${z} ${n} ${l}`);return}a=notes(patch(z,n,l,a),l,n,!(c.a||{})[n]).join('\n').trim();if(!a){lost.push(`${z} ${n} ${l}: пусто`);return}A[n]=a;if(WHEN[doc]>day)day=WHEN[doc];
    a.split('\n').forEach(x=>{if(/^~.*01\.01\.2027/.test(x))left.push(`${z} ${n} ${l}: ${x.slice(1,110)}`)})};
  for(const n in c.a)add(c.a[n][5]||c.doc,n,art(c.a[n][5]||c.doc,l,n));
  if(c.p&&!c.r)c.p.split(' ').forEach(n=>{const o=PR.find(p=>p.z===z&&p.n===n&&p[l]&&p[l][0].all);add(c.doc,n,o?[]:n[0]==='a'?annex(c.doc,l,n.slice(1),PRIL[z+' '+n]):point(c.doc,l,n,ODNI[z+' '+n]||c.pr))});
  if(!Object.keys(A).length)continue;
  const s=`addSt('${z}-${l}','${day}',${JSON.stringify(A)});\n`;fs.writeFileSync(`${OUT}/${z}-${l}.js`,s);files++;size+=Buffer.byteLength(s)}
console.log(`файлов ${files}, ${Math.round(size/1024)} КБ, правок ${done.length}`);if(lost.length)console.log('нет текста: '+lost.join('; '));
if(left.length)console.log('остались примечания с датой 01.01.2027, проверьте, не нужна ли правка:\n '+left.join('\n '));
