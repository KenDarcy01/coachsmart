-- Undo security step 2 part 3 (migration 20261212100000): drop the checking wrappers and
-- move the original functions back from fence_inner to public, with their old grants.
DO $do$
DECLARE s text;
BEGIN
  FOREACH s IN ARRAY ARRAY[
    'confirm_member_join(bigint,bigint[])',
    'deny_member_join(bigint)',
    'confirm_user_member_access(bigint)',
    'deny_user_member_access(bigint)',
    'remove_member_from_team(bigint,bigint)',
    'create_recurring_events(integer,integer,text,timestamp with time zone,timestamp without time zone,bigint,uuid,bigint,bigint,bigint,bigint,text,text,text,text,text,text,text,text,boolean,boolean,boolean,boolean,smallint,boolean)',
    'create_match_squad_from_attendance(bigint,uuid)',
    'save_onboarding_details(uuid,text,text,text)',
    'upsert_match_stats(bigint,text,bigint)']
  LOOP
    EXECUTE format('DROP FUNCTION public.%s', s);
    EXECUTE format('ALTER FUNCTION fence_inner.%s SET SCHEMA public', s);
    EXECUTE format('REVOKE EXECUTE ON FUNCTION public.%s FROM PUBLIC, anon', s);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated, service_role', s);
  END LOOP;
END
$do$;
DROP FUNCTION IF EXISTS public.cs_ok_event_staff(bigint, integer);
DROP FUNCTION IF EXISTS public.cs_ok_team_staff(bigint, integer);
DROP FUNCTION IF EXISTS public.cs_my_team_level(bigint);
