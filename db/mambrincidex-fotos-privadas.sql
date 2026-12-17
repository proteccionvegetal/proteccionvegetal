-- MambrinCidex: una foto privada por nueva lectura. Requiere el gateway y la reserva existentes.
begin;
create table if not exists mam_team_private.reading_photo (
 reading_id uuid primary key,
 jpeg bytea not null check(octet_length(jpeg) between 4 and 245760),
 created_at timestamptz not null default clock_timestamp()
);
alter table mam_team_private.reading_photo enable row level security;
revoke all on table mam_team_private.reading_photo from public,anon,authenticated;
create or replace function public.mam_reading_photo(op text,inv text,pin text,ticket text,body jsonb)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare
 picture_id uuid; encoded text; jpg bytea; response jsonb; incoming jsonb;
 target text; d integer; h text; p integer;
 uuid_pattern constant text := '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
 gate_body constant jsonb := '{"study":"tesis","n":2,"known":-1}';
begin
 if op is null or op not in ('get','save') or body->>'study' is distinct from 'tesis' or body->>'n' is distinct from '2' then
  raise exception 'Repetición no disponible.' using errcode='28000';
 end if;
 response:=public.mam_experiment('read',inv,pin,ticket,gate_body)::jsonb;
 if jsonb_typeof(response->'rev') is distinct from 'number' or jsonb_typeof(response->'r') is distinct from 'array' then
  raise exception 'Acceso no disponible.' using errcode='28000';
 end if;
 if op='get' then
  if coalesce(body->>'id','') !~ uuid_pattern then
   raise exception 'Lectura no válida.' using errcode='22023';
  end if;
  picture_id:=(body->>'id')::uuid;
  if exists(select 1 from jsonb_array_elements(response->'r') r where r->>'id'=picture_id::text) then
   select photo.jpeg into jpg from mam_team_private.reading_photo photo where photo.reading_id=picture_id;
  end if;
  return jsonb_build_object('data',replace(encode(jpg,'base64'),chr(10),''));
 end if;
 encoded:=body->>'data';
 if jsonb_typeof(body->'data') is distinct from 'string' or length(encoded) not between 8 and 327680 or
    encoded ~ '[^A-Za-z0-9+/=]' or length(encoded)%4<>0 then
  raise exception 'Elegí una foto JPEG de hasta 240 KiB.' using errcode='22023';
 end if;
 jpg:=decode(encoded,'base64');
 if octet_length(jpg) not between 4 and 245760 or
    substring(jpg from 1 for 3)<>decode('ffd8ff','hex') or
    substring(jpg from octet_length(jpg)-1 for 2)<>decode('ffd9','hex') then
  raise exception 'Foto JPEG no válida.' using errcode='22023';
 end if;
 incoming:=(body->'payload')-'data'-'jpeg'-'photo_stored';
 if coalesce(incoming->>'id','') !~ uuid_pattern or coalesce(incoming->>'t','') !~ '^[a-zA-Z0-9_.:-]{1,100}$' or
    coalesce(incoming->>'day','') !~ '^[1-9][0-9]{0,2}$' or
    coalesce(incoming->>'hour','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or coalesce(incoming->>'p','') !~ '^[1-5]$' then
  raise exception 'Lectura no válida.' using errcode='22023';
 end if;
 picture_id:=(incoming->>'id')::uuid; target:=incoming->>'t'; d:=(incoming->>'day')::integer;
 h:=incoming->>'hour'; p:=(incoming->>'p')::integer;
 -- Serialize against ordinary lease-backed saves, check again under the lock.
 perform pg_advisory_xact_lock(hashtextextended('mam-photo:'||picture_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended(jsonb_build_array('mam-pot:tesis:2',target,d,h,p)::text,0));
 response:=public.mam_experiment('read',inv,pin,ticket,gate_body)::jsonb;
 if jsonb_typeof(response->'rev') is distinct from 'number' or jsonb_typeof(response->'r') is distinct from 'array' then
  raise exception 'Acceso no disponible.' using errcode='28000';
 end if;
 if exists(select 1 from jsonb_array_elements(response->'r') r where r->>'id'=picture_id::text or
        (r->>'t'=target and r->>'day'=d::text and r->>'hour'=h and r->>'p'=p::text)) then
   raise exception 'Esa lectura ya existe.' using errcode='23505';
 end if;
 response:=public.mam_pot_claim('save',inv,pin,ticket,
   jsonb_build_object('study','tesis','n',2,'client',body->'client',
     'observer',body->'observer','known',body->'known','payload',incoming))::jsonb;
 if response->>'id' is distinct from picture_id::text or response->>'t' is distinct from target or
    response->>'day' is distinct from d::text or response->>'hour' is distinct from h or response->>'p' is distinct from p::text then
  raise exception 'No se confirmó la nueva lectura.' using errcode='22023';
 end if;
 insert into mam_team_private.reading_photo(reading_id,jpeg) values(picture_id,jpg);
 return response||'{"photo_stored":true}'::jsonb;
end;
$f$;
revoke all on function public.mam_reading_photo(text,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.mam_reading_photo(text,text,text,text,jsonb) to anon,authenticated;
notify pgrst,'reload schema';
commit;
