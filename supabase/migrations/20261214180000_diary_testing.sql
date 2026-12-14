-- Club diary fitness testing (Ken, 2026-12-14). Design doc:
-- https://claude.ai/artifact/JzUj8hQQjJvxTFVXhLjdmc
--
-- Players on a testing team are tested about monthly. The club diary sheet
-- (tools/club-diary-sheet/Code.gs) sets it up: tests are Exercises rows with
-- Type "Test", a test session is a Sessions row with Kind "Test", the Teams tab
-- has Testing (Live/Off) and Players see, and each team tab has a "4 · Test
-- days" section (date + test session). The diary Publish sends it all. Coaches (Coach/Admin/SuperUser on
-- the team in CoachSmart, or a diary admin for it) enter each player's best
-- result on the day; players see results only once a coach approves the day.
-- Scores: T = 50 + 10z against the squad tested that day (population SD; sign
-- flipped where lower is better); TSA = sum of T; also the average T.
--
-- Hidden unless a team is testing: nothing in the diary mentions testing until
-- diary_extras() says the team has it. Juvenile teams cannot be switched on
-- (parental consent is not in place yet).
--
-- All tables: RLS on, no policies. Only the diary-tests edge function (service
-- role) reads or writes them, after checking who is calling.

CREATE TABLE IF NOT EXISTS public.testing_tests (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  club_id bigint NOT NULL REFERENCES public.clubs (club_id) ON DELETE CASCADE,
  name text NOT NULL,
  unit text NOT NULL,                       -- kg, cm, s, reps, points, m:ss (stored in seconds)
  better text NOT NULL CHECK (better IN ('higher', 'lower', 'none')),   -- none = recorded, not scored
  decimals int NOT NULL DEFAULT 1,
  how text,
  target text,
  ic_men_avg numeric, ic_men_sd numeric,
  ic_women_avg numeric, ic_women_sd numeric,
  ic_source text,
  pos int NOT NULL DEFAULT 0,
  UNIQUE (club_id, name)
);

CREATE TABLE IF NOT EXISTS public.testing_teams (
  team_id bigint PRIMARY KEY REFERENCES public.teams (team_id) ON DELETE CASCADE,
  live boolean NOT NULL DEFAULT false,
  players_see text NOT NULL DEFAULT 'own' CHECK (players_see IN ('own', 'rank', 'leaderboard')),
  published_at timestamptz NOT NULL DEFAULT now(),
  published_by text
);

CREATE TABLE IF NOT EXISTS public.testing_team_tests (
  team_id bigint NOT NULL REFERENCES public.testing_teams (team_id) ON DELETE CASCADE,
  test_id bigint NOT NULL REFERENCES public.testing_tests (id) ON DELETE CASCADE,
  pos int NOT NULL DEFAULT 0,
  scored boolean NOT NULL DEFAULT true,     -- counts towards TSA
  PRIMARY KEY (team_id, test_id)
);

CREATE TABLE IF NOT EXISTS public.testing_days (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  team_id bigint NOT NULL REFERENCES public.testing_teams (team_id) ON DELETE CASCADE,
  day date NOT NULL,
  name text NOT NULL,
  session text,            -- the test session done that day (sheet: 4 · Test days)
  tests text[],            -- names of the tests done that day (the test session); NULL = all the team's tests
  approved_at timestamptz,
  approved_by text,
  UNIQUE (team_id, day)
);

-- One best result per player per test per day. Players are CoachSmart members.
CREATE TABLE IF NOT EXISTS public.testing_results (
  day_id bigint NOT NULL REFERENCES public.testing_days (id) ON DELETE CASCADE,
  member_id bigint NOT NULL REFERENCES public.members (member_id) ON DELETE CASCADE,
  test_id bigint NOT NULL REFERENCES public.testing_tests (id) ON DELETE CASCADE,
  value numeric NOT NULL,
  entered_by text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (day_id, member_id, test_id)
);

-- Absent or injured on a test day: left out of that day's averages.
CREATE TABLE IF NOT EXISTS public.testing_absences (
  day_id bigint NOT NULL REFERENCES public.testing_days (id) ON DELETE CASCADE,
  member_id bigint NOT NULL REFERENCES public.members (member_id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('absent', 'injured')),
  entered_by text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (day_id, member_id)
);

ALTER TABLE public.testing_tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.testing_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.testing_team_tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.testing_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.testing_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.testing_absences ENABLE ROW LEVEL SECURITY;

-- No testing for juvenile teams (no parental consent process yet), whoever writes.
CREATE OR REPLACE FUNCTION public.testing_refuse_juvenile()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = 'public'
AS $$
BEGIN
  IF NEW.live AND EXISTS (SELECT 1 FROM public.teams t WHERE t.team_id = NEW.team_id AND t.team_juvenile IS TRUE) THEN
    RAISE EXCEPTION 'Testing is not available for juvenile teams yet' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS testing_refuse_juvenile ON public.testing_teams;
CREATE TRIGGER testing_refuse_juvenile
  BEFORE INSERT OR UPDATE ON public.testing_teams
  FOR EACH ROW EXECUTE FUNCTION public.testing_refuse_juvenile();

-- A team marked juvenile later: testing off and its results deleted.
CREATE OR REPLACE FUNCTION public.testing_team_now_juvenile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  DELETE FROM public.testing_results r USING public.testing_days d WHERE d.id = r.day_id AND d.team_id = NEW.team_id;
  DELETE FROM public.testing_absences a USING public.testing_days d WHERE d.id = a.day_id AND d.team_id = NEW.team_id;
  UPDATE public.testing_teams SET live = false WHERE team_id = NEW.team_id;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.testing_team_now_juvenile() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS testing_team_now_juvenile ON public.teams;
CREATE TRIGGER testing_team_now_juvenile
  AFTER UPDATE OF team_juvenile ON public.teams
  FOR EACH ROW WHEN (NEW.team_juvenile IS TRUE AND OLD.team_juvenile IS DISTINCT FROM TRUE)
  EXECUTE FUNCTION public.testing_team_now_juvenile();

-- What else a diary team has switched on, for the signed-in user. Neutral name and
-- shape on purpose: a team that isn't testing gets an empty list and the diary
-- page never learns that testing exists.
CREATE OR REPLACE FUNCTION public.diary_extras(p_team bigint)
RETURNS text[]
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
  -- 'tests': the team is testing. 'admin': the caller is a diary admin for the team
  -- (or every team), so the diary shows them the Admin button (set-up wizards).
  SELECT CASE WHEN public.diary_on_team(p_team)
               AND EXISTS (SELECT 1 FROM public.testing_teams tt
                             JOIN public.teams t ON t.team_id = tt.team_id
                            WHERE tt.team_id = p_team AND tt.live AND t.team_juvenile IS NOT TRUE)
              THEN ARRAY['tests'] ELSE ARRAY[]::text[] END
      || CASE WHEN EXISTS (SELECT 1 FROM public.diary_admins a
                            WHERE lower(a.email) = lower(auth.jwt() ->> 'email')
                              AND (a.team_id IS NULL OR a.team_id = p_team))
              THEN ARRAY['admin'] ELSE ARRAY[]::text[] END;
$$;
REVOKE ALL ON FUNCTION public.diary_extras(bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.diary_extras(bigint) TO authenticated;

-- Publish from the club diary sheet. p_tests = the club's tests (Exercises, Type Test (by name; a test
-- that has results is never deleted). p_teams = [{team_id, live, players_see,
-- tests: [{name, scored}], days: [{day, name, tests: [names]}]}]. Days dropped from the sheet are
-- deleted only if nothing was entered for them. All or nothing.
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

  FOR t IN SELECT * FROM jsonb_array_elements(COALESCE(p_teams, '[]'::jsonb)) LOOP
    v_team := (t ->> 'team_id')::bigint;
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

  RETURN jsonb_build_object('days_kept_with_results', v_kept);
END;
$$;
REVOKE ALL ON FUNCTION public.testing_publish(bigint, jsonb, jsonb, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.testing_publish(bigint, jsonb, jsonb, text) TO service_role;

-- A team's players for the coach's list: active members with the Player role.
CREATE OR REPLACE FUNCTION public.testing_roster(p_team bigint)
RETURNS TABLE (member_id bigint, first_name text, last_name text)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT DISTINCT m.member_id, m.first_name, m.last_name
    FROM public.member_team_link mtl
    JOIN public.members m ON m.member_id = mtl.member_id
    JOIN public.member_team_role_link r ON r.member_team_id = mtl.member_team_id
    JOIN public.roles ro ON ro.role_id = r.role_id
   WHERE mtl.team_id = p_team
     AND mtl.status = 'active'
     AND ro.role_name = 'Player'
   ORDER BY m.first_name, m.last_name;
$$;
REVOKE ALL ON FUNCTION public.testing_roster(bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.testing_roster(bigint) TO service_role;

-- What a signed-in user is on a team: their member ids there, and whether they
-- coach it (Coach, Admin or SuperUser role on the team, or a diary admin for it).
CREATE OR REPLACE FUNCTION public.testing_whoami(p_user uuid, p_email text, p_team bigint)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT jsonb_build_object(
    'members', COALESCE((SELECT jsonb_agg(DISTINCT mtl.member_id)
                           FROM public.user_member_link uml
                           JOIN public.member_team_link mtl ON mtl.member_id = uml.member_id
                          WHERE uml.user_id = p_user AND uml.status = 'active'
                            AND mtl.team_id = p_team AND mtl.status = 'active'), '[]'::jsonb),
    'coach', EXISTS (SELECT 1
                       FROM public.user_member_link uml
                       JOIN public.member_team_link mtl ON mtl.member_id = uml.member_id
                       JOIN public.member_team_role_link r ON r.member_team_id = mtl.member_team_id
                       JOIN public.roles ro ON ro.role_id = r.role_id
                      WHERE uml.user_id = p_user AND uml.status = 'active'
                        AND mtl.team_id = p_team AND mtl.status = 'active'
                        AND ro.role_name IN ('Coach', 'Admin', 'SuperUser'))
             OR EXISTS (SELECT 1 FROM public.diary_admins a
                         WHERE a.email = lower(p_email) AND (a.team_id IS NULL OR a.team_id = p_team))
  );
$$;
REVOKE ALL ON FUNCTION public.testing_whoami(uuid, text, bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.testing_whoami(uuid, text, bigint) TO service_role;

-- ---------------------------------------------------------------------------
-- Team setup wizard on the diary dashboard (diary admins). A team saved there is
-- "managed on the web": the club sheet's Publish skips it until an admin hands it
-- back (managed_on = 'sheet'). setup = the wizard's answers, including draft
-- notes and a programme kept as a draft, which the published tables don't hold.
-- RLS on, no policies: only the diary-sheet-publish edge function touches it.
CREATE TABLE IF NOT EXISTS public.diary_team_setup (
  team_id bigint PRIMARY KEY REFERENCES public.teams (team_id) ON DELETE CASCADE,
  managed_on text NOT NULL DEFAULT 'web' CHECK (managed_on IN ('web', 'sheet')),
  setup jsonb NOT NULL DEFAULT '{}'::jsonb,
  saved_at timestamptz NOT NULL DEFAULT now(),
  saved_by text
);
ALTER TABLE public.diary_team_setup ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.diary_team_setup FROM anon, authenticated;

-- The club library (exercises, tests, sessions) can also be edited on the diary
-- dashboard (all-team admins). Once it is, library_on = 'web' and the club sheet's
-- Publish uses the database library instead of its Exercises and Sessions tabs,
-- until an admin hands it back. RLS on, no policies (edge functions only).
CREATE TABLE IF NOT EXISTS public.diary_club_setup (
  club_id bigint PRIMARY KEY REFERENCES public.clubs (club_id) ON DELETE CASCADE,
  library_on text NOT NULL DEFAULT 'web' CHECK (library_on IN ('web', 'sheet')),
  saved_at timestamptz NOT NULL DEFAULT now(),
  saved_by text
);
ALTER TABLE public.diary_club_setup ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.diary_club_setup FROM anon, authenticated;
