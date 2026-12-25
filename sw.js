// Работа без интернета. Сначала пробуем сеть, чтобы законы и суммы были свежими. Если сеть молчит WAIT мс или её нет,
// показываем копию с телефона, а новую докачиваем: она откроется в следующий раз. Номер версии при правках менять не нужно.
const C='zashchitnik-v2',WAIT=2000;
const CORE=['./','manifest.webmanifest','papka.js','kz/kk.js','kz/laws.js','kz/dokaz.js','kz/slova.js','kz/temy.js','kz/dolgi.js','kz/osnova.js','kz/semya.js','kz/zhilye.js','kz/posobiya.js','kz/semya-kk.js','kz/zhilye-kk.js','kz/posobiya-kk.js','kz/adresa.js','fonts/nunito.woff2','icon-192.png','icon-512.png','icon-maskable-512.png','apple-touch-icon.png'];
const HOME=new URL('./',self.registration.scope).href;
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting())));
// на этом адресе могут жить и другие сайты автора: удаляем только свои старые копии
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('zashchitnik-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
let slow=0; // сеть только что молчала — следующие файлы полминуты берём из копии сразу
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||!u.href.startsWith(HOME))return;
  u.search=u.hash='';const key=u.href===HOME+'index.html'?HOME:u.href;
  const old=caches.open(C).then(c=>c.match(key)).catch(()=>null);
  let done=false;const net=fetch(r).then(res=>{done=true;slow=0;return res},x=>{done=true;throw x});
  // свежий файл — в копию; ошибку сервера не записываем
  e.waitUntil(net.then(res=>{if(res.ok&&!res.redirected){const cp=res.clone();return caches.open(C).then(c=>c.put(key,cp))}}).catch(()=>{}));
  const file=/\.(png|woff2)$/.test(u.pathname); // картинки и шрифты почти не меняются: сразу из копии
  e.respondWith(old.then(o=>{
    // страницы нет ни в сети, ни в копии: открываем главную по её адресу, иначе на чужом адресе не найдутся её файлы
    if(!o)return net.catch(x=>r.mode==='navigate'&&key!==HOME?caches.match(HOME).then(h=>h?Response.redirect(HOME):Promise.reject(x)):Promise.reject(x));
    if(file)return o;
    return Promise.race([net.then(x=>x.ok?x:o,()=>o),new Promise(ok=>setTimeout(()=>{if(!done)slow=Date.now()+3e4;ok(o)},Date.now()<slow?0:WAIT))])}))});
