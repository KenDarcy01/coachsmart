-- Hand Pass Game (591): redrawn set-up picture and animation (Ken 2026-12-11; old picture file was corrupt).
-- Undo: game_image = 'https://gyfporsbdftvtakdvukt.supabase.co/storage/v1/object/public/game-images/591.jpg', game_video = null.
update public.games
set game_image = 'https://coachsmart.app/drills/pictures/591-hand-pass-game.png',
    game_video = 'https://coachsmart.app/drills/play.html?game=591'
where game_id = 591;
select public.game_image_to_storage_wake(591);

-- Backs and Forwards (599): same phase pictures without arrows (Ken 2026-12-11: pictures show the set-up only).
update public.games
set game_image = 'https://coachsmart.app/drills/pictures/599-backs-and-forwards.png?v=2',
    game_images = jsonb_build_array(
      jsonb_build_object('url', 'https://coachsmart.app/drills/pictures/599-backs-and-forwards.png?v=2', 'label', 'Phase 1: Call numbers, attack and defend', 'w', 1800, 'h', 1800),
      jsonb_build_object('url', 'https://coachsmart.app/drills/pictures/599-backs-and-forwards-p2.png?v=2', 'label', 'Phase 2: Swap roles', 'w', 1800, 'h', 1800))
where game_id = 599;
select public.game_image_to_storage_wake(599);
