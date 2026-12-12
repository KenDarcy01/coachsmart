-- Merge the Diagonal Delivery pair into one game (Ken 2026-12-12, "picture set per club").
-- 704 (Dublin, club 12) keeps going and takes the newer text of the Clontarf copy 710 (every
-- catch and strike on the run, shadow tacklers, 2 v 1 rondos), matching engine-704.js.
-- It is shared with Clontarf (club 1) with Clontarf's own red picture set. 710 is hidden,
-- never deleted (games rule); session plans keep their own snapshot of its pictures.
-- Pictures were drawn from engine-704.js by scripts/club-pictures.cjs and are moved into
-- storage by game_image_to_storage_wake (game-image-to-storage also moves game_clubs sets).

update public.games g set
  game_setup           = c.game_setup,
  game_how_to_play     = c.game_how_to_play,
  game_teaching_points = c.game_teaching_points,
  game_image  = 'https://coachsmart.app/drills/pictures/clubs/diagonal-delivery-c12.png?v=1',
  game_images = jsonb_build_array(
    jsonb_build_object('url', 'https://coachsmart.app/drills/pictures/clubs/diagonal-delivery-c12-p1.png?v=1', 'label', 'Phase 1: The pattern', 'w', 1440, 'h', 1786),
    jsonb_build_object('url', 'https://coachsmart.app/drills/pictures/clubs/diagonal-delivery-c12-p2.png?v=1', 'label', 'Phase 2: Add defenders', 'w', 1440, 'h', 1786),
    jsonb_build_object('url', 'https://coachsmart.app/drills/pictures/clubs/diagonal-delivery-c12-p3.png?v=1', 'label', 'Phase 3: Game: 2 v 1 x 2', 'w', 1440, 'h', 1786))
from public.games c
where g.game_id = 704 and c.game_id = 710;

insert into public.game_clubs (game_id, club_id, game_image, game_images) values (
  704, 1,
  'https://coachsmart.app/drills/pictures/clubs/diagonal-delivery-c1.png?v=1',
  jsonb_build_array(
    jsonb_build_object('url', 'https://coachsmart.app/drills/pictures/clubs/diagonal-delivery-c1-p1.png?v=1', 'label', 'Phase 1: The pattern', 'w', 1440, 'h', 1786),
    jsonb_build_object('url', 'https://coachsmart.app/drills/pictures/clubs/diagonal-delivery-c1-p2.png?v=1', 'label', 'Phase 2: Add defenders', 'w', 1440, 'h', 1786),
    jsonb_build_object('url', 'https://coachsmart.app/drills/pictures/clubs/diagonal-delivery-c1-p3.png?v=1', 'label', 'Phase 3: Game: 2 v 1 x 2', 'w', 1440, 'h', 1786)))
on conflict (game_id, club_id) do update set game_image = excluded.game_image, game_images = excluded.game_images;

-- 710 has no favourites or coach notes (checked 2026-12-12).
update public.games set is_active = false where game_id = 710;

select public.game_image_to_storage_wake(704);
