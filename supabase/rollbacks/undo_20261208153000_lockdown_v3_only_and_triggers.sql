-- ROLLBACK for migration 20261208153000 (not applied). To undo: copy into supabase/migrations/
-- with a new timestamp later than every file there, and push to main.
--    no anon/public; authenticated and service_role keep access. v2/FlutterFlow never calls them.
DO $$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'public.pitch_board_v3(bigint,date,date)',
    'public.pitch_fixtures_week_v2(bigint,date)',
    'public.pitch_friendlies_link(bigint)',
    'public.pitch_group_delete(bigint,bigint)',
    'public.pitch_request_save(bigint,jsonb)',
    'public.pitch_fixture_key(text,text,text)',
    'public.pitch_group_display(text,integer,date)',
    'public.pitch_group_label(text,text,integer)',
    'public.pitch_norm(text)',
    'public.pitch_when(timestamp without time zone)',
    'public.get_event_attendance_v3(bigint)',
    'public.set_event_series_status(bigint,text,text)',
    'public.update_event_series(bigint,text,jsonb)',
    'public.is_event_admin(bigint)'
  ] LOOP
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role', f);
  END LOOP;
END $$;

-- 2) Trigger functions are not an API. Postgres checks EXECUTE only when a trigger is created,
--    so existing triggers keep firing for every user.
DO $$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'public._game_coach_notes_set_updated_at()',
    'public._team_requests_set_updated_at()',
    'public.games_set_sport()',
    'public.lm_on_detail()',
    'public.lm_on_session()',
    'public.lm_on_sub()',
    'public.lm_on_timer()',
    'public.lm_timer_kickoff()',
    'public.pitch_bookings_auto_clear()',
    'public.teams_payments_need_stripe()',
    'public.teams_protect_stripe()',
    'public.teams_stripe_columns_blank_on_insert()',
    'public.teams_stripe_columns_server_only()',
    'public.users_protect_ai_features()'
  ] LOOP
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f);
  END LOOP;
END $$;

-- 4) gaa_key had no fixed search_path (advisor finding).
ALTER FUNCTION public.gaa_key(text) RESET search_path;
