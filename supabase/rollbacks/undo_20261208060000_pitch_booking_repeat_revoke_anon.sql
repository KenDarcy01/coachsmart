-- ROLLBACK for migration 20261208060000 (not applied). Copy into supabase/migrations/ with a new timestamp to undo.
GRANT EXECUTE ON FUNCTION public.pitch_booking_repeat(bigint, bigint, boolean, date) TO PUBLIC, anon;
