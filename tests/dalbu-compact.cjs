'use strict';
const assert=require('node:assert/strict');
const {position}=require('../dalbutrack/croquis-solar.js');
for(const date of ['2026-06-21','2026-12-21']){
 const am=position(date,480),mid=position(date,780),pm=position(date,1080),night=position(date,60);
 assert(am.az<180&&pm.az>180&&mid.alt>am.alt&&mid.alt>pm.alt&&night.alt<0);
 assert(Math.abs(Math.hypot(mid.x,mid.z,mid.up)-1)<1e-10);
}
assert(position('2026-12-21',780).alt>80);
assert(position('2026-06-21',780).alt<40);
const listeners=new Map(), messages=[];
globalThis.window={addEventListener:(event,cb)=>listeners.set(event,cb),removeEventListener:event=>listeners.delete(event)};
globalThis.location={origin:'https://example.test'};
const frame={contentWindow:{postMessage:d=>messages.push(d)}};
let onlineStage='V2',tableAvailable=true,writes=0,served=0;
const db={
 from(table){
  const builder={};
  for(const k of ['select','or','order','eq','neq'])builder[k]=()=>builder;
  builder.range=async ()=>{
   if(table==='dalbu_field_events')return {data:[]};
   if(!tableAvailable)return {error:{code:'42501'}};
   served++;
   return {data:[{id:1,block:1,row_no:1,plant:1,stage:onlineStage,observed_on:'2026-12-14',height_cm:'18.5',created_at:'2026-12-14T08:00:00Z'}]};
  };
  builder.insert=async data=>{writes++;return {}};
  return builder;
 },
 async rpc(){return {error:{code:'PGRST202'}};}
};
require('../dalbutrack/plant-bridge.js');
const close=window.dalbuPlantBridge.attach(frame,{db});
const request=d=>listeners.get('message')({origin:location.origin,source:frame.contentWindow,data:{app:'dalbu-plant',...d}});
const wait=()=>new Promise(resolve=>setImmediate(resolve));
const latest=()=>messages.filter(x=>x.type==='stages').at(-1).rows[0];
(async()=>{
 try{
  await request({type:'ready'});await wait();
  assert.equal(latest().stage,'V2');assert.equal(latest().heightCm,18.5);assert(served>0);
  tableAvailable=false;
  await request({type:'save',req:2,p:{block:1,row:1,plant:1},stage:'R6',observedOn:'2026-12-14'});await wait();
  assert.equal(latest().stage,'R6');assert.equal(latest().heightCm,18.5);assert(messages.some(x=>x.type==='stages-error'));
  await request({type:'save',req:3,p:{block:1,row:1,plant:1},stage:'V4',observedOn:'2026-12-13'});await wait();
  assert.equal(latest().stage,'R6');assert.equal(writes,2);
  onlineStage='R6';tableAvailable=true;await request({type:'ready'});await wait();
  assert.equal(latest().stage,'R6');assert.equal(messages.at(-1).type,'stages-ok');
  console.log('Solar position and online stage updates passed (simulated database; failed read, reload and backdated observation).');
 }finally{close();}
})().catch(e=>{throw e});

const phenology=require('../dalbutrack/fenologia.js');
const geom=require('../dalbutrack/croquis-3d.js');
assert.equal(phenology.codes.length,31);
for(const stage of phenology.codes)assert(geom.stageModel(stage),stage);
assert.equal(phenology.normalize(' v-02 '),'V2');
assert.equal(phenology.normalize('R 06 · madurez'),'R6');
assert.equal(phenology.normalize('r7'),null);
assert.equal(geom.parseStageRows([{block:1,row:1,plant:1,stage:' vt ',heightCm:0}]).get(1).stage,'VT');
assert.equal(geom.renderHeight({heightCm:12,heightOn:'2026-12-01',observedOn:'2026-12-14'}),null);
assert.equal(geom.renderHeight({heightCm:185,heightOn:'2026-12-14',observedOn:'2026-12-14'}),185);
