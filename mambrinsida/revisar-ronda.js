(function (root) {
 'use strict';
 const pots=[1,2,3,4,5], slots=new Set(pots);
 function review(treatments, readings, pending, matchesRound) {
  const result={total:treatments.length*pots.length,saved:0,pending:0,missing:0,conflicts:0,groups:[]};
  for(const {id} of treatments){
   const seen=new Set(readings.filter(r=>r.t===id&&matchesRound(r)&&slots.has(r.p)).map(r=>r.p));
   const queued=new Map(pending.filter(x=>x.treatment===id&&slots.has(Number(x.pot))).map(x=>[Number(x.pot),x.state]));
   const group={id,saved:[],pending:[],missing:[],conflicts:[]};
   for(const p of pots){
    if(seen.has(p))group.saved.push(p);
    else if(queued.has(p))group.pending.push(p);
    else group.missing.push(p);
    if(queued.has(p)&&(seen.has(p)||queued.get(p)==='conflict'))group.conflicts.push(p);
   }
   for(const key of ['saved','pending','missing','conflicts'])result[key]+=group[key].length;
   result.groups.push(group);
  }
  return result;
 }
 // Add only the latest correction reason to the backend's existing bounded note.
 // Real editor identity is existing server-supplied edited_by, never a value here.
 const prefix='[MC:motivo-v1] ', reasonLimit=100;
 function encodeReason(note,reason){
  return prefix+JSON.stringify(reason.trim())+'\n'+(note||'');
 }
 function decodeReason(row){
  const note=row?.note||'';
  if(!row?.edited_by||!note.startsWith(prefix)) return {note,reason:''};
  const end=note.indexOf('\n');
  try{
   const reason=JSON.parse(note.slice(prefix.length,end<0?note.length:end));
   if(typeof reason==='string'&&reason.trim()&&reason.length<=reasonLimit) return {note:end<0?'':note.slice(end+1),reason};
  }catch{}
  return {note,reason:''};
 }
 const api={review,encodeReason,decodeReason,reasonLimit};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.MambrinRoundReview=Object.freeze(api);
})(globalThis);
