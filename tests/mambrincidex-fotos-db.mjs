import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {PGlite}=await import(process.env.MAM_PGLITE_MODULE||'@electric-sql/pglite');
const db=new PGlite();
await db.exec(`
create role anon; create role authenticated; create schema mam_team_private;
revoke all on schema mam_team_private from public,anon,authenticated;
create table mam_team_private.fake_rows(id uuid primary key, content jsonb, archived boolean not null default false);
create function public.mam_experiment(op text,inv text,pin text,ticket text,body jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not coalesce((inv='fixture' and pin='1111') or ticket='admin',false) then
  raise exception 'Acceso no disponible.' using errcode='28000';
 end if;
 if body->>'study' is distinct from 'tesis' or body->>'n' is distinct from '2' then
  raise exception 'Acceso no disponible.' using errcode='28000';
 end if;
 if op='read' then
  return jsonb_build_object('rev',1,'r',(select coalesce(jsonb_agg(content),'[]') from mam_team_private.fake_rows where not archived),
    't','[{"id":"t0"}]'::jsonb,'profiles','["Ana"]'::jsonb);
 elsif op='save' then
  insert into mam_team_private.fake_rows(id,content) values ((body->'payload'->>'id')::uuid,body->'payload');
  return body->'payload';
 else raise exception 'No disponible'; end if;
end $$;
`);
for(const name of ['mambrincidex-reserva-macetas.sql','mambrincidex-fotos-privadas.sql']){
 await db.exec(readFileSync(new URL('../db/'+name,import.meta.url),'utf8'));
}
const rpc=async(op,body,inv='fixture',pin='1111',ticket='')=>
 (await db.query('select public.mam_reading_photo($1,$2,$3,$4,$5) a',[op,inv,pin,ticket,body])).rows[0].a;
const claim=async body=>(await db.query("select public.mam_pot_claim('claim','fixture','1111','',$1) a",[body])).rows[0].a.status;
const photo=Buffer.from('ffd8ffe000efd9ffd9','hex').toString('base64');
const id='98c55805-0811-4e17-973b-85b6ac797a67';
const id2='98c55805-0811-4e17-973b-85b6ac797a68';
const payload={id,t:'t0',day:1,hour:'18:00',p:1,observer:'Ana'};
const scope={study:'tesis',n:2};
const lease={...scope,observer:'Ana',client:'98c55805-0811-4e17-973b-85b6ac797a66'};
const offer={...lease,payload,data:photo};
await db.exec('set role anon');
await assert.rejects(()=>db.query('select * from mam_team_private.reading_photo'),{code:'42501'});
await assert.rejects(()=>rpc('get',{...scope,id},'fixture','WRONG'),{code:'28000'});
await assert.rejects(()=>rpc('get',{...scope,n:1,id}),{code:'28000'});
assert.deepEqual(await rpc('get',{...scope,id}),{data:null});
await assert.rejects(()=>rpc('save',offer),{code:'55P03'});
assert.equal(await claim({...lease,...payload}),'claimed');
await assert.rejects(()=>rpc('save',{...offer,data:'abcd1234'}),{code:'22023'});
await assert.rejects(()=>rpc('save',{...offer,data:'a'.repeat(327684)}),{code:'22023'});
await assert.rejects(()=>rpc('save',{...offer,client:'98c55805-0811-4e17-973b-85b6ac797a65'}),{code:'55P03'});
assert.deepEqual(await rpc('save',{...offer,payload:{...payload,data:'not-in-ledger'}}),{...payload,photo_stored:true});
assert.deepEqual(await rpc('get',{...scope,id}),{data:photo});
assert.deepEqual(await rpc('get',{...scope,id},'','','admin'),{data:photo});
await assert.rejects(()=>rpc('put',{...scope,id,data:photo}),{code:'28000'});
await assert.rejects(()=>rpc('save',{...offer,payload:{...payload,id:id2}}),{code:'23505'});
await assert.rejects(()=>rpc('save',{...offer,payload:{...payload,p:2}}),{code:'23505'});
await db.exec('reset role');
await db.query('update mam_team_private.fake_rows set archived=true where id=$1',[id]);
await db.exec('set role anon');
assert.deepEqual(await rpc('get',{...scope,id}),{data:null});
await db.close();
console.log('OK: fotos privadas, acceso, reserva, duplicados y archivo.');
