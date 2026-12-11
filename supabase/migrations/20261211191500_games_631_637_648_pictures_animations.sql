-- Ken 2026-12-11: new set-up pictures and hand-made animations for three Clontarf games.
-- Undo: restore each game's old game_image (signed URLs in coachsmartimages/games/a56c5bce-...-1790711762251.png (631),
-- -1791363782584.png (637), -1794304617600.png (648)) and set game_video = null.
update public.games set game_image = 'https://coachsmart.app/clontarf-gaa/games/zig-zag-solo-pass.png',
  game_video = 'https://coachsmart.app/drills/play.html?game=631' where game_id = 631;
update public.games set game_image = 'https://coachsmart.app/clontarf-gaa/games/wall-ball-hurling.png',
  game_video = 'https://coachsmart.app/drills/play.html?game=637' where game_id = 637;
update public.games set game_image = 'https://coachsmart.app/clontarf-gaa/games/backs-and-forwards-drill.png',
  game_video = 'https://coachsmart.app/drills/play.html?game=648' where game_id = 648;
select public.game_image_to_storage_wake(631);
select public.game_image_to_storage_wake(637);
select public.game_image_to_storage_wake(648);
