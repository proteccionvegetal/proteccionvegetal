-- MambrinCidex: calendar + expiring presence for the sole open scope.
-- Additive: existing mam_experiment and readings are left unchanged.
begin;
create schema if not exists mam_team_private;
revoke all on schema mam_team_private from public, anon, authenticated;
create table if not exists mam_team_private.calendar (
  study text not null, repetition integer not null, start_date date not null,
  primary key(study, repetition)
);
create table if not exists mam_team_private.presence (
  study text not null, repetition integer not null, client uuid not null,
  profile text not null, seen_at timestamptz not null,
  primary key(study, repetition, client)
);
create index if not exists mam_team_presence_expiry on mam_team_private.presence(seen_at);
alter table mam_team_private.calendar enable row level security;
alter table mam_team_private.presence enable row level security;
revoke all on all tables in schema mam_team_private from public, anon, authenticated;

create or replace function public.mam_team_status(op text, inv text, pin text, ticket text, body jsonb)
returns jsonb
language plpgsql security definer set search_path = ''
as $fn$
declare
  answer jsonb;
  session_id uuid;
  actor text := coalesce(body->>'observer','');
  started date;
  desired date;
  known_start text := nullif(body->>'expectedStart','');
  stamp timestamptz := clock_timestamp();
begin
  if op is null or op not in ('read','calendar') or
      body->>'study' is distinct from 'tesis' or body->>'n' is distinct from '2' then
    raise exception 'Repetición no disponible.' using errcode='28000';
  end if;
  session_id := (body->>'client')::uuid;
  if session_id is null or length(actor)>100 then
    raise exception 'Sesión no válida.' using errcode='22023';
  end if;
  -- The existing gateway validates ticket or paired device + PIN and the scope.
  -- Force a full gateway read only to validate a new participant or calendar edit.
  if op='calendar' or (actor<>'' and not exists (
    select 1 from mam_team_private.presence p where p.study='tesis' and p.repetition=2 and p.client=session_id
    and p.profile=actor and p.seen_at>stamp-interval '75 seconds'
  )) then
    answer := public.mam_experiment('read', inv, pin, ticket, body || '{"known":-1}'::jsonb)::jsonb;
  else
    answer := public.mam_experiment('read', inv, pin, ticket, body)::jsonb;
  end if;
  if jsonb_typeof(answer->'rev') is distinct from 'number' then
    raise exception 'Acceso no disponible.' using errcode='28000';
  end if;
  if op='calendar' then
    if coalesce(ticket,'')='' or answer->'admin' is distinct from 'true'::jsonb then
      raise exception 'Solo la administración puede cambiar la fecha.' using errcode='42501';
    end if;
    if coalesce(body->>'startDate','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
      raise exception 'Elegí una fecha válida.' using errcode='22023';
    end if;
    desired := (body->>'startDate')::date;
    if desired < date '1900-01-01' or desired > date '9997-01-01' then
      raise exception 'Elegí una fecha válida.' using errcode='22023';
    end if;
    perform pg_advisory_xact_lock(71401,2);
    select c.start_date into started from mam_team_private.calendar c where c.study='tesis' and c.repetition=2;
    if to_char(started,'YYYY-MM-DD') is distinct from known_start and desired is distinct from started then
      raise exception 'Otra persona cambió la fecha. Revisá la fecha actual e intentá de nuevo.' using errcode='40001';
    end if;
    insert into mam_team_private.calendar(study,repetition,start_date) values('tesis',2,desired)
      on conflict(study,repetition) do update set start_date=excluded.start_date;
  else
    if actor='' then
      delete from mam_team_private.presence where study='tesis' and repetition=2 and client=session_id;
    elsif (answer->'profiles' ? actor) or exists (
      select 1 from mam_team_private.presence p where p.study='tesis' and p.repetition=2 and p.client=session_id
      and p.profile=actor and p.seen_at>stamp-interval '75 seconds'
    ) then
      insert into mam_team_private.presence(study,repetition,client,profile,seen_at) values('tesis',2,session_id,actor,stamp)
        on conflict(study,repetition,client) do update set profile=excluded.profile,seen_at=excluded.seen_at
        where presence.profile<>excluded.profile or presence.seen_at<stamp-interval '12 seconds';
    end if;
  end if;
  delete from mam_team_private.presence where seen_at<=stamp-interval '75 seconds';
  select c.start_date into started from mam_team_private.calendar c where c.study='tesis' and c.repetition=2;
  return answer || jsonb_build_object('startDate',to_char(started,'YYYY-MM-DD'),'connectedProfiles',
    (select coalesce(jsonb_agg(distinct p.profile),'[]'::jsonb)
     from mam_team_private.presence p where p.study='tesis' and p.repetition=2 and p.seen_at>stamp-interval '75 seconds'));
end;
$fn$;
revoke all on function public.mam_team_status(text,text,text,text,jsonb) from public;
grant execute on function public.mam_team_status(text,text,text,text,jsonb) to anon, authenticated;
notify pgrst,'reload schema';
commit;