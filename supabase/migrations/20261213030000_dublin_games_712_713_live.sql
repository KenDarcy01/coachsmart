-- Ken (2026-12-12), Dublin Minor 13 Dec session: games 712 First Touch Low Ball and 713 High Catch
-- (club 12, saved hidden by 20261213020000) get their set-up pictures (no arrows, one per phase,
-- cover = phases side by side) and hand-made animations (website/drills/engine-712.js / 713.js),
-- then go live. Pictures are served by the website until game-image-to-storage copies them.
update public.games set
  game_image = 'https://coachsmart.app/clontarf-gaa/games/dublin-first-touch-low-ball.png?v=1',
  game_images = jsonb_build_array(
    jsonb_build_object('url', 'https://coachsmart.app/clontarf-gaa/games/dublin-first-touch-low-ball-p1.png?v=1', 'label', 'Phase 1: 1 opposite 1', 'w', 1800, 'h', 1800),
    jsonb_build_object('url', 'https://coachsmart.app/clontarf-gaa/games/dublin-first-touch-low-ball-p2.png?v=1', 'label', 'Phase 2: 2 opposite 2', 'w', 1800, 'h', 1800)),
  game_video = 'https://coachsmart.app/drills/play.html?game=712',
  is_active = true
where game_id = 712 and club_id = 12;

update public.games set
  game_image = 'https://coachsmart.app/clontarf-gaa/games/dublin-high-catch.png?v=1',
  game_images = jsonb_build_array(
    jsonb_build_object('url', 'https://coachsmart.app/clontarf-gaa/games/dublin-high-catch-p1.png?v=1', 'label', 'Phase 1: High catch, long delivery', 'w', 1800, 'h', 1800),
    jsonb_build_object('url', 'https://coachsmart.app/clontarf-gaa/games/dublin-high-catch-p2.png?v=1', 'label', 'Phase 2: Contested high ball', 'w', 1800, 'h', 1800),
    jsonb_build_object('url', 'https://coachsmart.app/clontarf-gaa/games/dublin-high-catch-p3.png?v=1', 'label', 'Phase 3: 2 v 2 off a puck out', 'w', 1800, 'h', 1800)),
  game_video = 'https://coachsmart.app/drills/play.html?game=713',
  is_active = true
where game_id = 713 and club_id = 12;

select public.game_image_to_storage_wake(712);
select public.game_image_to_storage_wake(713);
