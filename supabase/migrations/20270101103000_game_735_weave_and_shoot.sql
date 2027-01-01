-- 735 Weave and Shoot (Clontarf, Ken's upload 2027-01-01, typed description only): hand-made set-up picture
-- (no arrows, Clontarf red) and animation. Text unchanged.
update public.games set
  game_image = 'https://coachsmart.app/drills/pictures/735-weave-and-shoot.png',
  game_link = coalesce(game_link, game_video),
  game_video = 'https://coachsmart.app/drills/play.html?game=735'
 where game_id = 735;
select public.game_image_to_storage_wake(735);
