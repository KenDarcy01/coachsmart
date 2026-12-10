-- Club training diary (Ken, 2026-12-10): the Clontarf senior diary becomes one
-- diary for any team, at coachsmart.app/clontarf-gaa/diary/.
--
--   teams.diary        per-team switch, off by default. Only Ken turns it on
--                      (a custom option: no way to request it in the app).
--   Players see the plan of each diary team they are an active member of.
--   Diary admins (diary_admins) see a team's dashboard: team_id NULL = every team.
--
-- The plan is written in one club Google Sheet (Director of Sport and S&C
-- director) and published by the diary-sheet-publish edge function, which
-- calls diary_publish_club(). Stored twice on purpose:
--   * as tables, for reporting and a future editor: diary_exercises,
--     diary_sessions, diary_session_items, diary_programmes, diary_team_notes
--   * as the ready-to-draw plan in diary_plan (one row per team per publish,
--     kept as history; the page reads the newest for its team).
--
-- Everything that existed is Clontarf Senior Footballers (team 110): plans,
-- ticks and per-player days are tagged with team 110, and the team is switched on.

-- ---------------------------------------------------------------- switch
ALTER TABLE public.teams ADD COLUMN IF NOT EXISTS diary boolean NOT NULL DEFAULT false;
UPDATE public.teams SET diary = true WHERE team_id = 110;

-- ---------------------------------------------------------------- admins per team
ALTER TABLE public.diary_admins DROP CONSTRAINT IF EXISTS diary_admins_pkey;
ALTER TABLE public.diary_admins ADD COLUMN IF NOT EXISTS id bigint GENERATED ALWAYS AS IDENTITY;
ALTER TABLE public.diary_admins ADD COLUMN IF NOT EXISTS team_id bigint REFERENCES public.teams (team_id) ON DELETE CASCADE;
ALTER TABLE public.diary_admins ADD PRIMARY KEY (id);
CREATE UNIQUE INDEX IF NOT EXISTS diary_admins_email_team ON public.diary_admins (email, COALESCE(team_id, 0));

-- ---------------------------------------------------------------- team on existing rows
ALTER TABLE public.diary_plan ADD COLUMN IF NOT EXISTS team_id bigint REFERENCES public.teams (team_id) ON DELETE CASCADE;
UPDATE public.diary_plan SET team_id = 110 WHERE team_id IS NULL;
ALTER TABLE public.diary_plan ALTER COLUMN team_id SET NOT NULL;
CREATE INDEX IF NOT EXISTS diary_plan_team ON public.diary_plan (team_id, id DESC);
-- The senior plan as published so far, with the settings the club sheet now
-- carries per team: header name, who wrote it, and Monday bodyweight logging.
UPDATE public.diary_plan
   SET plan = plan || '{"programme": "Off-Season", "plan_by": "David Hare, Director of Sport", "bodyweight": true}'::jsonb
 WHERE team_id = 110 AND NOT plan ? 'programme';

ALTER TABLE public.diary_ticks ADD COLUMN IF NOT EXISTS team_id bigint REFERENCES public.teams (team_id) ON DELETE CASCADE;
UPDATE public.diary_ticks SET team_id = 110 WHERE team_id IS NULL;
ALTER TABLE public.diary_ticks ALTER COLUMN team_id SET NOT NULL;
ALTER TABLE public.diary_ticks DROP CONSTRAINT IF EXISTS diary_ticks_pkey;
ALTER TABLE public.diary_ticks ADD PRIMARY KEY (user_id, team_id, day);

ALTER TABLE public.diary_player_days ADD COLUMN IF NOT EXISTS team_id bigint REFERENCES public.teams (team_id) ON DELETE CASCADE;
UPDATE public.diary_player_days SET team_id = 110 WHERE team_id IS NULL;
ALTER TABLE public.diary_player_days ALTER COLUMN team_id SET NOT NULL;
ALTER TABLE public.diary_player_days DROP CONSTRAINT IF EXISTS diary_player_days_pkey;
ALTER TABLE public.diary_player_days ADD PRIMARY KEY (email, team_id, day);

-- ---------------------------------------------------------------- who is on which diary team
-- Diary teams the signed-in user can open: active member of the team, or a
-- diary admin for it (or for every team). Only teams with the diary on.
CREATE OR REPLACE FUNCTION public.diary_team_ids()
RETURNS SETOF bigint
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT t.team_id
    FROM public.teams t
   WHERE t.diary
     AND auth.uid() IS NOT NULL
     AND (
       EXISTS (SELECT 1
                 FROM public.user_member_link uml
                 JOIN public.member_team_link mtl ON mtl.member_id = uml.member_id
                WHERE uml.user_id = auth.uid()
                  AND uml.status = 'active'
                  AND mtl.team_id = t.team_id
                  AND mtl.status = 'active')
       OR EXISTS (SELECT 1 FROM public.diary_admins a
                   WHERE a.email = lower(auth.jwt() ->> 'email')
                     AND (a.team_id IS NULL OR a.team_id = t.team_id))
     );
$$;
REVOKE ALL ON FUNCTION public.diary_team_ids() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.diary_team_ids() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.diary_on_team(p_team bigint)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT EXISTS (SELECT 1 FROM public.diary_team_ids() x WHERE x = p_team);
$$;
REVOKE ALL ON FUNCTION public.diary_on_team(bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.diary_on_team(bigint) TO authenticated, service_role;

-- On any diary team at all (kept by name: the profile policy and old pages use it).
CREATE OR REPLACE FUNCTION public.diary_is_member()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT EXISTS (SELECT 1 FROM public.diary_team_ids());
$$;

-- The picker: my diary teams, with the newest published programme if any.
CREATE OR REPLACE FUNCTION public.diary_my_teams()
RETURNS TABLE (team_id bigint, team_name text, club_id bigint, programme text, plan_from text, plan_to text)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT t.team_id, t.team_name, t.club_id,
         p.plan ->> 'programme',
         (SELECT min(b ->> 'from') FROM jsonb_array_elements(p.plan -> 'blocks') b),
         (SELECT max(b ->> 'to') FROM jsonb_array_elements(p.plan -> 'blocks') b)
    FROM public.teams t
    LEFT JOIN LATERAL (SELECT dp.plan FROM public.diary_plan dp
                        WHERE dp.team_id = t.team_id ORDER BY dp.id DESC LIMIT 1) p ON true
   WHERE t.team_id IN (SELECT public.diary_team_ids())
   ORDER BY t.team_name;
$$;
REVOKE ALL ON FUNCTION public.diary_my_teams() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.diary_my_teams() TO authenticated;

-- A diary team's CoachSmart events between two dates (training, matches, all
-- types), for players of that team. Event details are never returned.
CREATE OR REPLACE FUNCTION public.diary_team_events(p_team bigint, p_from date, p_to date)
RETURNS TABLE (event_id bigint, day text, start text, type text, title text, opposition text,
               meet text, location text, squad text, cancelled boolean)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT e.event_id,
         to_char(e.event_date_time_2, 'YYYY-MM-DD'),
         to_char(e.event_date_time_2, 'HH24:MI'),
         et.event_type,
         NULLIF(btrim(e.event_title), ''),
         NULLIF(btrim(e.opposition), ''),
         NULLIF(btrim(e.meet_time), ''),
         NULLIF(btrim(e.location_name), ''),
         NULLIF(s.squad_name, 'No Team'),
         COALESCE(e.status = 'cancelled', false)
    FROM public.events e
    LEFT JOIN public.event_types et ON et.event_type_id = e.event_type_id
    LEFT JOIN public.squads s ON s.squad_id = e.squad_id
   WHERE public.diary_on_team(p_team)
     AND e.team_id = p_team
     AND e.event_date_time_2 >= p_from
     AND e.event_date_time_2 < p_to + 1
     AND (p_to - p_from) <= 400
     AND COALESCE(e.status, '') <> 'deleted'
   ORDER BY e.event_date_time_2;
$$;
REVOKE ALL ON FUNCTION public.diary_team_events(bigint, date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.diary_team_events(bigint, date, date) TO authenticated;

-- ---------------------------------------------------------------- policies, now per team
DROP POLICY IF EXISTS diary_ticks_team ON public.diary_ticks;
CREATE POLICY diary_ticks_team ON public.diary_ticks AS RESTRICTIVE
  FOR ALL TO authenticated USING (public.diary_on_team(team_id)) WITH CHECK (public.diary_on_team(team_id));
DROP POLICY IF EXISTS diary_plan_team ON public.diary_plan;
CREATE POLICY diary_plan_team ON public.diary_plan AS RESTRICTIVE
  FOR SELECT TO authenticated USING (public.diary_on_team(team_id));
DROP POLICY IF EXISTS diary_player_days_team ON public.diary_player_days;
CREATE POLICY diary_player_days_team ON public.diary_player_days AS RESTRICTIVE
  FOR SELECT TO authenticated USING (public.diary_on_team(team_id));
-- diary_profiles keeps diary_profiles_team (diary_is_member: on any diary team).

-- ---------------------------------------------------------------- the plan as tables
-- RLS on, no policies: only the edge functions (service role) read or write these.
CREATE TABLE IF NOT EXISTS public.diary_exercises (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  club_id bigint NOT NULL REFERENCES public.clubs (club_id) ON DELETE CASCADE,
  name text NOT NULL,
  type text,
  video text,
  cue text,
  UNIQUE (club_id, name)
);

CREATE TABLE IF NOT EXISTS public.diary_sessions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  club_id bigint NOT NULL REFERENCES public.clubs (club_id) ON DELETE CASCADE,
  name text NOT NULL,
  kind text NOT NULL,
  minutes int,
  note text,
  UNIQUE (club_id, name)
);

CREATE TABLE IF NOT EXISTS public.diary_session_items (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session_id bigint NOT NULL REFERENCES public.diary_sessions (id) ON DELETE CASCADE,
  pos int NOT NULL,
  section text,
  section_note text,
  exercise text NOT NULL,
  rest text,
  doses text[] NOT NULL DEFAULT '{}'   -- week 1, week 2, ... (blank weeks already filled in)
);

CREATE TABLE IF NOT EXISTS public.diary_programmes (
  team_id bigint PRIMARY KEY REFERENCES public.teams (team_id) ON DELETE CASCADE,
  name text NOT NULL,
  start_on date NOT NULL,
  weeks int NOT NULL,
  plan_by text,
  pattern jsonb NOT NULL DEFAULT '[]'::jsonb,   -- [{day: 1-7, time, session, note}]
  changes jsonb NOT NULL DEFAULT '[]'::jsonb,   -- [{date, time, session, note}]
  published_at timestamptz NOT NULL DEFAULT now(),
  published_by text
);

CREATE TABLE IF NOT EXISTS public.diary_team_notes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  team_id bigint NOT NULL REFERENCES public.teams (team_id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('note', 'event')),
  from_day date NOT NULL,
  to_day date NOT NULL,
  message text NOT NULL,
  start text,
  location text
);

ALTER TABLE public.diary_exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diary_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diary_session_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diary_programmes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diary_team_notes ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------- publishing
-- One call per publish from the club sheet. p_library = {exercises: [...],
-- sessions: [{name, kind, minutes, note, items: [...]}]} replaces the club's
-- library. p_teams = [{team_id, programme, notes, plan}] writes each team:
-- its programme row, its notes and events, and a new diary_plan row. Teams
-- not in p_teams are left as they were. All or nothing.
CREATE OR REPLACE FUNCTION public.diary_publish_club(p_club bigint, p_library jsonb, p_teams jsonb, p_by text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  t jsonb;
  s jsonb;
  v_team bigint;
  v_session bigint;
  v_ids jsonb := '[]'::jsonb;
  v_id bigint;
BEGIN
  DELETE FROM public.diary_exercises WHERE club_id = p_club;
  INSERT INTO public.diary_exercises (club_id, name, type, video, cue)
  SELECT p_club, e ->> 'name', NULLIF(e ->> 'type', ''), NULLIF(e ->> 'video', ''), NULLIF(e ->> 'cue', '')
    FROM jsonb_array_elements(COALESCE(p_library -> 'exercises', '[]'::jsonb)) e;

  DELETE FROM public.diary_sessions WHERE club_id = p_club;
  FOR s IN SELECT * FROM jsonb_array_elements(COALESCE(p_library -> 'sessions', '[]'::jsonb)) LOOP
    INSERT INTO public.diary_sessions (club_id, name, kind, minutes, note)
    VALUES (p_club, s ->> 'name', s ->> 'kind', NULLIF(s ->> 'minutes', '')::int, NULLIF(s ->> 'note', ''))
    RETURNING id INTO v_session;
    INSERT INTO public.diary_session_items (session_id, pos, section, section_note, exercise, rest, doses)
    SELECT v_session, (i.ord)::int, NULLIF(i.v ->> 'section', ''), NULLIF(i.v ->> 'section_note', ''), i.v ->> 'exercise',
           NULLIF(i.v ->> 'rest', ''), ARRAY(SELECT jsonb_array_elements_text(COALESCE(i.v -> 'doses', '[]'::jsonb)))
      FROM jsonb_array_elements(COALESCE(s -> 'items', '[]'::jsonb)) WITH ORDINALITY i(v, ord);
  END LOOP;

  FOR t IN SELECT * FROM jsonb_array_elements(COALESCE(p_teams, '[]'::jsonb)) LOOP
    v_team := (t ->> 'team_id')::bigint;
    IF NOT EXISTS (SELECT 1 FROM public.teams WHERE team_id = v_team AND club_id = p_club AND diary) THEN
      RAISE EXCEPTION 'Team % does not have the diary switched on', v_team;
    END IF;

    INSERT INTO public.diary_programmes (team_id, name, start_on, weeks, plan_by, pattern, changes, published_at, published_by)
    VALUES (v_team, t -> 'programme' ->> 'name', (t -> 'programme' ->> 'start')::date, (t -> 'programme' ->> 'weeks')::int,
            NULLIF(t -> 'programme' ->> 'plan_by', ''), COALESCE(t -> 'programme' -> 'pattern', '[]'::jsonb),
            COALESCE(t -> 'programme' -> 'changes', '[]'::jsonb), now(), p_by)
    ON CONFLICT (team_id) DO UPDATE SET
      name = EXCLUDED.name, start_on = EXCLUDED.start_on, weeks = EXCLUDED.weeks, plan_by = EXCLUDED.plan_by,
      pattern = EXCLUDED.pattern, changes = EXCLUDED.changes, published_at = now(), published_by = p_by;

    DELETE FROM public.diary_team_notes WHERE team_id = v_team;
    INSERT INTO public.diary_team_notes (team_id, type, from_day, to_day, message, start, location)
    SELECT v_team, n ->> 'type', (n ->> 'from')::date, (n ->> 'to')::date, n ->> 'message',
           NULLIF(n ->> 'start', ''), NULLIF(n ->> 'where', '')
      FROM jsonb_array_elements(COALESCE(t -> 'notes', '[]'::jsonb)) n;

    -- The club sheet has no per-player rows: the old sheet's ones end here.
    DELETE FROM public.diary_player_days WHERE team_id = v_team;

    INSERT INTO public.diary_plan (team_id, plan, published_by) VALUES (v_team, t -> 'plan', p_by)
    RETURNING id INTO v_id;
    v_ids := v_ids || jsonb_build_object('team_id', v_team, 'plan_id', v_id);
  END LOOP;

  RETURN jsonb_build_object('plans', v_ids);
END;
$$;
REVOKE ALL ON FUNCTION public.diary_publish_club(bigint, jsonb, jsonb, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.diary_publish_club(bigint, jsonb, jsonb, text) TO service_role;

-- The old one-team sheet publish wrote plans with no team; it is replaced.
DROP FUNCTION IF EXISTS public.diary_publish(jsonb, jsonb, text);

-- Dashboard: a team's players who have filled in their diary details, with
-- their sign-in email (auth.users). Service role only.
DROP FUNCTION IF EXISTS public.diary_dashboard_players();
CREATE OR REPLACE FUNCTION public.diary_dashboard_players(p_team bigint)
RETURNS TABLE (
  user_id uuid, email text, first_name text, last_name text, phone text,
  date_of_birth date, emergency_name text, emergency_phone text, medical_notes text,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT p.user_id, lower(u.email), p.first_name, p.last_name, p.phone,
         p.date_of_birth, p.emergency_name, p.emergency_phone, p.medical_notes, p.created_at
    FROM public.diary_profiles p
    JOIN auth.users u ON u.id = p.user_id
   WHERE EXISTS (SELECT 1
                   FROM public.user_member_link uml
                   JOIN public.member_team_link mtl ON mtl.member_id = uml.member_id
                  WHERE uml.user_id = p.user_id
                    AND uml.status = 'active'
                    AND mtl.team_id = p_team
                    AND mtl.status = 'active');
$$;
REVOKE ALL ON FUNCTION public.diary_dashboard_players(bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.diary_dashboard_players(bigint) TO service_role;
