-- Club fence part A (Ken "Ship part A, then B", 2026-12-10).
-- Signed-in users can read people rows only from their own clubs (plus themselves and
-- the members linked to them). Before this, any signed-in user could read every club.
-- SECURITY DEFINER functions, edge functions (service_role) and crons are not affected.
-- Undo: supabase/rollbacks/undo_20261210060000_club_fence_people_tables.sql

-- Members linked to the caller (as parent/guardian via user_member_link, or members.user_id).
CREATE OR REPLACE FUNCTION public.cs_my_member_ids()
RETURNS bigint[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(array_agg(DISTINCT x.member_id), '{}') FROM (
    SELECT uml.member_id FROM user_member_link uml WHERE uml.user_id = auth.uid()
    UNION
    SELECT m.member_id FROM members m WHERE m.user_id = auth.uid()
  ) x;
$$;

-- Clubs the caller belongs to: an active team link of one of their members, or an
-- active club officer role. Pending or removed team links don't count.
CREATE OR REPLACE FUNCTION public.cs_my_club_ids()
RETURNS bigint[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(array_agg(DISTINCT x.club_id), '{}') FROM (
    SELECT t.club_id
      FROM member_team_link mtl JOIN teams t ON t.team_id = mtl.team_id
     WHERE mtl.status = 'active' AND t.club_id IS NOT NULL
       AND mtl.member_id = ANY (public.cs_my_member_ids())
    UNION
    SELECT co.club_id FROM club_officers co
     WHERE co.user_id = auth.uid() AND co.is_active AND co.club_id IS NOT NULL
  ) x;
$$;

-- Teams of the caller's clubs.
CREATE OR REPLACE FUNCTION public.cs_fence_team_ids()
RETURNS bigint[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(array_agg(t.team_id), '{}') FROM teams t
   WHERE t.club_id = ANY (public.cs_my_club_ids());
$$;

-- Members the caller may see: their own, plus anyone on a team of their clubs.
CREATE OR REPLACE FUNCTION public.cs_fence_member_ids()
RETURNS bigint[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(array_agg(DISTINCT x.member_id), '{}') FROM (
    SELECT unnest(public.cs_my_member_ids()) AS member_id
    UNION
    SELECT mtl.member_id FROM member_team_link mtl
     WHERE mtl.team_id = ANY (public.cs_fence_team_ids())
  ) x;
$$;

-- Users the caller may see: themselves, users linked to visible members, and officers
-- of their clubs.
CREATE OR REPLACE FUNCTION public.cs_fence_user_ids()
RETURNS uuid[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH fm AS (SELECT unnest(public.cs_fence_member_ids()) AS member_id)
  SELECT coalesce(array_agg(DISTINCT x.user_id), '{}') FROM (
    SELECT auth.uid() AS user_id WHERE auth.uid() IS NOT NULL
    UNION
    SELECT uml.user_id FROM user_member_link uml JOIN fm ON fm.member_id = uml.member_id
    UNION
    SELECT m.user_id FROM members m JOIN fm ON fm.member_id = m.member_id WHERE m.user_id IS NOT NULL
    UNION
    SELECT co.user_id FROM club_officers co
     WHERE co.is_active AND co.club_id = ANY (public.cs_my_club_ids())
  ) x;
$$;

REVOKE EXECUTE ON FUNCTION public.cs_my_member_ids(), public.cs_my_club_ids(), public.cs_fence_team_ids(),
  public.cs_fence_member_ids(), public.cs_fence_user_ids() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cs_my_member_ids(), public.cs_my_club_ids(), public.cs_fence_team_ids(),
  public.cs_fence_member_ids(), public.cs_fence_user_ids() TO authenticated, service_role;

-- Read rules (replace "any signed-in user can read").
DROP POLICY IF EXISTS authenticated_users_can_read ON public.users;
CREATE POLICY users_read_club ON public.users FOR SELECT TO authenticated
  USING (user_id = ANY ((SELECT public.cs_fence_user_ids())::uuid[]));

DROP POLICY IF EXISTS authenticated_users_can_read ON public.members;
CREATE POLICY members_read_club ON public.members FOR SELECT TO authenticated
  USING (member_id = ANY ((SELECT public.cs_fence_member_ids())::bigint[]));

DROP POLICY IF EXISTS authenticated_users_can_read ON public.user_member_link;
CREATE POLICY uml_read_club ON public.user_member_link FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR member_id = ANY ((SELECT public.cs_fence_member_ids())::bigint[]));

DROP POLICY IF EXISTS authenticated_users_can_read ON public.member_team_link;
CREATE POLICY mtl_read_club ON public.member_team_link FOR SELECT TO authenticated
  USING (team_id = ANY ((SELECT public.cs_fence_team_ids())::bigint[])
      OR member_id = ANY ((SELECT public.cs_my_member_ids())::bigint[]));

DROP POLICY IF EXISTS authenticated_users_can_read ON public.member_team_role_link;
CREATE POLICY mtrl_read_club ON public.member_team_role_link FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.member_team_link mtl
                  WHERE mtl.member_team_id = member_team_role_link.member_team_id));

DROP POLICY IF EXISTS authenticated_users_can_read ON public.member_squad_link;
CREATE POLICY msl_read_club ON public.member_squad_link FOR SELECT TO authenticated
  USING (team_id = ANY ((SELECT public.cs_fence_team_ids())::bigint[])
      OR member_id = ANY ((SELECT public.cs_my_member_ids())::bigint[]));
