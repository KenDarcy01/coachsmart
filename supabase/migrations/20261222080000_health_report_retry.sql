-- Nightly health report: retry every 10 minutes through the 4am Dublin hour until the email has gone
-- (Ken 2026-12-22, after a Supabase connection timeout at 04:00 meant no report).
-- health_report_wake() already does nothing outside 4am Dublin or once sent_at is set for the date,
-- so running it every 10 minutes from 03:00 to 04:50 UTC gives up to 6 tries in that hour (summer or winter).
SELECT cron.schedule('health-report', '*/10 3,4 * * *', 'SELECT public.health_report_wake()');
