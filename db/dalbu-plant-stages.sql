-- DalbuTrack: reproduce the stage validation applied on 2026-12-14.
-- Only the phenology check changes. No data, access policies or accounts are changed.
-- The existing plant observations table and its legacy check must already exist.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';

alter table public.dalbu_plant_observations
  drop constraint dalbu_plant_valid_stage,
  add constraint dalbu_plant_valid_stage check (
    stage is null or stage in (
      'SEMILLA','VE','V1','V2','V3','V4','V5','V6','V7','V8','V9','V10','V11',
      'V12','V13','V14','V15','V16','V17','V18','V19','V20','V21','V22','VT',
      'R1','R2','R3','R4','R5','R6'
    )
  );

do $verify$
declare
  expr text;
  count_valid integer;
  invalid_rejected boolean;
  null_allowed boolean;
begin
  select pg_get_expr(c.conbin,c.conrelid) into strict expr
  from pg_constraint c
  where c.conrelid = 'public.dalbu_plant_observations'::regclass
    and c.conname = 'dalbu_plant_valid_stage' and c.convalidated;

  execute format(
    'select count(*) from (
       select unnest(array[''SEMILLA'',''VE'',''VT'']
         || array(select ''V''||n from generate_series(1,22) n)
         || array(select ''R''||n from generate_series(1,6) n)) stage
     ) checks where %s', expr
  ) into count_valid;
  execute format('select not (%s) from (select ''R7''::text stage) checks', expr) into invalid_rejected;
  execute format('select (%s) from (select null::text stage) checks', expr) into null_allowed;
  if count_valid <> 31 or invalid_rejected is distinct from true or null_allowed is distinct from true then
    raise exception 'DalbuTrack: stage validation failed';
  end if;
end $verify$;

commit;
