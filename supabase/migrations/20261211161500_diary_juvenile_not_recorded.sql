-- Club diary (Ken, 2026-12-11): juvenile teams (teams.team_juvenile = true) use
-- the diary as information only. Nothing a juvenile player does is recorded:
--   * ticks and numbers stay on the player's phone (the page never sends them)
--     and the database refuses them here as well, whoever sends them;
--   * no player details (diary_profiles) are asked for or saved for them;
--   * if a team is later marked juvenile, its stored ticks are deleted.
-- Adult teams are unchanged.

-- Refuse ticks for a juvenile team, from the page, the API or the service role.
CREATE OR REPLACE FUNCTION public.diary_ticks_refuse_juvenile()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = 'public'
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.teams t WHERE t.team_id = NEW.team_id AND t.team_juvenile IS TRUE) THEN
    RAISE EXCEPTION 'Diary ticks are not recorded for juvenile teams' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS diary_ticks_refuse_juvenile ON public.diary_ticks;
CREATE TRIGGER diary_ticks_refuse_juvenile
  BEFORE INSERT OR UPDATE ON public.diary_ticks
  FOR EACH ROW EXECUTE FUNCTION public.diary_ticks_refuse_juvenile();

-- A team marked juvenile later: delete what was stored for it.
CREATE OR REPLACE FUNCTION public.diary_team_now_juvenile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  DELETE FROM public.diary_ticks WHERE team_id = NEW.team_id;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.diary_team_now_juvenile() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS diary_team_now_juvenile ON public.teams;
CREATE TRIGGER diary_team_now_juvenile
  AFTER UPDATE OF team_juvenile ON public.teams
  FOR EACH ROW WHEN (NEW.team_juvenile IS TRUE AND OLD.team_juvenile IS DISTINCT FROM TRUE)
  EXECUTE FUNCTION public.diary_team_now_juvenile();

-- Anything already stored for juvenile teams goes now (none expected).
DELETE FROM public.diary_ticks dt USING public.teams t
 WHERE t.team_id = dt.team_id AND t.team_juvenile IS TRUE;

-- Player details only from players on an adult diary team. Existing rows can
-- still be read and deleted by their owner.
CREATE OR REPLACE FUNCTION public.diary_adult_member()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT EXISTS (SELECT 1 FROM public.diary_team_ids() x
                   JOIN public.teams t ON t.team_id = x
                  WHERE t.team_juvenile IS NOT TRUE);
$$;
REVOKE ALL ON FUNCTION public.diary_adult_member() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.diary_adult_member() TO authenticated, service_role;

DROP POLICY IF EXISTS diary_profiles_team ON public.diary_profiles;
CREATE POLICY diary_profiles_team ON public.diary_profiles AS RESTRICTIVE
  FOR ALL TO authenticated USING (public.diary_is_member()) WITH CHECK (public.diary_adult_member());

-- The picker now says which teams are juvenile, so the page keeps their ticks
-- on the phone. (Return type changes, so drop and recreate.)
DROP FUNCTION IF EXISTS public.diary_my_teams();
CREATE FUNCTION public.diary_my_teams()
RETURNS TABLE (team_id bigint, team_name text, club_id bigint, programme text, plan_from text, plan_to text, juvenile boolean)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT t.team_id, t.team_name, t.club_id,
         p.plan ->> 'programme',
         (SELECT min(b ->> 'from') FROM jsonb_array_elements(p.plan -> 'blocks') b),
         (SELECT max(b ->> 'to') FROM jsonb_array_elements(p.plan -> 'blocks') b),
         COALESCE(t.team_juvenile, false)
    FROM public.teams t
    LEFT JOIN LATERAL (SELECT dp.plan FROM public.diary_plan dp
                        WHERE dp.team_id = t.team_id ORDER BY dp.id DESC LIMIT 1) p ON true
   WHERE t.team_id IN (SELECT public.diary_team_ids())
   ORDER BY t.team_name;
$$;
REVOKE ALL ON FUNCTION public.diary_my_teams() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.diary_my_teams() TO authenticated;
