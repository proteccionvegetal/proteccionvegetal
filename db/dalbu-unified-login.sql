begin;
create table dalbutrack_private.dalbu_login_aliases (
 user_id uuid primary key references auth.users(id) on delete cascade,
 username text not null unique check (username ~ '^[a-z0-9][a-z0-9._-]{1,39}$')
);
alter table dalbutrack_private.dalbu_login_aliases enable row level security;
revoke all on dalbutrack_private.dalbu_login_aliases from public, anon, authenticated;

create function dalbutrack_private.dalbu_make_login_alias(uid uuid,full_name text)
returns void language plpgsql volatile security definer set search_path='' as $fn$
declare base text; proposed text; n integer:=1; made uuid;
begin
 if uid is null then return; end if;
 if exists(select 1 from dalbutrack_private.dalbu_login_aliases l where l.user_id=uid) then return; end if;
 base:=trim(both '.' from regexp_replace(translate(lower(coalesce(full_name,'')), 'áéíóúüñàèìòù','aeiouunaeiou'),'[^a-z0-9]+','.', 'g'));
 if length(base)<2 then base:='integrante'; end if;
 base:=left(base,31);
 loop
  proposed:=case when n=1 then base else base||'.'||n::text end;
  if proposed<>'lemar' or exists(select 1 from dalbutrack_private.dalbu_audit_admins a where a.user_id=uid) then
   insert into dalbutrack_private.dalbu_login_aliases(user_id,username) values(uid,proposed)
   on conflict do nothing returning user_id into made;
   if made is not null or exists(select 1 from dalbutrack_private.dalbu_login_aliases l where l.user_id=uid) then return; end if;
  end if;
  n:=n+1;
  if n>10000 then raise exception 'No se pudo asignar un usuario único'; end if;
 end loop;
end
$fn$;
revoke all on function dalbutrack_private.dalbu_make_login_alias(uuid,text) from public, anon, authenticated;

create function dalbutrack_private.dalbu_add_login_alias() returns trigger
language plpgsql security definer set search_path='' as $fn$
begin
 perform dalbutrack_private.dalbu_make_login_alias(new.user_id,new.display_name);
 return new;
end
$fn$;
revoke all on function dalbutrack_private.dalbu_add_login_alias() from public, anon, authenticated;
create trigger dalbu_assign_login_alias after insert on public.dalbu_team_profiles
 for each row execute function dalbutrack_private.dalbu_add_login_alias();

do $$
declare p record;
begin
 if (select count(*) from dalbutrack_private.dalbu_audit_admins)<>1 then raise exception 'Verificar el administrador antes de habilitar el ingreso'; end if;
 for p in select x.user_id,x.display_name,a.user_id is not null as is_owner
   from public.dalbu_team_profiles x left join dalbutrack_private.dalbu_audit_admins a on a.user_id=x.user_id
   order by is_owner desc,x.user_id
 loop
  perform dalbutrack_private.dalbu_make_login_alias(p.user_id,case when p.is_owner then 'lemar' else p.display_name end);
 end loop;
end
$$;

create table dalbutrack_private.dalbu_login_limits (
 bucket text primary key, window_start timestamptz not null, attempts integer not null
);
alter table dalbutrack_private.dalbu_login_limits enable row level security;
revoke all on dalbutrack_private.dalbu_login_limits from public,anon,authenticated;
create index dalbu_login_limit_time on dalbutrack_private.dalbu_login_limits(window_start);

create function public.dalbu_login_lookup(login_alias text, alias_key text, device_key text)
returns jsonb language plpgsql volatile security definer set search_path='' as $fn$
declare ts timestamptz:=clock_timestamp(); hits integer; address text;
begin
 if login_alias !~ '^[a-z0-9][a-z0-9._-]{1,39}$'
 or alias_key !~ '^[a-f0-9]{64}$' or device_key !~ '^[a-f0-9]{64}$'
 or login_alias is null or alias_key is null or device_key is null then return jsonb_build_object('allowed',false); end if;
 if random()<0.02 then delete from dalbutrack_private.dalbu_login_limits where window_start<ts-interval '2 days'; end if;
 insert into dalbutrack_private.dalbu_login_limits as l(bucket,window_start,attempts)
 values ('d:'||device_key,ts,1)
 on conflict (bucket) do update set window_start=case when l.window_start<ts-interval '5 minutes' then ts else l.window_start end,
 attempts=case when l.window_start<ts-interval '5 minutes' then 1 else least(l.attempts+1,1000) end returning attempts into hits;
 if hits>50 then return jsonb_build_object('allowed',false); end if;
 insert into dalbutrack_private.dalbu_login_limits as l(bucket,window_start,attempts)
 values ('a:'||alias_key,ts,1)
 on conflict (bucket) do update set window_start=case when l.window_start<ts-interval '5 minutes' then ts else l.window_start end,
 attempts=case when l.window_start<ts-interval '5 minutes' then 1 else least(l.attempts+1,1000) end returning attempts into hits;
 if hits>15 then return jsonb_build_object('allowed',false); end if;
 select u.email into address from dalbutrack_private.dalbu_login_aliases l
 join auth.users u on l.user_id=u.id
 where l.username=login_alias and u.email_confirmed_at is not null
 and exists(select 1 from public.trial_access a where a.user_id=u.id);
 return jsonb_build_object('allowed',true,'email',address);
end
$fn$;
revoke all on function public.dalbu_login_lookup(text,text,text) from public,anon,authenticated;
grant execute on function public.dalbu_login_lookup(text,text,text) to service_role;

create function public.dalbu_me() returns table(username text,display_name text,avatar_data text)
language sql stable security definer set search_path='' as $fn$
 select l.username,p.display_name,p.avatar_data from dalbutrack_private.dalbu_login_aliases l
 join public.dalbu_team_profiles p on p.user_id=l.user_id
 where l.user_id=auth.uid() and exists(select 1 from public.trial_access a where a.user_id=l.user_id);
$fn$;
revoke all on function public.dalbu_me() from public,anon,authenticated;
grant execute on function public.dalbu_me() to authenticated;
commit;

select (select count(*) from dalbutrack_private.dalbu_login_aliases where username='lemar') as admin_alias,
 (select count(*) from dalbutrack_private.dalbu_login_aliases where username='leandro.gonzalez') as leandro_alias,
 has_function_privilege('anon','public.dalbu_login_lookup(text,text,text)','execute') as anon_lookup,
 has_function_privilege('authenticated','public.dalbu_login_lookup(text,text,text)','execute') as member_lookup,
 has_function_privilege('anon','public.dalbu_me()','execute') as anon_profile;
