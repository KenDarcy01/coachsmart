-- Fix for 20261211061000: Supabase's default privileges gave the new wrapper functions
-- EXECUTE to anon. Put back step 1's rule: only the two old-PWA functions stay signed-out.
DO $$
DECLARE s text;
BEGIN
  FOREACH s IN ARRAY ARRAY[
    'get_accepted_unpaid_members(bigint)',
    'get_edit_user_data(uuid)',
    'get_event_admin_detail(bigint)',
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
    'get_user_team_summary(uuid)'
  ] LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION public.%s FROM PUBLIC, anon', s);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated, service_role', s);
  END LOOP;
END $$;
