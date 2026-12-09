-- ROLLBACK for migration 20261209073000_security_step1_lockdown (not applied).
-- To undo: copy into supabase/migrations/ with a new timestamp later than every file
-- there, and push to main. Restores the exact grants and policies from before step 1
-- (taken from the live database on 2026-12-09).

-- A) Give signed-out callers back the 49 functions (PUBLIC where it was granted before).
DO $$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'public.create_new_member_by_code(text,text,text)',
    'public.get_accepted_unpaid_members(bigint)',
    'public.get_club_comparison_dashboard(integer,timestamp with time zone,timestamp with time zone)',
    'public.get_edit_user_data(uuid)',
    'public.get_event_payment_details_v2(bigint)',
    'public.get_event_refunds(bigint)',
    'public.get_match_stat_counts(bigint)',
    'public.get_match_stats_session(bigint)',
    'public.get_member_analytics(bigint)',
    'public.get_member_team_details(bigint,bigint)',
    'public.get_pending_team_requests(bigint)',
    'public.get_team_by_code(text)',
    'public.get_team_roles(bigint)',
    'public.get_user_favourites()',
    'public.get_user_game_links()',
    'public.get_user_onboarding_status()',
    'public.list_match_stats_for_event(bigint)',
    'public.lookup_member_by_code(text)',
    'public.request_member_access(bigint,text)',
    'public.save_onboarding_details(uuid,text,text,text)',
    'public.send_event_payment_reminders(bigint)',
    'public.toggle_user_game_link(bigint)',
    'public.update_user_platform(text)'
  ] LOOP
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO PUBLIC, anon, authenticated, service_role', f);
  END LOOP;
  FOREACH f IN ARRAY ARRAY[
    'public.confirm_member_join(bigint,bigint[])',
    'public.confirm_user_member_access(bigint)',
    'public.create_match_squad_from_attendance(bigint,uuid)',
    'public.delete_last_match_stat(bigint,bigint,text)',
    'public.deny_member_join(bigint)',
    'public.deny_user_member_access(bigint)',
    'public.finalise_match_stats(bigint)',
    'public.get_event_admin_detail(bigint)',
    'public.get_event_attendance_by_role_v2(bigint,smallint,smallint,smallint,bigint)',
    'public.get_event_attendance_summary_by_role_and_squad_v2(bigint,smallint,smallint,smallint,bigint)',
    'public.get_event_attendance_summary_by_role(bigint,smallint,smallint,smallint)',
    'public.get_event_car_pools(bigint,uuid)',
    'public.get_events_list(text,text,bigint,bigint,bigint,text)',
    'public.get_full_car_pool_details(bigint,uuid)',
    'public.get_team_members_by_role(uuid,bigint)',
    'public.get_updated_event_code(bigint)',
    'public.get_user_event_create_detail(uuid)',
    'public.get_user_event_details(bigint,uuid)',
    'public.get_user_event_edit_detail(uuid,bigint)',
    'public.get_user_home_events(uuid)',
    'public.get_user_team_summary(uuid)',
    'public.log_match_stat(bigint,bigint,text,integer,text,integer)',
    'public.mark_all_notifications_read(uuid)',
    'public.mark_notification_read(bigint)',
    'public.reset_match_stats_session(bigint)',
    'public.upsert_match_stats(bigint,text,bigint)'
  ] LOOP
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO anon, authenticated, service_role', f);
  END LOOP;
END $$;

-- B) Restore the old "any signed-in user" write policies on lookup tables.
CREATE POLICY authenticated_users_can_insert ON public.club_pathway_link AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_delete ON public.club_pathway_link AS PERMISSIVE FOR DELETE TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_update ON public.club_pathway_link AS PERMISSIVE FOR UPDATE TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_insert ON public.clubs AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((( SELECT auth.role() AS role) = 'authenticated'::text));
CREATE POLICY authenticated_users_can_delete ON public.clubs AS PERMISSIVE FOR DELETE TO authenticated USING ((( SELECT auth.role() AS role) = 'authenticated'::text));
CREATE POLICY authenticated_users_can_update ON public.clubs AS PERMISSIVE FOR UPDATE TO authenticated USING ((( SELECT auth.role() AS role) = 'authenticated'::text)) WITH CHECK ((( SELECT auth.role() AS role) = 'authenticated'::text));
CREATE POLICY authenticated_users_can_insert ON public.event_codes AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((( SELECT auth.role() AS role) = 'authenticated'::text));
CREATE POLICY authenticated_users_can_delete ON public.event_codes AS PERMISSIVE FOR DELETE TO authenticated USING ((( SELECT auth.role() AS role) = 'authenticated'::text));
CREATE POLICY authenticated_users_can_update ON public.event_codes AS PERMISSIVE FOR UPDATE TO authenticated USING ((( SELECT auth.role() AS role) = 'authenticated'::text)) WITH CHECK ((( SELECT auth.role() AS role) = 'authenticated'::text));
CREATE POLICY authenticated_users_can_insert ON public.event_response_type AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((( SELECT auth.role() AS role) = 'authenticated'::text));
CREATE POLICY authenticated_users_can_delete ON public.event_response_type AS PERMISSIVE FOR DELETE TO authenticated USING ((( SELECT auth.role() AS role) = 'authenticated'::text));
CREATE POLICY authenticated_users_can_update ON public.event_response_type AS PERMISSIVE FOR UPDATE TO authenticated USING ((( SELECT auth.role() AS role) = 'authenticated'::text)) WITH CHECK ((( SELECT auth.role() AS role) = 'authenticated'::text));
CREATE POLICY authenticated_users_can_insert ON public.event_types AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((( SELECT auth.role() AS role) = 'authenticated'::text));
CREATE POLICY authenticated_users_can_delete ON public.event_types AS PERMISSIVE FOR DELETE TO authenticated USING ((( SELECT auth.role() AS role) = 'authenticated'::text));
CREATE POLICY authenticated_users_can_update ON public.event_types AS PERMISSIVE FOR UPDATE TO authenticated USING ((( SELECT auth.role() AS role) = 'authenticated'::text)) WITH CHECK ((( SELECT auth.role() AS role) = 'authenticated'::text));
CREATE POLICY authenticated_users_can_insert ON public.event_user_member_payment AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_delete ON public.event_user_member_payment AS PERMISSIVE FOR DELETE TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_update ON public.event_user_member_payment AS PERMISSIVE FOR UPDATE TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_insert ON public.event_user_payment AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_delete ON public.event_user_payment AS PERMISSIVE FOR DELETE TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_update ON public.event_user_payment AS PERMISSIVE FOR UPDATE TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_insert ON public.game_ages AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((( SELECT auth.role() AS role) = 'authenticated'::text));
CREATE POLICY authenticated_users_can_delete ON public.game_ages AS PERMISSIVE FOR DELETE TO authenticated USING ((( SELECT auth.role() AS role) = 'authenticated'::text));
CREATE POLICY authenticated_users_can_update ON public.game_ages AS PERMISSIVE FOR UPDATE TO authenticated USING ((( SELECT auth.role() AS role) = 'authenticated'::text)) WITH CHECK ((( SELECT auth.role() AS role) = 'authenticated'::text));
CREATE POLICY authenticated_users_can_insert ON public.legacy_users AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_delete ON public.legacy_users AS PERMISSIVE FOR DELETE TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_update ON public.legacy_users AS PERMISSIVE FOR UPDATE TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_insert ON public.match_stat_categories AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_delete ON public.match_stat_categories AS PERMISSIVE FOR DELETE TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_update ON public.match_stat_categories AS PERMISSIVE FOR UPDATE TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_insert ON public.match_stat_type_team_link AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_delete ON public.match_stat_type_team_link AS PERMISSIVE FOR DELETE TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_update ON public.match_stat_type_team_link AS PERMISSIVE FOR UPDATE TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_insert ON public.match_stat_types AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_delete ON public.match_stat_types AS PERMISSIVE FOR DELETE TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_update ON public.match_stat_types AS PERMISSIVE FOR UPDATE TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_insert ON public.match_stats AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_delete ON public.match_stats AS PERMISSIVE FOR DELETE TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_update ON public.match_stats AS PERMISSIVE FOR UPDATE TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_insert ON public.match_stats_details AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_delete ON public.match_stats_details AS PERMISSIVE FOR DELETE TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_update ON public.match_stats_details AS PERMISSIVE FOR UPDATE TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_insert ON public.pathway_stage_details AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_delete ON public.pathway_stage_details AS PERMISSIVE FOR DELETE TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_update ON public.pathway_stage_details AS PERMISSIVE FOR UPDATE TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_insert ON public.pathway_stages AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_delete ON public.pathway_stages AS PERMISSIVE FOR DELETE TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_update ON public.pathway_stages AS PERMISSIVE FOR UPDATE TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_insert ON public.pathway_types AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_delete ON public.pathway_types AS PERMISSIVE FOR DELETE TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_update ON public.pathway_types AS PERMISSIVE FOR UPDATE TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_insert ON public.roles AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_delete ON public.roles AS PERMISSIVE FOR DELETE TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_update ON public.roles AS PERMISSIVE FOR UPDATE TO authenticated USING ((auth.uid() IS NOT NULL)) WITH CHECK ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_insert ON public.sport AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_delete ON public.sport AS PERMISSIVE FOR DELETE TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_update ON public.sport AS PERMISSIVE FOR UPDATE TO authenticated USING ((auth.uid() IS NOT NULL)) WITH CHECK ((auth.uid() IS NOT NULL));

-- team_roles_link
CREATE POLICY authenticated_users_can_delete ON public.team_roles_link AS PERMISSIVE FOR DELETE TO public USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_update ON public.team_roles_link AS PERMISSIVE FOR UPDATE TO public USING ((auth.uid() IS NOT NULL)) WITH CHECK ((auth.uid() IS NOT NULL));

-- C) users: drop the own-row policies and restore the old ones.
DROP POLICY IF EXISTS users_insert_own ON public.users;
DROP POLICY IF EXISTS users_update_own ON public.users;
DROP POLICY IF EXISTS users_delete_own ON public.users;
CREATE POLICY authenticated_users_can_insert ON public.users AS PERMISSIVE FOR INSERT TO public WITH CHECK ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_delete ON public.users AS PERMISSIVE FOR DELETE TO public USING ((auth.uid() IS NOT NULL));
CREATE POLICY authenticated_users_can_update ON public.users AS PERMISSIVE FOR UPDATE TO public USING ((auth.uid() IS NOT NULL)) WITH CHECK ((auth.uid() IS NOT NULL));
