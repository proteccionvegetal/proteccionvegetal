begin;
create table dalbutrack_private.dalbu_session_log (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null,
 scope text not null check(scope in ('curasemillas/thiodicarb','curasemillas/clothianidin','curasemillas/tiametoxam','curasemillas/imidacloprid','insecticidas','infectivas')),
 started_at timestamptz not null default clock_timestamp(),
 last_seen_at timestamptz not null default clock_timestamp(),
 ended_at timestamptz,
 check(last_seen_at>=started_at), check(ended_at is null or ended_at>=last_seen_at)
);
alter table dalbutrack_private.dalbu_session_log enable row level security;
revoke all on dalbutrack_private.dalbu_session_log from public,anon,authenticated;
create index dalbu_session_by_scope on dalbutrack_private.dalbu_session_log(scope,started_at desc);
create index dalbu_session_online on dalbutrack_private.dalbu_session_log(scope,last_seen_at desc) where ended_at is null;

create function public.dalbu_session_pulse(p_scope text,p_session uuid)
returns uuid language plpgsql volatile security definer set search_path='' as $f$
declare uid uuid:=auth.uid(); seen timestamptz:=clock_timestamp(); sess uuid;
begin
 if uid is null or not exists(select 1 from public.trial_access a where a.user_id=uid and a.scope=p_scope) then
  raise insufficient_privilege using message='No tenés acceso al ensayo.';
 end if;
 if p_session is not null then
  update dalbutrack_private.dalbu_session_log r set last_seen_at=greatest(r.last_seen_at,seen)
   where r.id=p_session and r.user_id=uid and r.scope=p_scope and r.ended_at is null and r.last_seen_at>=seen-interval '75 seconds' returning r.id into sess;
 end if;
 if sess is null then
  insert into dalbutrack_private.dalbu_session_log(user_id,scope,started_at,last_seen_at) values(uid,p_scope,seen,seen) returning id into sess;
 end if;
 return sess;
end
$f$;
create function public.dalbu_session_leave(p_session uuid)
returns boolean language plpgsql volatile security definer set search_path='' as $f$
declare uid uuid:=auth.uid(); seen timestamptz:=clock_timestamp(); closed uuid;
begin
 if uid is null then return false; end if;
 update dalbutrack_private.dalbu_session_log r set ended_at=greatest(r.last_seen_at,seen)
 where r.id=p_session and r.user_id=uid and r.ended_at is null and r.last_seen_at>=seen-interval '75 seconds'
 returning r.id into closed;
 return closed is not null;
end
$f$;
create function public.dalbu_presence_now(p_scope text)
returns table(user_id uuid,display_name text) language sql stable security definer set search_path='' as $f$
 select distinct r.user_id,coalesce(p.display_name,'Integrante') as display_name
 from dalbutrack_private.dalbu_session_log r
 join public.trial_access still_allowed on still_allowed.user_id=r.user_id and still_allowed.scope=r.scope
 left join public.dalbu_team_profiles p on p.user_id=r.user_id
 where r.scope=p_scope and r.ended_at is null and r.last_seen_at>=now()-interval '75 seconds'
 and exists(select 1 from public.trial_access me where me.user_id=auth.uid() and me.scope=p_scope)
 order by display_name,r.user_id
$f$;
create function public.dalbu_session_history(p_scope text,p_before timestamptz default null)
returns table(display_name text,started_at timestamptz,ended_at timestamptz,duration_seconds integer,exit_kind text)
language sql stable security definer set search_path='' as $f$
 select coalesce(p.display_name,'Integrante'),r.started_at,
 case when r.ended_at is not null then r.ended_at when r.last_seen_at<now()-interval '75 seconds' then r.last_seen_at else null end,
 floor(greatest(extract(epoch from coalesce(r.ended_at,r.last_seen_at)-r.started_at),0))::integer,
 case when r.ended_at is not null then 'explicit' when r.last_seen_at<now()-interval '75 seconds' then 'estimated' else 'online' end
 from dalbutrack_private.dalbu_session_log r
 left join public.dalbu_team_profiles p on p.user_id=r.user_id
 where r.scope=p_scope and (p_before is null or r.started_at<p_before)
 and exists(select 1 from public.trial_access me where me.user_id=auth.uid() and me.scope=p_scope)
 and (r.user_id=auth.uid() or dalbutrack_private.dalbu_is_admin())
 order by r.started_at desc,r.id desc limit 30
$f$;
revoke all on function public.dalbu_session_pulse(text,uuid),public.dalbu_session_leave(uuid),public.dalbu_presence_now(text),public.dalbu_session_history(text,timestamptz) from public,anon,authenticated;
grant execute on function public.dalbu_session_pulse(text,uuid),public.dalbu_session_leave(uuid),public.dalbu_presence_now(text),public.dalbu_session_history(text,timestamptz) to authenticated;
commit;
