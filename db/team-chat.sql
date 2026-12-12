begin;

create table if not exists public.dalbu_chat_messages (
  id uuid primary key default gen_random_uuid(),
  scope text not null,
  author_id uuid references auth.users(id) on delete set null,
  author_name text not null check (char_length(author_name) between 1 and 120),
  body text not null check (char_length(body) between 1 and 1200),
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists dalbu_chat_history on public.dalbu_chat_messages(scope, created_at desc, id desc);
alter table public.dalbu_chat_messages enable row level security;
revoke all on public.dalbu_chat_messages from public, anon, authenticated;
grant select on public.dalbu_chat_messages to authenticated;

create or replace function public.dalbu_chat_can_read(chat_scope text) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (
    select 1 from public.trial_access a where a.user_id=auth.uid() and a.scope=chat_scope
  );
$$;
revoke all on function public.dalbu_chat_can_read(text) from public, anon, authenticated;
grant execute on function public.dalbu_chat_can_read(text) to authenticated;
drop policy if exists dalbu_chat_exact_scope on public.dalbu_chat_messages;
create policy dalbu_chat_exact_scope on public.dalbu_chat_messages for select to authenticated
using (public.dalbu_chat_can_read(scope));

create or replace function public.dalbu_chat_send(chat_scope text, message_text text)
returns public.dalbu_chat_messages
language plpgsql security definer set search_path = '' as $$
declare
  member_id uuid := auth.uid();
  display text;
  clean_text text := pg_catalog.regexp_replace(message_text, '^[[:space:]]+|[[:space:]]+$', '', 'g');
  item public.dalbu_chat_messages;
begin
  if not public.dalbu_chat_can_read(chat_scope) then
    raise exception 'Chat scope denied' using errcode='42501';
  end if;
  if clean_text is null or pg_catalog.char_length(clean_text) not between 1 and 1200 then
    raise exception 'Invalid chat message' using errcode='22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('dalbu-chat:' || member_id::text, 0));
  if exists (select 1 from public.dalbu_chat_messages m where m.author_id=member_id and m.created_at > pg_catalog.clock_timestamp()-interval '2 seconds') then
    raise exception 'Chat rate limited' using errcode='P0001';
  end if;
  select pg_catalog.left(nullif(pg_catalog.btrim(p.display_name),''),120) into display
    from public.dalbu_team_profiles p where p.user_id=member_id;
  insert into public.dalbu_chat_messages(scope,author_id,author_name,body)
  values (chat_scope,member_id,coalesce(display,'Integrante'),clean_text) returning * into item;
  return item;
end;
$$;
revoke all on function public.dalbu_chat_send(text,text) from public, anon, authenticated;
grant execute on function public.dalbu_chat_send(text,text) to authenticated;

create index if not exists dalbu_chat_author_rate on public.dalbu_chat_messages(author_id,created_at desc);
do $$ begin
  if exists (select 1 from pg_catalog.pg_publication where pubname='supabase_realtime')
     and not exists (select 1 from pg_catalog.pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='dalbu_chat_messages') then
    alter publication supabase_realtime add table public.dalbu_chat_messages;
  end if;
end $$;
commit;
