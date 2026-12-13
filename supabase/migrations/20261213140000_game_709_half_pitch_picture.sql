-- Game 709 Backs v Forwards (Dublin): picture redrawn with real half-pitch proportions
-- (Ken 2026-12-13: "very poorly proportioned"). The wake copies it into storage.
update public.games
   set game_image = 'https://coachsmart.app/drills/pictures/709-backs-v-forwards.png?v=2'
 where game_id = 709;
select public.game_image_to_storage_wake(709);
