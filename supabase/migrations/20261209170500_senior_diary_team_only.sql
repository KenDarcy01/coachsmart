-- Clontarf senior diary: only members of CoachSmart team 110 "Clontarf Senior
-- Footballers" (active link, via user_member_link) or a diary admin can read
-- the plan or read/write their own profile and ticks (Ken, 2026-12-09).
-- Until now any CoachSmart login could open it. Also adds Eoghan Hannigan
-- (member 390) to team 110 as a Player.

CREATE OR REPLACE FUNCTION public.diary_is_member()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    EXISTS (SELECT 1 FROM public.diary_admins a
             WHERE lower(a.email) = lower(auth.jwt() ->> 'email'))
    OR EXISTS (SELECT 1
                 FROM public.user_member_link uml
                 JOIN public.member_team_link mtl ON mtl.member_id = uml.member_id
                WHERE uml.user_id = auth.uid()
                  AND uml.status = 'active'
                  AND mtl.team_id = 110
                  AND mtl.status = 'active')
  );
$$;
REVOKE ALL ON FUNCTION public.diary_is_member() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.diary_is_member() TO authenticated, service_role;

-- RESTRICTIVE: combined with the existing own-rows policies, so a player
-- still sees only their own rows, and only while on the team.
CREATE POLICY diary_profiles_team ON public.diary_profiles AS RESTRICTIVE
  FOR ALL TO authenticated USING (public.diary_is_member()) WITH CHECK (public.diary_is_member());
CREATE POLICY diary_ticks_team ON public.diary_ticks AS RESTRICTIVE
  FOR ALL TO authenticated USING (public.diary_is_member()) WITH CHECK (public.diary_is_member());
CREATE POLICY diary_plan_team ON public.diary_plan AS RESTRICTIVE
  FOR SELECT TO authenticated USING (public.diary_is_member());
CREATE POLICY diary_player_days_team ON public.diary_player_days AS RESTRICTIVE
  FOR SELECT TO authenticated USING (public.diary_is_member());

-- Eoghan Hannigan onto the senior team as a Player, set up like the
-- squad's other rows (No Team squad 86, team code, codes 1/2/3/6).
DO $$
DECLARE
  v_mtl bigint;
BEGIN
  SELECT member_team_id INTO v_mtl
    FROM public.member_team_link WHERE member_id = 390 AND team_id = 110;

  IF v_mtl IS NULL THEN
    INSERT INTO public.member_team_link (member_id, team_id, squad_id, member_team_code, status)
    VALUES (390, 110, 86, 'TMAAN74', 'active')
    RETURNING member_team_id INTO v_mtl;
  ELSE
    UPDATE public.member_team_link SET status = 'active' WHERE member_team_id = v_mtl;
  END IF;

  INSERT INTO public.member_team_role_link (member_team_id, role_id)
  SELECT v_mtl, 6 WHERE NOT EXISTS (SELECT 1 FROM public.member_team_role_link
                                     WHERE member_team_id = v_mtl AND role_id = 6);

  INSERT INTO public.member_squad_link (member_id, team_id, code_id, squad_id)
  SELECT 390, 110, c, 86 FROM (VALUES (1::bigint), (2::bigint), (3::bigint), (6::bigint)) v(c)
   WHERE NOT EXISTS (SELECT 1 FROM public.member_squad_link
                      WHERE member_id = 390 AND team_id = 110 AND code_id = v.c);
END $$;
