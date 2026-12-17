const assert=require('node:assert/strict');
const m=require('../mambrinsida/revisar-ronda.js');
const r=m.review([{id:'testigo'},{id:'a'}],
 [{t:'testigo',p:1,day:1},{t:'testigo',p:1,day:1},{t:'testigo',p:2,day:2},{t:'a',p:9,day:1},{t:'b',p:1,day:1}],
 [{treatment:'testigo',pot:1,state:'conflict'},{treatment:'testigo',pot:'2',state:'pending'},{treatment:'a',pot:4,state:'conflict'}],
 r=>r.day===1);
assert.deepEqual(r,{total:10,saved:1,pending:2,missing:7,conflicts:2,groups:[
 {id:'testigo',saved:[1],pending:[2],missing:[3,4,5],conflicts:[1]},
 {id:'a',saved:[],pending:[4],missing:[1,2,3,5],conflicts:[4]}
]});
const reason='Conteo anotado “en planta” por error.';
const note='La libreta dice 3.\nDía nublado.';
const encoded=m.encodeReason(note,reason);
assert.deepEqual(m.decodeReason({note:encoded,edited_by:'Lemar'}),{note,reason});
assert.deepEqual(m.decodeReason({note:encoded}),{note:encoded,reason:''});
assert.deepEqual(m.decodeReason({note:m.encodeReason('',reason).trim(),edited_by:'Lemar'}),{note:'',reason});
assert.deepEqual(m.decodeReason({note:'Nota previa',edited_by:'Lemar'}),{note:'Nota previa',reason:''});
assert.deepEqual(m.decodeReason({note:'[MC:motivo-v1] nota previa',edited_by:'Lemar'}),{note:'[MC:motivo-v1] nota previa',reason:''});
const counts=require('../mambrinsida/conteo-maceta.js');
const aggregate={b:counts.toEntries({alive:4,on:3,missing:0}),note:encoded};
const roundtrip=counts.fromWire({...counts.toWire(aggregate),edited_by:'Lemar'});
assert.equal(counts.totals(counts.fromEntries(roundtrip.b)).dead,1);
assert.deepEqual(m.decodeReason(roundtrip),{note,reason});
console.log('Revisión de rondas y motivo de corrección: OK');
