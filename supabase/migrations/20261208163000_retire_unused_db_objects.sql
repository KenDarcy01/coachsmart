-- Pre-Christmas cleanup, "safe to remove now" list (Ken "All five", 2026-12-08;
-- report /mnt/project-files/coachsmart/cleanup/unused-db-and-v3-code.md, rechecked 2026-12-08:
-- no calls in pg_stat_statements, no triggers/policies/views/functions using them, no caller in
-- v2 FlutterFlow pages, v3, website, webviews or edge functions).
-- Nothing is dropped: everything moves to schema "retired", which the API cannot reach.
-- Grants, data, constraints stay as they were, so undo is a plain move back
-- (supabase/rollbacks/undo_20261208163000_retire_unused_db_objects.sql).
CREATE SCHEMA IF NOT EXISTS retired;
REVOKE ALL ON SCHEMA retired FROM PUBLIC, anon, authenticated;
COMMENT ON SCHEMA retired IS 'Unused objects parked 2026-12-08 instead of dropped. Move back to public to restore.';

DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS f
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname IN (
      'get_event_attendance_details','get_event_attendance_summary',
      'get_event_attendance_summary_by_role_and_squad','get_event_context_and_next_code',
      'get_event_payment_summary','get_event_payments_details','get_event_team_members_for_user',
      'get_event_team_members_with_attendance','get_members_attendance_latest','get_single_user_event',
      'get_user_clubs','get_user_events','get_user_event_members_with_attendance',
      'get_user_event_team_members','get_user_members_event_attendance','get_match_stats_timeline',
      'get_member_match_stats','reset_match_stats_details','is_owner_of_member_team_role',
      'handle_new_user','get_live_match','get_live_match_public','get_unresponded_events',
      'get_unresponded_events_v2','get_member_match_stats_detail','get_squad_dashboard',
      'get_squad_dashboard_v2','get_player_squad_events_v2','get_team_attendance_dashboard',
      'get_team_event_dashboard','get_clubs_for_dashboard')
  LOOP
    EXECUTE format('ALTER FUNCTION %s SET SCHEMA retired', r.f);
  END LOOP;
END $$;

-- Views nothing reads (view_event_checkins stays: gym kiosk reporting, already API-blocked).
ALTER VIEW public.view_user_members SET SCHEMA retired;
ALTER VIEW public.view_user_members_new SET SCHEMA retired;
ALTER VIEW public.view_user_team_highest_role SET SCHEMA retired;

-- Tables never read or written (invitations: 48 old rows kept as they are).
ALTER TABLE public.invitations SET SCHEMA retired;
ALTER TABLE public.plan_shares SET SCHEMA retired;
