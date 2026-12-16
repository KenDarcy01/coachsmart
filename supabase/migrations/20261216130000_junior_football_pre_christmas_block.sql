-- Junior Football (113) test team: a "Pre-Christmas Block" (Mon 2 Nov to Sun 20 Dec 2026)
-- so today and the past six weeks show in the diary and dashboard (16 Dec 2026, Ken asked).
-- Ken says team 113 is a made-up team for testing; this is test data, removed later.
--  * The block copies Off-season Block 2's sessions (with their exercises and doses) and
--    its weekly pattern. Off-season Block 2 itself is not changed.
--  * Ken's own diary ticks (login a56c5bce-...) on past session days of the block, about
--    4 in 5 done, on team 113 only. Existing ticks are never overwritten.
-- Players see the block once the team is published from the admin page (Preview).
DO $$
DECLARE
  v_team bigint := 113;
  v_src  bigint;
  v_blk  bigint;
  v_pat  jsonb;
  s      record;
  v_new  bigint;
  v_map  jsonb := '{}'::jsonb;
  d      date;
  v_ken  uuid := 'a56c5bce-7a5f-49f4-b3c9-7e8d2488c299';
BEGIN
  IF EXISTS (SELECT 1 FROM public.diary_blocks WHERE team_id = v_team AND name = 'Pre-Christmas Block') THEN
    RAISE NOTICE 'Pre-Christmas Block already there'; RETURN;
  END IF;
  SELECT id, pattern INTO v_src, v_pat FROM public.diary_blocks WHERE team_id = v_team AND name = 'Off-season Block 2';
  IF v_src IS NULL THEN RAISE NOTICE 'No Off-season Block 2 on team %: nothing done', v_team; RETURN; END IF;

  INSERT INTO public.diary_blocks (team_id, name, start_on, weeks, aim, plan_by, pattern, ready, copied_from, updated_by)
  VALUES (v_team, 'Pre-Christmas Block', DATE '2026-11-02', 7, 'Build a base before Christmas: lift well, run easy, turn up.',
          'David Hare, Director of Sport', '[]'::jsonb, true, v_src, 'test data (Ken)')
  RETURNING id INTO v_blk;

  FOR s IN SELECT * FROM public.diary_sessions WHERE block_id = v_src ORDER BY pos, id LOOP
    INSERT INTO public.diary_sessions (club_id, name, kind, minutes, note, block_id, ready, pos, updated_by)
    VALUES (s.club_id, s.name, s.kind, s.minutes, s.note, v_blk, s.ready, s.pos, 'test data (Ken)')
    RETURNING id INTO v_new;
    INSERT INTO public.diary_session_items (session_id, pos, section, section_note, exercise, rest, doses)
    SELECT v_new, pos, section, section_note, exercise, rest, doses FROM public.diary_session_items WHERE session_id = s.id;
    v_map := v_map || jsonb_build_object(s.id::text, v_new);
  END LOOP;

  UPDATE public.diary_blocks
     SET pattern = COALESCE((SELECT jsonb_agg(p || jsonb_build_object('session_id', (v_map ->> (p ->> 'session_id'))::bigint))
                               FROM jsonb_array_elements(v_pat) p
                              WHERE p ->> 'session_id' IS NULL OR v_map ? (p ->> 'session_id')), '[]'::jsonb)
   WHERE id = v_blk;

  -- The admin page shows "Changes not published" for the team until it is published.
  INSERT INTO public.diary_team_edits (team_id, edited_at, edited_by) VALUES (v_team, now(), 'test data (Ken)')
  ON CONFLICT (team_id) DO UPDATE SET edited_at = now(), edited_by = EXCLUDED.edited_by;

  -- Ken's ticks: each past day of the block that has a session, about 4 in 5 done.
  IF EXISTS (SELECT 1 FROM auth.users WHERE id = v_ken) THEN
    FOR d IN SELECT g::date FROM generate_series(DATE '2026-11-02', DATE '2026-12-15', interval '1 day') g LOOP
      CONTINUE WHEN NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_pat) p WHERE (p ->> 'day')::int = extract(isodow FROM d)::int AND p ->> 'session_id' IS NOT NULL);
      CONTINUE WHEN random() > 0.8;
      INSERT INTO public.diary_ticks (user_id, team_id, day, ticks, updated_at)
      VALUES (v_ken, v_team, d, '{"i:0":1}'::jsonb, d + time '20:00')
      ON CONFLICT DO NOTHING;
    END LOOP;
  END IF;
END $$;
