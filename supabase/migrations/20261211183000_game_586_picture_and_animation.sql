-- Obstacle Course (586): redrawn set-up picture (old card's layout turned upright, no arrows) and animation (Ken 2026-12-11).
-- Undo: game_image = 'https://gyfporsbdftvtakdvukt.supabase.co/storage/v1/object/public/game-images/586.jpg', game_video = null.
update public.games
set game_image = 'https://coachsmart.app/drills/pictures/586-obstacle-course.png',
    game_video = 'https://coachsmart.app/drills/play.html?game=586'
where game_id = 586;
select public.game_image_to_storage_wake(586);
