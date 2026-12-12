-- Rugby starter games: new set-up pictures (no arrows, green v white) and in-app animations.
update public.games set game_image = 'https://coachsmart.app/drills/pictures/677-tag-rugby-4-v-4.png?v=1', game_video = 'https://coachsmart.app/drills/play.html?game=677' where game_id = 677;
update public.games set game_image = 'https://coachsmart.app/drills/pictures/678-hands-up-passing-lines.png?v=1', game_video = 'https://coachsmart.app/drills/play.html?game=678' where game_id = 678;
select public.game_image_to_storage_wake(677);
select public.game_image_to_storage_wake(678);
