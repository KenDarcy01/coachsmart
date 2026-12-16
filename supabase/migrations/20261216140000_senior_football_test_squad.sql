-- Senior Footballers (team 110): the same test set-up as Junior Football (16 Dec 2026,
-- Ken: "Same thing for the senior footballers ... I want real members with real data
-- that can be deleted after testing is complete").
--  1. The 30 made-up demo players (members coded DEMO-T110-..., no login) become active
--     Players on the team (No Team squad). The team stops being a demo team; its test
--     days and results become ordinary team testing data.
--  2. A "Pre-Christmas Block" (Mon 2 Nov to Sun 20 Dec 2026), a fuller senior programme
--     (Ken: more involved than the juniors'), with 21 new library exercises. All marked
--     updated_by 'test data (Ken)'.
--  3. 30 locked test logins (testplayer-110-NN@test.coachsmart.invalid, no password,
--     banned, no public.users row or user_member_link, so never on any notification list)
--     with diary profiles and ticks on the block's past session days, tied to their member
--     through diary_test_logins.
-- The team's real members (Dave Hare, Eoghan Hannigan, Ken's placeholders) are not touched.
-- testing_test_squad_remove(team) now also removes the team's test blocks (updated_by
-- 'test data (Ken)'); it removes only made-up members, test logins, test days and test blocks.

CREATE OR REPLACE FUNCTION public.testing_test_squad_remove(p_team bigint)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  v_ids bigint[]; v_users uuid[]; v_days int; v_blocks int; v_pat text := 'testplayer-' || p_team || '-%@test.coachsmart.invalid';
BEGIN
  -- Only made-up members: the demo code for THIS team, on no other team, no real login.
  SELECT array_agg(m.member_id) INTO v_ids
    FROM public.members m
   WHERE m.unique_member_code LIKE 'DEMO-T' || p_team || '-%'
     AND m.user_id IS NULL
     AND NOT EXISTS (SELECT 1 FROM public.user_member_link u WHERE u.member_id = m.member_id)
     AND NOT EXISTS (SELECT 1 FROM public.member_team_link l WHERE l.member_id = m.member_id AND l.team_id <> p_team);
  v_ids := COALESCE(v_ids, ARRAY[]::bigint[]);
  SELECT array_agg(au.id) INTO v_users
    FROM auth.users au JOIN public.diary_test_logins t ON t.user_id = au.id
   WHERE t.team_id = p_team AND au.email LIKE v_pat;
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
  DELETE FROM public.members WHERE member_id = ANY (v_ids);              -- their results and absences go too
  DELETE FROM auth.users WHERE id = ANY (v_users) AND email LIKE v_pat;  -- their diary profiles, ticks and test links go too

  -- The team's test days and everything entered on them (the testing set-up stays).
  WITH gone AS (DELETE FROM public.testing_days WHERE team_id = p_team RETURNING 1)
  SELECT count(*) INTO v_days FROM gone;
  -- The team's test blocks (their sessions, exercises and changes go with them).
  WITH gone AS (DELETE FROM public.diary_blocks WHERE team_id = p_team AND updated_by = 'test data (Ken)' RETURNING 1)
  SELECT count(*) INTO v_blocks FROM gone;
  -- Test exercises no session uses any more.
  DELETE FROM public.diary_exercises x WHERE x.updated_by = 'test data (Ken)'
     AND NOT EXISTS (SELECT 1 FROM public.diary_session_items i JOIN public.diary_sessions ss ON ss.id = i.session_id
                      WHERE lower(i.exercise) = lower(x.name) AND ss.club_id = x.club_id);
  INSERT INTO public.diary_team_edits (team_id, edited_at, edited_by) VALUES (p_team, now(), 'test data removed')
  ON CONFLICT (team_id) DO UPDATE SET edited_at = now(), edited_by = EXCLUDED.edited_by;

  RETURN jsonb_build_object('team_id', p_team, 'players', coalesce(array_length(v_ids, 1), 0),
                            'logins', coalesce(array_length(v_users, 1), 0), 'days', v_days, 'blocks', v_blocks);
END;
$$;
REVOKE ALL ON FUNCTION public.testing_test_squad_remove(bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.testing_test_squad_remove(bigint) TO service_role;

-- Junior Football's test block was made before this marker existed in the clean-up: it
-- already carries updated_by 'test data (Ken)', so nothing to change there.

DO $$
DECLARE
  v_team  bigint := 110;
  v_code  text;
  v_squad bigint;
  v_mtl   bigint;
  v_ids   bigint[];
  v_blk   bigint;
  v_pat   jsonb;
  m       record;
  v_new   bigint;
  v_uid   uuid;
  v_n     int := 0;
  v_rate  double precision;
  d       date;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.testing_demo WHERE team_id = v_team) THEN
    RAISE NOTICE 'Team % holds no demo data: nothing to do', v_team; RETURN;
  END IF;
  SELECT team_unique_code INTO v_code FROM public.teams WHERE team_id = v_team AND club_id = 1 AND team_name = 'Clontarf Senior Footballers';
  IF v_code IS NULL THEN RAISE NOTICE 'Team % is not Clontarf Senior Footballers: nothing done', v_team; RETURN; END IF;
  SELECT squad_id INTO v_squad FROM public.squads WHERE team_id = v_team AND squad_name = 'No Team' ORDER BY squad_id LIMIT 1;
  IF v_squad IS NULL THEN RAISE EXCEPTION 'Team % has no No Team squad', v_team; END IF;

  -- 1. Made-up players onto the team as Players.
  FOR m IN SELECT mm.member_id FROM public.testing_demo_players dp JOIN public.members mm ON mm.member_id = dp.member_id
            WHERE dp.team_id = v_team AND mm.unique_member_code LIKE 'DEMO-T' || v_team || '-%' AND mm.user_id IS NULL
              AND NOT EXISTS (SELECT 1 FROM public.user_member_link u WHERE u.member_id = mm.member_id)
              AND NOT EXISTS (SELECT 1 FROM public.member_team_link l WHERE l.member_id = mm.member_id)
  LOOP
    UPDATE public.members SET status = 'active' WHERE member_id = m.member_id;
    INSERT INTO public.member_squad_link (member_id, squad_id, team_id, code_id)
    SELECT m.member_id, v_squad, v_team, ccl.code_id
      FROM public.club_code_link ccl
     WHERE ccl.club_id = 1 AND ccl.team_id IS NULL AND public.team_has_code(v_team, ccl.code_id)
     GROUP BY ccl.code_id;
    INSERT INTO public.member_team_link (member_id, team_id, squad_id, member_team_code, status)
    VALUES (m.member_id, v_team, v_squad, v_code, 'active')
    RETURNING member_team_id INTO v_mtl;
    INSERT INTO public.member_team_role_link (member_team_id, role_id) VALUES (v_mtl, 6);   -- Player
  END LOOP;
  DELETE FROM public.testing_demo WHERE team_id = v_team;   -- demo-player links go with it; results stay

  -- 2. Pre-Christmas Block: a fuller senior programme than the juniors' (Ken): two gym
  --    sessions, speed and agility, intervals, an easy run with mobility, timed slots, a
  --    lighter week 4, and a rest-day note.
  IF NOT EXISTS (SELECT 1 FROM public.diary_blocks WHERE team_id = v_team AND name = 'Pre-Christmas Block') THEN
    -- Library exercises the senior block uses (club-shared, marked as test data).
    INSERT INTO public.diary_exercises (club_id, name, type, cue, updated_by) VALUES
      (1, 'Box jump', 'Power', 'Jump up, land soft and quiet, step down. Quality over height.', 'test data (Ken)'),
      (1, 'Trap bar deadlift', 'Strength', 'Brace, push the floor away, hips and shoulders rise together.', 'test data (Ken)'),
      (1, 'Bulgarian split squat', 'Strength', 'Back foot on a bench, front shin near vertical, control the drop.', 'test data (Ken)'),
      (1, 'Nordic hamstring curl', 'Strength', 'Partner holds ankles; lower as slowly as you can, push back up.', 'test data (Ken)'),
      (1, 'Copenhagen plank', 'Core', 'Top leg on the bench, body in a straight line, hips high.', 'test data (Ken)'),
      (1, 'Pallof press', 'Core', 'Band at chest height, press out and hold 2 s, don''t let it twist you.', 'test data (Ken)'),
      (1, 'Med ball rotational throw', 'Power', 'Load the back hip, throw hard into the wall, catch and reset.', 'test data (Ken)'),
      (1, 'Bench press', 'Strength', 'Feet planted, bar to lower chest, press up and slightly back.', 'test data (Ken)'),
      (1, 'Chin-up', 'Strength', 'Full hang to chin over bar; add a band if needed (see test points).', 'test data (Ken)'),
      (1, 'Landmine press', 'Strength', 'Half kneeling, press up and across, ribs down.', 'test data (Ken)'),
      (1, 'Single-arm DB row', 'Strength', 'Hand on bench, pull elbow to hip, pause at the top.', 'test data (Ken)'),
      (1, 'Farmer carry', 'Strength', 'Heavy dumbbells, tall posture, short quick steps.', 'test data (Ken)'),
      (1, 'A-skip', 'Warm-up', 'Knee up, toe up, strike down under the hip.', 'test data (Ken)'),
      (1, '10 m acceleration', 'Speed', 'From a 2-point start, push hard for 3 steps, full recovery between.', 'test data (Ken)'),
      (1, 'Flying 20 m', 'Speed', '20 m build-in, then 20 m at top speed. Walk back recovery.', 'test data (Ken)'),
      (1, '5-0-5 change of direction', 'Speed', 'Sprint 15 m, plant and turn through 180 degrees, sprint 5 m out.', 'test data (Ken)'),
      (1, '30-30 intervals', 'Conditioning', '30 s hard run, 30 s walk or jog. Hit the same distance every rep.', 'test data (Ken)'),
      (1, 'Repeat sprints 30 m', 'Conditioning', 'Sprint 30 m, jog back in 25 s, go again.', 'test data (Ken)'),
      (1, 'Hip 90/90', 'Mobility', 'Sit tall, rotate between sides slowly, 5 each way.', 'test data (Ken)'),
      (1, 'World''s greatest stretch', 'Mobility', 'Lunge, elbow to instep, rotate and reach to the sky.', 'test data (Ken)'),
      (1, 'Couch stretch', 'Mobility', 'Back knee against the wall, squeeze the glute, 45 s each side.', 'test data (Ken)')
    ON CONFLICT (club_id, name) DO NOTHING;
    INSERT INTO public.diary_blocks (team_id, name, start_on, weeks, aim, plan_by, pattern, ready, updated_by)
    VALUES (v_team, 'Pre-Christmas Block', DATE '2026-11-02', 7,
            'Get strong and quick before Christmas: two gym sessions, a speed session, intervals and an easy run each week. Week 4 is lighter.',
            'David Hare, Director of Sport', '[]'::jsonb, true, 'test data (Ken)')
    RETURNING id INTO v_blk;
    v_ids := ARRAY[]::bigint[];
    INSERT INTO public.diary_sessions (club_id, name, kind, minutes, note, block_id, ready, pos, updated_by)
    VALUES (1, 'Gym A · Lower strength', 'gym', 60, '60 min. Heavy days: 2 good reps left in the tank on every work set. Week 4 is a lighter week (fewer sets) so you come back fresh for weeks 5 to 7. Log your best trap bar set.', v_blk, true, 1, 'test data (Ken)') RETURNING id INTO v_new;
    v_ids := v_ids || v_new;
    INSERT INTO public.diary_session_items (session_id, pos, section, section_note, exercise, rest, doses) VALUES
      (v_new, 1, 'Prepare', '5 min: bike or jog, then these once through.', 'Ankle rocks', NULL, ARRAY['8 each side','8 each side','8 each side','8 each side','8 each side','8 each side','8 each side']::text[]),
      (v_new, 2, 'Prepare', '5 min: bike or jog, then these once through.', 'Bodyweight squat', NULL, ARRAY['8 reps','8 reps','8 reps','8 reps','8 reps','8 reps','8 reps']::text[]),
      (v_new, 3, 'Prepare', '5 min: bike or jog, then these once through.', 'A-skip', NULL, ARRAY['2 × 15 m','2 × 15 m','2 × 15 m','2 × 15 m','2 × 15 m','2 × 15 m','2 × 15 m']::text[]),
      (v_new, 4, 'A · Power', 'Fresh and fast. Full rest.', 'Box jump', '90s', ARRAY['3 × 3','3 × 3','4 × 3','2 × 3','4 × 3','4 × 3','3 × 2']::text[]),
      (v_new, 5, 'B · Strength', 'Work up in 3 warm-up sets, then the work sets.', 'Trap bar deadlift', '2-3 min', ARRAY['3 × 6','4 × 5','4 × 5','2 × 5','4 × 4','5 × 3','5 × 3']::text[]),
      (v_new, 6, 'C · Pair', 'C1 then C2, rest, repeat.', 'Bulgarian split squat', '90s', ARRAY['3 × 8 each','3 × 8 each','3 × 10 each','2 × 8 each','3 × 8 each, heavier','3 × 6 each, heavy','3 × 6 each, heavy']::text[]),
      (v_new, 7, 'C · Pair', 'C1 then C2, rest, repeat.', 'Nordic hamstring curl', '90s', ARRAY['2 × 4','3 × 4','3 × 5','2 × 4','3 × 6','3 × 6','3 × 6']::text[]),
      (v_new, 8, 'D · Trunk and groin', 'Circuit, 2 rounds.', 'Copenhagen plank', '45s', ARRAY['2 × 15s each','2 × 20s each','2 × 25s each','2 × 15s each','2 × 30s each','2 × 30s each','2 × 30s each']::text[]),
      (v_new, 9, 'D · Trunk and groin', 'Circuit, 2 rounds.', 'Pallof press', '45s', ARRAY['2 × 8 each','2 × 10 each','2 × 10 each','2 × 8 each','2 × 12 each','2 × 12 each','2 × 12 each']::text[]);
    INSERT INTO public.diary_sessions (club_id, name, kind, minutes, note, block_id, ready, pos, updated_by)
    VALUES (1, 'Gym B · Upper and power', 'gym', 55, '55 min. Throw and lift with intent. Bench: 2 reps in the tank. Chin-ups: use the band that lets you hit the reps clean.', v_blk, true, 2, 'test data (Ken)') RETURNING id INTO v_new;
    v_ids := v_ids || v_new;
    INSERT INTO public.diary_session_items (session_id, pos, section, section_note, exercise, rest, doses) VALUES
      (v_new, 1, 'Prepare', '5 min: bike or jog, then these once through.', 'World''s greatest stretch', NULL, ARRAY['3 each side','3 each side','3 each side','3 each side','3 each side','3 each side','3 each side']::text[]),
      (v_new, 2, 'Prepare', '5 min: bike or jog, then these once through.', 'Glute bridge', NULL, ARRAY['10 reps','10 reps','10 reps','10 reps','10 reps','10 reps','10 reps']::text[]),
      (v_new, 3, 'A · Power', 'Max effort every throw.', 'Med ball rotational throw', '60s', ARRAY['3 × 4 each','3 × 4 each','4 × 4 each','2 × 4 each','4 × 3 each','4 × 3 each','3 × 3 each']::text[]),
      (v_new, 4, 'B · Pair', 'B1 then B2, rest, repeat.', 'Bench press', '2 min', ARRAY['3 × 8','4 × 6','4 × 6','2 × 6','4 × 5','5 × 4','5 × 3']::text[]),
      (v_new, 5, 'B · Pair', 'B1 then B2, rest, repeat.', 'Chin-up', '2 min', ARRAY['3 × 5','4 × 5','4 × 6','2 × 5','4 × 6','4 × 6, harder band','4 × max']::text[]),
      (v_new, 6, 'C · Pair', 'C1 then C2, rest, repeat.', 'Landmine press', '75s', ARRAY['3 × 8 each','3 × 8 each','3 × 10 each','2 × 8 each','3 × 10 each','3 × 8 each, heavier','3 × 8 each, heavier']::text[]),
      (v_new, 7, 'C · Pair', 'C1 then C2, rest, repeat.', 'Single-arm DB row', '75s', ARRAY['3 × 10 each','3 × 10 each','3 × 12 each','2 × 10 each','3 × 10 each, heavier','3 × 10 each, heavier','3 × 10 each, heavier']::text[]),
      (v_new, 8, 'D · Finisher', 'Heavy, 3 trips.', 'Farmer carry', '60s', ARRAY['3 × 20 m','3 × 25 m','3 × 30 m','2 × 20 m','3 × 30 m','3 × 30 m, heavier','3 × 30 m, heavier']::text[]);
    INSERT INTO public.diary_sessions (club_id, name, kind, minutes, note, block_id, ready, pos, updated_by)
    VALUES (1, 'Speed and agility', 'speed', 45, '45 min on the pitch, in boots. Speed only works fresh: walk back between reps, stop if you slow down.', v_blk, true, 3, 'test data (Ken)') RETURNING id INTO v_new;
    v_ids := v_ids || v_new;
    INSERT INTO public.diary_session_items (session_id, pos, section, section_note, exercise, rest, doses) VALUES
      (v_new, 1, 'Warm-up', '10 min: jog, dynamic stretches, then skips.', 'A-skip', NULL, ARRAY['3 × 20 m','3 × 20 m','3 × 20 m','3 × 20 m','3 × 20 m','3 × 20 m','3 × 20 m']::text[]),
      (v_new, 2, 'A · Acceleration', 'Full recovery: walk back plus 30 s.', '10 m acceleration', '60s', ARRAY['6 × 10 m','6 × 10 m','8 × 10 m','4 × 10 m','8 × 10 m','8 × 10 m','6 × 10 m']::text[]),
      (v_new, 3, 'B · Top speed', 'Walk back recovery.', 'Flying 20 m', '2 min', ARRAY['3 reps','4 reps','4 reps','2 reps','5 reps','5 reps','4 reps']::text[]),
      (v_new, 4, 'C · Change of direction', 'Turn off both feet.', '5-0-5 change of direction', '60s', ARRAY['3 each way','3 each way','4 each way','2 each way','4 each way','4 each way','3 each way']::text[]);
    INSERT INTO public.diary_sessions (club_id, name, kind, minutes, note, block_id, ready, pos, updated_by)
    VALUES (1, 'Conditioning · Intervals', 'run', 40, '40 min. Hard but repeatable: your last rep should match your first.', v_blk, true, 4, 'test data (Ken)') RETURNING id INTO v_new;
    v_ids := v_ids || v_new;
    INSERT INTO public.diary_session_items (session_id, pos, section, section_note, exercise, rest, doses) VALUES
      (v_new, 1, 'Warm-up', '8 min easy jog building to strides.', 'Slow Jog', NULL, ARRAY['8 min','8 min','8 min','8 min','8 min','8 min','8 min']::text[]),
      (v_new, 2, 'A · Intervals', 'Rest 3 min between sets.', '30-30 intervals', '3 min', ARRAY['2 × 8','2 × 10','3 × 8','2 × 6','3 × 10','3 × 10','2 × 10']::text[]),
      (v_new, 3, 'B · Repeat sprints', 'Only weeks 3, 5, 6 and 7.', 'Repeat sprints 30 m', '25s', ARRAY['—','—','6 reps','—','8 reps','10 reps','8 reps']::text[]),
      (v_new, 4, 'Cool down', 'Easy.', 'Slow Jog', NULL, ARRAY['5 min','5 min','5 min','5 min','5 min','5 min','5 min']::text[]);
    INSERT INTO public.diary_sessions (club_id, name, kind, minutes, note, block_id, ready, pos, updated_by)
    VALUES (1, 'Recovery run and mobility', 'run', 35, '35 min. Conversation pace: you should be able to talk the whole way. Then mobility.', v_blk, true, 5, 'test data (Ken)') RETURNING id INTO v_new;
    v_ids := v_ids || v_new;
    INSERT INTO public.diary_session_items (session_id, pos, section, section_note, exercise, rest, doses) VALUES
      (v_new, 1, 'A · Run', 'Flat route or grass.', 'Slow Jog', NULL, ARRAY['20 min','20 min','25 min','20 min','25 min','25 min','20 min']::text[]),
      (v_new, 2, 'B · Mobility', 'Once through, slowly.', 'Hip 90/90', NULL, ARRAY['5 each way','5 each way','5 each way','5 each way','5 each way','5 each way','5 each way']::text[]),
      (v_new, 3, 'B · Mobility', 'Once through, slowly.', 'World''s greatest stretch', NULL, ARRAY['4 each side','4 each side','4 each side','4 each side','4 each side','4 each side','4 each side']::text[]),
      (v_new, 4, 'B · Mobility', 'Once through, slowly.', 'Couch stretch', NULL, ARRAY['45s each side','45s each side','45s each side','45s each side','45s each side','45s each side','45s each side']::text[]);
    UPDATE public.diary_blocks SET pattern = jsonb_build_array(
      jsonb_build_object('day', 1, 'time', '18:30', 'session_id', v_ids[1], 'note', ''),
      jsonb_build_object('day', 2, 'time', '19:00', 'session_id', v_ids[3], 'note', ''),
      jsonb_build_object('day', 3, 'time', '', 'session_id', v_ids[5], 'note', ''),
      jsonb_build_object('day', 4, 'time', '18:30', 'session_id', v_ids[2], 'note', ''),
      jsonb_build_object('day', 6, 'time', '10:00', 'session_id', v_ids[4], 'note', 'Pitch 2'),
      jsonb_build_object('day', 7, 'time', '', 'session_id', NULL, 'note', 'Rest. 10 min of mobility if you''re stiff.')) WHERE id = v_blk;
    INSERT INTO public.diary_team_edits (team_id, edited_at, edited_by) VALUES (v_team, now(), 'test data (Ken)')
    ON CONFLICT (team_id) DO UPDATE SET edited_at = now(), edited_by = EXCLUDED.edited_by;
  END IF;
  SELECT pattern INTO v_pat FROM public.diary_blocks WHERE team_id = v_team AND name = 'Pre-Christmas Block';

  -- 3. Locked test logins with diary profiles and ticks.
  FOR m IN SELECT mm.member_id, mm.first_name, mm.last_name
             FROM public.members mm JOIN public.member_team_link l ON l.member_id = mm.member_id AND l.team_id = v_team AND l.status = 'active'
            WHERE mm.unique_member_code LIKE 'DEMO-T' || v_team || '-%' AND mm.user_id IS NULL
              AND NOT EXISTS (SELECT 1 FROM public.user_member_link u WHERE u.member_id = mm.member_id)
              AND NOT EXISTS (SELECT 1 FROM public.diary_test_logins t WHERE t.member_id = mm.member_id)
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
    INSERT INTO public.diary_test_logins (user_id, member_id, team_id) VALUES (v_uid, m.member_id, v_team);
    INSERT INTO public.diary_profiles (user_id, first_name, last_name, created_at, updated_at)
    VALUES (v_uid, m.first_name, m.last_name, DATE '2026-11-01' + time '19:00', now());
    IF v_pat IS NOT NULL THEN
      v_rate := 0.45 + random() * 0.5;
      FOR d IN SELECT g::date FROM generate_series(DATE '2026-11-02', DATE '2026-12-15', interval '1 day') g LOOP
        CONTINUE WHEN NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_pat) p WHERE (p ->> 'day')::int = extract(isodow FROM d)::int AND p ->> 'session_id' IS NOT NULL);
        CONTINUE WHEN random() > v_rate;
        INSERT INTO public.diary_ticks (user_id, team_id, day, ticks, updated_at)
        VALUES (v_uid, v_team, d, '{"i:0":1}'::jsonb, d + time '20:00') ON CONFLICT DO NOTHING;
      END LOOP;
    END IF;
  END LOOP;
  RAISE NOTICE 'Team %: test squad as Players, % test logins', v_team, v_n;
END $$;
