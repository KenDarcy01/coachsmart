-- Fitness testing demo: put a REAL team member into a team's demo squad with made-up
-- results (16 Dec 2026, Ken: "add me to the demo data, and add data for me").
--
-- Safe by design:
--  * Only for a team that holds demo data, and only for an active member of that team.
--  * The member row itself is never changed. Only testing rows are added: a
--    testing_demo_players link and results/absences on the team's demo test days.
--  * testing_demo_clear(club) removes all of it: the demo days go (taking these results
--    with them) and the link goes with testing_demo. It never deletes a real member: it
--    deletes only inactive 'DEMO-T%' members.
-- Works for any club and team; the call at the end is Ken's ask (Junior Football).

CREATE OR REPLACE FUNCTION public.testing_demo_add_player(p_team bigint, p_member bigint, p_by text DEFAULT 'demo')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  v_sr boolean;
  v_full text[] := ARRAY['Bodyweight','CMJ','20 m sprint','Hex bar 1RM','Bench press 1RM','Chin-ups','1 km time trial'];
  a double precision := public.testing_demo_rnorm();
  e double precision[] := ARRAY[public.testing_demo_rnorm(), public.testing_demo_rnorm(), public.testing_demo_rnorm(), public.testing_demo_rnorm(), public.testing_demo_rnorm(), public.testing_demo_rnorm(), public.testing_demo_rnorm()];
  bw double precision;
  d record; j int; k int := 0; v_test bigint; v_val double precision; v_res int := 0;
BEGIN
  SELECT level <> 'junior' INTO v_sr FROM public.testing_demo WHERE team_id = p_team;
  IF v_sr IS NULL THEN RAISE EXCEPTION 'Team % holds no demo data', p_team; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.member_team_link WHERE team_id = p_team AND member_id = p_member AND status = 'active') THEN
    RAISE EXCEPTION 'Member % is not an active member of team %', p_member, p_team;
  END IF;
  IF EXISTS (SELECT 1 FROM public.testing_demo_players WHERE member_id = p_member) THEN
    RETURN jsonb_build_object('team_id', p_team, 'member_id', p_member, 'results', 0, 'note', 'already in the demo squad');
  END IF;

  INSERT INTO public.testing_demo_players (member_id, team_id) VALUES (p_member, p_team);
  bw := (CASE WHEN v_sr THEN 83 ELSE 77 END) + 7 * public.testing_demo_rnorm();

  -- Every demo test day already held (the ones the seed gave results), oldest first.
  FOR d IN SELECT td.id, td.tests FROM public.testing_days td
            WHERE td.team_id = p_team AND EXISTS (SELECT 1 FROM public.testing_results r WHERE r.day_id = td.id)
            ORDER BY td.day LOOP
    FOR j IN 1 .. 7 LOOP
      CONTINUE WHEN NOT (v_full[j] = ANY (d.tests));
      SELECT tt.test_id INTO v_test FROM public.testing_team_tests tt JOIN public.testing_tests t ON t.id = tt.test_id
       WHERE tt.team_id = p_team AND t.name = v_full[j];
      CONTINUE WHEN v_test IS NULL;
      v_val := CASE j
        WHEN 1 THEN round((bw - 0.3 * k + 0.8 * public.testing_demo_rnorm())::numeric, 1)
        WHEN 2 THEN round(((CASE WHEN v_sr THEN 40 ELSE 36.5 END) + 4.5 * (0.6 * a + 0.8 * e[2]) + 0.4 * k + 1.5 * public.testing_demo_rnorm())::numeric, 1)
        WHEN 3 THEN round(((CASE WHEN v_sr THEN 3.08 ELSE 3.16 END) - 0.11 * (0.6 * a + 0.8 * e[3]) - 0.01 * k + 0.035 * public.testing_demo_rnorm())::numeric, 2)
        WHEN 4 THEN round((bw * ((CASE WHEN v_sr THEN 2.0 ELSE 1.75 END) + 0.28 * (0.6 * a + 0.8 * e[4])) + 2 * k + 3 * public.testing_demo_rnorm()) / 2.5) * 2.5
        WHEN 5 THEN round((bw * ((CASE WHEN v_sr THEN 1.15 ELSE 1.0 END) + 0.17 * (0.6 * a + 0.8 * e[5])) + 1 * k + 2 * public.testing_demo_rnorm()) / 2.5) * 2.5
        WHEN 6 THEN greatest(2, round(((CASE WHEN v_sr THEN 38 ELSE 30 END) + 11 * (0.6 * a + 0.8 * e[6]) + 1 * k + 2.5 * public.testing_demo_rnorm()) * 2) / 2)
        ELSE round((CASE WHEN v_sr THEN 208 ELSE 215 END) - 11 * (0.6 * a + 0.8 * e[7]) - 1.5 * k + 4 * public.testing_demo_rnorm())
      END;
      INSERT INTO public.testing_results (day_id, member_id, test_id, value, entered_by) VALUES (d.id, p_member, v_test, v_val, p_by)
      ON CONFLICT DO NOTHING;
      v_res := v_res + 1;
    END LOOP;
    k := k + 1;
  END LOOP;
  RETURN jsonb_build_object('team_id', p_team, 'member_id', p_member, 'results', v_res);
END;
$$;
REVOKE ALL ON FUNCTION public.testing_demo_add_player(bigint, bigint, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.testing_demo_add_player(bigint, bigint, text) TO service_role;

-- testing_demo_clear again, with a belt-and-braces guard (Ken: removing the demo must
-- only remove his Junior Football test data): a member who is on any team or linked to
-- a login is never deleted, whatever their code says. Real members in a demo squad lose
-- only their results on the demo test days (those days are deleted) and the demo link.
CREATE OR REPLACE FUNCTION public.testing_demo_clear(p_club bigint)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  v_teams bigint[];
  v_players int; v_tests int;
BEGIN
  SELECT array_agg(team_id) INTO v_teams FROM public.testing_demo WHERE club_id = p_club;
  IF v_teams IS NULL THEN RETURN jsonb_build_object('teams', 0, 'players', 0, 'tests', 0); END IF;

  -- The made-up demo players (their results and absences go with them). Never a real member.
  WITH gone AS (
    DELETE FROM public.members m USING public.testing_demo_players d
     WHERE d.member_id = m.member_id AND d.team_id = ANY (v_teams)
       AND m.status = 'inactive' AND m.unique_member_code LIKE 'DEMO-T%'
       AND NOT EXISTS (SELECT 1 FROM public.member_team_link l WHERE l.member_id = m.member_id)
       AND NOT EXISTS (SELECT 1 FROM public.user_member_link u WHERE u.member_id = m.member_id)
    RETURNING 1)
  SELECT count(*) INTO v_players FROM gone;

  -- The demo teams' testing (set-up, tests list, days and anything entered on them,
  -- including a real member's demo results). Only teams the demo set up: the seed
  -- refuses a team that already had testing.
  DELETE FROM public.testing_teams WHERE team_id = ANY (v_teams);
  DELETE FROM public.testing_demo WHERE team_id = ANY (v_teams);

  -- Tests the demo added, unless something real now uses them.
  WITH gone AS (
    DELETE FROM public.testing_tests x USING public.testing_demo_tests d
     WHERE d.test_id = x.id AND d.club_id = p_club
       AND NOT EXISTS (SELECT 1 FROM public.testing_results r WHERE r.test_id = x.id)
       AND NOT EXISTS (SELECT 1 FROM public.testing_team_tests tt WHERE tt.test_id = x.id)
    RETURNING 1)
  SELECT count(*) INTO v_tests FROM gone;
  DELETE FROM public.testing_demo_tests WHERE club_id = p_club;

  RETURN jsonb_build_object('teams', array_length(v_teams, 1), 'players', v_players, 'tests', v_tests);
END;
$$;
REVOKE ALL ON FUNCTION public.testing_demo_clear(bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.testing_demo_clear(bigint) TO service_role;

-- Ken's ask: Ken Darcy (member 1572) into Junior Football's (113) demo squad.
-- Skipped quietly if the team no longer holds demo data or Ken is no longer on it.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.testing_demo WHERE team_id = 113)
     AND EXISTS (SELECT 1 FROM public.member_team_link WHERE team_id = 113 AND member_id = 1572 AND status = 'active') THEN
    PERFORM public.testing_demo_add_player(113, 1572, 'demo');
  END IF;
END $$;
