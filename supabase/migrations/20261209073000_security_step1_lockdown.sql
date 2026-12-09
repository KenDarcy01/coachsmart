-- Security lock-down step 1 (Ken approved "Go with step 1", 2026-12-09).
-- Undo: supabase/rollbacks/undo_20261209073000_security_step1_lockdown.sql
--
-- A) Signed-out (anon) callers lose 49 SECURITY DEFINER functions. 7 days of edge logs
--    (2-9 Dec) show signed-out calls only to: get_event_attendance_by_role and
--    get_user_notifications (old PWA + native v2), check_email_exists (sign-up),
--    club_brand, gaa_* (website), get_live_match_public_v2 (share page). Those stay open.
--    Signed-in users (v2, v3, webviews) and service_role keep access.
DO $$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'public.confirm_member_join(bigint,bigint[])',
    'public.confirm_user_member_access(bigint)',
    'public.create_match_squad_from_attendance(bigint,uuid)',
    'public.create_new_member_by_code(text,text,text)',
    'public.delete_last_match_stat(bigint,bigint,text)',
    'public.deny_member_join(bigint)',
    'public.deny_user_member_access(bigint)',
    'public.finalise_match_stats(bigint)',
    'public.get_accepted_unpaid_members(bigint)',
    'public.get_club_comparison_dashboard(integer,timestamp with time zone,timestamp with time zone)',
    'public.get_edit_user_data(uuid)',
    'public.get_event_admin_detail(bigint)',
    'public.get_event_attendance_by_role_v2(bigint,smallint,smallint,smallint,bigint)',
    'public.get_event_attendance_summary_by_role_and_squad_v2(bigint,smallint,smallint,smallint,bigint)',
    'public.get_event_attendance_summary_by_role(bigint,smallint,smallint,smallint)',
    'public.get_event_car_pools(bigint,uuid)',
    'public.get_event_payment_details_v2(bigint)',
    'public.get_event_refunds(bigint)',
    'public.get_events_list(text,text,bigint,bigint,bigint,text)',
    'public.get_full_car_pool_details(bigint,uuid)',
    'public.get_match_stat_counts(bigint)',
    'public.get_match_stats_session(bigint)',
    'public.get_member_analytics(bigint)',
    'public.get_member_team_details(bigint,bigint)',
    'public.get_pending_team_requests(bigint)',
    'public.get_team_by_code(text)',
    'public.get_team_members_by_role(uuid,bigint)',
    'public.get_team_roles(bigint)',
    'public.get_updated_event_code(bigint)',
    'public.get_user_event_create_detail(uuid)',
    'public.get_user_event_details(bigint,uuid)',
    'public.get_user_event_edit_detail(uuid,bigint)',
    'public.get_user_favourites()',
    'public.get_user_game_links()',
    'public.get_user_home_events(uuid)',
    'public.get_user_onboarding_status()',
    'public.get_user_team_summary(uuid)',
    'public.list_match_stats_for_event(bigint)',
    'public.log_match_stat(bigint,bigint,text,integer,text,integer)',
    'public.lookup_member_by_code(text)',
    'public.mark_all_notifications_read(uuid)',
    'public.mark_notification_read(bigint)',
    'public.request_member_access(bigint,text)',
    'public.reset_match_stats_session(bigint)',
    'public.save_onboarding_details(uuid,text,text,text)',
    'public.send_event_payment_reminders(bigint)',
    'public.toggle_user_game_link(bigint)',
    'public.update_user_platform(text)',
    'public.upsert_match_stats(bigint,text,bigint)'
  ] LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role', f);
  END LOOP;
END $$;

-- B) Lookup / server-written tables become read-only for app users. Nothing in v2
--    (flutterflow branch), v3, webviews or website writes them; edge functions use
--    service_role and SECURITY DEFINER functions bypass RLS, so both keep working.
--    Read policies are untouched.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'clubs','event_codes','event_types','event_response_type','roles','sport','game_ages',
    'pathway_types','pathway_stages','pathway_stage_details','club_pathway_link',
    'match_stat_types','match_stat_categories','match_stat_type_team_link',
    'match_stats','match_stats_details','legacy_users',
    'event_user_payment','event_user_member_payment'
  ] LOOP
    EXECUTE format('DROP POLICY IF EXISTS authenticated_users_can_insert ON public.%I', t);
    EXECUTE format('DROP POLICY IF EXISTS authenticated_users_can_update ON public.%I', t);
    EXECUTE format('DROP POLICY IF EXISTS authenticated_users_can_delete ON public.%I', t);
  END LOOP;
END $$;

-- team_roles_link: v2/v3 team creation inserts rows; nothing edits or deletes them.
DROP POLICY IF EXISTS authenticated_users_can_update ON public.team_roles_link;
DROP POLICY IF EXISTS authenticated_users_can_delete ON public.team_roles_link;

-- C) users: you can only create, change or delete your own row. Every app write
--    (fcm token, name, default club, onboarding status, v3 ensureProfile) is to the
--    caller's own row; other writes come from edge functions (service_role) or
--    SECURITY DEFINER functions.
DROP POLICY IF EXISTS authenticated_users_can_insert ON public.users;
DROP POLICY IF EXISTS authenticated_users_can_update ON public.users;
DROP POLICY IF EXISTS authenticated_users_can_delete ON public.users;
CREATE POLICY users_insert_own ON public.users FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY users_update_own ON public.users FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY users_delete_own ON public.users FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));
