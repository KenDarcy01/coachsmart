-- Fitness testing demo data (14 Dec 2026, Ken): made-up players and results so a
-- team's testing can be seen end to end, removable in one go.
--
-- Safe by design:
--  * Demo players are members rows with status 'inactive', NO team link, NO user link
--    and NO squad: no CoachSmart list, roster, attendance, notification or count can
--    see them. Only the testing screens see them, through testing_demo_players.
--  * Only a team with no testing set up can be given demo data, so nothing real is
--    overwritten. While a team holds demo data the sheet/wizard publish leaves its
--    testing alone (testing_publish skips it and says so).
--  * Only coaches and diary admins see a demo team's testing; its real players don't.
--  * testing_demo_clear(club) removes every demo row for the club: the demo players,
--    their results and absences, the demo test days, the team's testing set-up and any
--    tests the demo added that nothing else uses.
-- Works for any club and team (nothing here is Clontarf-specific except the two
-- seed calls at the end, which Ken asked for).

CREATE TABLE IF NOT EXISTS public.testing_demo (
  team_id bigint PRIMARY KEY REFERENCES public.teams (team_id) ON DELETE CASCADE,
  club_id bigint NOT NULL REFERENCES public.clubs (club_id) ON DELETE CASCADE,
  level text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by text
);
CREATE TABLE IF NOT EXISTS public.testing_demo_players (
  member_id bigint PRIMARY KEY REFERENCES public.members (member_id) ON DELETE CASCADE,
  team_id bigint NOT NULL REFERENCES public.testing_demo (team_id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS public.testing_demo_tests (
  test_id bigint PRIMARY KEY REFERENCES public.testing_tests (id) ON DELETE CASCADE,
  club_id bigint NOT NULL
);
ALTER TABLE public.testing_demo ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.testing_demo_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.testing_demo_tests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.testing_demo, public.testing_demo_players, public.testing_demo_tests FROM anon, authenticated;

-- Does the signed-in user coach this team (Coach/Admin/SuperUser on it, or a diary admin for it)?
CREATE OR REPLACE FUNCTION public.testing_caller_coaches(p_team bigint)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT EXISTS (SELECT 1
                   FROM public.user_member_link uml
                   JOIN public.member_team_link mtl ON mtl.member_id = uml.member_id
                   JOIN public.member_team_role_link r ON r.member_team_id = mtl.member_team_id
                   JOIN public.roles ro ON ro.role_id = r.role_id
                  WHERE uml.user_id = auth.uid() AND uml.status = 'active'
                    AND mtl.team_id = p_team AND mtl.status = 'active'
                    AND ro.role_name IN ('Coach', 'Admin', 'SuperUser'))
      OR EXISTS (SELECT 1 FROM public.diary_admins a
                  WHERE lower(a.email) = lower(auth.jwt() ->> 'email')
                    AND (a.team_id IS NULL OR a.team_id = p_team));
$$;
REVOKE ALL ON FUNCTION public.testing_caller_coaches(bigint) FROM PUBLIC, anon, authenticated;

-- As before, except a team holding demo data shows testing to its coaches only.
CREATE OR REPLACE FUNCTION public.diary_extras(p_team bigint)
RETURNS text[]
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT CASE WHEN public.diary_on_team(p_team)
               AND EXISTS (SELECT 1 FROM public.testing_teams tt
                             JOIN public.teams t ON t.team_id = tt.team_id
                            WHERE tt.team_id = p_team AND tt.live AND t.team_juvenile IS NOT TRUE)
               AND (NOT EXISTS (SELECT 1 FROM public.testing_demo d WHERE d.team_id = p_team)
                    OR public.testing_caller_coaches(p_team))
              THEN ARRAY['tests'] ELSE ARRAY[]::text[] END
      || CASE WHEN EXISTS (SELECT 1 FROM public.diary_admins a
                            WHERE lower(a.email) = lower(auth.jwt() ->> 'email')
                              AND (a.team_id IS NULL OR a.team_id = p_team))
              THEN ARRAY['admin'] ELSE ARRAY[]::text[] END;
$$;
REVOKE ALL ON FUNCTION public.diary_extras(bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.diary_extras(bigint) TO authenticated;

-- The coach's list: the team's players; for a team holding demo data, only its demo players.
CREATE OR REPLACE FUNCTION public.testing_roster(p_team bigint)
RETURNS TABLE (member_id bigint, first_name text, last_name text)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT x.member_id, x.first_name, x.last_name FROM (
    SELECT m.member_id, m.first_name, m.last_name
      FROM public.member_team_link mtl
      JOIN public.members m ON m.member_id = mtl.member_id
      JOIN public.member_team_role_link r ON r.member_team_id = mtl.member_team_id
      JOIN public.roles ro ON ro.role_id = r.role_id
     WHERE mtl.team_id = p_team AND mtl.status = 'active' AND ro.role_name = 'Player'
       AND NOT EXISTS (SELECT 1 FROM public.testing_demo d WHERE d.team_id = p_team)
    UNION
    SELECT m.member_id, m.first_name, m.last_name
      FROM public.testing_demo_players d
      JOIN public.members m ON m.member_id = d.member_id
     WHERE d.team_id = p_team
  ) x
  ORDER BY x.first_name, x.last_name;
$$;
REVOKE ALL ON FUNCTION public.testing_roster(bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.testing_roster(bigint) TO service_role;

CREATE OR REPLACE FUNCTION public.testing_publish(p_club bigint, p_tests jsonb, p_teams jsonb, p_by text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  t jsonb;
  v_team bigint;
  v_kept int := 0;
  v_demo bigint[] := ARRAY[]::bigint[];
BEGIN
  INSERT INTO public.testing_tests (club_id, name, unit, better, decimals, how, target,
                                    ic_men_avg, ic_men_sd, ic_women_avg, ic_women_sd, ic_source, pos)
  SELECT p_club, x.v ->> 'name', x.v ->> 'unit', x.v ->> 'better', COALESCE((x.v ->> 'decimals')::int, 1),
         NULLIF(x.v ->> 'how', ''), NULLIF(x.v ->> 'target', ''),
         (x.v ->> 'ic_men_avg')::numeric, (x.v ->> 'ic_men_sd')::numeric,
         (x.v ->> 'ic_women_avg')::numeric, (x.v ->> 'ic_women_sd')::numeric,
         NULLIF(x.v ->> 'ic_source', ''), x.ord::int
    FROM jsonb_array_elements(COALESCE(p_tests, '[]'::jsonb)) WITH ORDINALITY x(v, ord)
  ON CONFLICT (club_id, name) DO UPDATE SET
    unit = EXCLUDED.unit, better = EXCLUDED.better, decimals = EXCLUDED.decimals, how = EXCLUDED.how,
    target = EXCLUDED.target, ic_men_avg = EXCLUDED.ic_men_avg, ic_men_sd = EXCLUDED.ic_men_sd,
    ic_women_avg = EXCLUDED.ic_women_avg, ic_women_sd = EXCLUDED.ic_women_sd,
    ic_source = EXCLUDED.ic_source, pos = EXCLUDED.pos;

  DELETE FROM public.testing_tests x
   WHERE x.club_id = p_club
     AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(COALESCE(p_tests, '[]'::jsonb)) v WHERE v ->> 'name' = x.name)
     AND NOT EXISTS (SELECT 1 FROM public.testing_results r WHERE r.test_id = x.id);

  -- A test the club library now lists belongs to the library, not to demo data.
  DELETE FROM public.testing_demo_tests d
   USING public.testing_tests x
   WHERE x.id = d.test_id AND x.club_id = p_club
     AND EXISTS (SELECT 1 FROM jsonb_array_elements(COALESCE(p_tests, '[]'::jsonb)) v WHERE v ->> 'name' = x.name);

  FOR t IN SELECT * FROM jsonb_array_elements(COALESCE(p_teams, '[]'::jsonb)) LOOP
    v_team := (t ->> 'team_id')::bigint;
    -- A team holding demo data keeps it untouched until the demo data is removed.
    IF EXISTS (SELECT 1 FROM public.testing_demo WHERE team_id = v_team) THEN
      v_demo := v_demo || v_team;
      CONTINUE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.teams WHERE team_id = v_team AND club_id = p_club AND diary) THEN
      RAISE EXCEPTION 'Team % does not have the diary switched on', v_team;
    END IF;

    INSERT INTO public.testing_teams (team_id, live, players_see, published_at, published_by)
    VALUES (v_team, (t ->> 'live')::boolean, t ->> 'players_see', now(), p_by)
    ON CONFLICT (team_id) DO UPDATE SET live = EXCLUDED.live, players_see = EXCLUDED.players_see,
      published_at = now(), published_by = p_by;

    DELETE FROM public.testing_team_tests WHERE team_id = v_team;
    INSERT INTO public.testing_team_tests (team_id, test_id, pos, scored)
    SELECT v_team, x.id, s.ord::int, COALESCE((s.v ->> 'scored')::boolean, true)
      FROM jsonb_array_elements(COALESCE(t -> 'tests', '[]'::jsonb)) WITH ORDINALITY s(v, ord)
      JOIN public.testing_tests x ON x.club_id = p_club AND x.name = s.v ->> 'name';

    INSERT INTO public.testing_days (team_id, day, name, session, tests)
    SELECT v_team, (d ->> 'day')::date, d ->> 'name', NULLIF(d ->> 'session', ''),
           CASE WHEN jsonb_typeof(d -> 'tests') = 'array'
                THEN ARRAY(SELECT jsonb_array_elements_text(d -> 'tests')) END
      FROM jsonb_array_elements(COALESCE(t -> 'days', '[]'::jsonb)) d
    ON CONFLICT (team_id, day) DO UPDATE SET name = EXCLUDED.name, session = EXCLUDED.session, tests = EXCLUDED.tests;

    DELETE FROM public.testing_days x
     WHERE x.team_id = v_team
       AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(COALESCE(t -> 'days', '[]'::jsonb)) d WHERE (d ->> 'day')::date = x.day)
       AND NOT EXISTS (SELECT 1 FROM public.testing_results r WHERE r.day_id = x.id)
       AND NOT EXISTS (SELECT 1 FROM public.testing_absences a WHERE a.day_id = x.id);
    v_kept := v_kept + (SELECT count(*) FROM public.testing_days x
                         WHERE x.team_id = v_team
                           AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(COALESCE(t -> 'days', '[]'::jsonb)) d WHERE (d ->> 'day')::date = x.day));
  END LOOP;

  RETURN jsonb_build_object('days_kept_with_results', v_kept, 'demo_skipped', to_jsonb(v_demo));
END;
$$;
REVOKE ALL ON FUNCTION public.testing_publish(bigint, jsonb, jsonb, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.testing_publish(bigint, jsonb, jsonb, text) TO service_role;

-- A normal random number (mean 0, SD 1).
CREATE OR REPLACE FUNCTION public.testing_demo_rnorm()
RETURNS double precision
LANGUAGE sql VOLATILE
SET search_path = 'public'
AS $$ SELECT sqrt(-2 * ln(1 - random())) * cos(2 * pi() * random()); $$;
REVOKE ALL ON FUNCTION public.testing_demo_rnorm() FROM PUBLIC, anon, authenticated;

-- Give a team demo testing: p_players made-up players, monthly test days for the past
-- three months (results entered, all but the latest approved) and the next three
-- (planned, nothing entered). p_level 'senior' or 'junior' sets realistic numbers.
-- Refuses a juvenile team, a team without the diary, or one that already has testing.
CREATE OR REPLACE FUNCTION public.testing_demo_seed(p_team bigint, p_level text DEFAULT 'senior', p_players int DEFAULT 30, p_by text DEFAULT 'demo')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  v_club bigint;
  v_sr boolean := lower(COALESCE(p_level, 'senior')) <> 'junior';
  v_sat date := current_date - ((extract(isodow FROM current_date)::int + 1) % 7);  -- last Saturday (today if Saturday)
  -- name, unit, better, decimals, how, target, ic men avg/sd, ic women avg/sd, source (as the sheet's Set up testing)
  v_tests jsonb := '[
    ["Bodyweight","kg","none",1,"Before the warm-up, same scales","",84.7,7.9,69.5,5.9,"Men: Boyle et al. 2021, 162 inter-county players. Women: Hughes et al. 2024, 30 inter-county players"],
    ["CMJ","cm","higher",1,"Hands on hips, best of 3","High 30s to 40s",41.1,null,27.3,5.0,"Men: Boyle et al. 2021 (no SD published). Women: U18 inter-county LGFA, Adolescents 2023 (no adult figures found)"],
    ["20 m sprint","s","lower",2,"Standing start, best of 2","Sub 3.0",3.09,null,3.58,0.25,"Men: Boyle et al. 2021 (no SD published). Women: U18 inter-county LGFA, Adolescents 2023"],
    ["Hex bar 1RM","kg","higher",1,"Build up in 3s, then heavy singles","At least bodyweight",null,null,null,null,"David to set"],
    ["Bench press 1RM","kg","higher",1,"Heaviest single, always spotted","High 40s (women)",null,null,null,null,"David to set"],
    ["Chin-ups","points","higher",1,"Points per rep: bodyweight 4, red band 3, black 1, green 0.5","Reps at bodyweight",null,null,null,null,"David to set"],
    ["1 km time trial","m:ss","lower",0,"Pitch loop, one all-out effort","3:50 (women)",null,null,null,null,"David to set"]
  ]'::jsonb;
  v_first text[] := ARRAY['Aaron','Adam','Aidan','Alan','Barry','Brian','Cathal','Cian','Ciarán','Colm','Conor','Darragh','David','Declan','Dylan','Eoin','Evan','Fionn','Gavin','Jack','James','Kevin','Liam','Luke','Mark','Michael','Niall','Oisín','Pádraig','Rory','Ruairí','Ryan','Seán','Shane','Stephen','Tadhg','Tom'];
  v_last  text[] := ARRAY['Brennan','Byrne','Carroll','Clarke','Connolly','Daly','Doyle','Duffy','Farrell','Fitzgerald','Flynn','Gallagher','Healy','Hughes','Kavanagh','Keane','Kelly','Kennedy','Lynch','McCarthy','McGrath','Moran','Murphy','Nolan','O''Brien','O''Connor','O''Neill','O''Reilly','Power','Quinn','Ryan','Walsh','Whelan'];
  v_ids bigint[] := ARRAY[]::bigint[];
  v_test bigint[] := ARRAY[]::bigint[];
  v_days bigint[] := ARRAY[]::bigint[];
  v_names text[] := ARRAY[]::text[];
  v_full text[] := ARRAY['Bodyweight','CMJ','20 m sprint','Hex bar 1RM','Bench press 1RM','Chin-ups','1 km time trial'];
  v_speed text[] := ARRAY['Bodyweight','CMJ','20 m sprint'];
  x jsonb; i int; k int; j int; v_id bigint; v_name text; v_day bigint; v_n text;
  -- per-player: ability, own test factors, bodyweight, how reliably they turn up, injury spell
  a double precision; e double precision[]; bw double precision; turn double precision; inj_from int; inj_len int;
  v_val double precision; v_res int := 0; v_abs int := 0;
BEGIN
  SELECT club_id INTO v_club FROM public.teams WHERE team_id = p_team AND diary AND team_juvenile IS NOT TRUE;
  IF v_club IS NULL THEN RAISE EXCEPTION 'Team % needs the diary on and must not be juvenile', p_team; END IF;
  IF EXISTS (SELECT 1 FROM public.testing_teams WHERE team_id = p_team) THEN
    RAISE EXCEPTION 'Team % already has testing set up, so demo data would mix with real data', p_team;
  END IF;
  p_players := least(greatest(COALESCE(p_players, 30), 5), 60);

  INSERT INTO public.testing_demo (team_id, club_id, level, created_by) VALUES (p_team, v_club, CASE WHEN v_sr THEN 'senior' ELSE 'junior' END, p_by);

  -- Tests: the club's own where it has one by that name, else a new one marked as demo.
  FOR i IN 0 .. jsonb_array_length(v_tests) - 1 LOOP
    x := v_tests -> i;
    SELECT id INTO v_id FROM public.testing_tests WHERE club_id = v_club AND name = x ->> 0;
    IF v_id IS NULL THEN
      INSERT INTO public.testing_tests (club_id, name, unit, better, decimals, how, target, ic_men_avg, ic_men_sd, ic_women_avg, ic_women_sd, ic_source, pos)
      VALUES (v_club, x ->> 0, x ->> 1, x ->> 2, (x ->> 3)::int, NULLIF(x ->> 4, ''), NULLIF(x ->> 5, ''),
              (x ->> 6)::numeric, (x ->> 7)::numeric, (x ->> 8)::numeric, (x ->> 9)::numeric, x ->> 10, 100 + i)
      RETURNING id INTO v_id;
      INSERT INTO public.testing_demo_tests (test_id, club_id) VALUES (v_id, v_club);
    END IF;
    v_test := v_test || v_id;
  END LOOP;

  INSERT INTO public.testing_teams (team_id, live, players_see, published_by) VALUES (p_team, true, 'rank', p_by);
  INSERT INTO public.testing_team_tests (team_id, test_id, pos, scored)
  SELECT p_team, v_test[g.n], g.n, g.n <> 1 FROM generate_series(1, 7) g(n);

  -- Test days, a Saturday every 4 weeks: 4 done (12 weeks back to the last one), 3 planned.
  FOR k IN 0 .. 6 LOOP
    INSERT INTO public.testing_days (team_id, day, name, session, tests, approved_at, approved_by)
    VALUES (p_team, v_sat + (k - 3) * 28,
            CASE WHEN k = 1 OR k = 5 THEN 'Speed and power check' ELSE 'Monthly fitness testing' END,
            CASE WHEN k = 1 OR k = 5 THEN 'Speed and power' ELSE 'Full test battery' END,
            CASE WHEN k = 1 OR k = 5 THEN v_speed ELSE v_full END,
            CASE WHEN k < 3 THEN (v_sat + (k - 3) * 28 + 2)::timestamptz END,
            CASE WHEN k < 3 THEN p_by END)
    RETURNING id INTO v_day;
    v_days := v_days || v_day;
  END LOOP;

  -- Players: unique made-up names, inactive members with no team or login.
  WHILE array_length(v_ids, 1) IS NULL OR array_length(v_ids, 1) < p_players LOOP
    v_name := v_first[1 + floor(random() * array_length(v_first, 1))::int] || '|' || v_last[1 + floor(random() * array_length(v_last, 1))::int];
    CONTINUE WHEN v_name = ANY (v_names);
    v_names := v_names || v_name;
    INSERT INTO public.members (first_name, last_name, status, unique_member_code)
    VALUES (split_part(v_name, '|', 1), split_part(v_name, '|', 2), 'inactive', 'DEMO-T' || p_team || '-' || substr(md5(random()::text || clock_timestamp()::text), 1, 10))
    RETURNING member_id INTO v_id;
    INSERT INTO public.testing_demo_players (member_id, team_id) VALUES (v_id, p_team);
    v_ids := v_ids || v_id;
  END LOOP;

  FOREACH v_id IN ARRAY v_ids LOOP
    a := public.testing_demo_rnorm();
    e := ARRAY[public.testing_demo_rnorm(), public.testing_demo_rnorm(), public.testing_demo_rnorm(), public.testing_demo_rnorm(), public.testing_demo_rnorm(), public.testing_demo_rnorm(), public.testing_demo_rnorm()];
    bw := (CASE WHEN v_sr THEN 83 ELSE 77 END) + 7 * public.testing_demo_rnorm();
    turn := 0.70 + random() * 0.28;                                   -- 70% to 98% turn-up
    inj_from := CASE WHEN random() < 0.15 THEN floor(random() * 4)::int ELSE -1 END;   -- about 1 in 7 picks up an injury
    inj_len := 1 + floor(random() * 2)::int;

    FOR k IN 0 .. 3 LOOP                                              -- the 4 days already done
      IF inj_from >= 0 AND k >= inj_from AND k < inj_from + inj_len THEN
        INSERT INTO public.testing_absences (day_id, member_id, status, entered_by) VALUES (v_days[k + 1], v_id, 'injured', p_by);
        v_abs := v_abs + 1; CONTINUE;
      END IF;
      IF random() > turn THEN
        INSERT INTO public.testing_absences (day_id, member_id, status, entered_by) VALUES (v_days[k + 1], v_id, 'absent', p_by);
        v_abs := v_abs + 1; CONTINUE;
      END IF;
      FOR j IN 1 .. 7 LOOP
        v_n := v_full[j];
        CONTINUE WHEN k = 1 AND NOT (v_n = ANY (v_speed));
        CONTINUE WHEN j > 1 AND random() < 0.04;                     -- the odd test missed (niggle, ran out of time)
        v_val := CASE j
          WHEN 1 THEN round((bw - 0.3 * k + 0.8 * public.testing_demo_rnorm())::numeric, 1)
          WHEN 2 THEN round(((CASE WHEN v_sr THEN 40 ELSE 36.5 END) + 4.5 * (0.6 * a + 0.8 * e[2]) + 0.4 * k + 1.5 * public.testing_demo_rnorm())::numeric, 1)
          WHEN 3 THEN round(((CASE WHEN v_sr THEN 3.08 ELSE 3.16 END) - 0.11 * (0.6 * a + 0.8 * e[3]) - 0.01 * k + 0.035 * public.testing_demo_rnorm())::numeric, 2)
          WHEN 4 THEN round((bw * ((CASE WHEN v_sr THEN 2.0 ELSE 1.75 END) + 0.28 * (0.6 * a + 0.8 * e[4])) + 2 * k + 3 * public.testing_demo_rnorm()) / 2.5) * 2.5
          WHEN 5 THEN round((bw * ((CASE WHEN v_sr THEN 1.15 ELSE 1.0 END) + 0.17 * (0.6 * a + 0.8 * e[5])) + 1 * k + 2 * public.testing_demo_rnorm()) / 2.5) * 2.5
          WHEN 6 THEN greatest(2, round(((CASE WHEN v_sr THEN 38 ELSE 30 END) + 11 * (0.6 * a + 0.8 * e[6]) + 1 * k + 2.5 * public.testing_demo_rnorm()) * 2) / 2)
          ELSE round((CASE WHEN v_sr THEN 208 ELSE 215 END) - 11 * (0.6 * a + 0.8 * e[7]) - 1.5 * k + 4 * public.testing_demo_rnorm())
        END;
        INSERT INTO public.testing_results (day_id, member_id, test_id, value, entered_by) VALUES (v_days[k + 1], v_id, v_test[j], v_val, p_by);
        v_res := v_res + 1;
      END LOOP;
    END LOOP;
  END LOOP;

  RETURN jsonb_build_object('team_id', p_team, 'players', array_length(v_ids, 1), 'days', array_length(v_days, 1), 'results', v_res, 'absences', v_abs);
END;
$$;
REVOKE ALL ON FUNCTION public.testing_demo_seed(bigint, text, int, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.testing_demo_seed(bigint, text, int, text) TO service_role;

-- Remove every bit of a club's demo testing data, in one go (all or nothing).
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

  -- The demo players (their results and absences go with them).
  WITH gone AS (
    DELETE FROM public.members m USING public.testing_demo_players d
     WHERE d.member_id = m.member_id AND d.team_id = ANY (v_teams)
       AND m.status = 'inactive' AND m.unique_member_code LIKE 'DEMO-T%'
    RETURNING 1)
  SELECT count(*) INTO v_players FROM gone;

  -- The demo teams' testing (set-up, tests list, days and anything entered on them).
  -- Only teams the demo set up: the seed refuses a team that already had testing.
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

-- Ken's ask: demo testing for Clontarf Senior Footballers (110) and Junior Football (113).
-- Skipped quietly if either team already has testing.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.testing_teams WHERE team_id = 110) THEN PERFORM public.testing_demo_seed(110, 'senior', 30, 'demo'); END IF;
  IF NOT EXISTS (SELECT 1 FROM public.testing_teams WHERE team_id = 113) THEN PERFORM public.testing_demo_seed(113, 'junior', 30, 'demo'); END IF;
END $$;
