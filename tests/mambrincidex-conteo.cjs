'use strict';
const assert=require('node:assert/strict');
const c=require('../mambrinsida/conteo-maceta.js');
const fresh=c.empty();
assert.equal(c.totals(fresh),null);
assert.equal(c.select(fresh,'on',0),fresh);
assert.equal(c.select(fresh,'missing',1),fresh);
const four=c.select(fresh,'alive',4);
assert.deepEqual(c.limits(four),{alive:5,on:4,missing:1});
assert.equal(c.select(four,'on',5),four);
assert.equal(c.select(four,'missing',2),four);
const fourTwo=c.select(four,'on',2);
assert.deepEqual(c.totals(fourTwo),{alive:4,on:2,off:2,missing:0,dead:1});
assert.deepEqual(c.totals(c.select(fourTwo,'missing',1)),{alive:4,on:2,off:2,missing:1,dead:0});
assert.equal(c.select(fourTwo,'alive',1).on,null);
assert.equal(c.select(c.select(c.select(fresh,'alive',3),'missing',2),'alive',4).missing,null);
assert.equal(c.isAggregate([{s:'alive',p:'on'}]),false);
assert.equal(c.fromEntries([{s:'alive',p:'on'}]),null);
for(let alive=0;alive<=5;alive++)for(let on=0;on<=alive;on++)for(let missing=0;missing<=5-alive;missing++){
 const d={alive,on,missing};const t=c.totals(d), b=c.toEntries(d);
 assert.equal(t.off+t.on,alive);
 assert.equal(t.dead+t.missing+t.alive,5);
 assert.equal(b.length,5);
 assert.deepEqual(c.fromEntries(JSON.parse(JSON.stringify(b))),d);
 assert.equal(b.filter(x=>x.s==='dead').length,t.dead);
}
console.log('OK: límites, 56 combinaciones posibles y clasificación sin duplicar los no encontrados.');
