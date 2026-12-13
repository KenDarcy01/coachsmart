-- Share Circle In, Circle Out (game 706, Dublin GAA club 12) with Clontarf GAA (club 1)
-- (Ken 2026-12-13: "Link the same game to both clubs"). One game, no copy: Dublin stays the
-- home club; Clontarf gets its own red picture drawn from engine-706.js by scripts/club-pictures.cjs.
-- game_image_to_storage_wake moves the picture into storage (games/706-c1-*).
insert into public.game_clubs (game_id, club_id, game_image, game_images) values (
  706, 1,
  'https://coachsmart.app/drills/pictures/clubs/circle-in-circle-out-c1.png?v=1',
  '[]'::jsonb)
on conflict (game_id, club_id) do update set game_image = excluded.game_image, game_images = excluded.game_images;

select public.game_image_to_storage_wake(706);
