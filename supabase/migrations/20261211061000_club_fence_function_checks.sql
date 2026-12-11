-- Club fence part B (Ken "Ship part B", 2026-12-10).
-- Each function below keeps its original body, moved untouched into schema fence_inner
-- (not reachable through the API). A same-name wrapper in public first checks the caller
-- may see the event, team, member or user asked for (club fence from part A), then calls
-- the original. Calls with no signed-in user (auth.uid() NULL: edge functions, crons,
-- the old PWA's signed-out calls) pass unchanged.
-- Undo: supabase/rollbacks/undo_20261211060000_club_fence_function_checks.sql

CREATE SCHEMA IF NOT EXISTS fence_inner;
REVOKE ALL ON SCHEMA fence_inner FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA fence_inner TO service_role;

-- Check helpers: true when there is no signed-in user, or the thing is inside the fence.
CREATE OR REPLACE FUNCTION public.cs_ok_event(p_event_id bigint)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NULL OR p_event_id IS NULL OR EXISTS (
    SELECT 1 FROM events e WHERE e.event_id = p_event_id
       AND e.team_id = ANY (public.cs_fence_team_ids()));
$$;
CREATE OR REPLACE FUNCTION public.cs_ok_team(p_team_id bigint)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NULL OR p_team_id IS NULL OR p_team_id = ANY (public.cs_fence_team_ids());
$$;
CREATE OR REPLACE FUNCTION public.cs_ok_member(p_member_id bigint)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NULL OR p_member_id IS NULL OR p_member_id = ANY (public.cs_fence_member_ids());
$$;
CREATE OR REPLACE FUNCTION public.cs_ok_user(p_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NULL OR p_user_id IS NULL OR p_user_id = auth.uid()
      OR p_user_id = ANY (public.cs_fence_user_ids());
$$;
CREATE OR REPLACE FUNCTION public.cs_ok_self(p_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NULL OR p_user_id IS NULL OR p_user_id = auth.uid();
$$;
CREATE OR REPLACE FUNCTION public.cs_ok_car_pool(p_car_pool_id bigint)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NULL OR p_car_pool_id IS NULL OR EXISTS (
    SELECT 1 FROM car_pool c WHERE c.car_pool_id = p_car_pool_id AND public.cs_ok_event(c.event_id));
$$;
REVOKE EXECUTE ON FUNCTION public.cs_ok_event(bigint), public.cs_ok_team(bigint), public.cs_ok_member(bigint),
  public.cs_ok_user(uuid), public.cs_ok_self(uuid), public.cs_ok_car_pool(bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cs_ok_event(bigint), public.cs_ok_team(bigint), public.cs_ok_member(bigint),
  public.cs_ok_user(uuid), public.cs_ok_self(uuid), public.cs_ok_car_pool(bigint) TO authenticated, service_role;

-- Move each original and put a checking wrapper in its place.
DO $do$
DECLARE
  r record;
  v_oid oid;
  v_args text; v_res text; v_set boolean; v_call text; v_body text;
  a record;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('get_accepted_unpaid_members(bigint)',                                          'public.cs_ok_event(p_event_id)'),
    ('get_edit_user_data(uuid)',                                                     'public.cs_ok_user(p_user_id)'),
    ('get_event_admin_detail(bigint)',                                               'public.cs_ok_event(p_event_id)'),
    ('get_event_attendance_by_role(bigint,smallint,smallint,smallint,bigint)',       'public.cs_ok_event(p_event_id)'),
    ('get_event_attendance_by_role_v2(bigint,smallint,smallint,smallint,bigint)',    'public.cs_ok_event(p_event_id)'),
    ('get_event_attendance_summary_by_role(bigint,smallint,smallint,smallint)',      'public.cs_ok_event(p_event_id)'),
    ('get_event_attendance_summary_by_role_and_squad_v2(bigint,smallint,smallint,smallint,bigint)', 'public.cs_ok_event(p_event_id)'),
    ('get_event_attendance_v3(bigint)',                                              'public.cs_ok_event(p_event_id)'),
    ('get_event_car_pools(bigint,uuid)',                                             'public.cs_ok_event(p_event_id) AND public.cs_ok_user(p_user_id)'),
    ('get_event_payment_details_v2(bigint)',                                         'public.cs_ok_event(p_event_id)'),
    ('get_full_car_pool_details(bigint,uuid)',                                       'public.cs_ok_car_pool(p_car_pool_id) AND public.cs_ok_user(p_user_id)'),
    ('get_member_analytics(bigint)',                                                 'public.cs_ok_member(p_member_id)'),
    ('get_member_team_details(bigint,bigint)',                                       'public.cs_ok_member(p_member_id) AND public.cs_ok_team(p_team_id)'),
    ('get_pending_team_requests(bigint)',                                            'public.cs_ok_team(p_team_id)'),
    ('get_team_members_by_role(uuid,bigint)',                                        'public.cs_ok_user(p_user_id) AND public.cs_ok_team(p_team_id)'),
    ('get_user_event_details(bigint,uuid)',                                          'public.cs_ok_event(p_event_id) AND public.cs_ok_user(p_user_id)'),
    ('get_user_event_edit_detail(uuid,bigint)',                                      'public.cs_ok_user(p_user_id) AND public.cs_ok_event(p_event_id)'),
    ('get_user_home_events(uuid)',                                                   'public.cs_ok_user(p_user_id)'),
    ('get_user_team_summary(uuid)',                                                  'public.cs_ok_user(p_user_id)'),
    ('get_user_notifications(uuid,integer)',                                         'public.cs_ok_self(p_user_id)')
  ) AS t(sig, chk)
  LOOP
    v_oid  := ('public.' || r.sig)::regprocedure;
    v_args := pg_get_function_arguments(v_oid);
    v_res  := pg_get_function_result(v_oid);
    SELECT proretset INTO v_set FROM pg_proc WHERE oid = v_oid;
    SELECT string_agg(format('%1$I => %1$I', n), ', ' ORDER BY i) INTO v_call
      FROM unnest((SELECT proargnames FROM pg_proc WHERE oid = v_oid)) WITH ORDINALITY AS x(n, i)
     WHERE i <= (SELECT pronargs FROM pg_proc WHERE oid = v_oid);
    v_call := format('fence_inner.%I(%s)', split_part(r.sig, '(', 1), coalesce(v_call, ''));

    EXECUTE format('ALTER FUNCTION public.%s SET SCHEMA fence_inner', r.sig);

    v_body := format($b$
#variable_conflict use_column
BEGIN
  IF NOT (%s) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  %s
END
$b$, r.chk,
      CASE WHEN v_set THEN format('RETURN QUERY SELECT * FROM %s;', v_call)
           ELSE format('RETURN %s;', v_call) END);

    EXECUTE format('CREATE FUNCTION public.%I(%s) RETURNS %s LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS %L',
                   split_part(r.sig, '(', 1), v_args, v_res, v_body);

    -- Same EXECUTE grants as the original had.
    EXECUTE format('REVOKE EXECUTE ON FUNCTION public.%s FROM PUBLIC', r.sig);
    FOR a IN SELECT DISTINCT grantee FROM aclexplode((SELECT proacl FROM pg_proc WHERE oid = v_oid))
              WHERE privilege_type = 'EXECUTE'
    LOOP
      IF a.grantee = 0 THEN
        EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO PUBLIC', r.sig);
      ELSE
        EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO %I', r.sig, (SELECT rolname FROM pg_roles WHERE oid = a.grantee));
      END IF;
    END LOOP;
  END LOOP;
END
$do$;
