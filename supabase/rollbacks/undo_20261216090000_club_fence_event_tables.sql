-- Undo security step 3 (migration 20261216090000): drop the club-fence policies and put
-- back the exact policies that were there before.
DROP POLICY IF EXISTS events_club ON public.events;
DROP POLICY IF EXISTS event_attendance_club ON public.event_attendance;
DROP POLICY IF EXISTS match_squads_club ON public.match_squads;
DROP POLICY IF EXISTS match_squad_details_club ON public.match_squad_details;
DROP POLICY IF EXISTS match_reports_club ON public.match_reports;
DROP POLICY IF EXISTS match_stats_read_club ON public.match_stats;
DROP POLICY IF EXISTS match_stats_details_read_club ON public.match_stats_details;
DROP POLICY IF EXISTS lineup_read_club ON public.lineup;
DROP POLICY IF EXISTS lineup_insert_club ON public.lineup;
DROP POLICY IF EXISTS lineup_details_read_club ON public.lineup_details;
DROP POLICY IF EXISTS lineup_details_insert_club ON public.lineup_details;
DROP POLICY IF EXISTS car_pool_read_club ON public.car_pool;
DROP POLICY IF EXISTS car_pool_detail_read_club ON public.car_pool_detail;
DROP POLICY IF EXISTS event_user_payment_read ON public.event_user_payment;
DROP POLICY IF EXISTS event_user_member_payment_read ON public.event_user_member_payment;
DROP POLICY IF EXISTS squads_club ON public.squads;
DROP POLICY IF EXISTS teams_update_staff ON public.teams;
DROP POLICY IF EXISTS teams_delete_staff ON public.teams;

CREATE POLICY "Users can view all car pools" ON public.car_pool AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can view all car pool details" ON public.car_pool_detail AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can read event attendance." ON public.event_attendance AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY authenticated_users_can_delete ON public.event_attendance AS PERMISSIVE FOR DELETE TO authenticated USING ((( SELECT auth.role() AS role) = 'authenticated'::text));
CREATE POLICY authenticated_users_can_insert ON public.event_attendance AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((( SELECT auth.role() AS role) = 'authenticated'::text));
CREATE POLICY authenticated_users_can_update ON public.event_attendance AS PERMISSIVE FOR UPDATE TO authenticated USING ((( SELECT auth.role() AS role) = 'authenticated'::text)) WITH CHECK ((( SELECT auth.role() AS role) = 'authenticated'::text));
CREATE POLICY authenticated_users_can_read ON public.event_user_member_payment AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_read ON public.event_user_payment AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_delete ON public.events AS PERMISSIVE FOR DELETE TO authenticated USING ((( SELECT auth.role() AS role) = 'authenticated'::text));
CREATE POLICY authenticated_users_can_insert ON public.events AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((( SELECT auth.role() AS role) = 'authenticated'::text));
CREATE POLICY authenticated_users_can_read ON public.events AS PERMISSIVE FOR SELECT TO authenticated USING ((( SELECT auth.role() AS role) = 'authenticated'::text));
CREATE POLICY authenticated_users_can_update ON public.events AS PERMISSIVE FOR UPDATE TO authenticated USING ((( SELECT auth.role() AS role) = 'authenticated'::text)) WITH CHECK ((( SELECT auth.role() AS role) = 'authenticated'::text));
CREATE POLICY authenticated_insert_lineup ON public.lineup AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_read_lineup ON public.lineup AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY authenticated_insert_lineup_details ON public.lineup_details AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_read_lineup_details ON public.lineup_details AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY authenticated_users_can_delete ON public.match_reports AS PERMISSIVE FOR DELETE TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_insert ON public.match_reports AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_read ON public.match_reports AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_update ON public.match_reports AS PERMISSIVE FOR UPDATE TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_delete ON public.match_squad_details AS PERMISSIVE FOR DELETE TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_insert ON public.match_squad_details AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_read ON public.match_squad_details AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_update ON public.match_squad_details AS PERMISSIVE FOR UPDATE TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY team_member_can_manage_match_squad_details ON public.match_squad_details AS PERMISSIVE FOR ALL TO authenticated USING (((EXISTS ( SELECT 1
   FROM (member_team_link mtl
     JOIN user_member_link uml ON ((uml.member_id = mtl.member_id)))
  WHERE ((mtl.team_id = match_squad_details.team_id) AND (uml.user_id = auth.uid())))) OR ((team_id IS NULL) AND (EXISTS ( SELECT 1
   FROM (((match_squads ms
     JOIN events e ON ((e.event_id = ms.event_id)))
     JOIN member_team_link mtl ON ((mtl.team_id = e.team_id)))
     JOIN user_member_link uml ON ((uml.member_id = mtl.member_id)))
  WHERE ((ms.match_squad_id = match_squad_details.match_squad_id) AND (uml.user_id = auth.uid()))))))) WITH CHECK (((EXISTS ( SELECT 1
   FROM (member_team_link mtl
     JOIN user_member_link uml ON ((uml.member_id = mtl.member_id)))
  WHERE ((mtl.team_id = match_squad_details.team_id) AND (uml.user_id = auth.uid())))) OR ((team_id IS NULL) AND (EXISTS ( SELECT 1
   FROM (((match_squads ms
     JOIN events e ON ((e.event_id = ms.event_id)))
     JOIN member_team_link mtl ON ((mtl.team_id = e.team_id)))
     JOIN user_member_link uml ON ((uml.member_id = mtl.member_id)))
  WHERE ((ms.match_squad_id = match_squad_details.match_squad_id) AND (uml.user_id = auth.uid())))))));
CREATE POLICY authenticated_users_can_delete ON public.match_squads AS PERMISSIVE FOR DELETE TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_insert ON public.match_squads AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_read ON public.match_squads AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_update ON public.match_squads AS PERMISSIVE FOR UPDATE TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY team_member_can_manage_match_squads ON public.match_squads AS PERMISSIVE FOR ALL TO authenticated USING ((EXISTS ( SELECT 1
   FROM ((events e
     JOIN member_team_link mtl ON ((mtl.team_id = e.team_id)))
     JOIN user_member_link uml ON ((uml.member_id = mtl.member_id)))
  WHERE ((e.event_id = match_squads.event_id) AND (uml.user_id = auth.uid()))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM ((events e
     JOIN member_team_link mtl ON ((mtl.team_id = e.team_id)))
     JOIN user_member_link uml ON ((uml.member_id = mtl.member_id)))
  WHERE ((e.event_id = match_squads.event_id) AND (uml.user_id = auth.uid())))));
CREATE POLICY authenticated_users_can_read ON public.match_stats AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_read ON public.match_stats_details AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_delete ON public.squads AS PERMISSIVE FOR DELETE TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_insert ON public.squads AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_read ON public.squads AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_update ON public.squads AS PERMISSIVE FOR UPDATE TO authenticated USING ((auth.uid() IS NOT NULL)) WITH CHECK ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_delete ON public.teams AS PERMISSIVE FOR DELETE TO public USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_update ON public.teams AS PERMISSIVE FOR UPDATE TO public USING ((auth.uid() IS NOT NULL)) WITH CHECK ((auth.uid() IS NOT NULL));

DROP FUNCTION IF EXISTS public.cs_fence_event_ids();
DROP FUNCTION IF EXISTS public.cs_team_is_new(bigint);
