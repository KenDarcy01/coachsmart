-- ROLLBACK for migration 20261208163000 (not applied). To undo: copy into supabase/migrations/
-- with a new timestamp later than every file there, and push to main.
-- Moves everything parked in schema "retired" back to public, with its grants and data.
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT p.oid::regprocedure AS f FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
           WHERE n.nspname = 'retired'
  LOOP
    EXECUTE format('ALTER FUNCTION %s SET SCHEMA public', r.f);
  END LOOP;
  FOR r IN SELECT c.relname, c.relkind FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
           WHERE n.nspname = 'retired' AND c.relkind IN ('r','v')
  LOOP
    EXECUTE format(CASE WHEN r.relkind = 'v' THEN 'ALTER VIEW retired.%I SET SCHEMA public'
                        ELSE 'ALTER TABLE retired.%I SET SCHEMA public' END, r.relname);
  END LOOP;
END $$;
