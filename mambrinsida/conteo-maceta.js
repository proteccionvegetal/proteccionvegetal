(function(root){
 'use strict';
 const SIZE=5;
 const empty=()=>({alive:null,on:null,missing:0});
 const integer=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
 const limits=d=>({
  alive:SIZE,
  on:integer(d.alive,SIZE)?d.alive:-1,
  missing:integer(d.alive,SIZE)?SIZE-d.alive:-1
 });
 function select(d,field,value){
  const cap=limits(d);
  if(!Object.hasOwn(cap,field)||!integer(value,cap[field]))return d;
  const next={...d,[field]:value};
  if(field==='alive'){
   if(next.alive===0)next.on=0;
   else if(next.on>next.alive)next.on=null;
   if(next.missing>SIZE-next.alive)next.missing=null;
   if(next.alive===SIZE)next.missing=0;
  }
  return next;
 }
 function totals(d){
  const cap=limits(d);
  if(!integer(d.alive,SIZE)||!integer(d.on,cap.on)||!integer(d.missing,cap.missing))return null;
  return {alive:d.alive,on:d.on,off:d.alive-d.on,missing:d.missing,dead:SIZE-d.alive-d.missing};
 }
 // Compatibilidad con el arreglo de cinco elementos que ya usan la tabla y los gráficos.
 // Son categorías para sumar, no insectos identificados ni seguidos individualmente.
 function toEntries(d){
  const n=totals(d);if(!n)return null;
  const entries=(size,s,p)=>Array.from({length:size},()=>({s,p,aggregate:true}));
  return [...entries(n.on,'alive','on'),...entries(n.off,'alive','off'),
   ...entries(n.dead,'dead','unknown'),...entries(n.missing,'missing','')];
 }
 const isAggregate=v=>Array.isArray(v)&&v.length===SIZE&&v.every(x=>x?.aggregate===true);
 function fromEntries(v){
  if(!isAggregate(v))return null;
  const next={alive:v.filter(x=>x.s==='alive').length,on:v.filter(x=>x.s==='alive'&&x.p==='on').length,
   missing:v.filter(x=>x.s==='missing').length};
  return totals(next)?next:null;
 }
 const api={SIZE,empty,limits,select,totals,toEntries,isAggregate,fromEntries};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.MambrinPotCounts=Object.freeze(api);
})(globalThis);
