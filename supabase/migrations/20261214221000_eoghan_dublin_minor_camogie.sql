-- Ken 2026-12-14: Eoghan (member 390) coach + admin on Dublin Minor Camogie
-- (team 112, club 12) so he can upload and change session plans.
-- His link 1655 already holds Admin (7) + Coach (8); it was left 'removed'.

update public.member_team_link
   set status = 'active'
 where member_team_id = 1655 and member_id = 390 and team_id = 112;

insert into public.member_team_role_link (member_team_id, role_id)
select 1655, r.role_id
  from (values (7), (8)) as r(role_id)
 where not exists (select 1 from public.member_team_role_link x
                    where x.member_team_id = 1655 and x.role_id = r.role_id);

-- Plan upload gate (plan_import_allowed): users.ai_features OR teams.plan_upload.
update public.teams set plan_upload = true where team_id = 112;
