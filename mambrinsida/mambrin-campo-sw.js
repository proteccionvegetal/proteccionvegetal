'use strict';
// This worker stores only the static application and its own named assets.
// It never caches RPC requests, session bootstrap, or user uploads.
const PREFIX='mambrincidex-shell-campo-', CACHE=PREFIX+'1';
const base=new URL('./',self.registration.scope);
const index=new URL('index.html',base).href, sim=new URL('simulacion-v2.html',base).href;
const staticNames=new Set(['conteo-maceta.css','conteo-maceta.js','borradores.js','revisar-ronda.css','revisar-ronda.js',
 'observacion.css','observacion.js','informe-tesis.js','hora-captura.js','campo-sin-red.js']);
function staticAsset(url){
 if(url.origin!==base.origin||!url.pathname.startsWith(base.pathname))return false;
 const file=url.pathname.slice(base.pathname.length);
 return staticNames.has(file)&&!url.hash&&(/^\?v=[a-z0-9.-]{1,20}$/i.test(url.search)||!url.search);
}
async function preloadOne(page,required){
 const shell=await fetch(page,{cache:'reload',credentials:'omit'});
 if(!shell.ok||!/^text\/html\b/i.test(shell.headers.get('Content-Type')||''))throw Error('No hay una portada de la app para guardar.');
 const html=await shell.clone().text();
 const references=new Set();
 for(const m of html.matchAll(/\b(?:src|href)=(["'])([^"'\s]+)\1/g)){
  const url=new URL(m[2],base);
  if(staticAsset(url))references.add(url.href);
 }
 for(const file of required){
  if(![...references].some(url=>new URL(url).pathname.endsWith('/'+file)))throw Error('La versión disponible todavía no prepara la toma sin señal.');
 }
 const bundle=await Promise.all([...references].map(async url=>{
  const response=await fetch(url,{cache:'reload',credentials:'omit'});
  if(!response.ok||response.redirected||/^text\/html\b/i.test(response.headers.get('Content-Type')||''))throw Error('Falta un archivo de la app.');
  return [url,response];
 }));
 const cache=await caches.open(CACHE);
 for(const [url,response] of bundle)await cache.put(url,response);
 await cache.put(page,shell);
}
const preload=()=>Promise.all([preloadOne(index,['conteo-maceta.js','borradores.js','campo-sin-red.js']),preloadOne(sim,['conteo-maceta.js','revisar-ronda.js'])]);
self.addEventListener('install',e=>e.waitUntil(preload().then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith(PREFIX)&&name!==CACHE)await caches.delete(name);
 await self.clients.claim();
})()));
self.addEventListener('message',e=>{
 if(e.data?.type==='mam-campo-ready'&&e.ports[0])e.waitUntil((async()=>{
  // Download the current public version again on explicit preparation.
  try{await preload();e.ports[0].postMessage({ready:true});}
  catch{e.ports[0].postMessage({ready:false});}
 })());
});
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 const url=new URL(e.request.url);
 if(url.origin!==base.origin)return;
 if(e.request.mode==='navigate'&&(url.pathname===base.pathname||url.pathname===new URL(index).pathname||url.pathname===new URL(sim).pathname)){
  e.respondWith((async()=>{
   const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),4000);
   try{const response=await fetch(e.request,{signal:ctrl.signal});if(!response.ok&&response.status>=500)throw Error();return response;}
   catch{
    const saved=await (await caches.open(CACHE)).match(url.pathname===new URL(sim).pathname?sim:index);
    return saved||new Response('MambrinCidex necesita una conexión para preparar la toma.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
   }finally{clearTimeout(timer);}
  })());return;
 }
 if(staticAsset(url))e.respondWith(caches.open(CACHE).then(cache=>cache.match(e.request)).then(r=>r||fetch(e.request)));
});
