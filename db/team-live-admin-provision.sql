-- Run only on the DalbuTrack project after verifying that this private allowlist
-- contains exactly the already authorized project owner. Refuse ambiguous state.
begin;
do $$
begin
 if (select count(*) from dalbutrack_private.infectivas_material_admins) <> 1 then
  raise exception 'Verify the owner before provisioning the private team-audit role';
 end if;
end $$;
insert into dalbutrack_private.dalbu_audit_admins(user_id)
 select user_id from dalbutrack_private.infectivas_material_admins
 on conflict do nothing;
commit;
