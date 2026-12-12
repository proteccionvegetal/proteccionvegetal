-- Run as the database owner, after the DalbuTrack field and team-profile migrations.
-- No historical backfill, no account creation, no default administrators.
begin;
create schema if not exists dalbutrack_private;
create table dalbutrack_private.dalbu_audit_admins (
 user_id uuid primary key references auth.users(id) on delete cascade
);
revoke all on dalbutrack_private.dalbu_audit_admins from public, anon, authenticated;
alter table dalbutrack_private.dalbu_audit_admins enable row level security;

create function dalbutrack_private.dalbu_is_admin() returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists (
  select 1 from dalbutrack_private.dalbu_audit_admins a where a.user_id = auth.uid()
 );
$$;
revoke all on function dalbutrack_private.dalbu_is_admin() from public, anon, authenticated;
grant execute on function dalbutrack_private.dalbu_is_admin() to authenticated;

create table dalbutrack_private.dalbu_audit_events (
 event_no bigint generated always as identity primary key,
 actor_id uuid not null,
 action text not null check (action in ('insert','update','delete')),
 table_name text not null check (table_name in ('monitoreos','puntos','dalbu_plant_observations','dalbu_plant_materials','dalbu_field_events')),
 record_key text not null check (record_key ~ '^([0-9]{1,21}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}|[0-9]{1,2}/[0-9]{1,2}/[0-9]{1,2}|sin-identificador)$'),
 scope text not null,
 occurred_at timestamptz not null
);
revoke all on dalbutrack_private.dalbu_audit_events from public, anon, authenticated;
alter table dalbutrack_private.dalbu_audit_events enable row level security;
create index dalbu_audit_by_scope on dalbutrack_private.dalbu_audit_events(scope, occurred_at desc, event_no desc);
create index dalbu_audit_by_actor_scope on dalbutrack_private.dalbu_audit_events(actor_id, scope, occurred_at desc, event_no desc);

create function dalbutrack_private.dalbu_capture_audit() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid := auth.uid();
 j jsonb;
 before jsonb;
 row_scope text;
 prior_scope text;
 row_key text;
 prior_key text;
 t timestamptz := statement_timestamp();
begin
 -- Historical/service actions with no user subject are not attributed.
 if actor is null then return null; end if;
 if TG_TABLE_SCHEMA <> 'public' or TG_TABLE_NAME not in ('monitoreos','puntos','dalbu_plant_observations','dalbu_plant_materials','dalbu_field_events') then
  raise exception 'Unexpected audit trigger relation';
 end if;
 if TG_OP='DELETE' then j:=to_jsonb(OLD); else j:=to_jsonb(NEW); end if;
 if TG_OP='UPDATE' then
  before:=to_jsonb(OLD);
  if before=j then return null; end if;
 end if;
 if TG_TABLE_NAME in ('monitoreos','puntos') then
  row_scope:=j->>'scope';
  prior_scope:=before->>'scope';
 else
  row_scope:='infectivas';
  prior_scope:='infectivas';
 end if;
 if TG_TABLE_NAME='dalbu_plant_materials' then
  row_key:=concat(j->>'block','/',j->>'row_no','/',j->>'group_no');
  prior_key:=concat(before->>'block','/',before->>'row_no','/',before->>'group_no');
 else
  row_key:=j->>'id'; prior_key:=before->>'id';
 end if;
 -- Keep even unexpected historical rows auditable, without storing arbitrary text.
 if row_key is null or row_key !~ '^([0-9]{1,21}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}|[0-9]{1,2}/[0-9]{1,2}/[0-9]{1,2})$' then row_key:='sin-identificador'; end if;
 if prior_key is null or prior_key !~ '^([0-9]{1,21}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}|[0-9]{1,2}/[0-9]{1,2}/[0-9]{1,2})$' then prior_key:='sin-identificador'; end if;
 if TG_OP='UPDATE' and prior_scope is not null and (prior_scope is distinct from row_scope or prior_key is distinct from row_key) then
  insert into dalbutrack_private.dalbu_audit_events(actor_id,action,table_name,record_key,scope,occurred_at)
   values(actor,'update',TG_TABLE_NAME,prior_key,prior_scope,t);
 end if;
 if row_scope is not null then
  insert into dalbutrack_private.dalbu_audit_events(actor_id,action,table_name,record_key,scope,occurred_at)
   values(actor,lower(TG_OP),TG_TABLE_NAME,row_key,row_scope,t);
 end if;
 return null;
end $$;
revoke all on function dalbutrack_private.dalbu_capture_audit() from public, anon, authenticated;

do $$
declare rel text;
begin
 foreach rel in array array['monitoreos','puntos','dalbu_plant_observations','dalbu_plant_materials','dalbu_field_events'] loop
  if to_regclass(format('public.%I',rel)) is null then raise exception 'Missing DalbuTrack relation %',rel; end if;
  execute format('create trigger dalbu_audit_after_change after insert or update or delete on public.%I for each row execute function dalbutrack_private.dalbu_capture_audit()',rel);
 end loop;
end $$;

create function public.dalbu_audit_recent(p_scope text, p_limit integer default 50,p_before_time timestamptz default null,p_before_event bigint default null)
returns table(actor_id uuid, action text, table_name text, record_key text, scope text, occurred_at timestamptz, display_name text,event_cursor text)
language sql stable security definer set search_path='' as $$
 with access as (
  select auth.uid() as viewer, dalbutrack_private.dalbu_is_admin() as admin
  where auth.uid() is not null and exists (
   select 1 from public.trial_access a where a.user_id=auth.uid() and a.scope::text=p_scope
  )
 ),
 events as materialized (
  select e.* from dalbutrack_private.dalbu_audit_events e cross join access a
  where e.scope=p_scope and (a.admin or e.actor_id=a.viewer)
  and (p_before_time is null or (e.occurred_at,e.event_no)<(p_before_time,p_before_event))
  order by e.occurred_at desc,e.event_no desc
  limit least(200,greatest(1,coalesce(p_limit,50)))
 )
 select e.actor_id,e.action,e.table_name,e.record_key,e.scope,e.occurred_at,p.display_name::text,e.event_no::text
 from events e left join public.dalbu_team_profiles p on p.user_id=e.actor_id
 order by e.occurred_at desc,e.event_no desc;
$$;
revoke all on function public.dalbu_audit_recent(text,integer,timestamptz,bigint) from public, anon, authenticated;
grant execute on function public.dalbu_audit_recent(text,integer,timestamptz,bigint) to authenticated;
commit;

-- Owner-only provisioning after confirming the UUID of the authorized administrator:
-- insert into dalbutrack_private.dalbu_audit_admins(user_id)
-- values ('<confirmed-auth-user-id>'::uuid) on conflict do nothing;
