-- Link the store review demo login (tester@coachsmart.app) to the Clontarf
-- "Test Team" (team 84, fake data only) so reviewers see a working team.
-- Uses the existing "Tester Coachsmart" member 1330; roles Admin + Coach so
-- every feature is visible. Idempotent.
do $$
declare
  v_user uuid := '59e2531a-d325-4a16-893c-c1f95fa98abb';
  v_member bigint := 1330;
  v_team bigint := 84;
  v_mt bigint;
begin
  if not exists (select 1 from auth.users where id = v_user) then
    raise notice 'tester user missing, skipping';
    return;
  end if;

  if not exists (select 1 from public.user_member_link where user_id = v_user and member_id = v_member) then
    insert into public.user_member_link (user_id, member_id, status) values (v_user, v_member, 'active');
  else
    update public.user_member_link set status = 'active' where user_id = v_user and member_id = v_member;
  end if;

  select member_team_id into v_mt from public.member_team_link where member_id = v_member and team_id = v_team limit 1;
  if v_mt is null then
    insert into public.member_team_link (member_id, team_id, status) values (v_member, v_team, 'active')
    returning member_team_id into v_mt;
  else
    update public.member_team_link set status = 'active' where member_team_id = v_mt;
  end if;

  insert into public.member_team_role_link (member_team_id, role_id)
  select v_mt, r from unnest(array[7, 8]) r
  where not exists (select 1 from public.member_team_role_link where member_team_id = v_mt and role_id = r);
end $$;
