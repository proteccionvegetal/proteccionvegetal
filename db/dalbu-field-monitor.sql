-- Infectivas field observations only. No initial data or account changes.
begin;
create table public.dalbu_field_events (
 id uuid primary key default gen_random_uuid(),
 created_at timestamptz not null default now(),
 author_id uuid not null default auth.uid(),
 block integer not null check (block between 1 and 4),
 row_no integer not null check (row_no between 1 and 7),
 plant integer not null check (plant between 1 and 28),
 observed_on date not null check (observed_on between date '2000-01-01' and date '2100-12-31'),
 kind text not null,
 status text,
 severity_pct numeric(4,1) check (severity_pct is null or severity_pct > 0 and severity_pct <= 100),
 phenology text,
 category text,
 label text check (label is null or char_length(label) between 1 and 100),
 notes text check (notes is null or char_length(notes) between 1 and 1200),
 photo_data text check (photo_data is null or char_length(photo_data) <= 320000 and photo_data ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$'),
 constraint valid_field_event check (
  (kind = 'assessment' and status is not null and status in ('symptoms','clear','not_assessable')
  and phenology is not null and phenology in ('R1','R2','R3','R4','R5','R6','NO_REGISTRADO')
  and (status = 'symptoms' or severity_pct is null) and category is null and label is null)
  or
  (kind = 'finding' and category is not null and category in ('plaga','enfermedad','dano','inusual','otra')
  and status is null and severity_pct is null and phenology is null and (label is not null or notes is not null or photo_data is not null))
 )
);
alter table public.dalbu_field_events enable row level security;
revoke all on public.dalbu_field_events from public, anon, authenticated;
grant select on public.dalbu_field_events to authenticated;
grant insert (block,row_no,plant,observed_on,kind,status,severity_pct,phenology,category,label,notes,photo_data) on public.dalbu_field_events to authenticated;
-- Reuse the same membership boundary as the existing plant observations,
-- not a public read or a broader logged-in role.
do $$
declare p record;
declare n integer := 0;
begin
 for p in select polname from pg_policy where polrelid = 'public.dalbu_plant_observations'::regclass and polcmd = 'r' and polpermissive
 loop n := n + 1; end loop;
 if n = 0 then raise exception 'Existing Infectivas read policy not found'; end if;
end $$;
create policy field_read on public.dalbu_field_events for select to authenticated using (
 auth.uid() is not null and exists (select 1 from public.trial_access where scope = 'infectivas' and user_id = auth.uid())
);
create policy field_insert on public.dalbu_field_events for insert to authenticated with check (
 author_id = auth.uid() and exists (select 1 from public.trial_access where scope = 'infectivas' and user_id = auth.uid())
);
create index dalbu_field_recent on public.dalbu_field_events(block,row_no,plant,observed_on desc,created_at desc,id desc);
create function public.dalbu_field_latest()
returns table(id uuid, block integer, row_no integer, plant integer, observed_on date, created_at timestamptz, status text, severity_pct numeric)
language sql stable security invoker set search_path='' as $$
 select distinct on(e.block,e.row_no,e.plant) e.id,e.block,e.row_no,e.plant,e.observed_on,e.created_at,e.status,e.severity_pct
 from public.dalbu_field_events e where e.kind='assessment'
 order by e.block,e.row_no,e.plant,e.observed_on desc,e.created_at desc,e.id desc
$$;
create function public.dalbu_field_finding_summary()
returns table(block integer,row_no integer,plant integer,category text,n bigint)
language sql stable security invoker set search_path='' as $$
 select e.block,e.row_no,e.plant,e.category,count(*)
 from public.dalbu_field_events e where e.kind='finding'
 group by e.block,e.row_no,e.plant,e.category
$$;
revoke all on function public.dalbu_field_latest(), public.dalbu_field_finding_summary() from public, anon;
grant execute on function public.dalbu_field_latest(), public.dalbu_field_finding_summary() to authenticated;
alter publication supabase_realtime add table public.dalbu_field_events;
commit;
