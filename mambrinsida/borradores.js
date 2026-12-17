(function(root){
 'use strict';
 const key=(study,run,row)=>JSON.stringify([study,run,row.day,row.hour,row.t,row.p]);
 const own=(items,study,run,observer)=>items.filter(x=>x.study===study&&x.run===run&&x.row.observer===observer);
 // A server-acknowledged matching ID and contents can clear a retry after a lost response.
 // Matching just the totals or the author is never sufficient.
 function matches(row,saved){
  return !!saved&&row.id===saved.id&&row.observer===saved.observer&&row.t===saved.t&&row.p===saved.p&&
   row.day===saved.day&&row.hour===saved.hour&&(row.note||'')===(saved.note||'')&&
   Array.isArray(saved.b)&&row.b.length===saved.b.length&&row.b.every((x,i)=>x.s===saved.b[i].s&&x.p===saved.b[i].p);
 }
 function open(factory){
  const conn=new Promise((resolve,reject)=>{
   const req=factory.open('mambrincidex-borradores-v1',1);
   req.onupgradeneeded=()=>req.result.createObjectStore('drafts',{keyPath:'key'});
   req.onsuccess=()=>{req.result.onversionchange=()=>req.result.close();resolve(req.result)};
   req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Almacenamiento ocupado'));
  });
  async function tx(mode,use){
   const db=await conn;
   return new Promise((resolve,reject)=>{
    const t=db.transaction('drafts',mode), s=t.objectStore('drafts');let value;
    t.oncomplete=()=>resolve(value);t.onabort=()=>reject(t.error||Error('No se guardó el borrador'));
    use(s,v=>{value=v});
   });
  }
  return {
   list:()=>tx('readonly',(s,out)=>{const req=s.getAll();req.onsuccess=()=>out(req.result)}),
   putNew:item=>tx('readwrite',(s,out)=>{const req=s.get(item.key);req.onsuccess=()=>{
    if(req.result){out(req.result.row.id===item.row.id);return}
    s.add(item);out(true);
   }}),
   change:(key,id,action)=>tx('readwrite',(s,out)=>{const req=s.get(key);req.onsuccess=()=>{
    if(!req.result||req.result.row.id!==id){out(false);return}
    if(action===null)s.delete(key);
    else s.put({...req.result,...action});
    out(true);
   }})
  };
 }
 const api={key,own,matches,open};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.MambrinDraftQueue=Object.freeze(api);
})(globalThis);
