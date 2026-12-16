-- Dublin Minor Camogie session plan for Eoghan (Ken 2026-12-16).
-- Order: dynamic warm-up, Circle In Circle Out (706), 4 v 2 Rondo (707),
-- Win It Keep It Deliver (732), Puck-Out Press (733), 4 Goal Game (708) to finish.
-- Reuses the existing club-12 games; nothing new is created in games.
-- Plan goes in Ken's library, branded Dublin GAA (brand_club_id 12),
-- plus a club share link (Dublin coaches) and a 7-day open link.

DO $$
DECLARE
  v_ken uuid := 'a56c5bce-7a5f-49f4-b3c9-7e8d2488c299';
  v_plan bigint;
  v_drills jsonb;
BEGIN
  IF EXISTS (SELECT 1 FROM public.session_plan_shares WHERE token = 'kxBKwoCx4z9U') THEN
    RETURN;
  END IF;

  SELECT jsonb_agg(
           jsonb_build_object(
             'game_id', g.game_id,
             'game_name', g.game_name,
             'setup', g.game_setup,
             'description', g.game_how_to_play,
             'variation', g.game_variations,
             'coaching_points', (
               SELECT coalesce(jsonb_agg(regexp_replace(trim(l), '^•\s*', '')), '[]'::jsonb)
                 FROM unnest(string_to_array(g.game_teaching_points, E'\n')) AS l
                WHERE trim(l) <> ''),
             'game_image', g.game_image,
             'game_images', coalesce(g.game_images, '[]'::jsonb),
             'game_video', g.game_video,
             'duration_mins', d.mins
           ) ORDER BY d.ord)
    INTO v_drills
    FROM (VALUES (1, 706, 10), (2, 707, 8), (3, 732, 20), (4, 733, 20), (5, 708, 15))
         AS d(ord, game_id, mins)
    JOIN public.games g ON g.game_id = d.game_id;

  INSERT INTO public.session_plans (created_by, session_title, is_active, plan_json)
  VALUES (
    v_ken,
    'Win it, deliver it, press it',
    true,
    jsonb_build_object(
      'session_title', 'Win it, deliver it, press it',
      'session_objective', 'Sharp touch and stick passing on the move, then the long delivery into the corner and attacking the space it leaves, then pressing their short puck-out as a unit. Finish with a game.',
      'brand_club_id', 12,
      'team_name', 'Dublin Minor Camogie',
      'event_code', 'Camogie',
      'event_type', 'Training',
      'warm_up', jsonb_build_object(
        'game_name', 'Dynamic warm-up',
        'description', 'Dynamic warm-up, building up to full pace',
        'duration_mins', 10,
        'coaching_points', jsonb_build_array(
          'Raise: easy jog, skips and side steps',
          'Mobilise: lunges, hip openers, leg swings',
          'Potentiate: short sprints building to full pace')),
      'drills', v_drills,
      'cool_down', jsonb_build_object(
        'game_name', 'Cool-down',
        'description', 'Easy jog and stretch. Quick chat: when do we deliver long, and who do we leave free in the press?',
        'duration_mins', 5),
      'total_duration_mins', 88
    )
  )
  RETURNING plan_id INTO v_plan;

  INSERT INTO public.session_plan_shares (token, plan_id, created_by, audience, club_id)
  VALUES ('kxBKwoCx4z9U', v_plan, v_ken, 'club', 12);

  INSERT INTO public.session_plan_shares (token, plan_id, created_by, audience, club_id, expires_at)
  VALUES ('SsO5Ywr7777p', v_plan, v_ken, 'anyone', 12, now() + interval '7 days');
END $$;
