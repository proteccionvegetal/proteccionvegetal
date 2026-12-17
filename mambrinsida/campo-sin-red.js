(function(root){
 'use strict';
 const protocol=1, lifetime=72*60*60*1000;
 const MAX_TREATMENTS=300, MAX_SLOTS=24000;
 function validRound(o){
  return Number.isInteger(o?.day)&&o.day>=1&&o.day<=999&&typeof o.hour==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(o.hour);
 }
 const validId=s=>typeof s==='string'&&/^[A-Za-z0-9_.:-]{1,100}$/.test(s);
 const pot=n=>Number.isInteger(n)&&n>=1&&n<=5;
 function pack(input,at=Date.now()){
  if(input.study!=='tesis'||input.run!==2||typeof input.observer!=='string'||!input.observer.trim()||input.observer.length>120)throw Error('No hay un perfil habilitado para la toma sin señal.');
  const ids=new Set(), t=[];
  for(const group of input.t||[]){
   if(!validId(group?.id)||ids.has(group.id)||typeof group.name!=='string'||!group.name.trim()||group.name.length>120||t.length>=MAX_TREATMENTS)continue;
   ids.add(group.id);t.push({id:group.id,name:group.name});
  }
  if(!t.length)throw Error('No hay tratamientos disponibles para descargar.');
  const unique=new Map();
  for(const r of input.slots||[]){
   if(unique.size>=MAX_SLOTS)break;
   if(ids.has(r?.t)&&validRound(r)&&pot(r.p))unique.set(JSON.stringify([r.t,r.p,r.day,r.hour]),{t:r.t,p:r.p,day:r.day,hour:r.hour});
  }
  return {v:protocol,at,study:input.study,run:input.run,observer:input.observer,
   startDate:typeof input.startDate==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(input.startDate)?input.startDate:'',t,
   slots:[...unique.values()]};
 }
 const passOK=p=>typeof p==='string'&&p.length>=12&&p.length<=128&&p.trim().length>=12;
 const b64=v=>{const chunks=[];for(let i=0;i<v.length;i+=8192)chunks.push(String.fromCharCode(...v.subarray(i,i+8192)));return btoa(chunks.join(''));};
 const un64=v=>Uint8Array.from(atob(v),c=>c.charCodeAt(0));
 const asBytes=s=>new TextEncoder().encode(s);
 const aad=asBytes('MambrinCidex · ficha local sin conexión · v1');
 async function derive(secret,salt,crypto){
  const material=await crypto.subtle.importKey('raw',asBytes(secret),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 }
 async function seal(snapshot,secret,crypto=root.crypto){
  if(!passOK(secret))throw Error('Elegí una frase de 12 a 128 caracteres, distinta al PIN.');
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const key=await derive(secret,salt,crypto);
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},key,asBytes(JSON.stringify(snapshot)));
  return JSON.stringify({v:protocol,s:b64(salt),i:b64(iv),data:b64(new Uint8Array(data))});
 }
 async function unseal(raw,secret,clock=Date.now(),crypto=root.crypto){
  if(!passOK(secret)||typeof raw!=='string'||raw.length>4000000)throw Error('La frase de acceso no es válida.');
  let copy;
  try{
   const sealed=JSON.parse(raw);
   if(sealed.v!==protocol||typeof sealed.data!=='string')throw Error();
   const salt=un64(sealed.s),iv=un64(sealed.i);
   if(salt.length!==16||iv.length!==12)throw Error();
   const key=await derive(secret,salt,crypto);
   const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:aad},key,un64(sealed.data));
   copy=JSON.parse(new TextDecoder().decode(clear));
   if(copy.v!==protocol||!Number.isSafeInteger(copy.at))throw Error();
  }catch{throw Error('La frase no coincide o la copia local no se puede abrir.');}
  if(clock-copy.at>=lifetime||copy.at-clock>5*60*1000)throw Error('La copia sin señal venció. Entrá con internet y volvé a prepararla.');
  return pack(copy,copy.at);
 }
 const api={pack,seal,unseal,passOK,lifetime};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.MambrinCampo=Object.freeze(api);
})(globalThis);
