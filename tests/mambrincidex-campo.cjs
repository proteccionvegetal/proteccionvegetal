'use strict';
const assert=require('node:assert/strict');
const campo=require('../mambrinsida/campo-sin-red.js');
const {webcrypto}=require('node:crypto');
(async()=>{
 const at=Date.UTC(2026,11,17,18), phrase='Campo en otoño - 27';
 const input={study:'tesis',run:2,observer:'Perfil ficticio',startDate:'2026-12-17',pin:'0000',t:[{id:'t0',name:'Testigo',secret:'x'}],
 slots:[{t:'t0',p:1,day:1,hour:'18:00',b:[{s:'muerto'}],note:'No cachear'},{t:'t0',p:1,day:1,hour:'18:00'},{t:'inexistente',p:2,day:1,hour:'18:00'}]};
 const snapshot=campo.pack(input,at);
 assert.deepEqual(snapshot.slots,[{t:'t0',p:1,day:1,hour:'18:00'}]);
 assert.equal(snapshot.pin,undefined);
 assert.equal(snapshot.t[0].secret,undefined);
 assert.throws(()=>campo.pack({...input,run:1},at));
 const raw=await campo.seal(snapshot,phrase,webcrypto);
 assert.ok(!raw.includes(input.observer)&&!raw.includes('Testigo'));
 assert.deepEqual(await campo.unseal(raw,phrase,at+1,webcrypto),snapshot);
 await assert.rejects(()=>campo.unseal(raw,'Cualquier otra 17',at+1,webcrypto),/no coincide/);
 await assert.rejects(()=>campo.unseal(raw,phrase,at+campo.lifetime,webcrypto),/venció/);
 const v=JSON.parse(raw);v.data=(v.data[0]==='A'?'B':'A')+v.data.slice(1);
 await assert.rejects(()=>campo.unseal(JSON.stringify(v),phrase,at+1,webcrypto),/no coincide/);
 console.log('OK: copia mínima, frase cifrada, comprobación de integridad y vencimiento.');
})().catch(err=>{console.error(err);process.exitCode=1});
