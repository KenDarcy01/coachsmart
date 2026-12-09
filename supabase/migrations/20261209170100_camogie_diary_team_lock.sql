-- Dublin minor camogie diary: only the team can use it (Ken, 2026-12-09).
-- Before this, any signed-in CoachSmart user could open the diary and read the
-- plan. Now a user gets in only if they are an active member of the Dublin Minor
-- Camogie team in CoachSmart (team code TMU6R2A), or a diary admin
-- (camogie_diary_admins). Everyone else sees "not on this team" on the page,
-- RLS returns nothing, and the camogie-diary-events function refuses them.

-- Service-side check for any user (used by the edge functions).
CREATE OR REPLACE FUNCTION public.camogie_diary_allowed(p_uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT p_uid IS NOT NULL AND (
    EXISTS (
      SELECT 1
      FROM public.user_member_link uml
      JOIN public.member_team_link mtl ON mtl.member_id = uml.member_id
      JOIN public.teams t ON t.team_id = mtl.team_id
      WHERE uml.user_id = p_uid
        AND t.team_unique_code = 'TMU6R2A'
        AND COALESCE(uml.status, 'active') = 'active'
        AND COALESCE(mtl.status, 'active') = 'active'
    )
    OR EXISTS (
      SELECT 1
      FROM auth.users u
      JOIN public.camogie_diary_admins a ON a.email = lower(u.email)
      WHERE u.id = p_uid
    )
  );
$$;

REVOKE ALL ON FUNCTION public.camogie_diary_allowed(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.camogie_diary_allowed(uuid) TO service_role;

-- The signed-in user's own check: used by RLS and by the page (rpc).
CREATE OR REPLACE FUNCTION public.camogie_diary_access()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT public.camogie_diary_allowed(auth.uid());
$$;

REVOKE ALL ON FUNCTION public.camogie_diary_access() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.camogie_diary_access() TO authenticated;

-- Every camogie diary policy now also needs team access.
DROP POLICY IF EXISTS camogie_diary_profiles_own ON public.camogie_diary_profiles;
CREATE POLICY camogie_diary_profiles_own ON public.camogie_diary_profiles
  FOR ALL TO authenticated
  USING (user_id = auth.uid() AND public.camogie_diary_access())
  WITH CHECK (user_id = auth.uid() AND public.camogie_diary_access());

DROP POLICY IF EXISTS camogie_diary_ticks_own ON public.camogie_diary_ticks;
CREATE POLICY camogie_diary_ticks_own ON public.camogie_diary_ticks
  FOR ALL TO authenticated
  USING (user_id = auth.uid() AND public.camogie_diary_access())
  WITH CHECK (user_id = auth.uid() AND public.camogie_diary_access());

DROP POLICY IF EXISTS camogie_diary_plan_read ON public.camogie_diary_plan;
CREATE POLICY camogie_diary_plan_read ON public.camogie_diary_plan
  FOR SELECT TO authenticated
  USING (public.camogie_diary_access());

DROP POLICY IF EXISTS camogie_diary_player_days_own ON public.camogie_diary_player_days;
CREATE POLICY camogie_diary_player_days_own ON public.camogie_diary_player_days
  FOR SELECT TO authenticated
  USING (email = lower(auth.jwt() ->> 'email') AND public.camogie_diary_access());
