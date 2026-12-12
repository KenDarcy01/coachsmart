-- Rugby starter games: new set-up pictures (no arrows, green v white) and in-app animations.
update public.games set game_image = 'https://coachsmart.app/drills/pictures/681-tackle-technique.png?v=1', game_video = 'https://coachsmart.app/drills/play.html?game=681' where game_id = 681;
update public.games set game_image = 'https://coachsmart.app/drills/pictures/682-ruck-clear-out.png?v=1', game_video = 'https://coachsmart.app/drills/play.html?game=682' where game_id = 682;
update public.games set game_image = 'https://coachsmart.app/drills/pictures/683-sidestep-gates.png?v=1', game_video = 'https://coachsmart.app/drills/play.html?game=683' where game_id = 683;
select public.game_image_to_storage_wake(681);
select public.game_image_to_storage_wake(682);
select public.game_image_to_storage_wake(683);
