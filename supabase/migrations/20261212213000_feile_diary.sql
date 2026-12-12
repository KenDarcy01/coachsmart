-- Féile 2027 diary (Clontarf Girls 2012, team 75), Ken 2026-12-12: the same
-- setup as the club training diary, kept separate from it.
--
--   * The plan is written in the Féile Google Sheet and published by the
--     feile-diary-publish edge function: one feile_diary_plan row per publish
--     (history kept), the page reads the newest.
--   * The girls are juveniles: nothing is recorded about them. There is no
--     ticks table and no profile table; ticks stay on the phone.
--   * Who can open it: a signed-in CoachSmart user who is an active member of
--     team 75, or a Féile diary admin. Checked here, not just on the page.
--   * teams.diary stays off for team 75 (that switch belongs to the club diary).

CREATE TABLE IF NOT EXISTS public.feile_diary_plan (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  team_id bigint NOT NULL REFERENCES public.teams (team_id) ON DELETE CASCADE,
  plan jsonb NOT NULL,
  published_at timestamptz NOT NULL DEFAULT now(),
  published_by text
);
CREATE INDEX IF NOT EXISTS feile_diary_plan_team ON public.feile_diary_plan (team_id, id DESC);

CREATE TABLE IF NOT EXISTS public.feile_diary_admins (
  email text PRIMARY KEY CHECK (email = lower(email))
);
INSERT INTO public.feile_diary_admins (email) VALUES ('ken@coachsmart.app') ON CONFLICT DO NOTHING;

-- RLS on, no policies: only the functions below and the edge function read or write these.
ALTER TABLE public.feile_diary_plan ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feile_diary_admins ENABLE ROW LEVEL SECURITY;

-- May the signed-in user open the Féile diary?
CREATE OR REPLACE FUNCTION public.feile_diary_ok()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    EXISTS (SELECT 1
              FROM public.user_member_link uml
              JOIN public.member_team_link mtl ON mtl.member_id = uml.member_id
             WHERE uml.user_id = auth.uid()
               AND uml.status = 'active'
               AND mtl.team_id = 75
               AND mtl.status = 'active')
    OR EXISTS (SELECT 1 FROM public.feile_diary_admins a WHERE a.email = lower(auth.jwt() ->> 'email'))
  );
$$;
REVOKE ALL ON FUNCTION public.feile_diary_ok() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.feile_diary_ok() TO authenticated;

-- The newest published plan (NULL before the first publish or when not allowed).
CREATE OR REPLACE FUNCTION public.feile_diary_plan()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT p.plan || jsonb_build_object('published_at', p.published_at)
    FROM public.feile_diary_plan p
   WHERE public.feile_diary_ok() AND p.team_id = 75
   ORDER BY p.id DESC
   LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.feile_diary_plan() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.feile_diary_plan() TO authenticated;

-- Team 75's CoachSmart events between two dates, all types. Event details
-- (which can hold the girls' names) are never returned.
CREATE OR REPLACE FUNCTION public.feile_diary_events(p_from date, p_to date)
RETURNS TABLE (event_id bigint, day text, start text, type text, code text, title text, opposition text,
               meet text, location text, squad text, cancelled boolean)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT e.event_id,
         to_char(e.event_date_time_2, 'YYYY-MM-DD'),
         to_char(e.event_date_time_2, 'HH24:MI'),
         et.event_type,
         ec.event_code,
         NULLIF(btrim(e.event_title), ''),
         NULLIF(btrim(e.opposition), ''),
         NULLIF(btrim(e.meet_time), ''),
         NULLIF(btrim(e.location_name), ''),
         NULLIF(s.squad_name, 'No Team'),
         COALESCE(e.status = 'cancelled', false)
    FROM public.events e
    LEFT JOIN public.event_types et ON et.event_type_id = e.event_type_id
    LEFT JOIN public.event_codes ec ON ec.code_id = e.event_code_id
    LEFT JOIN public.squads s ON s.squad_id = e.squad_id
   WHERE public.feile_diary_ok()
     AND e.team_id = 75
     AND e.event_date_time_2 >= p_from
     AND e.event_date_time_2 < p_to + 1
     AND (p_to - p_from) <= 400
     AND COALESCE(e.status, '') <> 'deleted'
   ORDER BY e.event_date_time_2;
$$;
REVOKE ALL ON FUNCTION public.feile_diary_events(date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.feile_diary_events(date, date) TO authenticated;
