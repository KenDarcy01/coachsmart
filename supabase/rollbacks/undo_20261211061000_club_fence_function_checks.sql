-- ROLLBACK for migration 20261211060000_club_fence_function_checks (not applied).
-- To undo: copy into supabase/migrations/ with a new timestamp later than every file
-- there, and push to main. Drops the checking wrappers and moves the untouched originals
-- (with their original grants and settings) back into public.
DO $do$
DECLARE s text;
BEGIN
  FOREACH s IN ARRAY ARRAY[
    'get_accepted_unpaid_members(bigint)',
    'get_edit_user_data(uuid)',
    'get_event_admin_detail(bigint)',
    'get_event_attendance_by_role(bigint,smallint,smallint,smallint,bigint)',
    'get_event_attendance_by_role_v2(bigint,smallint,smallint,smallint,bigint)',
    'get_event_attendance_summary_by_role(bigint,smallint,smallint,smallint)',
    'get_event_attendance_summary_by_role_and_squad_v2(bigint,smallint,smallint,smallint,bigint)',
    'get_event_attendance_v3(bigint)',
    'get_event_car_pools(bigint,uuid)',
    'get_event_payment_details_v2(bigint)',
    'get_full_car_pool_details(bigint,uuid)',
    'get_member_analytics(bigint)',
    'get_member_team_details(bigint,bigint)',
    'get_pending_team_requests(bigint)',
    'get_team_members_by_role(uuid,bigint)',
    'get_user_event_details(bigint,uuid)',
    'get_user_event_edit_detail(uuid,bigint)',
    'get_user_home_events(uuid)',
    'get_user_team_summary(uuid)',
    'get_user_notifications(uuid,integer)'
  ] LOOP
    IF to_regprocedure('fence_inner.' || s) IS NOT NULL THEN
      EXECUTE format('DROP FUNCTION IF EXISTS public.%s', s);
      EXECUTE format('ALTER FUNCTION fence_inner.%s SET SCHEMA public', s);
    END IF;
  END LOOP;
END
$do$;
-- The cs_ok_* helpers and the empty fence_inner schema are harmless to keep.
