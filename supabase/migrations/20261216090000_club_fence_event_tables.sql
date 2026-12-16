-- Security step 3: club fence on events and match data (designed 2026-12-16).
-- Before: any signed-in user could read (and on most of these tables change) every club's
-- events, attendance, match squads, lineups, reports, scores, car pools and payments, and
-- rename or delete any team. Now rows are limited to the team's club (cs_fence_team_ids:
-- clubs where the caller has an active member, plus clubs they are an active officer of).
-- Server code (service role, SECURITY DEFINER functions) bypasses RLS and is unaffected.
-- Finer rules inside a club (who may edit events, reply for whom) are a later step.
-- Undo: supabase/rollbacks/undo_20261216090000_club_fence_event_tables.sql

-- An event is inside the fence when its team is.
CREATE OR REPLACE FUNCTION public.cs_fence_event_ids()
RETURNS bigint[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(array_agg(e.event_id), '{}') FROM events e
   WHERE e.team_id = ANY (public.cs_fence_team_ids());
$$;
-- A team nobody is linked to yet (v2 create-team adds squads before linking the creator).
CREATE OR REPLACE FUNCTION public.cs_team_is_new(p_team_id bigint)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p_team_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM member_team_link mtl WHERE mtl.team_id = p_team_id);
$$;
REVOKE EXECUTE ON FUNCTION public.cs_fence_event_ids(), public.cs_team_is_new(bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cs_fence_event_ids(), public.cs_team_is_new(bigint) TO authenticated, service_role;

-- events
DROP POLICY IF EXISTS authenticated_users_can_read   ON public.events;
DROP POLICY IF EXISTS authenticated_users_can_insert ON public.events;
DROP POLICY IF EXISTS authenticated_users_can_update ON public.events;
DROP POLICY IF EXISTS authenticated_users_can_delete ON public.events;
CREATE POLICY events_club ON public.events FOR ALL TO authenticated
  USING (team_id = ANY ((SELECT public.cs_fence_team_ids())::bigint[]))
  WITH CHECK (team_id = ANY ((SELECT public.cs_fence_team_ids())::bigint[]));

-- event_attendance
DROP POLICY IF EXISTS "Authenticated users can read event attendance." ON public.event_attendance;
DROP POLICY IF EXISTS authenticated_users_can_insert ON public.event_attendance;
DROP POLICY IF EXISTS authenticated_users_can_update ON public.event_attendance;
DROP POLICY IF EXISTS authenticated_users_can_delete ON public.event_attendance;
CREATE POLICY event_attendance_club ON public.event_attendance FOR ALL TO authenticated
  USING (event_id = ANY ((SELECT public.cs_fence_event_ids())::bigint[]))
  WITH CHECK (event_id = ANY ((SELECT public.cs_fence_event_ids())::bigint[]));

-- match_squads
DROP POLICY IF EXISTS authenticated_users_can_read   ON public.match_squads;
DROP POLICY IF EXISTS authenticated_users_can_insert ON public.match_squads;
DROP POLICY IF EXISTS authenticated_users_can_update ON public.match_squads;
DROP POLICY IF EXISTS authenticated_users_can_delete ON public.match_squads;
DROP POLICY IF EXISTS team_member_can_manage_match_squads ON public.match_squads;
CREATE POLICY match_squads_club ON public.match_squads FOR ALL TO authenticated
  USING (event_id = ANY ((SELECT public.cs_fence_event_ids())::bigint[]))
  WITH CHECK (event_id = ANY ((SELECT public.cs_fence_event_ids())::bigint[]));

-- match_squad_details (team_id / event_id are filled on most rows; else go by the squad)
DROP POLICY IF EXISTS authenticated_users_can_read   ON public.match_squad_details;
DROP POLICY IF EXISTS authenticated_users_can_insert ON public.match_squad_details;
DROP POLICY IF EXISTS authenticated_users_can_update ON public.match_squad_details;
DROP POLICY IF EXISTS authenticated_users_can_delete ON public.match_squad_details;
DROP POLICY IF EXISTS team_member_can_manage_match_squad_details ON public.match_squad_details;
CREATE POLICY match_squad_details_club ON public.match_squad_details FOR ALL TO authenticated
  USING (team_id = ANY ((SELECT public.cs_fence_team_ids())::bigint[])
      OR event_id = ANY ((SELECT public.cs_fence_event_ids())::bigint[])
      OR EXISTS (SELECT 1 FROM match_squads ms WHERE ms.match_squad_id = match_squad_details.match_squad_id))
  WITH CHECK (team_id = ANY ((SELECT public.cs_fence_team_ids())::bigint[])
      OR event_id = ANY ((SELECT public.cs_fence_event_ids())::bigint[])
      OR EXISTS (SELECT 1 FROM match_squads ms WHERE ms.match_squad_id = match_squad_details.match_squad_id));

-- match_reports
DROP POLICY IF EXISTS authenticated_users_can_read   ON public.match_reports;
DROP POLICY IF EXISTS authenticated_users_can_insert ON public.match_reports;
DROP POLICY IF EXISTS authenticated_users_can_update ON public.match_reports;
DROP POLICY IF EXISTS authenticated_users_can_delete ON public.match_reports;
CREATE POLICY match_reports_club ON public.match_reports FOR ALL TO authenticated
  USING (event_id = ANY ((SELECT public.cs_fence_event_ids())::bigint[]))
  WITH CHECK (event_id = ANY ((SELECT public.cs_fence_event_ids())::bigint[]));

-- match_stats (written only through checked functions) + details
DROP POLICY IF EXISTS authenticated_users_can_read ON public.match_stats;
CREATE POLICY match_stats_read_club ON public.match_stats FOR SELECT TO authenticated
  USING (event_id = ANY ((SELECT public.cs_fence_event_ids())::bigint[]));
DROP POLICY IF EXISTS authenticated_users_can_read ON public.match_stats_details;
CREATE POLICY match_stats_details_read_club ON public.match_stats_details FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM match_stats s WHERE s.id = match_stats_details.match_stats_id));

-- lineup + lineup_details (v3 inserts and reads)
DROP POLICY IF EXISTS authenticated_read_lineup   ON public.lineup;
DROP POLICY IF EXISTS authenticated_insert_lineup ON public.lineup;
CREATE POLICY lineup_read_club ON public.lineup FOR SELECT TO authenticated
  USING (team_id = ANY ((SELECT public.cs_fence_team_ids())::bigint[])
      OR event_id = ANY ((SELECT public.cs_fence_event_ids())::bigint[]));
CREATE POLICY lineup_insert_club ON public.lineup FOR INSERT TO authenticated
  WITH CHECK (team_id = ANY ((SELECT public.cs_fence_team_ids())::bigint[])
      OR event_id = ANY ((SELECT public.cs_fence_event_ids())::bigint[]));
DROP POLICY IF EXISTS authenticated_read_lineup_details   ON public.lineup_details;
DROP POLICY IF EXISTS authenticated_insert_lineup_details ON public.lineup_details;
CREATE POLICY lineup_details_read_club ON public.lineup_details FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM lineup l WHERE l.lineup_id = lineup_details.lineup_id));
CREATE POLICY lineup_details_insert_club ON public.lineup_details FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM lineup l WHERE l.lineup_id = lineup_details.lineup_id));

-- car pools: reads limited to the club; the existing own-driver / own-child write rules stay
DROP POLICY IF EXISTS "Users can view all car pools" ON public.car_pool;
CREATE POLICY car_pool_read_club ON public.car_pool FOR SELECT TO authenticated
  USING (event_id = ANY ((SELECT public.cs_fence_event_ids())::bigint[]));
DROP POLICY IF EXISTS "Users can view all car pool details" ON public.car_pool_detail;
CREATE POLICY car_pool_detail_read_club ON public.car_pool_detail FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM car_pool c WHERE c.car_pool_id = car_pool_detail.car_pool_id));

-- payments: your own rows, or admins of the event's team / club officers
DROP POLICY IF EXISTS authenticated_users_can_read ON public.event_user_payment;
CREATE POLICY event_user_payment_read ON public.event_user_payment FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.cs_ok_event_staff(event_id, 100));
DROP POLICY IF EXISTS authenticated_users_can_read ON public.event_user_member_payment;
CREATE POLICY event_user_member_payment_read ON public.event_user_member_payment FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.cs_ok_event_staff(event_id, 100));

-- squads: the club, or a brand-new team with nobody linked yet
DROP POLICY IF EXISTS authenticated_users_can_read   ON public.squads;
DROP POLICY IF EXISTS authenticated_users_can_insert ON public.squads;
DROP POLICY IF EXISTS authenticated_users_can_update ON public.squads;
DROP POLICY IF EXISTS authenticated_users_can_delete ON public.squads;
CREATE POLICY squads_club ON public.squads FOR ALL TO authenticated
  USING (team_id = ANY ((SELECT public.cs_fence_team_ids())::bigint[]) OR public.cs_team_is_new(team_id))
  WITH CHECK (team_id = ANY ((SELECT public.cs_fence_team_ids())::bigint[]) OR public.cs_team_is_new(team_id));

-- teams: still readable (join by code) and creatable by anyone signed in; only the team's
-- admins or club officers may change or delete one
DROP POLICY IF EXISTS authenticated_users_can_update ON public.teams;
DROP POLICY IF EXISTS authenticated_users_can_delete ON public.teams;
CREATE POLICY teams_update_staff ON public.teams FOR UPDATE TO authenticated
  USING (public.cs_ok_team_staff(team_id, 100)) WITH CHECK (public.cs_ok_team_staff(team_id, 100));
CREATE POLICY teams_delete_staff ON public.teams FOR DELETE TO authenticated
  USING (public.cs_ok_team_staff(team_id, 100));
