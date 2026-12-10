-- ROLLBACK for migration 20261210060000_club_fence_people_tables (not applied).
-- To undo: copy into supabase/migrations/ with a new timestamp later than every file
-- there, and push to main. Restores "any signed-in user can read" on the 6 people tables
-- (exact definitions taken from the live database on 2026-12-10).

DROP POLICY IF EXISTS users_read_club ON public.users;
DROP POLICY IF EXISTS members_read_club ON public.members;
DROP POLICY IF EXISTS uml_read_club ON public.user_member_link;
DROP POLICY IF EXISTS mtl_read_club ON public.member_team_link;
DROP POLICY IF EXISTS mtrl_read_club ON public.member_team_role_link;
DROP POLICY IF EXISTS msl_read_club ON public.member_squad_link;

CREATE POLICY authenticated_users_can_read ON public.member_squad_link AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_read ON public.member_team_link AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_read ON public.member_team_role_link AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_read ON public.members AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_read ON public.user_member_link AS PERMISSIVE FOR SELECT TO public USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_read ON public.users AS PERMISSIVE FOR SELECT TO public USING ((auth.uid() IS NOT NULL));

-- The helper functions are harmless to keep (part B may use them); drop only if wanted:
-- DROP FUNCTION public.cs_fence_user_ids(), public.cs_fence_member_ids(), public.cs_fence_team_ids(),
--   public.cs_my_club_ids(), public.cs_my_member_ids();
