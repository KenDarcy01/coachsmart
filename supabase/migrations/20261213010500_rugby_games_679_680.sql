-- Rugby starter games: new set-up pictures (no arrows, green v white) and in-app animations.
update public.games set game_image = 'https://coachsmart.app/drills/pictures/679-2-v-1-overlap.png?v=1', game_video = 'https://coachsmart.app/drills/play.html?game=679' where game_id = 679;
update public.games set game_image = 'https://coachsmart.app/drills/pictures/680-3-v-2-attack.png?v=1', game_video = 'https://coachsmart.app/drills/play.html?game=680' where game_id = 680;
select public.game_image_to_storage_wake(679);
select public.game_image_to_storage_wake(680);
