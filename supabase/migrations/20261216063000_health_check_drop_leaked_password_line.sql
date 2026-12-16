-- Health report: stop mentioning leaked password protection (Ken 2026-12-09: not needed, never raise it).
-- Edits the live health_collect() in place so other recent changes to it are kept.
DO $$
DECLARE
  d text := pg_get_functiondef('public.health_collect(date)'::regprocedure);
  n text;
BEGIN
  n := replace(d, ' and leaked password protection is off. ', '. ');
  IF n = d THEN
    RAISE NOTICE 'health_collect: leaked password line not found, nothing to change';
  ELSE
    EXECUTE n;
  END IF;
END $$;
