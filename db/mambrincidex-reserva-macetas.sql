-- Run after mambrincidex-calendario-presencia.sql in MambrinCidex.
begin;
create table if not exists mam_team_private.pot_claim (
 t text not null, d integer not null, h text not null, p integer not null,
 client uuid not null, until_at timestamptz not null, primary key(t,d,h,p)
);
alter table mam_team_private.pot_claim enable row level security;
revoke all on mam_team_private.pot_claim from public, anon, authenticated;
create index if not exists mam_team_pot_claim_until on mam_team_private.pot_claim(until_at);
create or replace function public.mam_pot_claim(op text, inv text, pin text, ticket text, body jsonb)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare
  gate jsonb; r jsonb := case when op='save' then body->'payload' else body end;
  target text := r->>'t'; day_no integer; hour_text text := r->>'hour'; pot_no integer;
  cid uuid; grabbed boolean; ts timestamptz; saved jsonb;
begin
  if op is null or op not in ('list','claim','release','save') or
      body->>'study' is distinct from 'tesis' or body->>'n' is distinct from '2' then
    raise exception 'Repetición no disponible.' using errcode='28000';
  end if;
  if coalesce(target,'') !~ '^[a-zA-Z0-9_.:-]{1,100}$' or coalesce(r->>'day','') !~ '^[1-9][0-9]{0,2}$'
    or coalesce(hour_text,'') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
    or (op<>'list' and coalesce(r->>'p','') !~ '^[1-5]$') then
    raise exception 'Maceta o ronda no válida.' using errcode='22023';
  end if;
  day_no := (r->>'day')::integer; pot_no := (r->>'p')::integer; cid := (body->>'client')::uuid;
  if cid is null then raise exception 'Sesión no válida.' using errcode='22023'; end if;
  if op='claim' or op='save' then
    -- Serialize acquisition and saving for just this pot and round.
    perform pg_advisory_xact_lock(hashtextextended(jsonb_build_array('mam-pot:tesis:2',target,day_no,hour_text,pot_no)::text,0));
  end if;
  gate := public.mam_experiment('read',inv,pin,ticket,
    jsonb_build_object('study','tesis','n',2,'known',case when op='claim' then -1 else coalesce((body->>'known')::bigint,-1) end))::jsonb;
  if jsonb_typeof(gate->'rev') is distinct from 'number' then
    raise exception 'Acceso no disponible.' using errcode='28000';
  end if;
  ts := clock_timestamp();
  if op='list' then
    -- Touch only an active reservation owned by this tab, never acquire a new one here.
    if coalesce(body->>'renew','') ~ '^[1-5]$' then
      update mam_team_private.pot_claim c set until_at=ts+interval '3 minutes'
      where c.t=target and c.d=day_no and c.h=hour_text and c.p=(body->>'renew')::integer
        and c.client=cid and c.until_at>ts and c.until_at<ts+interval '2 minutes';
    end if;
    return jsonb_build_object('busy',(
      select coalesce(jsonb_agg(c.p order by c.p),'[]'::jsonb) from mam_team_private.pot_claim c
       where c.t=target and c.d=day_no and c.h=hour_text and c.client<>cid and c.until_at>ts));
  elsif op='release' then
    delete from mam_team_private.pot_claim c where c.t=target and c.d=day_no and c.h=hour_text and c.p=pot_no and c.client=cid;
    return '{"released":true}'::jsonb;
  elsif op='claim' then
    if not exists (select 1 from jsonb_array_elements(coalesce(gate->'t','[]'::jsonb)) x where x->>'id'=target) then
      raise exception 'Tratamiento no disponible.' using errcode='22023';
    end if;
    if coalesce(gate->'profiles' ? (body->>'observer'),false)=false then
      raise exception 'Elegí un integrante de la repetición.' using errcode='22023';
    end if;
    if exists (select 1 from jsonb_array_elements(coalesce(gate->'r','[]'::jsonb)) x where
      x->>'t'=target and x->>'day'=day_no::text and x->>'hour'=hour_text and x->>'p'=pot_no::text) then
      return '{"status":"saved"}'::jsonb;
    end if;
    delete from mam_team_private.pot_claim c where c.until_at<=ts;
    insert into mam_team_private.pot_claim(t,d,h,p,client,until_at) values(target,day_no,hour_text,pot_no,cid,ts+interval '3 minutes')
     on conflict(t,d,h,p) do update set client=excluded.client,until_at=excluded.until_at
     where pot_claim.client=cid or pot_claim.until_at<=ts returning true into grabbed;
    return jsonb_build_object('status',case when grabbed then 'claimed' else 'busy' end);
  end if;
  if not exists (select 1 from mam_team_private.pot_claim c where c.t=target and c.d=day_no and c.h=hour_text
       and c.p=pot_no and c.client=cid and c.until_at>ts for update) then
    raise exception 'La reserva venció o la maceta está ocupada.' using errcode='55P03';
  end if;
  saved := public.mam_experiment('save',inv,pin,ticket,
    jsonb_build_object('study','tesis','n',2,'payload',r,'expected',null))::jsonb;
  if saved->>'id' is not null then
    delete from mam_team_private.pot_claim c where c.t=target and c.d=day_no and c.h=hour_text and c.p=pot_no and c.client=cid;
  end if;
  return saved;
end;
$f$;
revoke all on function public.mam_pot_claim(text,text,text,text,jsonb) from public;
grant execute on function public.mam_pot_claim(text,text,text,text,jsonb) to anon,authenticated;
notify pgrst,'reload schema';
commit;