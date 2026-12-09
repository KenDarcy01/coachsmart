-- Dublin minor camogie diary (coachsmart.app/dublin-gaa/minor-camogie/).
-- A separate copy of the Clontarf senior diary (Ken, 2026-12-09: option 1, keep
-- the two teams fully apart). Same design, its own tables, so nothing here
-- touches the diary_* tables or the senior diary.
--
--   camogie_diary_profiles     a player's details (own row only, RLS)
--   camogie_diary_ticks        one row of ticks per player per day (own rows only)
--   camogie_diary_plan         one row per publish from the coaches' sheet; newest wins
--   camogie_diary_player_days  per-player schedule, notes, extras (read by own email)
--   camogie_diary_admins       who can open the dashboard (no browser access)
--
-- Players sign in with their CoachSmart login. Players are treated as adults
-- for now (Ken, 2026-12-09); parental consent for under-18s is still to be decided.

CREATE TABLE IF NOT EXISTS public.camogie_diary_profiles (
  user_id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  first_name text,
  last_name text,
  phone text,
  date_of_birth date,
  emergency_name text,
  emergency_phone text,
  medical_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.camogie_diary_ticks (
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  day date NOT NULL,
  ticks jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, day)
);

CREATE TABLE IF NOT EXISTS public.camogie_diary_plan (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  published_at timestamptz NOT NULL DEFAULT now(),
  published_by text,
  plan jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS public.camogie_diary_player_days (
  email text NOT NULL,
  day date NOT NULL,
  slots jsonb,            -- null = follow the team plan that day
  notes jsonb NOT NULL DEFAULT '[]'::jsonb,
  extras jsonb NOT NULL DEFAULT '[]'::jsonb,
  PRIMARY KEY (email, day)
);

CREATE TABLE IF NOT EXISTS public.camogie_diary_admins (
  email text PRIMARY KEY CHECK (email = lower(email)),
  added_by text,
  added_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.camogie_diary_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.camogie_diary_ticks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.camogie_diary_plan ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.camogie_diary_player_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.camogie_diary_admins ENABLE ROW LEVEL SECURITY;
-- camogie_diary_admins has no policies: browser roles see nothing.

DROP POLICY IF EXISTS camogie_diary_profiles_own ON public.camogie_diary_profiles;
CREATE POLICY camogie_diary_profiles_own ON public.camogie_diary_profiles
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS camogie_diary_ticks_own ON public.camogie_diary_ticks;
CREATE POLICY camogie_diary_ticks_own ON public.camogie_diary_ticks
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS camogie_diary_plan_read ON public.camogie_diary_plan;
CREATE POLICY camogie_diary_plan_read ON public.camogie_diary_plan
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS camogie_diary_player_days_own ON public.camogie_diary_player_days;
CREATE POLICY camogie_diary_player_days_own ON public.camogie_diary_player_days
  FOR SELECT TO authenticated
  USING (email = lower(auth.jwt() ->> 'email'));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.camogie_diary_profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.camogie_diary_ticks TO authenticated;
GRANT SELECT ON public.camogie_diary_plan TO authenticated;
GRANT SELECT ON public.camogie_diary_player_days TO authenticated;
REVOKE ALL ON public.camogie_diary_admins FROM anon, authenticated;

-- Publish from the sheet: replaces the player rows and adds a new plan version
-- in one transaction. Returns player emails with no CoachSmart login yet.
CREATE OR REPLACE FUNCTION public.camogie_diary_publish(p_plan jsonb, p_players jsonb, p_by text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  v_id bigint;
  v_unmatched jsonb;
BEGIN
  DELETE FROM public.camogie_diary_player_days WHERE true;

  INSERT INTO public.camogie_diary_player_days (email, day, slots, notes, extras)
  SELECT lower(r ->> 'email'), (r ->> 'day')::date,
         CASE WHEN r ? 'slots' AND jsonb_typeof(r -> 'slots') = 'array' THEN r -> 'slots' END,
         COALESCE(r -> 'notes', '[]'::jsonb),
         CASE WHEN jsonb_typeof(r -> 'extras') = 'array' THEN r -> 'extras' ELSE '[]'::jsonb END
  FROM jsonb_array_elements(COALESCE(p_players, '[]'::jsonb)) r;

  INSERT INTO public.camogie_diary_plan (plan, published_by) VALUES (p_plan, p_by)
  RETURNING id INTO v_id;

  SELECT COALESCE(jsonb_agg(e ORDER BY e), '[]'::jsonb) INTO v_unmatched
  FROM (SELECT DISTINCT email AS e FROM public.camogie_diary_player_days) x
  WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE lower(u.email) = x.e);

  RETURN jsonb_build_object('plan_id', v_id, 'unmatched', v_unmatched);
END;
$$;

REVOKE ALL ON FUNCTION public.camogie_diary_publish(jsonb, jsonb, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.camogie_diary_publish(jsonb, jsonb, text) TO service_role;

-- Every player with diary details, with their sign-in email (for the dashboard).
CREATE OR REPLACE FUNCTION public.camogie_diary_dashboard_players()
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
  FROM public.camogie_diary_profiles p
  JOIN auth.users u ON u.id = p.user_id;
$$;

REVOKE ALL ON FUNCTION public.camogie_diary_dashboard_players() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.camogie_diary_dashboard_players() TO service_role;

-- Ken is the first admin; admins add others on the dashboard's Admins tab.
INSERT INTO public.camogie_diary_admins (email, added_by) VALUES ('ken@coachsmart.app', 'setup')
ON CONFLICT (email) DO NOTHING;

-- First plan, so the diary works before anyone publishes from the sheet. It is
-- exactly what the sheet publishes as first set up: 4 blocks and the team's 62
-- CoachSmart events (team 112, Dublin Minor Camogie) as sessions. The next
-- publish from the sheet replaces it. Only added if nothing is published yet.
INSERT INTO public.camogie_diary_plan (plan, published_by)
SELECT $plan${"form":"","weights":"","blocks":[{"n":1,"name":"Pre-season","from":"2026-12-07","to":"2027-01-10","aim":"Build the base: gym midweek, camogie on Fridays and runs and ball work at the weekend. Keep moving over Christmas."},{"n":2,"name":"Challenge games","from":"2027-01-11","to":"2027-02-14","aim":"Challenge games against UCD, Tipperary and Waterford. Keep the gym going between games."},{"n":3,"name":"Leinster","from":"2027-02-15","to":"2027-03-07","aim":"Three Leinster games in three weeks. Recover well between them."},{"n":4,"name":"All-Ireland","from":"2027-03-08","to":"2027-05-09","aim":"Group games against Antrim, Offaly and Laois, then the knockouts. The final is on Sunday 9 May."}],"sessions":{"CAM":{"kind":"pitch","name":"Camogie training","sub":"Pitch session","mins":90,"track":null,"blocks":[]},"SQUAD":{"kind":"pitch","name":"Squad training","sub":"Whole squad on the pitch","mins":90,"track":null,"blocks":[]},"RUNS":{"kind":"run","name":"S&C runs & ball work","sub":"Squad session: running and ball work","mins":75,"track":null,"blocks":[]},"GYM":{"kind":"gym","name":"S&C gym","sub":"Gym session","mins":60,"track":null,"blocks":[]},"G-UCD":{"kind":"match","name":"Challenge game v UCD","sub":"Fr. Meagher Cup","mins":0,"track":null,"blocks":[]},"G-TIPP":{"kind":"match","name":"Challenge game v Tipperary","sub":"Challenge game","mins":0,"track":null,"blocks":[]},"G-WAT":{"kind":"match","name":"Challenge game v Waterford","sub":"Challenge game","mins":0,"track":null,"blocks":[]},"L1":{"kind":"match","name":"Leinster game 1","sub":"Leinster championship · opposition TBC","mins":0,"track":null,"blocks":[]},"L2":{"kind":"match","name":"Leinster game 2","sub":"Leinster championship · opposition TBC","mins":0,"track":null,"blocks":[]},"L3":{"kind":"match","name":"Leinster game 3","sub":"Leinster championship · opposition TBC","mins":0,"track":null,"blocks":[]},"AI1":{"kind":"match","name":"All-Ireland v Antrim","sub":"All-Ireland group game 1","mins":0,"track":null,"blocks":[]},"AI2":{"kind":"match","name":"All-Ireland v Offaly","sub":"All-Ireland group game 2","mins":0,"track":null,"blocks":[]},"AI3":{"kind":"match","name":"All-Ireland v Laois","sub":"All-Ireland group game 3","mins":0,"track":null,"blocks":[]},"AI-QF":{"kind":"match","name":"All-Ireland quarter-final","sub":"Opposition TBC","mins":0,"track":null,"blocks":[]},"AI-SF":{"kind":"match","name":"All-Ireland semi-final","sub":"Opposition TBC","mins":0,"track":null,"blocks":[]},"AI-F":{"kind":"match","name":"All-Ireland final","sub":"Opposition TBC","mins":0,"track":null,"blocks":[]}},"days":{"2026-12-11":[{"t":"19:00","code":"CAM"}],"2026-12-13":[{"t":"15:00","code":"RUNS"}],"2026-12-16":[{"t":"19:00","code":"GYM"}],"2026-12-18":[{"t":"19:00","code":"CAM"}],"2026-12-20":[{"t":"15:00","code":"RUNS"}],"2026-12-23":[{"t":"19:00","code":"GYM"}],"2026-12-30":[{"t":"19:00","code":"GYM"}],"2027-01-03":[{"t":"15:00","code":"RUNS"}],"2027-01-06":[{"t":"19:00","code":"GYM"}],"2027-01-08":[{"t":"19:00","code":"SQUAD"}],"2027-01-10":[{"t":"15:00","code":"RUNS"}],"2027-01-12":[{"t":"19:00","code":"G-UCD"}],"2027-01-13":[{"t":"19:00","code":"GYM"}],"2027-01-15":[{"t":"19:00","code":"CAM"}],"2027-01-17":[{"t":"15:00","code":"RUNS"}],"2027-01-20":[{"t":"19:00","code":"GYM"}],"2027-01-22":[{"t":"19:00","code":"CAM"}],"2027-01-24":[{"t":"15:00","code":"SQUAD"}],"2027-01-27":[{"t":"19:00","code":"GYM"}],"2027-01-29":[{"t":"19:00","code":"CAM"}],"2027-01-30":[{"t":"15:00","code":"G-TIPP"}],"2027-01-31":[{"t":"15:00","code":"SQUAD"}],"2027-02-03":[{"t":"19:00","code":"GYM"}],"2027-02-05":[{"t":"19:00","code":"CAM"}],"2027-02-06":[{"t":"15:00","code":"G-WAT"}],"2027-02-07":[{"t":"15:00","code":"SQUAD"}],"2027-02-10":[{"t":"19:00","code":"GYM"}],"2027-02-12":[{"t":"19:00","code":"CAM"}],"2027-02-14":[{"t":"15:00","code":"CAM"}],"2027-02-17":[{"t":"19:00","code":"GYM"}],"2027-02-19":[{"t":"19:00","code":"CAM"}],"2027-02-21":[{"t":"15:00","code":"L1"}],"2027-02-24":[{"t":"19:00","code":"GYM"}],"2027-02-26":[{"t":"19:00","code":"CAM"}],"2027-02-28":[{"t":"15:00","code":"L2"}],"2027-03-03":[{"t":"19:00","code":"GYM"}],"2027-03-05":[{"t":"19:00","code":"CAM"}],"2027-03-07":[{"t":"15:00","code":"L3"}],"2027-03-10":[{"t":"19:00","code":"GYM"}],"2027-03-12":[{"t":"19:00","code":"CAM"}],"2027-03-14":[{"t":"15:00","code":"AI1"}],"2027-03-17":[{"t":"19:00","code":"GYM"}],"2027-03-19":[{"t":"19:00","code":"CAM"}],"2027-03-21":[{"t":"15:00","code":"AI2"}],"2027-03-24":[{"t":"19:00","code":"GYM"}],"2027-03-26":[{"t":"19:00","code":"CAM"}],"2027-03-31":[{"t":"19:00","code":"GYM"}],"2027-04-02":[{"t":"19:00","code":"CAM"}],"2027-04-04":[{"t":"15:00","code":"AI3"}],"2027-04-07":[{"t":"19:00","code":"GYM"}],"2027-04-09":[{"t":"19:00","code":"CAM"}],"2027-04-11":[{"t":"15:00","code":"AI-QF"}],"2027-04-14":[{"t":"19:00","code":"GYM"}],"2027-04-16":[{"t":"19:00","code":"CAM"}],"2027-04-21":[{"t":"19:00","code":"GYM"}],"2027-04-23":[{"t":"19:00","code":"CAM"}],"2027-04-25":[{"t":"15:00","code":"AI-SF"}],"2027-04-28":[{"t":"19:00","code":"GYM"}],"2027-04-30":[{"t":"19:00","code":"CAM"}],"2027-05-05":[{"t":"19:00","code":"GYM"}],"2027-05-07":[{"t":"19:00","code":"CAM"}],"2027-05-09":[{"t":"15:00","code":"AI-F"}]},"notes":{"2026-12-07":["Welcome to the diary. Times and venues are still to be confirmed: check CoachSmart for the latest."],"2026-12-08":["Welcome to the diary. Times and venues are still to be confirmed: check CoachSmart for the latest."],"2026-12-09":["Welcome to the diary. Times and venues are still to be confirmed: check CoachSmart for the latest."],"2026-12-10":["Welcome to the diary. Times and venues are still to be confirmed: check CoachSmart for the latest."],"2026-12-11":["Welcome to the diary. Times and venues are still to be confirmed: check CoachSmart for the latest."],"2026-12-12":["Welcome to the diary. Times and venues are still to be confirmed: check CoachSmart for the latest."],"2026-12-13":["Welcome to the diary. Times and venues are still to be confirmed: check CoachSmart for the latest."],"2026-12-14":["Welcome to the diary. Times and venues are still to be confirmed: check CoachSmart for the latest."],"2026-12-15":["Welcome to the diary. Times and venues are still to be confirmed: check CoachSmart for the latest."],"2026-12-16":["Welcome to the diary. Times and venues are still to be confirmed: check CoachSmart for the latest."],"2026-12-17":["Welcome to the diary. Times and venues are still to be confirmed: check CoachSmart for the latest."],"2026-12-18":["Welcome to the diary. Times and venues are still to be confirmed: check CoachSmart for the latest."],"2026-12-19":["Welcome to the diary. Times and venues are still to be confirmed: check CoachSmart for the latest."],"2026-12-20":["Welcome to the diary. Times and venues are still to be confirmed: check CoachSmart for the latest."]},"extras":{}}$plan$::jsonb, 'setup: from CoachSmart events'
WHERE NOT EXISTS (SELECT 1 FROM public.camogie_diary_plan);
