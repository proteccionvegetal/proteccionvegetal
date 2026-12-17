'use strict';
const assert=require('node:assert/strict');
const q=require('../mambrinsida/borradores.js');
const counts=require('../mambrinsida/conteo-maceta.js');
const row={id:'new',observer:'Ana',t:'t0',p:2,day:1,hour:'18:00',note:'Observación',b:counts.toEntries({alive:4,on:2,missing:1})};
const item={key:q.key('tesis',2,row),study:'tesis',run:2,row,state:'pending'};
assert.equal(q.key('tesis',2,{...row,id:'other',observer:'Luis'}),item.key,'solo un borrador por maceta/ronda en el dispositivo');
assert.notEqual(q.key('tesis',1,row),item.key);
assert.notEqual(q.key('tesis',2,{...row,hour:'20:00'}),item.key);
assert.deepEqual(q.own([item],'tesis',2,'Luis'),[]);
assert.deepEqual(q.own([item],'tesis',2,'Ana'),[item]);
assert.equal(q.matches(row,counts.fromWire(counts.toWire(row))),true);
for(const fields of [{id:'other'},{observer:'Luis'},{note:'Cambio'},{b:counts.toEntries({alive:4,on:2,missing:0})}]){
 assert.equal(q.matches(row,{...row,...fields}),false);
}
console.log('OK: clave por ronda/maceta, aislamiento por ensayo y perfil, y confirmación solo de una lectura inequívoca.');
