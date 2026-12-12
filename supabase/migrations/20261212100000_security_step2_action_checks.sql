-- Security step 2, part 3 (2026-12-12): staff-only actions.
-- Seven action functions did no caller check, so any signed-in user could call them for any
-- team. As in club fence part B, each original is moved untouched into schema fence_inner
-- and a same-name wrapper in public checks the caller first. Calls with no signed-in user
-- (auth.uid() NULL: edge functions, crons, service role) pass unchanged.
-- Who may do what (matches who did these things in the last 4 months of data):
--   approve/decline join or access requests: admin of the team, or a club officer
--   create a recurring series, build the match squad: admin of the team, or a club officer
--   remove a member: admin of the team, a club officer, or the member's own parent/self
--   start keeping score: FLO/coach/admin (level 20+) on the team, or a club officer
--   save sign-up details: own account and own email only
-- Undo: supabase/rollbacks/undo_20261212100000_security_step2_action_checks.sql

-- Highest role level the caller holds on a team (0 if none).
CREATE OR REPLACE FUNCTION public.cs_my_team_level(p_team_id bigint)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(max(r.role_level), 0)::integer
    FROM user_member_link uml
    JOIN member_team_link mtl ON mtl.member_id = uml.member_id AND mtl.status = 'active'
    JOIN member_team_role_link mtrl ON mtrl.member_team_id = mtl.member_team_id
    JOIN roles r ON r.role_id = mtrl.role_id
   WHERE uml.user_id = auth.uid() AND coalesce(uml.status, 'active') = 'active'
     AND mtl.team_id = p_team_id;
$$;

-- True when there is no signed-in user, the caller holds at least p_min_level on the team,
-- or the caller is an active officer of the team's club.
CREATE OR REPLACE FUNCTION public.cs_ok_team_staff(p_team_id bigint, p_min_level integer)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NULL
      OR (p_team_id IS NOT NULL AND (
            public.cs_my_team_level(p_team_id) >= p_min_level
         OR EXISTS (SELECT 1 FROM teams t JOIN club_officers co ON co.club_id = t.club_id
                     WHERE t.team_id = p_team_id AND co.user_id = auth.uid() AND co.is_active)));
$$;

CREATE OR REPLACE FUNCTION public.cs_ok_event_staff(p_event_id bigint, p_min_level integer)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NULL
      OR public.cs_ok_team_staff((SELECT e.team_id FROM events e WHERE e.event_id = p_event_id), p_min_level);
$$;

REVOKE EXECUTE ON FUNCTION public.cs_my_team_level(bigint), public.cs_ok_team_staff(bigint, integer),
  public.cs_ok_event_staff(bigint, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cs_my_team_level(bigint), public.cs_ok_team_staff(bigint, integer),
  public.cs_ok_event_staff(bigint, integer) TO authenticated, service_role;

DO $do$
DECLARE
  r record;
  v_oid oid;
  v_args text; v_res text; v_call text; v_body text;
  a record;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('confirm_member_join(bigint,bigint[])',
     'public.cs_ok_team_staff((SELECT mtl.team_id FROM member_team_link mtl WHERE mtl.member_team_id = p_member_team_id), 100)'),
    ('deny_member_join(bigint)',
     'public.cs_ok_team_staff((SELECT mtl.team_id FROM member_team_link mtl WHERE mtl.member_team_id = p_member_team_id), 100)'),
    ('confirm_user_member_access(bigint)',
     'auth.uid() IS NULL OR EXISTS (SELECT 1 FROM user_member_link uml JOIN member_team_link mtl ON mtl.member_id = uml.member_id WHERE uml.user_member_id = p_user_member_id AND public.cs_ok_team_staff(mtl.team_id, 100))'),
    ('deny_user_member_access(bigint)',
     'auth.uid() IS NULL OR EXISTS (SELECT 1 FROM user_member_link uml JOIN member_team_link mtl ON mtl.member_id = uml.member_id WHERE uml.user_member_id = p_user_member_id AND public.cs_ok_team_staff(mtl.team_id, 100))'),
    ('remove_member_from_team(bigint,bigint)',
     'public.cs_ok_team_staff(p_team_id, 100) OR p_member_id = ANY (public.cs_my_member_ids())'),
    ('create_recurring_events(integer,integer,text,timestamp with time zone,timestamp without time zone,bigint,uuid,bigint,bigint,bigint,bigint,text,text,text,text,text,text,text,text,boolean,boolean,boolean,boolean,smallint,boolean)',
     'public.cs_ok_team_staff(p_team_id, 100) AND (auth.uid() IS NULL OR p_created_by IS NULL OR p_created_by = auth.uid())'),
    ('create_match_squad_from_attendance(bigint,uuid)',
     'public.cs_ok_event_staff(p_event_id, 100) AND (auth.uid() IS NULL OR p_user_id IS NULL OR p_user_id = auth.uid())'),
    ('save_onboarding_details(uuid,text,text,text)',
     'auth.uid() IS NULL OR (p_user_id = auth.uid() AND (coalesce(p_email, '''') = '''' OR lower(p_email) = lower(coalesce(auth.jwt() ->> ''email'', ''''))))'),
    ('upsert_match_stats(bigint,text,bigint)',
     'public.cs_ok_event_staff(p_event_id, 20)')
  ) AS t(sig, chk)
  LOOP
    v_oid  := ('public.' || r.sig)::regprocedure;
    v_args := pg_get_function_arguments(v_oid);
    v_res  := pg_get_function_result(v_oid);
    SELECT string_agg(format('%1$I => %1$I', n), ', ' ORDER BY i) INTO v_call
      FROM unnest((SELECT proargnames FROM pg_proc WHERE oid = v_oid)) WITH ORDINALITY AS x(n, i)
     WHERE i <= (SELECT pronargs FROM pg_proc WHERE oid = v_oid);
    v_call := format('fence_inner.%I(%s)', split_part(r.sig, '(', 1), coalesce(v_call, ''));

    EXECUTE format('ALTER FUNCTION public.%s SET SCHEMA fence_inner', r.sig);

    v_body := format($b$
#variable_conflict use_column
BEGIN
  IF NOT coalesce((%s), false) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  %s
END
$b$, r.chk,
      CASE WHEN v_res = 'void' THEN format('PERFORM %s;', v_call)
           ELSE format('RETURN %s;', v_call) END);

    EXECUTE format('CREATE FUNCTION public.%I(%s) RETURNS %s LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS %L',
                   split_part(r.sig, '(', 1), v_args, v_res, v_body);

    -- Never callable signed out (Supabase default privileges would grant anon), same as before.
    EXECUTE format('REVOKE EXECUTE ON FUNCTION public.%s FROM PUBLIC, anon', r.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated, service_role', r.sig);
  END LOOP;
END
$do$;
