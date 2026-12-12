-- Clontarf games 638 2 v 2 Transition, 640 Tackle Boxes, 641 Shooting Drill: new set-up pictures and animations (Ken OK 2026-12-12).
update public.games set game_image = 'https://coachsmart.app/clontarf-gaa/games/2v2-transition-game.png', game_video = 'https://coachsmart.app/drills/play.html?game=638' where game_id = 638;
update public.games set game_image = 'https://coachsmart.app/clontarf-gaa/games/tackle-boxes.png', game_video = 'https://coachsmart.app/drills/play.html?game=640' where game_id = 640;
update public.games set game_image = 'https://coachsmart.app/clontarf-gaa/games/shooting-drill.png', game_video = 'https://coachsmart.app/drills/play.html?game=641' where game_id = 641;
select public.game_image_to_storage_wake(638);
select public.game_image_to_storage_wake(640);
select public.game_image_to_storage_wake(641);
