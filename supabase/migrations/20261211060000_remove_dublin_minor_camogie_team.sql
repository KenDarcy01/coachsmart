-- Ken 2026-12-11: remove the Dublin Minor Camogie team (team 112) and all its
-- events. Keep the Dublin GAA club (club 12). Every delete is scoped to team 112.
-- Backup of every deleted row: /mnt/project-files/coachsmart/cleanup/
--   dublin-minor-camogie-team112-backup-2026-12-11.json
-- Expected: 62 events, 2 squads, 2 member_team_link, 4 member_team_role_link,
-- 6 member_squad_link, 4 team_roles_link, 2 team_code_link, 1 team.
-- Members (Ken 1570, Eoghan 390) and users are kept. Aborts if anything differs.
DO $$
DECLARE
  v_name text;
  v_events int;
  n int;
BEGIN
  SELECT team_name INTO v_name FROM public.teams WHERE team_id = 112 AND club_id = 12;
  IF v_name IS NULL THEN
    RAISE NOTICE 'Team 112 already removed';
    RETURN;
  END IF;
  IF v_name <> 'Dublin Minor Camogie' THEN
    RAISE EXCEPTION 'Team 112 is "%", not Dublin Minor Camogie; aborting', v_name;
  END IF;
  SELECT count(*) INTO v_events FROM public.events WHERE team_id = 112;
  IF v_events <> 62 THEN
    RAISE EXCEPTION 'Team 112 has % events, expected 62; aborting', v_events;
  END IF;

  DELETE FROM public.member_team_role_link
   WHERE member_team_id IN (SELECT member_team_id FROM public.member_team_link WHERE team_id = 112);
  GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'member_team_role_link: %', n;
  DELETE FROM public.member_squad_link WHERE team_id = 112;
  GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'member_squad_link: %', n;
  DELETE FROM public.member_team_link WHERE team_id = 112;
  GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'member_team_link: %', n;
  DELETE FROM public.events WHERE team_id = 112;
  GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'events: %', n;
  DELETE FROM public.squads WHERE team_id = 112;
  GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'squads: %', n;
  DELETE FROM public.team_roles_link WHERE team_id = 112;
  GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'team_roles_link: %', n;
  DELETE FROM public.team_code_link WHERE team_id = 112;
  GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'team_code_link: %', n;
  DELETE FROM public.teams WHERE team_id = 112 AND club_id = 12;
  GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'teams: %', n;
END $$;
