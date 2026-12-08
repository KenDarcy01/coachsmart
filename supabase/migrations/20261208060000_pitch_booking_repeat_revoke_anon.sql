-- Nightly health check 2026-12-08: pitch_booking_repeat was callable without signing in.
-- The planner only calls it signed in, so keep authenticated and remove anon/public.
REVOKE EXECUTE ON FUNCTION public.pitch_booking_repeat(bigint, bigint, boolean, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pitch_booking_repeat(bigint, bigint, boolean, date) TO authenticated;
