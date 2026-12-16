-- Junior Football (113) test squad: test logins, diary profiles and six weeks of diary
-- ticks for the 30 made-up players, so the coach dashboard shows a full squad
-- (16 Dec 2026, Ken picked "Yes, add test logins").
--
-- Nobody can sign in with these logins and nothing can reach them:
--  * email testplayer-113-NN@test.coachsmart.invalid (.invalid never delivers mail),
--  * no password, banned until 2999, no identities, no public.users row (so no CoachSmart
--    email or push list picks them up).
-- testing_test_squad_remove(team) is extended to remove these logins too (their diary
-- profiles and ticks go with them). It still never touches a real member or login.

CREATE OR REPLACE FUNCTION public.testing_test_squad_remove(p_team bigint)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  v_ids bigint[]; v_users uuid[]; v_days int; v_pat text := 'testplayer-' || p_team || '-%@test.coachsmart.invalid';
BEGIN
  -- Only made-up members: the demo code for THIS team, on no other team, and with no
  -- login other than this team's test logins.
  SELECT array_agg(m.member_id) INTO v_ids
    FROM public.members m
   WHERE m.unique_member_code LIKE 'DEMO-T' || p_team || '-%'
     AND NOT EXISTS (SELECT 1 FROM public.member_team_link l WHERE l.member_id = m.member_id AND l.team_id <> p_team)
     AND NOT EXISTS (SELECT 1 FROM public.user_member_link u JOIN auth.users au ON au.id = u.user_id
                      WHERE u.member_id = m.member_id AND au.email NOT LIKE v_pat)
     AND (m.user_id IS NULL OR EXISTS (SELECT 1 FROM auth.users au WHERE au.id = m.user_id AND au.email LIKE v_pat));
  v_ids := COALESCE(v_ids, ARRAY[]::bigint[]);
  SELECT array_agg(DISTINCT au.id) INTO v_users
    FROM auth.users au JOIN public.user_member_link u ON u.user_id = au.id
   WHERE u.member_id = ANY (v_ids) AND au.email LIKE v_pat;
  v_users := COALESCE(v_users, ARRAY[]::uuid[]);

  DELETE FROM public.event_attendance WHERE member_id = ANY (v_ids);
  DELETE FROM public.event_checkins WHERE member_id = ANY (v_ids);
  DELETE FROM public.car_pool_detail WHERE member_id = ANY (v_ids);
  DELETE FROM public.match_squad_details WHERE member_id = ANY (v_ids);
  DELETE FROM public.event_user_member_payment WHERE member_id = ANY (v_ids);
  DELETE FROM public.member_squad_link WHERE member_id = ANY (v_ids);
  DELETE FROM public.member_team_role_link r USING public.member_team_link l
   WHERE r.member_team_id = l.member_team_id AND l.member_id = ANY (v_ids);
  DELETE FROM public.member_team_link WHERE member_id = ANY (v_ids);
  DELETE FROM public.user_member_link WHERE member_id = ANY (v_ids);
  DELETE FROM public.members WHERE member_id = ANY (v_ids);              -- their results and absences go too
  DELETE FROM auth.users WHERE id = ANY (v_users) AND email LIKE v_pat;  -- their diary profiles and ticks go too

  -- The team's test days and everything entered on them (the testing set-up stays).
  WITH gone AS (DELETE FROM public.testing_days WHERE team_id = p_team RETURNING 1)
  SELECT count(*) INTO v_days FROM gone;

  RETURN jsonb_build_object('team_id', p_team, 'players', coalesce(array_length(v_ids, 1), 0),
                            'logins', coalesce(array_length(v_users, 1), 0), 'days', v_days);
END;
$$;
REVOKE ALL ON FUNCTION public.testing_test_squad_remove(bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.testing_test_squad_remove(bigint) TO service_role;

DO $$
DECLARE
  v_team bigint := 113;
  v_pat  jsonb;
  m      record;
  v_uid  uuid;
  v_n    int := 0;
  v_rate double precision;
  d      date;
BEGIN
  SELECT pattern INTO v_pat FROM public.diary_blocks WHERE team_id = v_team AND name = 'Pre-Christmas Block';
  IF v_pat IS NULL THEN RAISE NOTICE 'No Pre-Christmas Block on team %: nothing done', v_team; RETURN; END IF;

  FOR m IN SELECT mm.member_id, mm.first_name, mm.last_name
             FROM public.members mm JOIN public.member_team_link l ON l.member_id = mm.member_id AND l.team_id = v_team AND l.status = 'active'
            WHERE mm.unique_member_code LIKE 'DEMO-T' || v_team || '-%' AND mm.user_id IS NULL
              AND NOT EXISTS (SELECT 1 FROM public.user_member_link u WHERE u.member_id = mm.member_id)
            ORDER BY mm.member_id LOOP
    v_n := v_n + 1;
    v_uid := gen_random_uuid();
    INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, banned_until,
                            raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                            confirmation_token, recovery_token, email_change_token_new, email_change)
    VALUES ('00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated',
            'testplayer-' || v_team || '-' || lpad(v_n::text, 2, '0') || '@test.coachsmart.invalid', '', now(), '2999-01-01',
            '{"provider":"email","providers":["email"],"test_player":true}'::jsonb,
            jsonb_build_object('first_name', m.first_name, 'last_name', m.last_name, 'test_player', true),
            now(), now(), '', '', '', '');
    UPDATE public.members SET user_id = v_uid WHERE member_id = m.member_id;
    INSERT INTO public.user_member_link (user_id, member_id, status) VALUES (v_uid, m.member_id, 'active');
    INSERT INTO public.diary_profiles (user_id, first_name, last_name, created_at, updated_at)
    VALUES (v_uid, m.first_name, m.last_name, DATE '2026-11-01' + time '19:00', now());

    -- Ticks on past session days of the block: each player keeps to it 45% to 95% of the time.
    v_rate := 0.45 + random() * 0.5;
    FOR d IN SELECT g::date FROM generate_series(DATE '2026-11-02', DATE '2026-12-15', interval '1 day') g LOOP
      CONTINUE WHEN NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_pat) p WHERE (p ->> 'day')::int = extract(isodow FROM d)::int AND p ->> 'session_id' IS NOT NULL);
      CONTINUE WHEN random() > v_rate;
      INSERT INTO public.diary_ticks (user_id, team_id, day, ticks, updated_at)
      VALUES (v_uid, v_team, d, '{"i:0":1}'::jsonb, d + time '20:00') ON CONFLICT DO NOTHING;
    END LOOP;
  END LOOP;
  RAISE NOTICE 'Team %: % test logins with diary ticks', v_team, v_n;
END $$;
