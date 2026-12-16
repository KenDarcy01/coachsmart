-- Junior Football (team 113) test squad as REAL players (16 Dec 2026, Ken: "add these
-- players to the junior football team alongside me ... set up like real players with
-- real data for the purpose of testing. Then we will delete it all after").
-- Ken says team 113 is a made-up team for now (only Ken and David Hare are on it).
--
-- 1. The 30 made-up demo players of team 113 (members coded DEMO-T113-..., no login)
--    become active members of the team with the Player role, in its No Team squad for
--    each code the team plays, like a player added in the app.
-- 2. The team stops being a demo team: its testing (days, results, absences, tests) stays
--    exactly as it is and is now the team's ordinary testing. Ken's own results stay.
-- 3. testing_test_squad_remove(team) removes it all later in one go: the made-up players
--    (members coded 'DEMO-T<team>-%' with no login, and every row that points at them)
--    and the team's test days with all their results, Ken's included. The team itself,
--    its real members and its testing set-up stay.
-- Nothing outside team 113 changes. Senior Footballers (110) keep their separate demo.

-- Remove a team's made-up test squad and its test results (for any team, any club).
CREATE OR REPLACE FUNCTION public.testing_test_squad_remove(p_team bigint)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  v_ids bigint[]; v_days int;
BEGIN
  -- Only made-up members: the demo code for THIS team, no login link, no user id.
  SELECT array_agg(m.member_id) INTO v_ids
    FROM public.members m
   WHERE m.unique_member_code LIKE 'DEMO-T' || p_team || '-%'
     AND m.user_id IS NULL
     AND NOT EXISTS (SELECT 1 FROM public.user_member_link u WHERE u.member_id = m.member_id)
     AND NOT EXISTS (SELECT 1 FROM public.member_team_link l WHERE l.member_id = m.member_id AND l.team_id <> p_team);
  v_ids := COALESCE(v_ids, ARRAY[]::bigint[]);

  DELETE FROM public.event_attendance WHERE member_id = ANY (v_ids);
  DELETE FROM public.event_checkins WHERE member_id = ANY (v_ids);
  DELETE FROM public.car_pool_detail WHERE member_id = ANY (v_ids);
  DELETE FROM public.match_squad_details WHERE member_id = ANY (v_ids);
  DELETE FROM public.event_user_member_payment WHERE member_id = ANY (v_ids);
  DELETE FROM public.member_squad_link WHERE member_id = ANY (v_ids);
  DELETE FROM public.member_team_role_link r USING public.member_team_link l
   WHERE r.member_team_id = l.member_team_id AND l.member_id = ANY (v_ids);
  DELETE FROM public.member_team_link WHERE member_id = ANY (v_ids);
  DELETE FROM public.members WHERE member_id = ANY (v_ids);   -- their results and absences go too

  -- The team's test days and everything entered on them (the testing set-up stays).
  WITH gone AS (DELETE FROM public.testing_days WHERE team_id = p_team RETURNING 1)
  SELECT count(*) INTO v_days FROM gone;

  RETURN jsonb_build_object('team_id', p_team, 'players', coalesce(array_length(v_ids, 1), 0), 'days', v_days);
END;
$$;
REVOKE ALL ON FUNCTION public.testing_test_squad_remove(bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.testing_test_squad_remove(bigint) TO service_role;

DO $$
DECLARE
  v_team  bigint := 113;
  v_code  text;
  v_squad bigint;
  v_mtl   bigint;
  m       record;
  n       int := 0;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.testing_demo WHERE team_id = v_team) THEN
    RAISE NOTICE 'Team % holds no demo data: nothing to do', v_team; RETURN;
  END IF;
  SELECT team_unique_code INTO v_code FROM public.teams WHERE team_id = v_team AND club_id = 1 AND team_name = 'Clontarf Junior Football';
  IF v_code IS NULL THEN RAISE NOTICE 'Team % is not Clontarf Junior Football: nothing done', v_team; RETURN; END IF;
  SELECT squad_id INTO v_squad FROM public.squads WHERE team_id = v_team AND squad_name = 'No Team' ORDER BY squad_id LIMIT 1;
  IF v_squad IS NULL THEN RAISE EXCEPTION 'Team % has no No Team squad', v_team; END IF;

  FOR m IN SELECT mm.member_id FROM public.testing_demo_players d JOIN public.members mm ON mm.member_id = d.member_id
            WHERE d.team_id = v_team AND mm.unique_member_code LIKE 'DEMO-T' || v_team || '-%' AND mm.user_id IS NULL
              AND NOT EXISTS (SELECT 1 FROM public.user_member_link u WHERE u.member_id = mm.member_id)
              AND NOT EXISTS (SELECT 1 FROM public.member_team_link l WHERE l.member_id = mm.member_id)
  LOOP
    UPDATE public.members SET status = 'active' WHERE member_id = m.member_id;
    INSERT INTO public.member_squad_link (member_id, squad_id, team_id, code_id)
    SELECT m.member_id, v_squad, v_team, ccl.code_id
      FROM public.club_code_link ccl
     WHERE ccl.club_id = 1 AND ccl.team_id IS NULL AND public.team_has_code(v_team, ccl.code_id)
     GROUP BY ccl.code_id;
    INSERT INTO public.member_team_link (member_id, team_id, squad_id, member_team_code, status)
    VALUES (m.member_id, v_team, v_squad, v_code, 'active')
    RETURNING member_team_id INTO v_mtl;
    INSERT INTO public.member_team_role_link (member_team_id, role_id) VALUES (v_mtl, 6);   -- Player
    n := n + 1;
  END LOOP;

  -- No longer a demo team: its testing is now the team's own (the demo-player links,
  -- Ken's included, go with this row; results stay).
  DELETE FROM public.testing_demo WHERE team_id = v_team;
  RAISE NOTICE 'Team %: % made-up players are now Players on the team', v_team, n;
END $$;
