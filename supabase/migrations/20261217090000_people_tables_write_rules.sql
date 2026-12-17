-- Security step 4 (2026-12-17): write rules on the people tables.
-- Before: any signed-in user could insert, change or delete rows in members, member_team_link,
-- member_team_role_link, member_squad_link, user_member_link (so could add themselves to any
-- team and give themselves Admin), plus games and user_game_link. Joins, approvals and new
-- children go through checked server functions (SECURITY DEFINER, unaffected); these rules
-- allow only the direct writes v2/v3 still make:
--   v2 team_members / attendee_list_admins: squad links (staff)      -> level 20+ or officer
--   v2 member_details: member names (parent/staff), add role         -> own child (Player only) or admin/officer
--   v2 user_member_details: remove own child (role links, team link, parent links, member)
--   v2 join_team: link self to a member by code                      -> self only, never a staff record someone already uses
--   v2 create_team: team_roles_link for the brand-new team
--   v2 game_details: user_game_link own rows; v3 teamsheet: members.name_translated (coach)
-- Undo: supabase/rollbacks/undo_20261217090000_people_tables_write_rules.sql

-- Caller is staff (>= level) on any active team of the member, or an officer of its club.
CREATE OR REPLACE FUNCTION public.cs_ok_member_staff(p_member_id bigint, p_min_level integer)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NULL OR EXISTS (
    SELECT 1 FROM member_team_link mtl
     WHERE mtl.member_id = p_member_id AND mtl.status <> 'removed'
       AND public.cs_ok_team_staff(mtl.team_id, p_min_level));
$$;
-- A member someone else already uses that holds a staff role (FLO and up): linking
-- yourself to it would hand you their access. An unclaimed staff record (set up for a
-- coach to claim by code) is still linkable.
CREATE OR REPLACE FUNCTION public.cs_member_is_staff(p_member_id bigint)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM member_team_link mtl
      JOIN member_team_role_link mtrl ON mtrl.member_team_id = mtl.member_team_id
      JOIN roles r ON r.role_id = mtrl.role_id
     WHERE mtl.member_id = p_member_id AND r.role_level >= 20)
  AND EXISTS (
    SELECT 1 FROM user_member_link uml
     WHERE uml.member_id = p_member_id AND uml.user_id IS DISTINCT FROM auth.uid()
       AND coalesce(uml.status, 'active') <> 'removed');
$$;
-- Team and member of a member_team_link row (role links point at it).
CREATE OR REPLACE FUNCTION public.cs_mtl_team(p_member_team_id bigint)
RETURNS bigint LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT team_id FROM member_team_link WHERE member_team_id = p_member_team_id;
$$;
CREATE OR REPLACE FUNCTION public.cs_mtl_member(p_member_team_id bigint)
RETURNS bigint LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT member_id FROM member_team_link WHERE member_team_id = p_member_team_id;
$$;
CREATE OR REPLACE FUNCTION public.cs_role_level(p_role_id bigint)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT role_level::integer FROM roles WHERE role_id = p_role_id;
$$;
REVOKE EXECUTE ON FUNCTION public.cs_ok_member_staff(bigint, integer), public.cs_member_is_staff(bigint),
  public.cs_mtl_team(bigint), public.cs_mtl_member(bigint), public.cs_role_level(bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cs_ok_member_staff(bigint, integer), public.cs_member_is_staff(bigint),
  public.cs_mtl_team(bigint), public.cs_mtl_member(bigint), public.cs_role_level(bigint) TO authenticated, service_role;

-- members
DROP POLICY IF EXISTS authenticated_users_can_insert ON public.members;
DROP POLICY IF EXISTS authenticated_users_can_update ON public.members;
DROP POLICY IF EXISTS authenticated_users_can_delete ON public.members;
CREATE POLICY members_insert_own ON public.members FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY members_update_own_or_staff ON public.members FOR UPDATE TO authenticated
  USING (member_id = ANY ((SELECT public.cs_my_member_ids())::bigint[]) OR public.cs_ok_member_staff(member_id, 20))
  WITH CHECK (member_id = ANY ((SELECT public.cs_my_member_ids())::bigint[]) OR public.cs_ok_member_staff(member_id, 20));
CREATE POLICY members_delete_own_or_admin ON public.members FOR DELETE TO authenticated
  USING (member_id = ANY ((SELECT public.cs_my_member_ids())::bigint[]) OR public.cs_ok_member_staff(member_id, 100));

-- member_team_link: admins/officers; parents may only remove their own child
DROP POLICY IF EXISTS authenticated_users_can_insert ON public.member_team_link;
DROP POLICY IF EXISTS authenticated_users_can_update ON public.member_team_link;
DROP POLICY IF EXISTS authenticated_users_can_delete ON public.member_team_link;
CREATE POLICY mtl_insert_admin ON public.member_team_link FOR INSERT TO authenticated
  WITH CHECK (public.cs_ok_team_staff(team_id, 100));
CREATE POLICY mtl_update_admin ON public.member_team_link FOR UPDATE TO authenticated
  USING (public.cs_ok_team_staff(team_id, 100)) WITH CHECK (public.cs_ok_team_staff(team_id, 100));
CREATE POLICY mtl_delete_admin_or_own ON public.member_team_link FOR DELETE TO authenticated
  USING (public.cs_ok_team_staff(team_id, 100) OR member_id = ANY ((SELECT public.cs_my_member_ids())::bigint[]));

-- member_team_role_link: admins/officers; a parent may add only the Player role to their
-- own child, and remove their own child's roles
DROP POLICY IF EXISTS authenticated_users_can_insert ON public.member_team_role_link;
DROP POLICY IF EXISTS authenticated_users_can_update ON public.member_team_role_link;
DROP POLICY IF EXISTS authenticated_users_can_delete ON public.member_team_role_link;
CREATE POLICY mtrl_insert_admin_or_own_player ON public.member_team_role_link FOR INSERT TO authenticated
  WITH CHECK (public.cs_ok_team_staff(public.cs_mtl_team(member_team_id), 100)
          OR (public.cs_mtl_member(member_team_id) = ANY ((SELECT public.cs_my_member_ids())::bigint[])
              AND coalesce(public.cs_role_level(role_id), 999) < 20));
CREATE POLICY mtrl_update_admin ON public.member_team_role_link FOR UPDATE TO authenticated
  USING (public.cs_ok_team_staff(public.cs_mtl_team(member_team_id), 100))
  WITH CHECK (public.cs_ok_team_staff(public.cs_mtl_team(member_team_id), 100));
CREATE POLICY mtrl_delete_admin_or_own ON public.member_team_role_link FOR DELETE TO authenticated
  USING (public.cs_ok_team_staff(public.cs_mtl_team(member_team_id), 100)
      OR public.cs_mtl_member(member_team_id) = ANY ((SELECT public.cs_my_member_ids())::bigint[]));

-- member_squad_link: FLO/coach/admin on the team, or officers
DROP POLICY IF EXISTS authenticated_users_can_insert ON public.member_squad_link;
DROP POLICY IF EXISTS authenticated_users_can_update ON public.member_squad_link;
DROP POLICY IF EXISTS authenticated_users_can_delete ON public.member_squad_link;
CREATE POLICY msl_write_staff ON public.member_squad_link FOR ALL TO authenticated
  USING (CASE WHEN team_id IS NOT NULL THEN public.cs_ok_team_staff(team_id, 20)
              ELSE public.cs_ok_member_staff(member_id, 20) END)
  WITH CHECK (CASE WHEN team_id IS NOT NULL THEN public.cs_ok_team_staff(team_id, 20)
                   ELSE public.cs_ok_member_staff(member_id, 20) END);

-- user_member_link: link only yourself, never to a staff member's record; remove your own
-- links, your own child's links, or (admins/officers) links of their team's members
DROP POLICY IF EXISTS authenticated_users_can_insert ON public.user_member_link;
DROP POLICY IF EXISTS authenticated_users_can_update ON public.user_member_link;
DROP POLICY IF EXISTS authenticated_users_can_delete ON public.user_member_link;
CREATE POLICY uml_insert_self ON public.user_member_link FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND NOT public.cs_member_is_staff(member_id));
CREATE POLICY uml_update_admin ON public.user_member_link FOR UPDATE TO authenticated
  USING (public.cs_ok_member_staff(member_id, 100)) WITH CHECK (public.cs_ok_member_staff(member_id, 100));
CREATE POLICY uml_delete_own_or_admin ON public.user_member_link FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid())
      OR member_id = ANY ((SELECT public.cs_my_member_ids())::bigint[])
      OR public.cs_ok_member_staff(member_id, 100));

-- team_roles_link: only for a brand-new team (v2 create team) or by its admins
DROP POLICY IF EXISTS authenticated_users_can_insert ON public.team_roles_link;
CREATE POLICY team_roles_link_insert ON public.team_roles_link FOR INSERT TO authenticated
  WITH CHECK (public.cs_team_is_new(team_id) OR public.cs_ok_team_staff(team_id, 100));

-- games: the apps write through server functions; direct writes only by the creator
DROP POLICY IF EXISTS authenticated_users_can_insert ON public.games;
DROP POLICY IF EXISTS authenticated_users_can_update ON public.games;
DROP POLICY IF EXISTS authenticated_users_can_delete ON public.games;
CREATE POLICY games_insert_own ON public.games FOR INSERT TO authenticated
  WITH CHECK (created_by = (SELECT auth.uid()));
CREATE POLICY games_update_own ON public.games FOR UPDATE TO authenticated
  USING (created_by = (SELECT auth.uid())) WITH CHECK (created_by = (SELECT auth.uid()));
CREATE POLICY games_delete_own ON public.games FOR DELETE TO authenticated
  USING (created_by = (SELECT auth.uid()));

-- user_game_link: your own saved games only
DROP POLICY IF EXISTS authenticated_users_can_insert ON public.user_game_link;
DROP POLICY IF EXISTS authenticated_users_can_update ON public.user_game_link;
DROP POLICY IF EXISTS authenticated_users_can_delete ON public.user_game_link;
CREATE POLICY user_game_link_own ON public.user_game_link FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
